import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Handshake, DollarSign, TrendingUp, Building2, Search,
  Upload, Users, FileText, Loader2, ChevronLeft, ChevronRight,
  Calendar, CheckCircle2, XCircle, Clock, BarChart3, MapPin,
  Layers, ArrowRight, ChevronDown, X
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";

const STATUS_COLORS: Record<string, string> = {
  "Account closed": "bg-emerald-500/20 text-emerald-400",
  "MOU / Transfer Stage": "bg-blue-500/20 text-blue-400",
  "Introduction": "bg-amber-500/20 text-amber-400",
  "Company Recv.": "bg-purple-500/20 text-purple-400",
  "Company Pending Commission": "bg-orange-500/20 text-orange-400",
  "Deal Closed": "bg-emerald-500/20 text-emerald-400",
  "Developer Pending Commission": "bg-cyan-500/20 text-cyan-400",
  "Overdue": "bg-red-500/20 text-red-400",
  "Invoice Sent": "bg-indigo-500/20 text-indigo-400",
  "Pending documentation": "bg-yellow-500/20 text-yellow-400",
};

const CHART_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#8b5cf6", "#ef4444", "#06b6d4", "#ec4899", "#f97316", "#14b8a6", "#a855f7"];

const MONTHS_ORDER = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const MONTH_SHORT: Record<string, string> = {
  January: "Jan", February: "Feb", March: "Mar", April: "Apr",
  May: "May", June: "Jun", July: "Jul", August: "Aug",
  September: "Sep", October: "Oct", November: "Nov", December: "Dec"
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

export default function DealsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedYear, setSelectedYear] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [clientSearch, setClientSearch] = useState("");
  const [clientPage, setClientPage] = useState(0);
  const [tab, setTab] = useState("overview");
  const [drillDialog, setDrillDialog] = useState<{ type: string; label: string } | null>(null);

  // Data queries
  const yearsMonths = trpc.deals.availableYearsMonths.useQuery();
  const filteredStats = trpc.deals.filteredStats.useQuery({
    year: selectedYear || undefined,
    month: selectedMonth || undefined,
  });
  const yearWise = trpc.deals.yearWise.useQuery();
  const areaWise = trpc.deals.areaWise.useQuery({
    year: selectedYear || undefined,
    month: selectedMonth || undefined,
  });
  const sourceWise = trpc.deals.sourceWise.useQuery({
    year: selectedYear || undefined,
    month: selectedMonth || undefined,
  });
  const statusWise = trpc.deals.statusWise.useQuery({
    year: selectedYear || undefined,
    month: selectedMonth || undefined,
  });
  const dealsList = trpc.deals.list.useQuery({
    search: search || undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    year: selectedYear || undefined,
    month: selectedMonth || undefined,
    limit: 30,
    offset: page * 30,
  });
  const clients = trpc.deals.clients.useQuery({
    search: clientSearch || undefined,
    limit: 30,
    offset: clientPage * 30,
  });

  const importRooks = trpc.deals.importRooks.useMutation({
    onSuccess: (data) => {
      toast.success(`Imported ${data.dealsCreated} deals, ${data.clientsIdentified} clients, ${data.agentsFound} agents`);
    },
    onError: (err) => toast.error(err.message),
  });

  const s = (filteredStats.data || {}) as any;
  const ym = yearsMonths.data || { years: [], monthsByYear: {} };

  // Current months for selected year
  const currentMonths = useMemo(() => {
    if (!selectedYear || !ym.monthsByYear) return [];
    const months = (ym.monthsByYear as Record<string, Array<{ month: string; count: number }>>)[selectedYear] || [];
    // Sort by month order
    return months.sort((a, b) => MONTHS_ORDER.indexOf(a.month) - MONTHS_ORDER.indexOf(b.month));
  }, [selectedYear, ym.monthsByYear]);

  const handleYearClick = (year: string) => {
    if (selectedYear === year) {
      setSelectedYear(null);
      setSelectedMonth(null);
    } else {
      setSelectedYear(year);
      setSelectedMonth(null);
    }
    setPage(0);
  };

  const handleMonthClick = (month: string) => {
    if (selectedMonth === month) {
      setSelectedMonth(null);
    } else {
      setSelectedMonth(month);
    }
    setPage(0);
  };

  const clearFilters = () => {
    setSelectedYear(null);
    setSelectedMonth(null);
    setPage(0);
  };

  // Period label
  const periodLabel = selectedMonth && selectedYear
    ? `${selectedMonth} ${selectedYear}`
    : selectedYear
      ? `Year ${selectedYear}`
      : "All Time";

  return (
    <div className="space-y-5">
      {/* ═══ SEARCH BAR ON TOP ═══ */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search deals, property codes, clients..."
            className="pl-9 h-10"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
          />
        </div>
        <Button
          onClick={() => importRooks.mutate()}
          disabled={importRooks.isPending}
          variant="outline"
          size="sm"
          className="gap-1.5 shrink-0"
        >
          {importRooks.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Import
        </Button>
      </div>

      {/* ═══ YEAR / MONTH TIMELINE ═══ */}
      <Card className="overflow-hidden">
        <CardContent className="p-3">
          {/* Years Row */}
          <div className="flex items-center gap-2 flex-wrap">
            <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
            <button
              onClick={clearFilters}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                !selectedYear
                  ? "bg-emerald-500 text-white shadow-sm"
                  : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              All Time
            </button>
            {(ym.years as string[]).map((year) => (
              <button
                key={year}
                onClick={() => handleYearClick(year)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  selectedYear === year
                    ? "bg-blue-500 text-white shadow-sm"
                    : "bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {year}
              </button>
            ))}
            {selectedYear && (
              <button onClick={clearFilters} className="ml-1 p-1 rounded-full hover:bg-muted">
                <X className="h-3.5 w-3.5 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Months Row (shown when year is selected) */}
          {selectedYear && currentMonths.length > 0 && (
            <div className="flex items-center gap-1.5 mt-2 flex-wrap pl-6">
              {currentMonths.map((m) => (
                <button
                  key={m.month}
                  onClick={() => handleMonthClick(m.month)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                    selectedMonth === m.month
                      ? "bg-amber-500 text-white shadow-sm"
                      : "bg-muted/30 text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {MONTH_SHORT[m.month] || m.month}
                  <span className="ml-1 opacity-60">({m.count})</span>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ═══ STATS CARDS ═══ */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-emerald-500/10"><Handshake className="h-4 w-4 text-emerald-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Deals</p>
                <p className="text-lg font-bold">{Number(s.totalDeals || 0).toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-blue-500/10"><DollarSign className="h-4 w-4 text-blue-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Sales Volume</p>
                <p className="text-lg font-bold">{formatAED(Number(s.totalSalesVolume))}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-purple-500/10"><TrendingUp className="h-4 w-4 text-purple-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Commission</p>
                <p className="text-lg font-bold">{formatAED(Number(s.totalCommission))}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-500/20">
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-emerald-500/10"><CheckCircle2 className="h-4 w-4 text-emerald-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Paid</p>
                <p className="text-lg font-bold text-emerald-400">{formatAED(Number(s.totalPaid))}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-500/20">
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-red-500/10"><XCircle className="h-4 w-4 text-red-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Unpaid</p>
                <p className="text-lg font-bold text-red-400">{formatAED(Number(s.totalUnpaid))}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-amber-500/10"><Clock className="h-4 w-4 text-amber-400" /></div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Pending</p>
                <p className="text-lg font-bold text-amber-400">{formatAED(Number(s.totalPending))}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Period indicator */}
      {selectedYear && (
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-sm px-3 py-1 gap-1.5 border-blue-500/30 text-blue-400">
            <Calendar className="h-3.5 w-3.5" />
            Showing: {periodLabel}
          </Badge>
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs text-muted-foreground">
            Clear filter
          </Button>
        </div>
      )}

      {/* ═══ TABS: Overview / Deals / Clients ═══ */}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="overview" className="gap-1.5"><BarChart3 className="h-3.5 w-3.5" /> Overview</TabsTrigger>
          <TabsTrigger value="deals" className="gap-1.5"><FileText className="h-3.5 w-3.5" /> Deals</TabsTrigger>
          <TabsTrigger value="clients" className="gap-1.5"><Users className="h-3.5 w-3.5" /> Clients</TabsTrigger>
        </TabsList>

        {/* ═══ OVERVIEW TAB ═══ */}
        <TabsContent value="overview" className="space-y-4 mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {/* Year-wise Breakdown */}
            <BreakdownCard
              title="Year-wise"
              icon={<Calendar className="h-4 w-4 text-blue-400" />}
              data={(yearWise.data as any[])?.map((r: any) => ({
                label: r.year,
                deals: Number(r.dealCount),
                volume: Number(r.salesVolume),
                commission: Number(r.commission),
                paid: Number(r.paidAmount),
                unpaid: Number(r.unpaidAmount),
              })) || []}
              isLoading={yearWise.isLoading}
              onRowClick={(label) => handleYearClick(label)}
              activeLabel={selectedYear}
            />

            {/* Area-wise Breakdown */}
            <BreakdownCard
              title={`Area-wise ${selectedYear ? `(${periodLabel})` : ""}`}
              icon={<MapPin className="h-4 w-4 text-emerald-400" />}
              data={(areaWise.data as any[])?.map((r: any) => ({
                label: r.area,
                deals: Number(r.dealCount),
                volume: Number(r.salesVolume),
                commission: Number(r.commission),
              })) || []}
              isLoading={areaWise.isLoading}
              onRowClick={(label) => setDrillDialog({ type: "area", label })}
            />

            {/* Source-wise (Deal Type) Breakdown */}
            <BreakdownCard
              title={`Source-wise ${selectedYear ? `(${periodLabel})` : ""}`}
              icon={<Layers className="h-4 w-4 text-purple-400" />}
              data={(sourceWise.data as any[])?.map((r: any) => ({
                label: r.source,
                deals: Number(r.dealCount),
                volume: Number(r.salesVolume),
                commission: Number(r.commission),
              })) || []}
              isLoading={sourceWise.isLoading}
              onRowClick={(label) => setDrillDialog({ type: "source", label })}
            />
          </div>

          {/* Status-wise Chart */}
          {statusWise.data && (statusWise.data as any[]).length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-amber-400" />
                  Status Breakdown {selectedYear ? `(${periodLabel})` : ""}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={(statusWise.data as any[]).map((r: any) => ({
                      name: r.status,
                      deals: Number(r.dealCount),
                      volume: Number(r.salesVolume),
                    }))} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={(v) => formatShort(v)} />
                      <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={140} />
                      <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} />
                      <Bar dataKey="deals" fill="#10b981" name="Deals" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={(statusWise.data as any[]).map((r: any) => ({
                          name: r.status,
                          value: Number(r.dealCount),
                        }))}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={90}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      >
                        {(statusWise.data as any[]).map((_: any, i: number) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: "#1a1a2e", border: "1px solid #333" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ═══ DEALS TAB ═══ */}
        <TabsContent value="deals" className="space-y-4 mt-4">
          <div className="flex gap-2 flex-wrap">
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="Account closed">Account Closed</SelectItem>
                <SelectItem value="MOU / Transfer Stage">MOU / Transfer</SelectItem>
                <SelectItem value="Introduction">Introduction</SelectItem>
                <SelectItem value="Company Recv.">Company Recv.</SelectItem>
                <SelectItem value="Company Pending Commission">Pending Commission</SelectItem>
                <SelectItem value="Deal Closed">Deal Closed</SelectItem>
              </SelectContent>
            </Select>
            <div className="ml-auto text-sm text-muted-foreground flex items-center gap-1">
              <FileText className="h-3.5 w-3.5" />
              {dealsList.data?.total || 0} deals {periodLabel !== "All Time" ? `in ${periodLabel}` : ""}
            </div>
          </div>

          <Card>
            <ScrollArea className="h-[500px]">
              <div className="p-4 space-y-2">
                {dealsList.isLoading && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>}
                {dealsList.data?.deals?.map((deal: any) => (
                  <div key={deal.id} className="p-3 rounded-lg border border-border/50 hover:border-border transition-colors">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium truncate">{deal.dealName}</span>
                          {deal.dealStatus && (
                            <Badge variant="outline" className={`text-xs ${STATUS_COLORS[deal.dealStatus] || ""}`}>
                              {deal.dealStatus}
                            </Badge>
                          )}
                          {deal.dealType && <Badge variant="secondary" className="text-xs">{deal.dealType}</Badge>}
                        </div>
                        <div className="flex items-center gap-4 mt-1 text-xs text-muted-foreground">
                          {deal.propertyCode && (
                            <span className="flex items-center gap-1"><Building2 className="h-3 w-3" />{deal.propertyCode}</span>
                          )}
                          {deal.transactionMonth && deal.transactionYear && (
                            <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />{deal.transactionMonth} {deal.transactionYear}</span>
                          )}
                        </div>
                        {deal.participants && (
                          <div className="flex gap-1 mt-1.5 flex-wrap">
                            {String(deal.participants).split("|").map((p: string, i: number) => {
                              const [name, type, amt] = p.split(":");
                              return (
                                <Badge key={i} variant="outline" className={`text-xs ${
                                  type === "client" ? "border-amber-500/50 text-amber-400" :
                                  type === "company" ? "border-purple-500/50 text-purple-400" :
                                  type === "external_payee" ? "border-orange-500/50 text-orange-400" :
                                  type === "kickback" ? "border-red-500/50 text-red-400" :
                                  type === "collaborator" ? "border-cyan-500/50 text-cyan-400" :
                                  "border-emerald-500/50 text-emerald-400"
                                }`}>
                                  {type === "external_payee" ? "💰 " : type === "kickback" ? "🔄 " : type === "collaborator" ? "🤝 " : ""}
                                  {name} {Number(amt) > 0 ? `(${formatAED(Number(amt))})` : ""}
                                </Badge>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        {deal.sellingPrice && <p className="font-semibold text-emerald-400">{formatAED(Number(deal.sellingPrice))}</p>}
                        {deal.totalCommission > 0 && <p className="text-xs text-muted-foreground">Commission: {formatAED(Number(deal.totalCommission))}</p>}
                      </div>
                    </div>
                  </div>
                ))}
                {dealsList.data?.deals?.length === 0 && !dealsList.isLoading && (
                  <div className="text-center py-10 text-muted-foreground">
                    <Handshake className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p>No deals found for this period.</p>
                  </div>
                )}
              </div>
            </ScrollArea>
            {dealsList.data && dealsList.data.total > 30 && (
              <div className="flex items-center justify-between p-3 border-t">
                <span className="text-xs text-muted-foreground">
                  {page * 30 + 1}–{Math.min((page + 1) * 30, dealsList.data.total)} of {dealsList.data.total}
                </span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" disabled={(page + 1) * 30 >= dealsList.data.total} onClick={() => setPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
                </div>
              </div>
            )}
          </Card>
        </TabsContent>

        {/* ═══ CLIENTS TAB ═══ */}
        <TabsContent value="clients" className="space-y-4 mt-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search clients..." className="pl-9" value={clientSearch} onChange={(e) => { setClientSearch(e.target.value); setClientPage(0); }} />
          </div>

          <Card>
            <ScrollArea className="h-[500px]">
              <div className="p-4">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="pb-2 font-medium">Client Name</th>
                      <th className="pb-2 font-medium text-center">Deals</th>
                      <th className="pb-2 font-medium text-right">Total Volume</th>
                      <th className="pb-2 font-medium">Properties</th>
                      <th className="pb-2 font-medium">Statuses</th>
                    </tr>
                  </thead>
                  <tbody>
                    {clients.isLoading && (
                      <tr><td colSpan={5} className="text-center py-10"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></td></tr>
                    )}
                    {clients.data?.clients?.map((c: any, i: number) => (
                      <tr key={i} className="border-b border-border/30 hover:bg-muted/30">
                        <td className="py-2.5 font-medium">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="border-amber-500/50 text-amber-400 text-xs">Client</Badge>
                            {c.participantName}
                          </div>
                        </td>
                        <td className="py-2.5 text-center">{c.dealCount}</td>
                        <td className="py-2.5 text-right font-medium text-emerald-400">{formatAED(Number(c.totalVolume))}</td>
                        <td className="py-2.5 text-xs text-muted-foreground max-w-[200px] truncate">{c.properties || "—"}</td>
                        <td className="py-2.5">
                          {c.dealStatuses && String(c.dealStatuses).split(",").map((s: string, j: number) => (
                            <Badge key={j} variant="outline" className={`text-xs mr-1 ${STATUS_COLORS[s.trim()] || ""}`}>{s.trim()}</Badge>
                          ))}
                        </td>
                      </tr>
                    ))}
                    {clients.data?.clients?.length === 0 && !clients.isLoading && (
                      <tr><td colSpan={5} className="text-center py-10 text-muted-foreground">No clients found</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </ScrollArea>
            {clients.data && clients.data.total > 30 && (
              <div className="flex items-center justify-between p-3 border-t">
                <span className="text-xs text-muted-foreground">
                  {clientPage * 30 + 1}–{Math.min((clientPage + 1) * 30, clients.data.total)} of {clients.data.total}
                </span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" disabled={clientPage === 0} onClick={() => setClientPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="sm" disabled={(clientPage + 1) * 30 >= clients.data.total} onClick={() => setClientPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
                </div>
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Drill-down Dialog */}
      <Dialog open={!!drillDialog} onOpenChange={(open) => !open && setDrillDialog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {drillDialog?.type === "area" ? <MapPin className="h-5 w-5 text-emerald-400" /> : <Layers className="h-5 w-5 text-purple-400" />}
              {drillDialog?.label}
            </DialogTitle>
          </DialogHeader>
          <DrillDownContent type={drillDialog?.type || ""} label={drillDialog?.label || ""} year={selectedYear} month={selectedMonth} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ═══ Breakdown Card Component ═══
function BreakdownCard({
  title,
  icon,
  data,
  isLoading,
  onRowClick,
  activeLabel,
}: {
  title: string;
  icon: React.ReactNode;
  data: Array<{ label: string; deals: number; volume: number; commission: number; paid?: number; unpaid?: number }>;
  isLoading: boolean;
  onRowClick?: (label: string) => void;
  activeLabel?: string | null;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>
        )}
        {!isLoading && data.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">No data</p>
        )}
        <ScrollArea className="h-[280px]">
          <div className="space-y-1">
            {data.map((row, i) => {
              const maxDeals = Math.max(...data.map(d => d.deals));
              const barWidth = maxDeals > 0 ? (row.deals / maxDeals) * 100 : 0;
              const isActive = activeLabel === row.label;

              return (
                <div
                  key={i}
                  className={`relative p-2 rounded-md cursor-pointer transition-all hover:bg-muted/50 ${isActive ? "bg-blue-500/10 border border-blue-500/30" : ""}`}
                  onClick={() => onRowClick?.(row.label)}
                >
                  {/* Background bar */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-md bg-emerald-500/5"
                    style={{ width: `${barWidth}%` }}
                  />
                  <div className="relative flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-medium truncate">{row.label}</span>
                      <Badge variant="outline" className="text-[10px] shrink-0">{row.deals} deals</Badge>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <span className="text-muted-foreground">{formatShort(row.volume)}</span>
                      <span className="text-emerald-400 font-medium">{formatShort(row.commission)}</span>
                      {row.paid !== undefined && (
                        <span className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                          <span className="text-emerald-400">{formatShort(row.paid)}</span>
                        </span>
                      )}
                      {row.unpaid !== undefined && row.unpaid > 0 && (
                        <span className="flex items-center gap-1">
                          <XCircle className="h-3 w-3 text-red-400" />
                          <span className="text-red-400">{formatShort(row.unpaid)}</span>
                        </span>
                      )}
                      <ArrowRight className="h-3 w-3 text-muted-foreground opacity-50" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

// ═══ Drill-down Content ═══
function DrillDownContent({ type, label, year, month }: { type: string; label: string; year: string | null; month: string | null }) {
  // We show deals filtered by the drill-down criteria
  const dealsList = trpc.deals.list.useQuery({
    search: type === "area" ? label : undefined,
    status: undefined,
    year: year || undefined,
    month: month || undefined,
    limit: 20,
    offset: 0,
  });

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {type === "area" ? "Deals in" : "Deals of type"} <span className="font-medium text-foreground">{label}</span>
        {year ? ` for ${month ? `${month} ` : ""}${year}` : ""}
      </p>
      <ScrollArea className="h-[300px]">
        <div className="space-y-2">
          {dealsList.isLoading && <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>}
          {(dealsList.data?.deals || []).map((deal: any, i: number) => (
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
                  </div>
                </div>
                <div className="text-right">
                  {deal.sellingPrice && <p className="font-medium text-emerald-400">{formatAED(Number(deal.sellingPrice))}</p>}
                  {deal.totalCommission > 0 && <p className="text-xs text-muted-foreground">{formatAED(Number(deal.totalCommission))}</p>}
                </div>
              </div>
            </div>
          ))}
          {dealsList.data?.deals?.length === 0 && !dealsList.isLoading && (
            <p className="text-sm text-muted-foreground text-center py-4">No deals found</p>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
