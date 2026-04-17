import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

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
