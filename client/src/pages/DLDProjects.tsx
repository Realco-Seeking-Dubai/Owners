import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Search, MapPin, Building2, Layers, ChevronDown, ChevronRight,
  Loader2, Hash, DollarSign, FolderOpen, X, BarChart3
} from "lucide-react";

function formatAED(val: number) {
  if (!val) return "—";
  if (val >= 1_000_000_000) return `AED ${(val / 1_000_000_000).toFixed(1)}B`;
  if (val >= 1_000_000) return `AED ${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `AED ${(val / 1_000).toFixed(0)}K`;
  return `AED ${val.toLocaleString()}`;
}

function formatNum(val: number) {
  return val.toLocaleString();
}

type MasterProject = {
  name: string;
  totalTxns: number;
  totalValue: number;
  projects: Array<{ name: string; txnCount: number; totalValue: number; avgValue: number }>;
};

type AreaData = {
  areaName: string;
  totalTxns: number;
  totalValue: number;
  masterProjects: MasterProject[];
  standaloneProjects: Array<{ name: string; txnCount: number; totalValue: number; avgValue: number }>;
  projectCount: number;
  masterProjectCount: number;
};

export default function DLDProjectsPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [expandedAreas, setExpandedAreas] = useState<Set<string>>(new Set());
  const [expandedMPs, setExpandedMPs] = useState<Set<string>>(new Set());

  // Debounce search
  const [timer, setTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const handleSearch = (val: string) => {
    setSearch(val);
    if (timer) clearTimeout(timer);
    const t = setTimeout(() => setDebouncedSearch(val), 500);
    setTimer(t);
  };

  const { data, isLoading } = trpc.transactions.dldAreasWithProjects.useQuery(
    { search: debouncedSearch || undefined },
    { staleTime: 5 * 60 * 1000 }
  );

  const areas = (data?.areas || []) as AreaData[];

  const toggleArea = (areaName: string) => {
    setExpandedAreas(prev => {
      const next = new Set(prev);
      if (next.has(areaName)) next.delete(areaName);
      else next.add(areaName);
      return next;
    });
  };

  const toggleMP = (key: string) => {
    setExpandedMPs(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => {
    const allAreas = new Set(areas.map(a => a.areaName));
    setExpandedAreas(allAreas);
    const allMPs = new Set<string>();
    areas.forEach(a => a.masterProjects.forEach(mp => allMPs.add(`${a.areaName}::${mp.name}`)));
    setExpandedMPs(allMPs);
  };

  const collapseAll = () => {
    setExpandedAreas(new Set());
    setExpandedMPs(new Set());
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">DLD Areas & Projects</h1>
        <p className="text-sm text-muted-foreground mt-1">
          All DLD registered area names with their project names organized under Master Projects
        </p>
      </div>

      {/* Search + Controls */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search areas, projects, master projects..."
            className="pl-9 h-10"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
          {search && (
            <button
              onClick={() => { setSearch(""); setDebouncedSearch(""); }}
              className="absolute right-3 top-1/2 -translate-y-1/2"
            >
              <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
            </button>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={expandAll} className="shrink-0 text-xs">
          Expand All
        </Button>
        <Button variant="outline" size="sm" onClick={collapseAll} className="shrink-0 text-xs">
          Collapse All
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-blue-500/10"><MapPin className="h-4 w-4 text-blue-500" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">DLD Areas</p>
                <p className="text-lg font-bold">{data?.totalAreas || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-purple-500/10"><Layers className="h-4 w-4 text-purple-500" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Master Projects</p>
                <p className="text-lg font-bold">{data?.totalMasterProjects || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-emerald-500/10"><Building2 className="h-4 w-4 text-emerald-500" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Projects</p>
                <p className="text-lg font-bold">{formatNum(data?.totalProjects || 0)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-amber-500/10"><BarChart3 className="h-4 w-4 text-amber-500" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total Transactions</p>
                <p className="text-lg font-bold">
                  {formatNum(areas.reduce((s, a) => s + a.totalTxns, 0))}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex justify-center py-16">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Loading DLD areas & projects from Databricks...</p>
          </div>
        </div>
      )}

      {/* Areas List */}
      {!isLoading && areas.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <MapPin className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p>No areas found matching your search.</p>
          </CardContent>
        </Card>
      )}

      {!isLoading && areas.length > 0 && (
        <div className="space-y-2">
          {areas.map((area) => {
            const isExpanded = expandedAreas.has(area.areaName);
            const hasMasterProjects = area.masterProjects.length > 0;
            const hasStandaloneProjects = area.standaloneProjects.length > 0;

            return (
              <Card key={area.areaName} className="overflow-hidden">
                {/* Area Header */}
                <button
                  onClick={() => toggleArea(area.areaName)}
                  className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-muted/30 transition-colors"
                >
                  {isExpanded
                    ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                    : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  }
                  <MapPin className="h-4 w-4 text-blue-500 shrink-0" />
                  <span className="font-semibold text-sm flex-1 min-w-0 truncate">{area.areaName}</span>
                  <div className="flex items-center gap-3 shrink-0">
                    {area.masterProjectCount > 0 && (
                      <Badge variant="outline" className="text-[10px] border-purple-500/30 text-purple-600 gap-1">
                        <Layers className="h-3 w-3" />
                        {area.masterProjectCount} master
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px] border-emerald-500/30 text-emerald-600 gap-1">
                      <Building2 className="h-3 w-3" />
                      {area.projectCount} projects
                    </Badge>
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <Hash className="h-3 w-3" />
                      {formatNum(area.totalTxns)} txns
                    </Badge>
                    <span className="text-xs text-muted-foreground font-medium w-24 text-right">
                      {formatAED(area.totalValue)}
                    </span>
                  </div>
                </button>

                {/* Expanded Content */}
                {isExpanded && (
                  <div className="border-t">
                    {/* Master Projects */}
                    {hasMasterProjects && (
                      <div className="px-4 py-2">
                        {area.masterProjects.map((mp) => {
                          const mpKey = `${area.areaName}::${mp.name}`;
                          const isMPExpanded = expandedMPs.has(mpKey);

                          return (
                            <div key={mp.name} className="mb-2 last:mb-0">
                              {/* Master Project Container */}
                              <button
                                onClick={() => toggleMP(mpKey)}
                                className="w-full text-left flex items-center gap-2.5 py-2 px-3 rounded-lg bg-purple-500/5 border border-purple-500/10 hover:bg-purple-500/10 transition-colors"
                              >
                                {isMPExpanded
                                  ? <ChevronDown className="h-3.5 w-3.5 text-purple-500 shrink-0" />
                                  : <ChevronRight className="h-3.5 w-3.5 text-purple-500 shrink-0" />
                                }
                                <Layers className="h-3.5 w-3.5 text-purple-500 shrink-0" />
                                <span className="text-sm font-medium text-purple-700 dark:text-purple-400 flex-1 min-w-0 truncate">
                                  {mp.name}
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <Badge variant="outline" className="text-[10px] border-purple-500/20 text-purple-600">
                                    {mp.projects.length} projects
                                  </Badge>
                                  <span className="text-xs text-muted-foreground">
                                    {formatNum(mp.totalTxns)} txns
                                  </span>
                                  <span className="text-xs font-medium text-purple-600 dark:text-purple-400 w-20 text-right">
                                    {formatAED(mp.totalValue)}
                                  </span>
                                </div>
                              </button>

                              {/* Projects inside Master Project */}
                              {isMPExpanded && mp.projects.length > 0 && (
                                <div className="ml-8 mt-1.5 space-y-0.5">
                                  {mp.projects.map((proj, idx) => (
                                    <div
                                      key={idx}
                                      className="flex items-center gap-2 py-1.5 px-3 rounded-md hover:bg-muted/40 transition-colors text-sm"
                                    >
                                      <Building2 className="h-3 w-3 text-emerald-500 shrink-0" />
                                      <span className="flex-1 min-w-0 truncate text-foreground/80">{proj.name}</span>
                                      <span className="text-xs text-muted-foreground shrink-0">{formatNum(proj.txnCount)} txns</span>
                                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0 w-20 text-right">
                                        {formatAED(proj.totalValue)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Standalone Projects (no master project) */}
                    {hasStandaloneProjects && (
                      <div className="px-4 py-2">
                        {hasMasterProjects && (
                          <div className="flex items-center gap-2 mb-2 mt-1">
                            <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                              Other Projects (No Master Project)
                            </span>
                          </div>
                        )}
                        <div className="space-y-0.5 ml-2">
                          {area.standaloneProjects.map((proj, idx) => (
                            <div
                              key={idx}
                              className="flex items-center gap-2 py-1.5 px-3 rounded-md hover:bg-muted/40 transition-colors text-sm"
                            >
                              <Building2 className="h-3 w-3 text-emerald-500 shrink-0" />
                              <span className="flex-1 min-w-0 truncate text-foreground/80">{proj.name}</span>
                              <span className="text-xs text-muted-foreground shrink-0">{formatNum(proj.txnCount)} txns</span>
                              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 shrink-0 w-20 text-right">
                                {formatAED(proj.totalValue)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Empty state */}
                    {!hasMasterProjects && !hasStandaloneProjects && (
                      <div className="px-4 py-4 text-center text-sm text-muted-foreground">
                        No named projects — area-level transactions only (land, villas, etc.)
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
