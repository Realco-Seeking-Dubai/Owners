import { beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type MockContact = {
  id: number;
  name: string;
  mobile: string;
  allNames?: string;
  totalProperties: number;
  communities: string[];
  properties: Array<{ id: number; contactId: number; communityName: string }>;
  country?: string;
  email?: string;
};

const mockContacts: MockContact[] = Array.from({ length: 25 }, (_, i) => {
  const id = i + 1;
  const name = id % 7 === 0 ? `KHALED ${id}` : `Contact ${id}`;
  const communities = id % 2 === 0 ? ["Burj Khalifa"] : ["Arabian Ranches"];
  return {
    id,
    name,
    mobile: `+9715${String(1000000 + id).slice(-7)}`,
    allNames: id % 7 === 0 ? JSON.stringify([`Khaled ${id}`, name]) : undefined,
    totalProperties: (id % 5) + 1,
    communities,
    properties: [
      {
        id: id * 10,
        contactId: id,
        communityName: communities[0],
      },
    ],
    country: id % 3 === 0 ? "UAE" : undefined,
    email: id % 4 === 0 ? `contact${id}@example.com` : undefined,
  };
});

const mockCommunities = [
  { name: "Burj Khalifa", contactCount: 10, propertyCount: 15 },
  { name: "Arabian Ranches", contactCount: 12, propertyCount: 18 },
  { name: "The Valley", contactCount: 8, propertyCount: 11 },
  { name: "Downtown Dubai", contactCount: 14, propertyCount: 20 },
  ...Array.from({ length: 36 }, (_, i) => ({
    name: `Community ${i + 1}`,
    contactCount: i + 5,
    propertyCount: i + 3,
  })),
];

let mockZones: Array<{ communityName: string; zoneId: string }> = [];

/**
 * Simulates the database-backed contact search with filtering, sorting, and pagination
 * against the in-memory fixtures defined above.
 */
function applySearch(params: {
  query?: string;
  community?: string;
  multiPropertyOnly?: boolean;
  sortField?: "name" | "totalProperties" | "community" | "mobile";
  sortDir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}) {
  const {
    query,
    community,
    multiPropertyOnly,
    sortField = "name",
    sortDir = "asc",
    page = 1,
    pageSize = 50,
  } = params;

  let results = [...mockContacts];

  if (query && query.trim()) {
    const q = query.trim().toUpperCase();
    results = results.filter(
      (c) =>
        c.name.toUpperCase().includes(q) ||
        (c.allNames ?? "").toUpperCase().includes(q) ||
        c.mobile.includes(query)
    );
  }

  if (community) {
    results = results.filter((c) => c.communities.includes(community));
  }

  if (multiPropertyOnly) {
    results = results.filter((c) => c.totalProperties > 1);
  }

  results.sort((a, b) => {
    const dir = sortDir === "desc" ? -1 : 1;
    switch (sortField) {
      case "totalProperties":
        return sortDir === "desc"
          ? b.totalProperties - a.totalProperties
          : a.totalProperties - b.totalProperties;
      case "mobile":
        return a.mobile.localeCompare(b.mobile) * dir;
      default:
        return a.name.localeCompare(b.name) * dir;
    }
  });

  const total = results.length;
  const offset = (page - 1) * pageSize;
  results = results.slice(offset, offset + pageSize);

  return { contacts: results, total };
}

vi.mock("./db", () => ({
  searchContacts: vi.fn(async (params) => applySearch(params)),
  getContactById: vi.fn(async (id: number) => {
    const found = mockContacts.find((c) => c.id === id);
    if (!found) return null;
    return {
      ...found,
      communities: found.communities,
      properties: found.properties,
    };
  }),
  updateContact: vi.fn(async (id: number, data: Record<string, unknown>) => ({
    id,
    ...data,
  })),
  listCommunities: vi.fn(async () => mockCommunities),
  listZoneAssignments: vi.fn(async () => mockZones),
  setZoneAssignment: vi.fn(async (communityName: string, zoneId: string) => {
    mockZones = mockZones.filter((z) => z.communityName !== communityName);
    mockZones.push({ communityName, zoneId });
  }),
  removeZoneAssignment: vi.fn(async (communityName: string) => {
    mockZones = mockZones.filter((z) => z.communityName !== communityName);
  }),
  bulkSetZoneAssignments: vi.fn(
    async (zoneAssignments: { communityName: string; zoneId: string }[]) => {
      for (const assignment of zoneAssignments) {
        mockZones = mockZones.filter((z) => z.communityName !== assignment.communityName);
        mockZones.push({ ...assignment });
      }
    }
  ),
  getDashboardStats: vi.fn(async () => {
    const totalContacts = mockContacts.length;
    const totalProperties = mockContacts.reduce((sum, c) => sum + c.totalProperties, 0);
    const multiOwnerCount = mockContacts.filter((c) => c.totalProperties > 1).length;
    const withCountry = mockContacts.filter((c) => c.country).length;
    const withEmail = mockContacts.filter((c) => c.email).length;

    const countryMap = new Map<string, number>();
    mockContacts.forEach((c) => {
      if (c.country) {
        countryMap.set(c.country, (countryMap.get(c.country) ?? 0) + 1);
      }
    });
    const topCountries = Array.from(countryMap.entries()).map(([country, total]) => ({
      country,
      total,
    }));

    const propertyTypes = [{ propertyType: "Apartment", total: totalProperties }];

    const ownershipDist = [
      { bucket: "1", total: mockContacts.filter((c) => c.totalProperties === 1).length },
      { bucket: "2", total: mockContacts.filter((c) => c.totalProperties === 2).length },
      { bucket: "3-5", total: mockContacts.filter((c) => c.totalProperties >= 3 && c.totalProperties <= 5).length },
      { bucket: "6-10", total: 0 },
      { bucket: "10+", total: 0 },
    ];

    const topOwners = [...mockContacts]
      .sort((a, b) => b.totalProperties - a.totalProperties || a.id - b.id)
      .slice(0, 15);

    const allCountries = Array.from(
      new Set(mockContacts.map((c) => c.country).filter(Boolean) as string[])
    );

    return {
      totalContacts,
      totalProperties,
      totalCommunities: mockCommunities.length,
      multiOwnerCount,
      withCountry,
      withEmail,
      communities: mockCommunities,
      topCountries,
      propertyTypes,
      ownershipDist,
      topOwners,
      allCountries,
    };
  }),
  listTags: vi.fn(async () => []),
  createTag: vi.fn(async (name: string, color: string) => ({ id: 1, name, color })),
  deleteTag: vi.fn(async () => {}),
  getContactTags: vi.fn(async () => []),
  addTagToContact: vi.fn(async () => {}),
  removeTagFromContact: vi.fn(async () => {}),
  getContactNotes: vi.fn(async () => []),
  addContactNote: vi.fn(async () => ({ id: 1 })),
  updateContactNote: vi.fn(async () => ({ id: 1 })),
  deleteContactNote: vi.fn(async () => {}),
  getCommunityDetails: vi.fn(async () => ({ communities: mockCommunities })),
  renameCommunity: vi.fn(async () => {}),
  mergeCommunities: vi.fn(async () => {}),
  getCommunityBuyerSellerStats: vi.fn(async () => ({ buyers: [], sellers: [] })),
  normalizeContact: vi.fn(async () => null),
  findMergeSuggestions: vi.fn(async () => []),
  mergeContacts: vi.fn(async () => ({ success: true as const, merged: true as const })),
}));

function createPublicContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
}

beforeEach(() => {
  mockZones = [];
});

describe("contacts.search", () => {
  it("returns contacts with default pagination", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.contacts.search({});

    expect(result).toHaveProperty("contacts");
    expect(result).toHaveProperty("total");
    expect(Array.isArray(result.contacts)).toBe(true);
    expect(typeof result.total).toBe("number");
    expect(result.total).toBeGreaterThan(0);
    expect(result.contacts.length).toBeLessThanOrEqual(50); // default pageSize
  });

  it("searches by name query", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.contacts.search({ query: "KHALED" });

    expect(result.contacts.length).toBeGreaterThan(0);
    // At least one contact should have KHALED in the name
    const hasMatch = result.contacts.some(
      (c) => c.name.toUpperCase().includes("KHALED") || (c.allNames ?? "").toUpperCase().includes("KHALED")
    );
    expect(hasMatch).toBe(true);
  });

  it("filters by community", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.contacts.search({ community: "Burj Khalifa" });

    expect(result.contacts.length).toBeGreaterThan(0);
    expect(result.total).toBeGreaterThan(0);
  }, 15000);

  it("filters multi-property owners only", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.contacts.search({ multiPropertyOnly: true });

    expect(result.contacts.length).toBeGreaterThan(0);
    for (const contact of result.contacts) {
      expect(contact.totalProperties).toBeGreaterThan(1);
    }
  });

  it("paginates correctly", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const page1 = await caller.contacts.search({ page: 1, pageSize: 10 });
    const page2 = await caller.contacts.search({ page: 2, pageSize: 10 });

    expect(page1.contacts.length).toBe(10);
    expect(page2.contacts.length).toBe(10);
    // Pages should have different contacts
    expect(page1.contacts[0].id).not.toBe(page2.contacts[0].id);
  });

  it("sorts by totalProperties descending", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.contacts.search({
      sortField: "totalProperties",
      sortDir: "desc",
      pageSize: 10,
    });

    expect(result.contacts.length).toBe(10);
    for (let i = 1; i < result.contacts.length; i++) {
      expect(result.contacts[i - 1].totalProperties).toBeGreaterThanOrEqual(
        result.contacts[i].totalProperties
      );
    }
  });
});

describe("contacts.getById", () => {
  it("returns a contact with properties and communities", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // First get a contact
    const searchResult = await caller.contacts.search({ pageSize: 1 });
    expect(searchResult.contacts.length).toBe(1);
    const contactId = searchResult.contacts[0].id;

    const contact = await caller.contacts.getById({ id: contactId });

    expect(contact).not.toBeNull();
    expect(contact!.id).toBe(contactId);
    expect(contact!).toHaveProperty("properties");
    expect(contact!).toHaveProperty("communities");
    expect(Array.isArray(contact!.properties)).toBe(true);
    expect(Array.isArray(contact!.communities)).toBe(true);
  });

  it("returns null for non-existent contact", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const contact = await caller.contacts.getById({ id: 999999 });
    expect(contact).toBeNull();
  });
});

describe("communities.list", () => {
  it("returns all communities", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const communities = await caller.communities.list();

    expect(Array.isArray(communities)).toBe(true);
    expect(communities.length).toBeGreaterThanOrEqual(37);
    // Each community should have name and counts
    for (const comm of communities) {
      expect(comm).toHaveProperty("name");
      expect(comm).toHaveProperty("contactCount");
      expect(comm).toHaveProperty("propertyCount");
    }
  });
});

describe("zones", () => {
  it("can assign and list zone assignments", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // Assign a community to a zone
    const assignResult = await caller.zones.assign({
      communityName: "Burj Khalifa",
      zoneId: "core",
    });
    expect(assignResult.success).toBe(true);

    // List assignments
    const assignments = await caller.zones.list();
    expect(Array.isArray(assignments)).toBe(true);
    const bkAssignment = assignments.find((a) => a.communityName === "Burj Khalifa");
    expect(bkAssignment).toBeDefined();
    expect(bkAssignment!.zoneId).toBe("core");
  });

  it("can unassign a zone", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    // First assign
    await caller.zones.assign({
      communityName: "TestCommunity",
      zoneId: "suburbs",
    });

    // Then unassign
    const result = await caller.zones.unassign({ communityName: "TestCommunity" });
    expect(result.success).toBe(true);
  });

  it("can bulk assign zones", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.zones.bulkAssign({
      assignments: [
        { communityName: "Arabian Ranches", zoneId: "suburbs" },
        { communityName: "The Valley", zoneId: "suburbs" },
      ],
    });
    expect(result.success).toBe(true);

    const assignments = await caller.zones.list();
    const arAssignment = assignments.find((a) => a.communityName === "Arabian Ranches");
    expect(arAssignment?.zoneId).toBe("suburbs");
  });
});

describe("dashboard.stats", () => {
  it("returns comprehensive dashboard statistics", async () => {
    const ctx = createPublicContext();
    const caller = appRouter.createCaller(ctx);

    const stats = await caller.dashboard.stats();

    expect(stats).not.toBeNull();
    expect(stats!.totalContacts).toBeGreaterThan(0);
    expect(stats!.totalProperties).toBeGreaterThan(0);
    expect(stats!.totalCommunities).toBeGreaterThanOrEqual(37);
    expect(stats!.multiOwnerCount).toBeGreaterThan(0);
    expect(typeof stats!.withCountry).toBe("number");
    expect(typeof stats!.withEmail).toBe("number");

    // Communities list
    expect(Array.isArray(stats!.communities)).toBe(true);
    expect(stats!.communities.length).toBeGreaterThanOrEqual(37);

    // Top countries
    expect(Array.isArray(stats!.topCountries)).toBe(true);

    // Property types
    expect(Array.isArray(stats!.propertyTypes)).toBe(true);

    // Ownership distribution
    expect(Array.isArray(stats!.ownershipDist)).toBe(true);

    // Top owners
    expect(Array.isArray(stats!.topOwners)).toBe(true);
    expect(stats!.topOwners.length).toBeLessThanOrEqual(15);

    // All countries
    expect(Array.isArray(stats!.allCountries)).toBe(true);
  });
});
