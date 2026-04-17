import { describe, expect, it } from "vitest";

describe("Databricks credentials", () => {
  it("should have DATABRICKS_HOST set", () => {
    expect(process.env.DATABRICKS_HOST).toBeTruthy();
    expect(process.env.DATABRICKS_HOST).toContain("databricks.com");
  });

  it("should have DATABRICKS_TOKEN set", () => {
    expect(process.env.DATABRICKS_TOKEN).toBeTruthy();
    expect(process.env.DATABRICKS_TOKEN!.startsWith("dapi")).toBe(true);
  });

  it("should have DATABRICKS_WAREHOUSE_ID set", () => {
    expect(process.env.DATABRICKS_WAREHOUSE_ID).toBeTruthy();
  });

  it("should connect to Databricks SQL endpoint", async () => {
    const host = process.env.DATABRICKS_HOST;
    const token = process.env.DATABRICKS_TOKEN;
    const warehouseId = process.env.DATABRICKS_WAREHOUSE_ID;

    const resp = await fetch(`https://${host}/api/2.0/sql/statements`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        statement: "SELECT 1 as test",
        warehouse_id: warehouseId,
        wait_timeout: "30s",
      }),
    });

    expect(resp.ok).toBe(true);
    const data = await resp.json();
    expect(data.status.state).toBe("SUCCEEDED");
  });
});

describe("Gemini API key", () => {
  it("should have GEMINI_API_KEY set", () => {
    expect(process.env.GEMINI_API_KEY).toBeTruthy();
  });
});
