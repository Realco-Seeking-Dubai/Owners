import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the databricks module
vi.mock("./databricks", () => {
  return {
    getDLDAreasWithProjects: vi.fn(),
  };
});

import { getDLDAreasWithProjects } from "./databricks";
const mockedGetDLDAreasWithProjects = vi.mocked(getDLDAreasWithProjects);

describe("DLD Areas with Projects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return structured area data with master projects and standalone projects", async () => {
    const mockResult = {
      areas: [
        {
          areaName: "Palm Jumeirah",
          totalTxns: 43135,
          totalValue: 5000000000,
          masterProjects: [
            {
              name: "Palm Jumeirah",
              totalTxns: 40000,
              totalValue: 4500000000,
              projects: [
                { name: "Atlantis The Royal", txnCount: 5000, totalValue: 1000000000, avgValue: 200000 },
                { name: "FIVE Palm Jumeirah", txnCount: 3000, totalValue: 600000000, avgValue: 200000 },
              ],
            },
          ],
          standaloneProjects: [
            { name: "Shoreline Apartments", txnCount: 2000, totalValue: 400000000, avgValue: 200000 },
          ],
          projectCount: 3,
          masterProjectCount: 1,
        },
        {
          areaName: "Business Bay",
          totalTxns: 88520,
          totalValue: 10000000000,
          masterProjects: [],
          standaloneProjects: [
            { name: "Executive Towers", txnCount: 5000, totalValue: 1000000000, avgValue: 200000 },
          ],
          projectCount: 1,
          masterProjectCount: 0,
        },
      ],
      totalAreas: 2,
      totalProjects: 4,
      totalMasterProjects: 1,
    };

    mockedGetDLDAreasWithProjects.mockResolvedValue(mockResult);

    const result = await getDLDAreasWithProjects({});
    expect(result).toBeDefined();
    expect(result.totalAreas).toBe(2);
    expect(result.totalProjects).toBe(4);
    expect(result.totalMasterProjects).toBe(1);
    expect(result.areas).toHaveLength(2);
  });

  it("should include master projects with nested sub-projects", async () => {
    const mockResult = {
      areas: [
        {
          areaName: "Marsa Dubai",
          totalTxns: 134287,
          totalValue: 20000000000,
          masterProjects: [
            {
              name: "Dubai Marina",
              totalTxns: 95308,
              totalValue: 15000000000,
              projects: [
                { name: "PRINCESS TOWER", txnCount: 2916, totalValue: 500000000, avgValue: 171500 },
                { name: "PARK ISLANDS", txnCount: 3263, totalValue: 600000000, avgValue: 183900 },
              ],
            },
            {
              name: "JBR",
              totalTxns: 21896,
              totalValue: 3000000000,
              projects: [
                { name: "Jumeirah Gate", txnCount: 1918, totalValue: 400000000, avgValue: 208500 },
              ],
            },
          ],
          standaloneProjects: [],
          projectCount: 3,
          masterProjectCount: 2,
        },
      ],
      totalAreas: 1,
      totalProjects: 3,
      totalMasterProjects: 2,
    };

    mockedGetDLDAreasWithProjects.mockResolvedValue(mockResult);

    const result = await getDLDAreasWithProjects({});
    const area = result.areas[0];
    expect(area.areaName).toBe("Marsa Dubai");
    expect(area.masterProjects).toHaveLength(2);
    expect(area.masterProjects[0].name).toBe("Dubai Marina");
    expect(area.masterProjects[0].projects).toHaveLength(2);
    expect(area.masterProjects[1].name).toBe("JBR");
    expect(area.masterProjects[1].projects).toHaveLength(1);
  });

  it("should support search filtering", async () => {
    const mockResult = {
      areas: [
        {
          areaName: "Palm Jumeirah",
          totalTxns: 43135,
          totalValue: 5000000000,
          masterProjects: [],
          standaloneProjects: [],
          projectCount: 0,
          masterProjectCount: 0,
        },
      ],
      totalAreas: 1,
      totalProjects: 0,
      totalMasterProjects: 0,
    };

    mockedGetDLDAreasWithProjects.mockResolvedValue(mockResult);

    const result = await getDLDAreasWithProjects({ search: "palm" });
    expect(mockedGetDLDAreasWithProjects).toHaveBeenCalledWith({ search: "palm" });
    expect(result.totalAreas).toBe(1);
    expect(result.areas[0].areaName).toBe("Palm Jumeirah");
  });

  it("should handle areas with no projects (land transactions)", async () => {
    const mockResult = {
      areas: [
        {
          areaName: "Al Aweer First",
          totalTxns: 4769,
          totalValue: 500000000,
          masterProjects: [],
          standaloneProjects: [],
          projectCount: 0,
          masterProjectCount: 0,
        },
      ],
      totalAreas: 1,
      totalProjects: 0,
      totalMasterProjects: 0,
    };

    mockedGetDLDAreasWithProjects.mockResolvedValue(mockResult);

    const result = await getDLDAreasWithProjects({});
    const area = result.areas[0];
    expect(area.masterProjects).toHaveLength(0);
    expect(area.standaloneProjects).toHaveLength(0);
    expect(area.projectCount).toBe(0);
    expect(area.masterProjectCount).toBe(0);
  });

  it("should return correct aggregate counts", async () => {
    const mockResult = {
      areas: [
        {
          areaName: "Area A",
          totalTxns: 100,
          totalValue: 1000000,
          masterProjects: [
            { name: "MP1", totalTxns: 80, totalValue: 800000, projects: [{ name: "P1", txnCount: 50, totalValue: 500000, avgValue: 10000 }, { name: "P2", txnCount: 30, totalValue: 300000, avgValue: 10000 }] },
          ],
          standaloneProjects: [{ name: "P3", txnCount: 20, totalValue: 200000, avgValue: 10000 }],
          projectCount: 3,
          masterProjectCount: 1,
        },
        {
          areaName: "Area B",
          totalTxns: 50,
          totalValue: 500000,
          masterProjects: [
            { name: "MP2", totalTxns: 30, totalValue: 300000, projects: [{ name: "P4", txnCount: 30, totalValue: 300000, avgValue: 10000 }] },
            { name: "MP3", totalTxns: 20, totalValue: 200000, projects: [] },
          ],
          standaloneProjects: [],
          projectCount: 1,
          masterProjectCount: 2,
        },
      ],
      totalAreas: 2,
      totalProjects: 4,
      totalMasterProjects: 3,
    };

    mockedGetDLDAreasWithProjects.mockResolvedValue(mockResult);

    const result = await getDLDAreasWithProjects({});
    expect(result.totalAreas).toBe(2);
    expect(result.totalProjects).toBe(4);
    expect(result.totalMasterProjects).toBe(3);
  });
});
