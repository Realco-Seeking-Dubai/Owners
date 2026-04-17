import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Users, DollarSign, TrendingUp, Handshake, Search, ArrowUpDown,
  Loader2, ChevronDown, ChevronUp, Building2, Award, BarChart3,
  Merge, AlertTriangle, CheckCircle2, History, Shield, ArrowRight,
  XCircle, Clock, UserCog, ExternalLink, Pencil
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";
import { toast } from "sonner";

const CHART_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4", "#ec4899", "#f97316", "#14b8a6", "#a855f7"];

const STATUS_COLORS: Record<string, string> = {
  "Account closed": "bg-emerald-500/20 text-emerald-400",
  "MOU / Transfer Stage": "bg-blue-500/20 text-blue-400",
  "Introduction": "bg-amber-500/20 text-amber-400",
  "Company Recv.": "bg-purple-500/20 text-purple-400",
};

const CONFIDENCE_COLORS: Record<string, string> = {
  high: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  medium: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  low: "bg-red-500/20 text-red-400 border-red-500/30",
};

// Role display config
const ROLE_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
  agent: { label: "Agent", color: "bg-blue-500/15 text-blue-400 border-blue-500/30", icon: "🏠" },
  listing_admin: { label: "Listing Admin", color: "bg-purple-500/15 text-purple-400 border-purple-500/30", icon: "📋" },
  admin: { label: "Admin", color: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30", icon: "⚙️" },
  collaborator: { label: "Collaborator", color: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30", icon: "🤝" },
  external_payee: { label: "External Payee", color: "bg-orange-500/15 text-orange-400 border-orange-500/30", icon: "💰" },
  client: { label: "Client", color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30", icon: "👤" },
};

const CATEGORY_CONFIG: Record<string, { label: string; color: string }> = {
  internal: { label: "Internal", color: "text-blue-400" },
  external: { label: "External", color: "text-orange-400" },
};

function formatAED(val: number | null | undefined) {
  if (!val) return "—";
  return `AED ${Number(val).toLocaleString()}`;
}

function formatShort(val: number) {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(0)}K`;
  return val.toString();
}

function getConfidenceLevel(score: number): string {
  if (score >= 85) return "high";
  if (score >= 70) return "medium";
  return "low";
}

type SortCol = "totalEarnings" | "totalDeals" | "totalSalesVolume" | "avgDealSize" | "paidAmount" | "unpaidAmount" | "pendingAmount";

export default function AgentsPage() {
  const [search, setSearch] = useState("");
  const [includeCompany, setIncludeCompany] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<"all" | "internal" | "external">("all");
  const [sortBy, setSortBy] = useState<SortCol>("totalEarnings");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("agents");
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);

  const agentsList = trpc.agents.listWithPayments.useQuery({ search: search || undefined, includeCompany });
  const agentDeals = trpc.agents.deals.useQuery(
    { agentName: selectedAgent! },
    { enabled: !!selectedAgent }
  );
  const agentMonthly = trpc.agents.monthlyBreakdown.useQuery(
    { agentName: selectedAgent! },
    { enabled: !!selectedAgent }
  );
  const duplicates = trpc.agents.duplicates.useQuery(undefined, { enabled: activeTab === "merge" });
  const mergeHistory = trpc.agents.mergeHistory.useQuery(undefined, { enabled: activeTab === "merge" });
  const utils = trpc.useUtils();

  const mergeMutation = trpc.agents.merge.useMutation({
    onSuccess: (result) => {
      toast.success(`Merged successfully! ${result.dealsMoved} deals consolidated, ${result.agentsRemoved} duplicate(s) removed.`);
      utils.agents.listWithPayments.invalidate();
      utils.agents.list.invalidate();
      utils.agents.duplicates.invalidate();
      utils.agents.mergeHistory.invalidate();
    },
    onError: (err) => toast.error(`Merge failed: ${err.message}`),
  });

  const updateRoleMutation = trpc.agents.updateRole.useMutation({
    onSuccess: () => {
      toast.success("Role updated successfully");
      utils.agents.listWithPayments.invalidate();
      setEditingRoleId(null);
    },
    onError: (err) => toast.error(`Failed to update role: ${err.message}`),
  });

  const sortedAgents = useMemo(() => {
    if (!agentsList.data) return [];
    let list = [...(agentsList.data as any[])];
    if (categoryFilter !== "all") {
      list = list.filter(a => a.agentCategory === categoryFilter);
    }
    list.sort((a, b) => {
      const aVal = Number(a[sortBy]) || 0;
      const bVal = Number(b[sortBy]) || 0;
      return sortDir === "desc" ? bVal - aVal : aVal - bVal;
    });
    return list;
  }, [agentsList.data, sortBy, sortDir, categoryFilter]);

  const topByEarnings = useMemo(() => {
    return sortedAgents.filter(a => !a.isCompany).slice(0, 10).map(a => ({
      name: a.name,
      earnings: Number(a.totalEarnings),
      paid: Number(a.paidAmount || 0),
      unpaid: Number(a.unpaidAmount || 0),
    }));
  }, [sortedAgents]);

  const topByVolume = useMemo(() => {
    return sortedAgents.filter(a => !a.isCompany).slice(0, 10).map(a => ({
      name: a.name,
      value: Number(a.totalSalesVolume),
    }));
  }, [sortedAgents]);

  const nonCompany = sortedAgents.filter(a => !a.isCompany);
  const totalAgents = nonCompany.length;
  const totalEarnings = nonCompany.reduce((s, a) => s + Number(a.totalEarnings), 0);
  const totalPaid = nonCompany.reduce((s, a) => s + Number(a.paidAmount || 0), 0);
  const totalUnpaid = nonCompany.reduce((s, a) => s + Number(a.unpaidAmount || 0), 0);
  const totalPending = nonCompany.reduce((s, a) => s + Number(a.pendingAmount || 0), 0);
  const totalVolume = nonCompany.reduce((s, a) => s + Number(a.totalSalesVolume), 0);
  const totalDeals = nonCompany.reduce((s, a) => s + Number(a.totalDeals), 0);
  const internalCount = nonCompany.filter(a => a.agentCategory === "internal").length;
  const externalCount = nonCompany.filter(a => a.agentCategory === "external").length;

  const toggleSort = (col: SortCol) => {
    if (sortBy === col) setSortDir(d => d === "desc" ? "asc" : "desc");
    else { setSortBy(col); setSortDir("desc"); }
  };

  const SortIcon = ({ col }: { col: SortCol }) => {
    if (sortBy !== col) return <ArrowUpDown className="h-3 w-3 opacity-30" />;
    return sortDir === "desc" ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />;
  };

  const monthlyData = useMemo(() => {
    if (!agentMonthly.data) return [];
    return (agentMonthly.data as any[]).map(r => ({
      label: `${(r.month || "").slice(0, 3)} ${r.year}`,
      deals: Number(r.dealCount),
      earnings: Number(r.earnings),
      volume: Number(r.salesVolume),
    })).reverse();
  }, [agentMonthly.data]);

  const handleMerge = (primaryId: number, mergeIds: number[], primaryName: string, mergeNames: string[]) => {
    if (!confirm(`Merge ${mergeNames.join(", ")} into "${primaryName}"? This will consolidate all deal records under "${primaryName}".`)) return;
    mergeMutation.mutate({ primaryAgentId: primaryId, mergeAgentIds: mergeIds });
  };

  const handleRoleChange = (agentId: number, newRole: string) => {
    updateRoleMutation.mutate({
      agentId,
      agentRole: newRole as any,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Users & Agents</h1>
        <p className="text-muted-foreground text-sm">Performance metrics with payment tracking — Internal team & external network contacts</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-blue-500/10"><Users className="h-4 w-4 text-blue-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total</p>
                <p className="text-lg font-bold">{totalAgents}</p>
                <p className="text-[10px] text-muted-foreground">{internalCount} int · {externalCount} ext</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/10"><Handshake className="h-4 w-4 text-amber-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Deals</p>
                <p className="text-lg font-bold">{totalDeals.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-purple-500/10"><TrendingUp className="h-4 w-4 text-purple-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Volume</p>
                <p className="text-lg font-bold">{formatShort(totalVolume)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/10"><DollarSign className="h-4 w-4 text-emerald-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Earnings</p>
                <p className="text-lg font-bold">{formatShort(totalEarnings)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-500/20">
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-emerald-500/10"><CheckCircle2 className="h-4 w-4 text-emerald-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Paid</p>
                <p className="text-lg font-bold text-emerald-400">{formatShort(totalPaid)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-500/20">
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-red-500/10"><XCircle className="h-4 w-4 text-red-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Unpaid</p>
                <p className="text-lg font-bold text-red-400">{formatShort(totalUnpaid)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/10"><Clock className="h-4 w-4 text-amber-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Pending</p>
                <p className="text-lg font-bold text-amber-400">{formatShort(totalPending)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-indigo-500/10"><UserCog className="h-4 w-4 text-indigo-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Avg Deal</p>
                <p className="text-lg font-bold">{totalDeals > 0 ? formatShort(Math.round(totalVolume / totalDeals)) : "—"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="agents" className="gap-1.5"><Users className="h-4 w-4" /> Agent List</TabsTrigger>
          <TabsTrigger value="merge" className="gap-1.5">
            <Merge className="h-4 w-4" /> Merge Duplicates
            {duplicates.data && (duplicates.data as any[]).length > 0 && (
              <Badge variant="destructive" className="ml-1 text-xs px-1.5 py-0">{(duplicates.data as any[]).length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ═══ AGENTS TAB ═══ */}
        <TabsContent value="agents" className="space-y-4 mt-4">
          {/* Charts */}
          {topByEarnings.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Top 10 — Paid vs Unpaid</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={topByEarnings} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => formatShort(v)} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={100} />
                      <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} formatter={(v: number) => formatAED(v)} />
                      <Bar dataKey="paid" stackId="a" fill="#10b981" name="Paid" />
                      <Bar dataKey="unpaid" stackId="a" fill="#ef4444" name="Unpaid" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex items-center justify-center gap-4 mt-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-500 inline-block" /> Paid</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-500 inline-block" /> Unpaid</span>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Sales Volume Distribution</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={topByVolume} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                        {topByVolume.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} formatter={(v: number) => formatAED(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Filters */}
          <div className="flex gap-3 items-center flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search agents..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {/* Category filter pills */}
            <div className="flex items-center gap-1 bg-muted/30 rounded-lg p-0.5">
              {(["all", "internal", "external"] as const).map(cat => (
                <Button
                  key={cat}
                  variant={categoryFilter === cat ? "default" : "ghost"}
                  size="sm"
                  className={`text-xs h-7 px-3 ${categoryFilter === cat ? "" : "text-muted-foreground"}`}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {cat === "all" ? "All" : cat === "internal" ? `Internal (${(agentsList.data as any[] || []).filter((a: any) => a.agentCategory === "internal" && !a.isCompany).length})` : `External (${(agentsList.data as any[] || []).filter((a: any) => a.agentCategory === "external" && !a.isCompany).length})`}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Switch id="company" checked={includeCompany} onCheckedChange={setIncludeCompany} />
              <Label htmlFor="company" className="text-sm">Include Company</Label>
            </div>
          </div>

          {/* Agents Table */}
          <Card>
            <ScrollArea className="h-[550px]">
              <div className="p-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-2 font-medium w-8">#</th>
                      <th className="pb-2 font-medium">Name</th>
                      <th className="pb-2 font-medium text-center">Role</th>
                      <th className="pb-2 font-medium text-center cursor-pointer select-none" onClick={() => toggleSort("totalDeals")}>
                        <span className="inline-flex items-center gap-1">Deals <SortIcon col="totalDeals" /></span>
                      </th>
                      <th className="pb-2 font-medium text-right cursor-pointer select-none" onClick={() => toggleSort("totalEarnings")}>
                        <span className="inline-flex items-center gap-1">Earnings <SortIcon col="totalEarnings" /></span>
                      </th>
                      <th className="pb-2 font-medium text-right cursor-pointer select-none" onClick={() => toggleSort("paidAmount")}>
                        <span className="inline-flex items-center gap-1 text-emerald-400">Paid <SortIcon col="paidAmount" /></span>
                      </th>
                      <th className="pb-2 font-medium text-right cursor-pointer select-none" onClick={() => toggleSort("unpaidAmount")}>
                        <span className="inline-flex items-center gap-1 text-red-400">Unpaid <SortIcon col="unpaidAmount" /></span>
                      </th>
                      <th className="pb-2 font-medium text-right cursor-pointer select-none" onClick={() => toggleSort("pendingAmount")}>
                        <span className="inline-flex items-center gap-1 text-amber-400">Pending <SortIcon col="pendingAmount" /></span>
                      </th>
                      <th className="pb-2 font-medium text-center w-10"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentsList.isLoading && (
                      <tr><td colSpan={9} className="text-center py-10"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></td></tr>
                    )}
                    {sortedAgents.map((agent: any, i: number) => {
                      const paid = Number(agent.paidAmount || 0);
                      const unpaid = Number(agent.unpaidAmount || 0);
                      const pending = Number(agent.pendingAmount || 0);
                      const earnings = Number(agent.totalEarnings || 0);
                      const paidPct = earnings > 0 ? Math.round((paid / earnings) * 100) : 0;
                      const roleInfo = ROLE_CONFIG[agent.agentRole || "agent"] || ROLE_CONFIG.agent;
                      const catInfo = CATEGORY_CONFIG[agent.agentCategory || "internal"] || CATEGORY_CONFIG.internal;

                      return (
                        <tr key={agent.id} className="border-b border-border/30 hover:bg-muted/30 group">
                          <td className="py-2.5 text-muted-foreground">{i + 1}</td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-2">
                              {i < 3 && !agent.isCompany && categoryFilter !== "external" && (
                                <Award className={`h-4 w-4 ${i === 0 ? "text-amber-400" : i === 1 ? "text-gray-400" : "text-orange-400"}`} />
                              )}
                              <span className="font-medium">{agent.name}</span>
                              {agent.isCompany && <Badge variant="outline" className="text-xs"><Building2 className="h-3 w-3 mr-1" />Company</Badge>}
                              <span className={`text-[10px] font-medium ${catInfo.color}`}>{catInfo.label}</span>
                            </div>
                            {earnings > 0 && (
                              <div className="mt-1 h-1.5 w-full max-w-[120px] rounded-full bg-muted/50 overflow-hidden">
                                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${paidPct}%` }} />
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 text-center">
                            {editingRoleId === agent.id ? (
                              <Select
                                defaultValue={agent.agentRole || "agent"}
                                onValueChange={(val) => handleRoleChange(agent.id, val)}
                              >
                                <SelectTrigger className="h-7 text-xs w-[140px] mx-auto">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="agent">🏠 Agent</SelectItem>
                                  <SelectItem value="listing_admin">📋 Listing Admin</SelectItem>
                                  <SelectItem value="admin">⚙️ Admin</SelectItem>
                                  <SelectItem value="collaborator">🤝 Collaborator</SelectItem>
                                  <SelectItem value="external_payee">💰 External Payee</SelectItem>
                                  <SelectItem value="client">👤 Client</SelectItem>
                                </SelectContent>
                              </Select>
                            ) : (
                              <div className="flex items-center justify-center gap-1">
                                <Badge variant="outline" className={`text-xs ${roleInfo.color} cursor-pointer`} onClick={() => setEditingRoleId(agent.id)}>
                                  {roleInfo.icon} {roleInfo.label}
                                </Badge>
                                <Pencil
                                  className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-60 cursor-pointer hover:opacity-100 transition-opacity"
                                  onClick={() => setEditingRoleId(agent.id)}
                                />
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 text-center font-medium">{Number(agent.totalDeals).toLocaleString()}</td>
                          <td className="py-2.5 text-right font-semibold">{formatAED(earnings)}</td>
                          <td className="py-2.5 text-right">
                            <span className="text-emerald-400 font-medium">{formatAED(paid)}</span>
                            {paid > 0 && <span className="text-[10px] text-emerald-400/60 ml-1">({agent.paidCount || 0})</span>}
                          </td>
                          <td className="py-2.5 text-right">
                            <span className="text-red-400 font-medium">{unpaid > 0 ? formatAED(unpaid) : "—"}</span>
                            {unpaid > 0 && <span className="text-[10px] text-red-400/60 ml-1">({agent.unpaidCount || 0})</span>}
                          </td>
                          <td className="py-2.5 text-right">
                            <span className="text-amber-400">{pending > 0 ? formatAED(pending) : "—"}</span>
                          </td>
                          <td className="py-2.5 text-center">
                            <Button variant="ghost" size="sm" className="opacity-50 group-hover:opacity-100" onClick={() => setSelectedAgent(agent.name)}>
                              <BarChart3 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                    {sortedAgents.length === 0 && !agentsList.isLoading && (
                      <tr><td colSpan={9} className="text-center py-10 text-muted-foreground">
                        <Users className="h-10 w-10 mx-auto mb-2 opacity-30" />
                        <p>No agents found. Import Rooks data from the Deals page first.</p>
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </ScrollArea>
          </Card>
        </TabsContent>

        {/* ═══ MERGE DUPLICATES TAB ═══ */}
        <TabsContent value="merge" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Merge className="h-5 w-5 text-amber-400" />
                Duplicate Agent Detection
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Fuzzy name matching detects duplicate agents. Review each group and click "Merge" to consolidate deal records.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {duplicates.isLoading && (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin mr-2" />
                  <span className="text-muted-foreground">Scanning for duplicates...</span>
                </div>
              )}
              {duplicates.data && (duplicates.data as any[]).length === 0 && (
                <div className="text-center py-10">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-emerald-400 opacity-50" />
                  <p className="text-lg font-medium">No Duplicates Found</p>
                  <p className="text-sm text-muted-foreground mt-1">All agent records appear to be unique.</p>
                </div>
              )}
              {(duplicates.data as any[])?.map((group: any, gi: number) => {
                const primary = group.primaryAgent;
                const dupes = group.duplicates as any[];
                const allMergeIds = dupes.map((d: any) => d.agent.id);
                const allMergeNames = dupes.map((d: any) => d.agent.name);
                return (
                  <Card key={gi} className="border-amber-500/20">
                    <CardContent className="pt-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <AlertTriangle className="h-4 w-4 text-amber-400" />
                            <span className="font-semibold text-sm">Duplicate Group #{gi + 1}</span>
                            <Badge variant="outline" className="text-xs">{1 + dupes.length} records → 1 merged</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Combined: <span className="text-foreground font-medium">{group.combinedDeals} deals</span> · 
                            <span className="text-emerald-400 font-medium ml-1">{formatAED(group.combinedEarnings)}</span>
                          </p>
                        </div>
                        <Button size="sm" variant="default" className="bg-amber-600 hover:bg-amber-700 text-white"
                          disabled={mergeMutation.isPending}
                          onClick={() => handleMerge(primary.id, allMergeIds, primary.name, allMergeNames)}>
                          {mergeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Merge className="h-4 w-4 mr-1" />}
                          Merge All
                        </Button>
                      </div>
                      <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                        <div className="flex items-center gap-2 mb-1">
                          <Shield className="h-4 w-4 text-emerald-400" />
                          <span className="text-xs font-medium text-emerald-400 uppercase tracking-wide">Primary (Keep)</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-lg">{primary.name}</span>
                          <div className="text-right text-sm">
                            <span className="text-muted-foreground">{primary.totalDeals} deals</span>
                            <span className="mx-2 text-muted-foreground">·</span>
                            <span className="text-emerald-400 font-medium">{formatAED(primary.totalEarnings)}</span>
                          </div>
                        </div>
                      </div>
                      {dupes.map((dup: any, di: number) => {
                        const conf = getConfidenceLevel(dup.confidence);
                        return (
                          <div key={di} className="p-3 rounded-lg bg-red-500/5 border border-red-500/15">
                            <div className="flex items-center gap-2 mb-1">
                              <ArrowRight className="h-3 w-3 text-muted-foreground" />
                              <span className="text-xs text-muted-foreground">Will merge into "{primary.name}"</span>
                              <Badge variant="outline" className={`text-xs ${CONFIDENCE_COLORS[conf]}`}>{dup.confidence}% match</Badge>
                            </div>
                            <div className="flex items-center justify-between">
                              <div>
                                <span className="font-medium">{dup.agent.name}</span>
                                <span className="text-xs text-muted-foreground ml-2">— {dup.reason}</span>
                              </div>
                              <div className="text-right text-sm">
                                <span className="text-muted-foreground">{dup.agent.totalDeals} deals</span>
                                <span className="mx-2 text-muted-foreground">·</span>
                                <span className="text-emerald-400">{formatAED(dup.agent.totalEarnings)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })}
            </CardContent>
          </Card>

          {/* Merge History */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <History className="h-5 w-5 text-blue-400" /> Merge History
              </CardTitle>
            </CardHeader>
            <CardContent>
              {mergeHistory.isLoading && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>}
              {mergeHistory.data && (mergeHistory.data as any[]).length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">No merges performed yet.</p>
              )}
              {(mergeHistory.data as any[])?.length > 0 && (
                <div className="space-y-2">
                  {(mergeHistory.data as any[]).map((m: any, i: number) => (
                    <div key={i} className="flex items-center gap-3 p-2.5 rounded border border-border/30 text-sm">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      <div className="flex-1">
                        <span className="text-muted-foreground">Merged</span>{" "}
                        <span className="font-medium text-red-400">{m.mergedAgentName}</span>{" "}
                        <ArrowRight className="h-3 w-3 inline text-muted-foreground mx-1" />{" "}
                        <span className="font-medium text-emerald-400">{m.primaryAgentName}</span>
                      </div>
                      <Badge variant="outline" className="text-xs">{m.dealsMoved} deals moved</Badge>
                      <span className="text-xs text-muted-foreground">{m.mergedAt ? new Date(m.mergedAt).toLocaleDateString() : ""}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Agent Detail Dialog */}
      <Dialog open={!!selectedAgent} onOpenChange={(open) => !open && setSelectedAgent(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              {selectedAgent} — Performance Breakdown
            </DialogTitle>
          </DialogHeader>

          {/* Agent Payment Summary */}
          {selectedAgent && (() => {
            const agent = (agentsList.data as any[] || []).find((a: any) => a.name === selectedAgent);
            if (!agent) return null;
            const paid = Number(agent.paidAmount || 0);
            const unpaid = Number(agent.unpaidAmount || 0);
            const pending = Number(agent.pendingAmount || 0);
            const earnings = Number(agent.totalEarnings || 0);
            const roleInfo = ROLE_CONFIG[agent.agentRole || "agent"] || ROLE_CONFIG.agent;
            return (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline" className={roleInfo.color}>{roleInfo.icon} {roleInfo.label}</Badge>
                  <Badge variant="outline" className={CATEGORY_CONFIG[agent.agentCategory || "internal"]?.color}>
                    {agent.agentCategory === "external" ? <ExternalLink className="h-3 w-3 mr-1" /> : <Shield className="h-3 w-3 mr-1" />}
                    {agent.agentCategory === "external" ? "External Network" : "Internal Team"}
                  </Badge>
                </div>
                <div className="grid grid-cols-4 gap-3">
                  <Card>
                    <CardContent className="pt-3 pb-2">
                      <p className="text-[10px] text-muted-foreground uppercase">Total Earnings</p>
                      <p className="text-lg font-bold">{formatAED(earnings)}</p>
                    </CardContent>
                  </Card>
                  <Card className="border-emerald-500/20">
                    <CardContent className="pt-3 pb-2">
                      <p className="text-[10px] text-emerald-400 uppercase">Paid</p>
                      <p className="text-lg font-bold text-emerald-400">{formatAED(paid)}</p>
                      <p className="text-[10px] text-muted-foreground">{agent.paidCount || 0} deals</p>
                    </CardContent>
                  </Card>
                  <Card className="border-red-500/20">
                    <CardContent className="pt-3 pb-2">
                      <p className="text-[10px] text-red-400 uppercase">Unpaid</p>
                      <p className="text-lg font-bold text-red-400">{unpaid > 0 ? formatAED(unpaid) : "—"}</p>
                      <p className="text-[10px] text-muted-foreground">{agent.unpaidCount || 0} deals</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-3 pb-2">
                      <p className="text-[10px] text-amber-400 uppercase">Pending</p>
                      <p className="text-lg font-bold text-amber-400">{pending > 0 ? formatAED(pending) : "—"}</p>
                    </CardContent>
                  </Card>
                </div>
              </>
            );
          })()}

          {/* Monthly Chart */}
          {monthlyData.length > 0 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm">Monthly Earnings</CardTitle></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} angle={-45} textAnchor="end" height={60} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => formatShort(v)} />
                    <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} formatter={(v: number) => formatAED(v)} />
                    <Bar dataKey="earnings" fill="#10b981" name="Earnings" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Deal History */}
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Deal History ({(agentDeals.data as any[])?.length || 0} deals)</CardTitle></CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px]">
                <div className="space-y-2">
                  {agentDeals.isLoading && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>}
                  {(agentDeals.data as any[])?.map((deal: any, i: number) => (
                    <div key={i} className="p-2.5 rounded border border-border/50 text-sm">
                      <div className="flex justify-between items-start">
                        <div>
                          <span className="font-medium">{deal.dealName}</span>
                          {deal.dealStatus && (
                            <Badge variant="outline" className={`ml-2 text-xs ${STATUS_COLORS[deal.dealStatus] || ""}`}>{deal.dealStatus}</Badge>
                          )}
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {deal.propertyCode && <span>{deal.propertyCode} · </span>}
                            {deal.transactionMonth} {deal.transactionYear}
                            {deal.role && <span> · Role: {deal.role}</span>}
                          </div>
                        </div>
                        <div className="text-right">
                          {deal.sellingPrice && <p className="text-xs text-muted-foreground">Sale: {formatAED(Number(deal.sellingPrice))}</p>}
                          {deal.commissionAmount && <p className="font-medium text-emerald-400">{formatAED(Number(deal.commissionAmount))}</p>}
                          {deal.paymentStatus && (
                            <Badge variant="outline" className={`text-xs mt-0.5 ${deal.paymentStatus === "Paid" ? "text-emerald-400 border-emerald-500/30" : deal.paymentStatus === "Not Paid" ? "text-red-400 border-red-500/30" : "text-amber-400 border-amber-500/30"}`}>
                              {deal.paymentStatus}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </DialogContent>
      </Dialog>
    </div>
  );
}
