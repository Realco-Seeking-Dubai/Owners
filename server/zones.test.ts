import { describe, expect, it, beforeAll } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-admin",
    email: "admin@test.com",
    name: "Test Admin",
    loginMethod: "manus",
    role: "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return { ctx };
}

function createPublicContext(): { ctx: TrpcContext } {
  const ctx: TrpcContext = {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };
  return { ctx };
}

describe("zones", () => {
  it("zones.list returns an array of zones with areas and masterProjects", async () => {
    const { ctx } = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.zones.list();

    expect(Array.isArray(result)).toBe(true);
    // Should have seeded zones
    expect(result.length).toBeGreaterThanOrEqual(1);

    // Each zone should have expected shape
    const zone = result[0];
    expect(zone).toHaveProperty("id");
    expect(zone).toHaveProperty("code");
    expect(zone).toHaveProperty("label");
    expect(zone).toHaveProperty("color");
    expect(zone).toHaveProperty("areas");
    expect(zone).toHaveProperty("masterProjects");
    expect(Array.isArray(zone.areas)).toBe(true);
    expect(Array.isArray(zone.masterProjects)).toBe(true);
  });

  it("zones.list areas have id and name properties", async () => {
    const { ctx } = createPublicContext();
    const caller = appRouter.createCaller(ctx);
    const result = await caller.zones.list();

    const zoneWithAreas = result.find((z: any) => z.areas.length > 0);
    expect(zoneWithAreas).toBeDefined();
    if (zoneWithAreas) {
      const area = zoneWithAreas.areas[0];
      expect(area).toHaveProperty("id");
      expect(area).toHaveProperty("name");
      expect(typeof area.id).toBe("number");
      expect(typeof area.name).toBe("string");
    }
  });

  it("zones.create creates a new zone", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const newZoneId = await caller.zones.create({
      code: "TEST",
      label: "Test Zone",
      color: "#FF0000",
    });

    expect(typeof newZoneId).toBe("number");
    expect(newZoneId).toBeGreaterThan(0);

    // Verify it appears in the list
    const zones = await caller.zones.list();
    const testZone = zones.find((z: any) => z.code === "TEST");
    expect(testZone).toBeDefined();
    expect(testZone?.label).toBe("Test Zone");
    expect(testZone?.color).toBe("#FF0000");
  });

  it("zones.update updates zone properties", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Find the test zone
    const zones = await caller.zones.list();
    const testZone = zones.find((z: any) => z.code === "TEST");
    expect(testZone).toBeDefined();

    await caller.zones.update({
      id: testZone!.id,
      label: "Updated Test Zone",
      color: "#00FF00",
    });

    const updatedZones = await caller.zones.list();
    const updated = updatedZones.find((z: any) => z.id === testZone!.id);
    expect(updated?.label).toBe("Updated Test Zone");
    expect(updated?.color).toBe("#00FF00");
  });

  it("zones.addArea adds an area to a zone", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const zones = await caller.zones.list();
    const testZone = zones.find((z: any) => z.code === "TEST");
    expect(testZone).toBeDefined();

    const areaId = await caller.zones.addArea({
      zoneId: testZone!.id,
      areaName: "Test Area 1",
    });

    expect(typeof areaId).toBe("number");

    const updatedZones = await caller.zones.list();
    const updated = updatedZones.find((z: any) => z.id === testZone!.id);
    expect(updated?.areas.some((a: any) => a.name === "Test Area 1")).toBe(true);
  });

  it("zones.addMasterProject adds a master project to a zone", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const zones = await caller.zones.list();
    const testZone = zones.find((z: any) => z.code === "TEST");
    expect(testZone).toBeDefined();

    const projectId = await caller.zones.addMasterProject({
      zoneId: testZone!.id,
      projectName: "Test Project Alpha",
      areaName: "Test Area 1",
    });

    expect(typeof projectId).toBe("number");

    const updatedZones = await caller.zones.list();
    const updated = updatedZones.find((z: any) => z.id === testZone!.id);
    expect(updated?.masterProjects.some((p: any) => p.name === "Test Project Alpha")).toBe(true);
  });

  it("zones.moveArea moves an area to another zone", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const zones = await caller.zones.list();
    const testZone = zones.find((z: any) => z.code === "TEST");
    const firstZone = zones[0];
    expect(testZone).toBeDefined();
    expect(firstZone).toBeDefined();

    const area = testZone!.areas.find((a: any) => a.name === "Test Area 1");
    expect(area).toBeDefined();

    await caller.zones.moveArea({
      areaId: area!.id,
      newZoneId: firstZone.id,
    });

    const updatedZones = await caller.zones.list();
    const updatedFirst = updatedZones.find((z: any) => z.id === firstZone.id);
    expect(updatedFirst?.areas.some((a: any) => a.name === "Test Area 1")).toBe(true);

    // Move it back
    const movedArea = updatedFirst!.areas.find((a: any) => a.name === "Test Area 1");
    await caller.zones.moveArea({
      areaId: movedArea!.id,
      newZoneId: testZone!.id,
    });
  });

  it("zones.removeMasterProject removes a project", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const zones = await caller.zones.list();
    const testZone = zones.find((z: any) => z.code === "TEST");
    expect(testZone).toBeDefined();

    const project = testZone!.masterProjects.find((p: any) => p.name === "Test Project Alpha");
    expect(project).toBeDefined();

    await caller.zones.removeMasterProject({ projectId: project!.id });

    const updatedZones = await caller.zones.list();
    const updated = updatedZones.find((z: any) => z.id === testZone!.id);
    expect(updated?.masterProjects.some((p: any) => p.name === "Test Project Alpha")).toBe(false);
  });

  it("zones.removeArea removes an area from a zone", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const zones = await caller.zones.list();
    const testZone = zones.find((z: any) => z.code === "TEST");
    expect(testZone).toBeDefined();

    const area = testZone!.areas.find((a: any) => a.name === "Test Area 1");
    expect(area).toBeDefined();

    await caller.zones.removeArea({ areaId: area!.id });

    const updatedZones = await caller.zones.list();
    const updated = updatedZones.find((z: any) => z.id === testZone!.id);
    expect(updated?.areas.some((a: any) => a.name === "Test Area 1")).toBe(false);
  });

  it("zones.delete removes a zone and its children", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const zones = await caller.zones.list();
    const testZone = zones.find((z: any) => z.code === "TEST");
    expect(testZone).toBeDefined();

    await caller.zones.delete({ id: testZone!.id });

    const updatedZones = await caller.zones.list();
    expect(updatedZones.find((z: any) => z.code === "TEST")).toBeUndefined();
  });
});
