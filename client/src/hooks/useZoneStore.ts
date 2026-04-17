import { useCallback, useMemo } from "react";
import { trpc } from "@/lib/trpc";

export interface Zone {
  id: string;
  name: string;
  color: string;
  bgLight: string;
  icon: string;
}

export const ZONES: Zone[] = [
  {
    id: "core",
    name: "Core",
    color: "#5B4CD6",
    bgLight: "#EDE9FE",
    icon: "🏙️",
  },
  {
    id: "waterfront",
    name: "Waterfront",
    color: "#0891B2",
    bgLight: "#E0F7FA",
    icon: "🌊",
  },
  { id: "mbr", name: "MBR", color: "#16A34A", bgLight: "#DCFCE7", icon: "🌿" },
  {
    id: "suburbs",
    name: "Suburbs",
    color: "#D97706",
    bgLight: "#FEF3C7",
    icon: "🏡",
  },
  {
    id: "dubai-south",
    name: "Dubai South",
    color: "#DC2626",
    bgLight: "#FEE2E2",
    icon: "✈️",
  },
];

export const UNASSIGNED_ZONE: Zone = {
  id: "unassigned",
  name: "Unassigned",
  color: "#6B7280",
  bgLight: "#F3F4F6",
  icon: "📌",
};

export type ZoneAssignments = Record<string, string>;

export function useZoneStore() {
  const utils = trpc.useUtils();
  const zonesQuery = trpc.zones.list.useQuery();

  const assignMutation = trpc.zones.assign.useMutation({
    onSuccess: () => utils.zones.list.invalidate(),
  });
  const unassignMutation = trpc.zones.unassign.useMutation({
    onSuccess: () => utils.zones.list.invalidate(),
  });
  const bulkAssignMutation = trpc.zones.bulkAssign.useMutation({
    onSuccess: () => utils.zones.list.invalidate(),
  });

  // Build assignments map from server data
  const assignments = useMemo(() => {
    if (!zonesQuery.data) return {};
    const map: ZoneAssignments = {};
    zonesQuery.data.forEach(za => {
      map[za.communityName] = za.zoneId;
    });
    return map;
  }, [zonesQuery.data]);

  const assignCommunity = useCallback(
    (community: string, zoneId: string) => {
      assignMutation.mutate({ communityName: community, zoneId });
    },
    [assignMutation]
  );

  const unassignCommunity = useCallback(
    (community: string) => {
      unassignMutation.mutate({ communityName: community });
    },
    [unassignMutation]
  );

  const bulkAssign = useCallback(
    (communityNames: string[], zoneId: string) => {
      const assignmentsList = communityNames.map(c => ({
        communityName: c,
        zoneId,
      }));
      bulkAssignMutation.mutate({ assignments: assignmentsList });
    },
    [bulkAssignMutation]
  );

  const getZoneForCommunity = useCallback(
    (community: string): Zone => {
      const zoneId = assignments[community];
      if (!zoneId) return UNASSIGNED_ZONE;
      return ZONES.find(z => z.id === zoneId) || UNASSIGNED_ZONE;
    },
    [assignments]
  );

  const getCommunitiesForZone = useCallback(
    (zoneId: string, allCommunities: string[]): string[] => {
      if (zoneId === "unassigned") {
        return allCommunities.filter(c => !assignments[c]);
      }
      return allCommunities.filter(c => assignments[c] === zoneId);
    },
    [assignments]
  );

  const zoneStats = useMemo(() => {
    const stats: Record<string, number> = {};
    ZONES.forEach(z => {
      stats[z.id] = 0;
    });
    stats["unassigned"] = 0;
    Object.values(assignments).forEach(zoneId => {
      stats[zoneId] = (stats[zoneId] || 0) + 1;
    });
    return stats;
  }, [assignments]);

  return {
    assignments,
    assignCommunity,
    unassignCommunity,
    bulkAssign,
    getZoneForCommunity,
    getCommunitiesForZone,
    zoneStats,
    zones: ZONES,
    loading: zonesQuery.isLoading,
  };
}
