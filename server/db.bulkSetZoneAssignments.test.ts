import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("bulkSetZoneAssignments", () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    vi.resetModules();
    process.env.DATABASE_URL = "mysql://test-db";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  it("skips database writes for empty input", async () => {
    const onDuplicateKeyUpdate = vi.fn().mockResolvedValue(undefined);
    const values = vi.fn(() => ({ onDuplicateKeyUpdate }));
    const insert = vi.fn(() => ({ values }));
    const drizzle = vi.fn(() => ({ insert }));

    vi.doMock("drizzle-orm/mysql2", () => ({ drizzle }));
    const dbModule = await import("./db");

    await dbModule.bulkSetZoneAssignments([]);

    expect(insert).not.toHaveBeenCalled();
    expect(values).not.toHaveBeenCalled();
    expect(onDuplicateKeyUpdate).not.toHaveBeenCalled();
  });

  it("writes all assignments in one insert call", async () => {
    const assignments = [
      { communityName: "Arabian Ranches", zoneId: "suburbs" },
      { communityName: "The Valley", zoneId: "suburbs" },
    ];

    const onDuplicateKeyUpdate = vi.fn().mockResolvedValue(undefined);
    const values = vi.fn(() => ({ onDuplicateKeyUpdate }));
    const insert = vi.fn(() => ({ values }));
    const drizzle = vi.fn(() => ({ insert }));

    vi.doMock("drizzle-orm/mysql2", () => ({ drizzle }));
    const dbModule = await import("./db");

    await dbModule.bulkSetZoneAssignments(assignments);

    expect(insert).toHaveBeenCalledTimes(1);
    expect(values).toHaveBeenCalledTimes(1);
    expect(values).toHaveBeenCalledWith(assignments);
    expect(onDuplicateKeyUpdate).toHaveBeenCalledTimes(1);
  });
});
