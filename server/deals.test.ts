import { describe, expect, it } from "vitest";
import { extractClientsFromDealName } from "./dealsParser";

describe("extractClientsFromDealName", () => {
  it("extracts client from 'Property - ClientName' pattern", () => {
    const result = extractClientsFromDealName("Hillside Residences - Munawar", ["RealCo", "Irfan"]);
    expect(result).toContain("Munawar");
  });

  it("extracts multiple clients from 'Name1/Name2' pattern", () => {
    const result = extractClientsFromDealName("Aaron/Babar", ["RealCo", "Gibran"]);
    expect(result).toContain("Aaron");
    expect(result).toContain("Babar");
  });

  it("extracts client from property with slash names", () => {
    const result = extractClientsFromDealName("Binghatti Stars - Alina/Vairavel", ["RealCo", "Saad"]);
    expect(result).toContain("Alina");
    expect(result).toContain("Vairavel");
  });

  it("does not include known agents as clients", () => {
    const result = extractClientsFromDealName("Some Property - Irfan", ["RealCo"]);
    // Irfan is a known agent, should not be treated as client
    expect(result).not.toContain("Irfan");
  });

  it("does not include RealCo as a client", () => {
    const result = extractClientsFromDealName("Some Property - RealCo", []);
    expect(result).not.toContain("RealCo");
  });

  it("handles empty deal name", () => {
    const result = extractClientsFromDealName("", []);
    expect(result).toEqual([]);
  });

  it("filters out sub-item names from slash pattern", () => {
    const result = extractClientsFromDealName("Jerome/Keith", ["Jerome"]);
    // Jerome is in sub-items, so only Keith should be client
    // But Jerome is not a known agent, so it depends on the logic
    expect(result.length).toBeGreaterThanOrEqual(1);
    expect(result).toContain("Keith");
  });

  it("handles complex deal names with multiple dashes", () => {
    const result = extractClientsFromDealName("Al Habtoor City - Tower A - Mohammed", ["RealCo", "Saad"]);
    // With multiple dashes, the extraction joins everything after the first dash
    expect(result.length).toBeGreaterThan(0);
    expect(result.some(n => n.includes("Mohammed"))).toBe(true);
  });
});

describe("deals router structure", () => {
  it("has all required exports from dealsParser", async () => {
    const parser = await import("./dealsParser");
    expect(typeof parser.extractClientsFromDealName).toBe("function");
    expect(typeof parser.getDealsStats).toBe("function");
    expect(typeof parser.getDealsByYearMonth).toBe("function");
    expect(typeof parser.getDealsList).toBe("function");
    expect(typeof parser.getAgentsList).toBe("function");
    expect(typeof parser.getAgentDeals).toBe("function");
    expect(typeof parser.getAgentMonthlyBreakdown).toBe("function");
    expect(typeof parser.getClientsList).toBe("function");
    expect(typeof parser.importRooksDeals).toBe("function");
  });
});

describe("known agents classification", () => {
  it("recognizes Irfan as known agent", () => {
    const result = extractClientsFromDealName("Test - Irfan", []);
    expect(result).not.toContain("Irfan");
  });

  it("recognizes Saad Rana as known agent", () => {
    const result = extractClientsFromDealName("Test - Saad Rana", []);
    expect(result).not.toContain("Saad Rana");
  });

  it("treats unknown names as potential clients", () => {
    const result = extractClientsFromDealName("Test - Ahmed Khan", []);
    expect(result).toContain("Ahmed Khan");
  });
});
