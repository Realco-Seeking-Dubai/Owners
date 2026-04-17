/*
 * Community Sidebar — Light colorful theme with zone indicators
 * Shows communities grouped by zone with colored dots
 */
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Community } from "@/hooks/useContactsStore";
import {
  ZONES,
  UNASSIGNED_ZONE,
  type Zone,
  type ZoneAssignments,
} from "@/hooks/useZoneStore";
import { Building2, ChevronRight, MapPin } from "lucide-react";
import { motion } from "framer-motion";

interface CommunitySidebarProps {
  communities: Community[];
  selectedCommunity: string | null;
  onSelectCommunity: (name: string | null) => void;
  totalContacts: number;
  assignments: ZoneAssignments;
  selectedZone: string | null;
  onSelectZone: (zoneId: string | null) => void;
}

export default function CommunitySidebar({
  communities,
  selectedCommunity,
  onSelectCommunity,
  totalContacts,
  assignments,
  selectedZone,
  onSelectZone,
}: CommunitySidebarProps) {
  const getZone = (name: string): Zone => {
    const zoneId = assignments[name];
    if (!zoneId) return UNASSIGNED_ZONE;
    return ZONES.find(z => z.id === zoneId) || UNASSIGNED_ZONE;
  };

  // Group communities by zone
  const grouped = (() => {
    const map: Record<string, Community[]> = {};
    [...ZONES, UNASSIGNED_ZONE].forEach(z => {
      map[z.id] = [];
    });
    communities.forEach(c => {
      const zone = getZone(c.name);
      map[zone.id].push(c);
    });
    // Sort each group by contact count
    Object.values(map).forEach(arr =>
      arr.sort((a, b) => b.contactCount - a.contactCount)
    );
    return map;
  })();

  const zonesToShow = [...ZONES, UNASSIGNED_ZONE].filter(
    z => grouped[z.id].length > 0
  );

  return (
    <div className="h-full flex flex-col bg-white border-r border-border">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2 mb-1">
          <MapPin className="w-4 h-4 text-primary" />
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Communities
          </span>
        </div>
        <p className="font-mono text-xs text-muted-foreground">
          {communities.length} areas &middot; {totalContacts.toLocaleString()}{" "}
          contacts
        </p>
      </div>

      {/* All contacts option */}
      <button
        onClick={() => {
          onSelectCommunity(null);
          onSelectZone(null);
        }}
        className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-2 transition-colors ${
          selectedCommunity === null && selectedZone === null
            ? "bg-primary/8 text-primary border-l-2 border-primary font-medium"
            : "text-muted-foreground hover:text-foreground hover:bg-gray-50 border-l-2 border-transparent"
        }`}
      >
        <Building2 className="w-3.5 h-3.5" />
        <span className="flex-1">All Communities</span>
        <span className="font-mono text-xs opacity-60">
          {totalContacts.toLocaleString()}
        </span>
      </button>

      {/* Zone-grouped community list */}
      <ScrollArea className="flex-1">
        <div className="py-1">
          {zonesToShow.map(zone => (
            <div key={zone.id}>
              {/* Zone header */}
              <button
                onClick={() =>
                  onSelectZone(selectedZone === zone.id ? null : zone.id)
                }
                className={`w-full text-left px-4 py-2 text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors ${
                  selectedZone === zone.id
                    ? "text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
                style={{
                  backgroundColor:
                    selectedZone === zone.id ? zone.color : `${zone.bgLight}80`,
                  color: selectedZone === zone.id ? "white" : zone.color,
                }}
              >
                <span className="text-xs">{zone.icon}</span>
                <span className="flex-1">{zone.name}</span>
                <span className="font-mono text-[10px] opacity-70">
                  {grouped[zone.id].length}
                </span>
              </button>

              {/* Communities in this zone */}
              {grouped[zone.id].map((community, i) => {
                const isSelected = selectedCommunity === community.name;
                return (
                  <motion.button
                    key={community.name}
                    initial={{ opacity: 0, x: -5 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.015 }}
                    onClick={() => {
                      onSelectCommunity(isSelected ? null : community.name);
                      onSelectZone(null);
                    }}
                    className={`w-full text-left px-4 py-1.5 text-sm flex items-center gap-2 transition-all group ${
                      isSelected
                        ? "bg-primary/8 text-foreground border-l-2 font-medium"
                        : "text-muted-foreground hover:text-foreground hover:bg-gray-50 border-l-2 border-transparent"
                    }`}
                    style={{
                      borderLeftColor: isSelected ? zone.color : "transparent",
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: zone.color }}
                    />
                    <span className="flex-1 truncate text-xs">
                      {community.name}
                    </span>
                    <span className="font-mono text-[10px] opacity-50 group-hover:opacity-80 transition-opacity">
                      {community.contactCount.toLocaleString()}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}
