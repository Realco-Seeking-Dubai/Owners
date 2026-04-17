import { describe, expect, it } from "vitest";
import { normalizePhone, normalizeEmail, BOARD_CONFIG } from "./mondaySync";
import { ZONE_HIERARCHY } from "./databricks";

// ─── Phone normalization tests ──────────────────────────────────────
describe("normalizePhone", () => {
  it("extracts last 9 digits from a full international number", () => {
    const result = normalizePhone("+971501234567");
    expect(result).not.toBeNull();
    expect(result!.last9).toBe("501234567");
    expect(result!.normalized).toBe("971501234567");
  });

  it("handles phone with spaces and dashes", () => {
    const result = normalizePhone("+971 50 123 4567");
    expect(result).not.toBeNull();
    expect(result!.last9).toBe("501234567");
  });

  it("handles phone with parentheses", () => {
    const result = normalizePhone("(050) 123-4567");
    expect(result).not.toBeNull();
    expect(result!.last9).toBe("501234567");
  });

  it("returns null for empty or null input", () => {
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
    expect(normalizePhone("")).toBeNull();
  });

  it("returns null for too-short numbers", () => {
    expect(normalizePhone("123")).toBeNull();
    expect(normalizePhone("12345")).toBeNull();
  });

  it("handles a 7-digit number", () => {
    const result = normalizePhone("1234567");
    expect(result).not.toBeNull();
    expect(result!.last9).toBe("1234567");
    expect(result!.normalized).toBe("1234567");
  });
});

// ─── Email normalization tests ──────────────────────────────────────
describe("normalizeEmail", () => {
  it("lowercases and trims email", () => {
    expect(normalizeEmail("  John@Example.COM  ")).toBe("john@example.com");
  });

  it("returns null for empty or null input", () => {
    expect(normalizeEmail(null)).toBeNull();
    expect(normalizeEmail(undefined)).toBeNull();
    expect(normalizeEmail("")).toBeNull();
  });

  it("returns null for strings without @", () => {
    expect(normalizeEmail("not-an-email")).toBeNull();
    expect(normalizeEmail("just a name")).toBeNull();
  });

  it("handles already-normalized email", () => {
    expect(normalizeEmail("user@domain.com")).toBe("user@domain.com");
  });
});

// ─── Board config tests ─────────────────────────────────────────────
describe("BOARD_CONFIG", () => {
  it("has 10 boards configured", () => {
    expect(Object.keys(BOARD_CONFIG).length).toBe(10);
  });

  it("includes SEEKING_DUBAI board", () => {
    expect(BOARD_CONFIG[10079757998]).toBeDefined();
    expect(BOARD_CONFIG[10079757998].name).toBe("SEEKING_DUBAI");
    expect(BOARD_CONFIG[10079757998].type).toBe("buyers");
  });

  it("includes MASTER_CONTACTS_SHARD30 board", () => {
    expect(BOARD_CONFIG[18397965276]).toBeDefined();
    expect(BOARD_CONFIG[18397965276].name).toBe("MASTER_CONTACTS_SHARD30");
  });

  it("includes NETWORK_MANAGER board", () => {
    expect(BOARD_CONFIG[8379687608]).toBeDefined();
    expect(BOARD_CONFIG[8379687608].name).toBe("NETWORK_MANAGER");
    expect(BOARD_CONFIG[8379687608].type).toBe("network");
  });

  it("all boards have name and type", () => {
    for (const [id, config] of Object.entries(BOARD_CONFIG)) {
      expect(config.name).toBeTruthy();
      expect(config.type).toBeTruthy();
    }
  });
});

// ─── Zone hierarchy tests ───────────────────────────────────────────
describe("ZONE_HIERARCHY", () => {
  it("has 5 zones defined", () => {
    expect(Object.keys(ZONE_HIERARCHY).length).toBe(5);
  });

  it("contains CORE, WF, SUB, MBR, DSO zones", () => {
    expect(ZONE_HIERARCHY).toHaveProperty("CORE");
    expect(ZONE_HIERARCHY).toHaveProperty("WF");
    expect(ZONE_HIERARCHY).toHaveProperty("SUB");
    expect(ZONE_HIERARCHY).toHaveProperty("MBR");
    expect(ZONE_HIERARCHY).toHaveProperty("DSO");
  });

  it("each zone has label and areas array", () => {
    for (const [key, zone] of Object.entries(ZONE_HIERARCHY)) {
      expect(zone).toHaveProperty("label");
      expect(zone).toHaveProperty("areas");
      expect(Array.isArray(zone.areas)).toBe(true);
      expect(zone.areas.length).toBeGreaterThan(0);
    }
  });

  it("CORE zone includes Downtown Dubai and DIFC", () => {
    const core = ZONE_HIERARCHY.CORE;
    expect(core.areas).toContain("Downtown Dubai");
    expect(core.areas).toContain("DIFC");
  });

  it("WF zone includes Dubai Marina and JBR", () => {
    const wf = ZONE_HIERARCHY.WF;
    expect(wf.areas).toContain("Dubai Marina");
    expect(wf.areas).toContain("JBR");
  });
});

// ─── Databricks env config tests ────────────────────────────────────
describe("Databricks env config", () => {
  it("has required env vars defined", () => {
    expect(process.env.DATABRICKS_HOST || "").toBeTruthy();
    expect(process.env.DATABRICKS_TOKEN || "").toBeTruthy();
    expect(process.env.DATABRICKS_WAREHOUSE_ID || "").toBeTruthy();
  });
});

// ─── Gemini env config test ─────────────────────────────────────────
describe("Gemini env config", () => {
  it("has GEMINI_API_KEY defined", () => {
    expect(process.env.GEMINI_API_KEY || "").toBeTruthy();
  });
});

// ─── Router structure tests ─────────────────────────────────────────
describe("appRouter structure", () => {
  it("exports appRouter with expected routers", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter).toBeDefined();
    // Check that the router has the expected procedure paths
    const procedures = Object.keys(appRouter._def.procedures);
    expect(procedures).toContain("auth.me");
    expect(procedures).toContain("auth.logout");
    expect(procedures).toContain("dashboard.stats");
    expect(procedures).toContain("contacts.list");
    expect(procedures).toContain("contacts.databricksList");
    expect(procedures).toContain("timeline.activity");
    expect(procedures).toContain("transactions.list");
    expect(procedures).toContain("owners.tables");
    expect(procedures).toContain("zones.hierarchy");
    expect(procedures).toContain("sync.importAll");
    expect(procedures).toContain("aiBot.chat");
    expect(procedures).toContain("dataQuality.report");
    expect(procedures).toContain("databricks.query");
  });
});
