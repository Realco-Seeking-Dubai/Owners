/*
 * Areas View — Zone → Community hierarchy with stats
 * Colorful zone cards with expandable community lists
 * Zone headers link to dedicated zone pages
 */
import { useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  ZONES,
  UNASSIGNED_ZONE,
  type ZoneAssignments,
} from "@/hooks/useZoneStore";
import type { Community } from "@/hooks/useContactsStore";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Building2,
  Users,
  Layers,
  MapPin,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface AreasViewProps {
  communities: Community[];
  assignments: ZoneAssignments;
  onSelectCommunity: (name: string) => void;
  onSelectZone: (zoneId: string) => void;
}

export default function AreasView({
  communities,
  assignments,
  onSelectCommunity,
  onSelectZone,
}: AreasViewProps) {
  const [, navigate] = useLocation();
  const [expandedZones, setExpandedZones] = useState<Set<string>>(
    new Set(["core"])
  );

  const toggleZone = (zoneId: string) => {
    setExpandedZones(prev => {
      const next = new Set(prev);
      if (next.has(zoneId)) next.delete(zoneId);
      else next.add(zoneId);
      return next;
    });
  };

  const zoneData = useMemo(() => {
    const allZones = [...ZONES, UNASSIGNED_ZONE];
    return allZones
      .map(zone => {
        const zoneCommunities = communities.filter(c => {
          if (zone.id === "unassigned") return !assignments[c.name];
          return assignments[c.name] === zone.id;
        });

        const totalContacts = zoneCommunities.reduce(
          (s, c) => s + c.contactCount,
          0
        );
        const totalProperties = zoneCommunities.reduce(
          (s, c) => s + c.propertyCount,
          0
        );

        return {
          zone,
          communities: zoneCommunities.sort(
            (a, b) => b.contactCount - a.contactCount
          ),
          totalContacts,
          totalProperties,
        };
      })
      .filter(z => z.communities.length > 0);
  }, [communities, assignments]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-border bg-white">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <MapPin className="w-5 h-5 text-primary" />
          Areas & Zones Overview
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Browse communities organized by Dubai zones. Click a zone card to open
          its dedicated page, or expand to view communities.
        </p>

        {/* Zone summary cards — clickable to navigate to zone page */}
        <div className="flex flex-wrap gap-3 mt-4">
          {zoneData.map(({ zone, totalContacts, communities: comms }) => (
            <button
              key={zone.id}
              onClick={() => {
                if (zone.id !== "unassigned") {
                  navigate(`/zone/${zone.id}`);
                } else {
                  onSelectZone(zone.id);
                }
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border transition-all hover:shadow-md group"
              style={{
                backgroundColor: `${zone.bgLight}`,
                borderColor: `${zone.color}30`,
              }}
            >
              <span className="text-lg">{zone.icon}</span>
              <div className="text-left">
                <div
                  className="text-xs font-semibold flex items-center gap-1"
                  style={{ color: zone.color }}
                >
                  {zone.name}
                  {zone.id !== "unassigned" && (
                    <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  )}
                </div>
                <div className="text-[10px] text-muted-foreground font-mono">
                  {comms.length} areas &middot; {totalContacts.toLocaleString()}{" "}
                  contacts
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Zone sections */}
      <ScrollArea className="flex-1">
        <div className="p-5 space-y-4">
          {zoneData.map(
            ({
              zone,
              communities: zoneCommunities,
              totalContacts,
              totalProperties,
            }) => {
              const isExpanded = expandedZones.has(zone.id);
              return (
                <div
                  key={zone.id}
                  className="border rounded-xl overflow-hidden bg-white shadow-sm"
                  style={{ borderColor: `${zone.color}25` }}
                >
                  {/* Zone header */}
                  <div
                    className="flex items-center justify-between px-5 py-4 transition-colors"
                    style={{ backgroundColor: `${zone.bgLight}60` }}
                  >
                    <button
                      onClick={() => toggleZone(zone.id)}
                      className="flex items-center gap-3 flex-1 text-left"
                    >
                      <span className="text-2xl">{zone.icon}</span>
                      <div>
                        <h3
                          className="font-bold text-base"
                          style={{ color: zone.color }}
                        >
                          {zone.name}
                        </h3>
                        <div className="flex items-center gap-3 mt-0.5">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            {zoneCommunities.length} communities
                          </span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            {totalContacts.toLocaleString()} contacts
                          </span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Layers className="w-3 h-3" />
                            {totalProperties.toLocaleString()} properties
                          </span>
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-2">
                      {zone.id !== "unassigned" && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          style={{ borderColor: zone.color, color: zone.color }}
                          onClick={() => navigate(`/zone/${zone.id}`)}
                        >
                          <ExternalLink className="w-3 h-3 mr-1" />
                          Open Zone
                        </Button>
                      )}
                      <button
                        onClick={() => toggleZone(zone.id)}
                        className="p-1"
                      >
                        {isExpanded ? (
                          <ChevronDown
                            className="w-5 h-5"
                            style={{ color: zone.color }}
                          />
                        ) : (
                          <ChevronRight
                            className="w-5 h-5"
                            style={{ color: zone.color }}
                          />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Community cards */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 pb-4 pt-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                          {zoneCommunities.map((comm, i) => (
                            <motion.button
                              key={comm.name}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: i * 0.03 }}
                              onClick={() => onSelectCommunity(comm.name)}
                              className="text-left p-3 rounded-lg border border-border hover:border-gray-300 hover:shadow-sm bg-white transition-all group"
                            >
                              <div className="flex items-center gap-2 mb-1.5">
                                <span
                                  className="w-2 h-2 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: zone.color }}
                                />
                                <span className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
                                  {comm.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-[11px] text-muted-foreground font-mono flex items-center gap-1">
                                  <Users className="w-3 h-3" />
                                  {comm.contactCount.toLocaleString()}
                                </span>
                                <span className="text-[11px] text-muted-foreground font-mono flex items-center gap-1">
                                  <Layers className="w-3 h-3" />
                                  {comm.propertyCount.toLocaleString()}
                                </span>
                              </div>
                            </motion.button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            }
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
