/*
 * Zone Assignment Wizard — Select communities and assign them to zones
 * Light colorful theme with drag-like card interactions
 */
import { useState, useMemo } from "react";
import {
  ZONES,
  UNASSIGNED_ZONE,
  type Zone,
  type ZoneAssignments,
} from "@/hooks/useZoneStore";
import type { Community } from "@/hooks/useContactsStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  Check,
  ArrowRight,
  Building2,
  Users,
  ChevronDown,
  ChevronRight,
  X,
  Sparkles,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

interface ZoneWizardProps {
  communities: Community[];
  assignments: ZoneAssignments;
  onAssign: (community: string, zoneId: string) => void;
  onUnassign: (community: string) => void;
  onBulkAssign: (communities: string[], zoneId: string) => void;
  getZoneForCommunity: (community: string) => Zone;
}

export default function ZoneWizard({
  communities,
  assignments,
  onAssign,
  onUnassign,
  onBulkAssign,
  getZoneForCommunity,
}: ZoneWizardProps) {
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedCommunities, setSelectedCommunities] = useState<Set<string>>(
    new Set()
  );
  const [expandedZone, setExpandedZone] = useState<string | null>(null);
  const [bulkZone, setBulkZone] = useState<string>("");

  const filteredCommunities = useMemo(() => {
    if (!searchFilter.trim()) return communities;
    const q = searchFilter.toLowerCase();
    return communities.filter(c => c.name.toLowerCase().includes(q));
  }, [communities, searchFilter]);

  const unassignedCommunities = useMemo(() => {
    return filteredCommunities.filter(c => !assignments[c.name]);
  }, [filteredCommunities, assignments]);

  const assignedByZone = useMemo(() => {
    const map: Record<string, Community[]> = {};
    ZONES.forEach(z => {
      map[z.id] = [];
    });
    filteredCommunities.forEach(c => {
      const zoneId = assignments[c.name];
      if (zoneId && map[zoneId]) {
        map[zoneId].push(c);
      }
    });
    return map;
  }, [filteredCommunities, assignments]);

  const toggleSelect = (name: string) => {
    setSelectedCommunities(prev => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const selectAll = (comms: Community[]) => {
    setSelectedCommunities(new Set(comms.map(c => c.name)));
  };

  const clearSelection = () => setSelectedCommunities(new Set());

  const handleBulkAssign = () => {
    if (!bulkZone || selectedCommunities.size === 0) return;
    onBulkAssign(Array.from(selectedCommunities), bulkZone);
    const zone = ZONES.find(z => z.id === bulkZone);
    toast.success(
      `Assigned ${selectedCommunities.size} communities to ${zone?.name || bulkZone}`
    );
    clearSelection();
    setBulkZone("");
  };

  const totalAssigned = Object.keys(assignments).length;
  const totalCommunities = communities.length;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-5 border-b border-border bg-white">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-primary" />
              Zone Assignment Wizard
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Assign your communities to the 5 Dubai zones for organized
              searching
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono text-xs">
              {totalAssigned}/{totalCommunities} assigned
            </Badge>
          </div>
        </div>

        {/* Zone summary chips */}
        <div className="flex flex-wrap gap-2 mb-4">
          {ZONES.map(zone => {
            const count = assignedByZone[zone.id]?.length || 0;
            return (
              <button
                key={zone.id}
                onClick={() =>
                  setExpandedZone(expandedZone === zone.id ? null : zone.id)
                }
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border"
                style={{
                  backgroundColor:
                    expandedZone === zone.id ? zone.bgLight : "white",
                  borderColor:
                    expandedZone === zone.id ? zone.color : "#E5E7EB",
                  color: zone.color,
                }}
              >
                <span>{zone.icon}</span>
                <span>{zone.name}</span>
                <span className="font-mono opacity-70">{count}</span>
              </button>
            );
          })}
          <button
            onClick={() =>
              setExpandedZone(
                expandedZone === "unassigned" ? null : "unassigned"
              )
            }
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
              expandedZone === "unassigned"
                ? "bg-gray-100 border-gray-400 text-gray-700"
                : "bg-white border-gray-200 text-gray-500"
            }`}
          >
            <span>📌</span>
            <span>Unassigned</span>
            <span className="font-mono opacity-70">
              {unassignedCommunities.length}
            </span>
          </button>
        </div>

        {/* Search and bulk actions */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchFilter}
              onChange={e => setSearchFilter(e.target.value)}
              placeholder="Search communities..."
              className="pl-10 h-9 text-sm"
            />
          </div>
          {selectedCommunities.size > 0 && (
            <div className="flex items-center gap-2 px-3 py-1 bg-primary/5 border border-primary/20 rounded-lg">
              <span className="text-xs font-medium text-primary">
                {selectedCommunities.size} selected
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-primary" />
              <Select value={bulkZone} onValueChange={setBulkZone}>
                <SelectTrigger className="h-7 w-36 text-xs border-primary/30">
                  <SelectValue placeholder="Assign to zone..." />
                </SelectTrigger>
                <SelectContent>
                  {ZONES.map(z => (
                    <SelectItem key={z.id} value={z.id}>
                      <span className="flex items-center gap-1.5">
                        <span>{z.icon}</span> {z.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                className="h-7 text-xs"
                onClick={handleBulkAssign}
                disabled={!bulkZone}
              >
                <Check className="w-3 h-3 mr-1" /> Apply
              </Button>
              <button
                onClick={clearSelection}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="p-5 space-y-4">
          {/* Unassigned section */}
          {(expandedZone === null || expandedZone === "unassigned") &&
            unassignedCommunities.length > 0 && (
              <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
                <div
                  onClick={() =>
                    setExpandedZone(
                      expandedZone === "unassigned" ? null : "unassigned"
                    )
                  }
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors cursor-pointer"
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === "Enter" || e.key === " ")
                      setExpandedZone(
                        expandedZone === "unassigned" ? null : "unassigned"
                      );
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">📌</span>
                    <span className="font-semibold text-sm text-gray-700">
                      Unassigned Communities
                    </span>
                    <Badge variant="secondary" className="text-xs font-mono">
                      {unassignedCommunities.length}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-[11px] text-muted-foreground"
                      onClick={e => {
                        e.stopPropagation();
                        selectAll(unassignedCommunities);
                      }}
                    >
                      Select all
                    </Button>
                    {expandedZone === "unassigned" ? (
                      <ChevronDown className="w-4 h-4 text-gray-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    )}
                  </div>
                </div>
                <AnimatePresence>
                  {(expandedZone === null || expandedZone === "unassigned") && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: "auto" }}
                      exit={{ height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {unassignedCommunities.map(comm => (
                          <CommunityCard
                            key={comm.name}
                            community={comm}
                            zone={UNASSIGNED_ZONE}
                            isSelected={selectedCommunities.has(comm.name)}
                            onToggleSelect={() => toggleSelect(comm.name)}
                            onAssign={zoneId => {
                              onAssign(comm.name, zoneId);
                              toast.success(
                                `${comm.name} → ${ZONES.find(z => z.id === zoneId)?.name}`
                              );
                            }}
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

          {/* Zone sections */}
          {ZONES.map(zone => {
            const zoneCommunities = assignedByZone[zone.id] || [];
            if (expandedZone !== null && expandedZone !== zone.id) return null;
            if (zoneCommunities.length === 0 && expandedZone !== zone.id)
              return null;

            return (
              <div
                key={zone.id}
                className="border rounded-xl overflow-hidden bg-white"
                style={{ borderColor: `${zone.color}30` }}
              >
                <button
                  onClick={() =>
                    setExpandedZone(expandedZone === zone.id ? null : zone.id)
                  }
                  className="w-full flex items-center justify-between px-4 py-3 transition-colors"
                  style={{ backgroundColor: `${zone.bgLight}80` }}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-base">{zone.icon}</span>
                    <span
                      className="font-semibold text-sm"
                      style={{ color: zone.color }}
                    >
                      {zone.name}
                    </span>
                    <Badge
                      variant="secondary"
                      className="text-xs font-mono"
                      style={{
                        backgroundColor: zone.bgLight,
                        color: zone.color,
                      }}
                    >
                      {zoneCommunities.length}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground font-mono">
                      {zoneCommunities
                        .reduce((s, c) => s + c.contactCount, 0)
                        .toLocaleString()}{" "}
                      contacts
                    </span>
                    {expandedZone === zone.id ? (
                      <ChevronDown
                        className="w-4 h-4"
                        style={{ color: zone.color }}
                      />
                    ) : (
                      <ChevronRight
                        className="w-4 h-4"
                        style={{ color: zone.color }}
                      />
                    )}
                  </div>
                </button>
                {(expandedZone === null || expandedZone === zone.id) &&
                  zoneCommunities.length > 0 && (
                    <div className="px-4 pb-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2">
                      {zoneCommunities.map(comm => (
                        <CommunityCard
                          key={comm.name}
                          community={comm}
                          zone={zone}
                          isSelected={selectedCommunities.has(comm.name)}
                          onToggleSelect={() => toggleSelect(comm.name)}
                          onAssign={zoneId => {
                            onAssign(comm.name, zoneId);
                            toast.success(
                              `${comm.name} → ${ZONES.find(z => z.id === zoneId)?.name}`
                            );
                          }}
                          onUnassign={() => {
                            onUnassign(comm.name);
                            toast.info(`${comm.name} unassigned`);
                          }}
                        />
                      ))}
                    </div>
                  )}
                {zoneCommunities.length === 0 && expandedZone === zone.id && (
                  <div className="px-4 pb-4 pt-2 text-center text-sm text-muted-foreground">
                    No communities assigned to this zone yet. Select communities
                    above and assign them here.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}

function CommunityCard({
  community,
  zone,
  isSelected,
  onToggleSelect,
  onAssign,
  onUnassign,
}: {
  community: Community;
  zone: Zone;
  isSelected: boolean;
  onToggleSelect: () => void;
  onAssign: (zoneId: string) => void;
  onUnassign?: () => void;
}) {
  const [showAssign, setShowAssign] = useState(false);

  return (
    <motion.div
      layout
      className={`relative p-3 rounded-lg border transition-all ${
        isSelected
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-border hover:border-gray-300 bg-white hover:shadow-sm"
      }`}
    >
      <div className="flex items-start gap-2">
        <button
          onClick={onToggleSelect}
          className={`mt-0.5 w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center transition-colors ${
            isSelected
              ? "bg-primary border-primary text-white"
              : "border-gray-300 hover:border-primary"
          }`}
        >
          {isSelected && <Check className="w-3 h-3" />}
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
            <span className="text-sm font-medium text-foreground truncate">
              {community.name}
            </span>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Users className="w-3 h-3" />
              {community.contactCount.toLocaleString()}
            </span>
            {zone.id !== "unassigned" && (
              <span
                className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                style={{ backgroundColor: zone.bgLight, color: zone.color }}
              >
                {zone.icon} {zone.name}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {zone.id !== "unassigned" && onUnassign && (
            <button
              onClick={onUnassign}
              className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
              title="Unassign"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="relative">
            <button
              onClick={() => setShowAssign(!showAssign)}
              className="p-1 rounded text-gray-400 hover:text-primary hover:bg-primary/10 transition-colors"
              title="Assign to zone"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            {showAssign && (
              <div className="absolute right-0 top-full mt-1 z-20 bg-white border border-border rounded-lg shadow-lg p-1 min-w-[140px]">
                {ZONES.map(z => (
                  <button
                    key={z.id}
                    onClick={() => {
                      onAssign(z.id);
                      setShowAssign(false);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs hover:bg-gray-50 transition-colors"
                  >
                    <span>{z.icon}</span>
                    <span style={{ color: z.color }}>{z.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
