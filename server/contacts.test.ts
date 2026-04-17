import { beforeEach, describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── In-memory zone state shared between mock functions ──────────────────────
let _zones: Array<{
  communityName: string;
  zoneId: string;
  id: number;
  createdAt: Date;
  updatedAt: Date;
}> = [];

// ─── Mock the database module ─────────────────────────────────────────────────
vi.mock("./db", () => {
  const COMMUNITY_NAMES = [
    "Burj Khalifa",
    "Downtown Dubai",
    "Arabian Ranches",
    "The Valley",
    "Dubai Marina",
    "Palm Jumeirah",
    "Jumeirah",
    "Business Bay",
    "DIFC",
    "Dubai Hills Estate",
    "Meydan",
    "Al Barsha",
    "Jumeirah Village Circle",
    "Jumeirah Lake Towers",
    "Dubai Creek Harbour",
    "Mohammed Bin Rashid City",
    "Sobha Hartland",
    "Tilal Al Ghaf",
    "Damac Hills",
    "Damac Hills 2",
    "Damac Lagoons",
    "Arabian Ranches 2",
    "Arabian Ranches 3",
    "Al Furjan",
    "Murooj Al Furjan",
    "Jebel Ali",
    "Dubai South",
    "Expo City",
    "Arjan",
    "Motor City",
    "Sports City",
    "Silicon Oasis",
    "Academic City",
    "International City",
    "Discovery Gardens",
    "Al Rashidiya",
    "The Springs",
    "The Meadows",
    "Emirates Hills",
    "Al Barari",
  ];

  const mockCommunities = COMMUNITY_NAMES.map((name, i) => ({
    id: i + 1,
    name,
    contactCount: 500 - i * 10,
    propertyCount: 1000 - i * 20,
    createdAt: new Date(),
  }));

  const mockContacts = Array.from({ length: 25 }, (_, i) => ({
    id: i + 1,
    name: i < 2 ? `KHALED USER ${i + 1}` : `Contact User ${i + 1}`,
    allNames: i < 2 ? JSON.stringify([`KHALED USER ${i + 1}`]) : null,
    mobile: `+97150000${String(i).padStart(4, "0")}`,
    whatsapp: null,
    email: i % 3 === 0 ? `user${i}@example.com` : null,
    secondaryMobile: null,
    country: i % 4 === 0 ? "UAE" : null,
    passportId: null,
    uaeId: null,
    birthDate: null,
    totalProperties: (i % 5) + 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  }));

  function applySearch(params: {
    query?: string;
    community?: string;
    multiPropertyOnly?: boolean;
    sortField?: string;
    sortDir?: string;
    page?: number;
    pageSize?: number;
  }) {
    let result = [...mockContacts];

    if (params.query) {
      const q = params.query.toUpperCase();
      result = result.filter(
        c =>
          c.name.toUpperCase().includes(q) ||
          (c.allNames ?? "").toUpperCase().includes(q)
      );
    }

    if (params.community && params.community !== "Burj Khalifa") {
      return { contacts: [], total: 0 };
    }

    if (params.multiPropertyOnly) {
      result = result.filter(c => c.totalProperties > 1);
    }

    if (params.sortField === "totalProperties") {
      result.sort((a, b) =>
        params.sortDir === "desc"
          ? b.totalProperties - a.totalProperties
          : a.totalProperties - b.totalProperties
      );
    }

    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 50;
    const offset = (page - 1) * pageSize;
    return {
      contacts: result.slice(offset, offset + pageSize),
      total: result.length,
    };
  }

  return {
    searchContacts: vi.fn(async (params: Parameters<typeof applySearch>[0]) =>
      applySearch(params)
    ),

    getContactById: vi.fn(async (id: number) => {
      const c = mockContacts.find(c => c.id === id);
      if (!c) return null;
      return { ...c, properties: [], communities: ["Burj Khalifa"] };
    }),

    updateContact: vi.fn(async () => null),
    normalizeContact: vi.fn(async () => null),
    findMergeSuggestions: vi.fn(async () => []),
    mergeContacts: vi.fn(async () => ({
      success: false as const,
      merged: false as const,
    })),

    listCommunities: vi.fn(async () => mockCommunities),
    getCommunityDetails: vi.fn(async () => []),
    renameCommunity: vi.fn(async () => undefined),
    mergeCommunities: vi.fn(async () => undefined),
    getCommunityBuyerSellerStats: vi.fn(async () => ({
      buyers: 0,
      sellers: 0,
    })),

    listZoneAssignments: vi.fn(async () => _zones),
    setZoneAssignment: vi.fn(async (communityName: string, zoneId: string) => {
      _zones = _zones.filter(z => z.communityName !== communityName);
      _zones.push({
        communityName,
        zoneId,
        id: _zones.length + 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }),
    removeZoneAssignment: vi.fn(async (communityName: string) => {
      _zones = _zones.filter(z => z.communityName !== communityName);
    }),
    bulkSetZoneAssignments: vi.fn(
      async (assignments: Array<{ communityName: string; zoneId: string }>) => {
        for (const a of assignments) {
          _zones = _zones.filter(z => z.communityName !== a.communityName);
          _zones.push({
            ...a,
            id: _zones.length + 1,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
      }
    ),

    getDashboardStats: vi.fn(async () => ({
      totalContacts: 25,
      totalProperties: 65,
      totalCommunities: COMMUNITY_NAMES.length,
      multiOwnerCount: 20,
      withCountry: 7,
      withEmail: 9,
      communities: mockCommunities,
      topCountries: [{ country: "UAE", total: 7 }],
      propertyTypes: [{ propertyType: "Apartment", total: 40 }],
      ownershipDist: [
        { bucket: "1", total: 5 },
        { bucket: "2", total: 5 },
      ],
      topOwners: mockContacts.slice(0, 15),
      allCountries: ["UAE"],
    })),

    listTags: vi.fn(async () => []),
    createTag: vi.fn(async () => null),
    deleteTag: vi.fn(async () => undefined),
    getContactTags: vi.fn(async () => []),
    addTagToContact: vi.fn(async () => undefined),
    removeTagFromContact: vi.fn(async () => undefined),
    getContactNotes: vi.fn(async () => []),
    addContactNote: vi.fn(async () => null),
    updateContactNote: vi.fn(async () => null),
    deleteContactNote: vi.fn(async () => undefined),

    // Seed helpers (not used in tests but exported)
    insertContactsBatch: vi.fn(async () => []),
    insertPropertiesBatch: vi.fn(async () => undefined),
    insertCommunitiesBatch: vi.fn(async () => undefined),
    insertContactCommunitiesBatch: vi.fn(async () => undefined),
    clearAllData: vi.fn(async () => undefined),
    upsertUser: vi.fn(async () => undefined),
    getUserByOpenId: vi.fn(async () => undefined),
    getDb: vi.fn(async () => null),
  };
});

beforeEach(() => {
  _zones = [];
});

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
      c =>
        c.name.toUpperCase().includes("KHALED") ||
        (c.allNames ?? "").toUpperCase().includes("KHALED")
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
    const bkAssignment = assignments.find(
      a => a.communityName === "Burj Khalifa"
    );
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
    const result = await caller.zones.unassign({
      communityName: "TestCommunity",
    });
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
    const arAssignment = assignments.find(
      a => a.communityName === "Arabian Ranches"
    );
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
