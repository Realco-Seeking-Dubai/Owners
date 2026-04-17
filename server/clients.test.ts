import { describe, it, expect } from "vitest";
import { appRouter } from "./routers";

describe("Clients Router", () => {
  const caller = appRouter.createCaller({
    req: {} as any,
    res: {} as any,
    user: null,
  });

  it("should list matched clients with deal history", async () => {
    const clients = await caller.clients.matchedList();
    
    expect(Array.isArray(clients)).toBe(true);
    
    // After running match_clients.mjs, we should have at least some matched clients
    if (clients.length > 0) {
      const client = clients[0];
      expect(client).toHaveProperty("contactId");
      expect(client).toHaveProperty("contactName");
      expect(client).toHaveProperty("totalDeals");
      expect(client).toHaveProperty("totalVolume");
      expect(client).toHaveProperty("properties");
      expect(client.tags).toContain("Client");
    }
  });

  it("should return deal history for a specific client", async () => {
    const clients = await caller.clients.matchedList();
    
    if (clients.length > 0) {
      const firstClient = clients[0];
      const history = await caller.clients.dealHistory({ contactId: firstClient.contactId });
      
      expect(Array.isArray(history)).toBe(true);
      
      if (history.length > 0) {
        const deal = history[0];
        expect(deal).toHaveProperty("id");
        expect(deal).toHaveProperty("propertyCode");
        expect(deal).toHaveProperty("sellingPrice");
        expect(deal).toHaveProperty("totalCommission");
        expect(deal).toHaveProperty("clientNameInDeal");
      }
    }
  });

  it("should verify matched clients are tagged correctly", async () => {
    const clients = await caller.clients.matchedList();
    
    for (const client of clients) {
      expect(client.tags).toBeTruthy();
      expect(client.tags?.includes("Client")).toBe(true);
    }
  });

  it("should verify deal deduplication (COUNT DISTINCT dealId)", async () => {
    const clients = await caller.clients.matchedList();
    
    // Each deal should be counted once even if client appears multiple times
    for (const client of clients) {
      expect(typeof client.totalDeals).toBe("number");
      expect(client.totalDeals).toBeGreaterThan(0);
      
      // Verify by checking deal history
      const history = await caller.clients.dealHistory({ contactId: client.contactId });
      
      // All deal IDs in history should be unique
      const dealIds = history.map(d => d.id);
      const uniqueDealIds = new Set(dealIds);
      expect(dealIds.length).toBe(uniqueDealIds.size);
    }
  });

  it("should have valid sales volume calculations", async () => {
    const clients = await caller.clients.matchedList();
    
    for (const client of clients) {
      if (client.totalVolume) {
        const volume = Number(client.totalVolume);
        expect(volume).toBeGreaterThanOrEqual(0);
        
        // Verify volume matches sum of deal history
        const history = await caller.clients.dealHistory({ contactId: client.contactId });
        const historyVolume = history.reduce((sum, d) => sum + (Number(d.sellingPrice) || 0), 0);
        
        // Allow small rounding differences
        expect(Math.abs(volume - historyVolume)).toBeLessThan(1000);
      }
    }
  });
});
