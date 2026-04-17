import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ArrowRightLeft, ChevronLeft, ChevronRight, Filter, X, TrendingUp } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const COLORS = ["#00FF87", "#3B82F6", "#A855F7", "#F59E0B", "#EC4899", "#06B6D4", "#EF4444", "#84CC16"];
const PAGE_SIZE = 50;

export default function Transactions() {
  const [area, setArea] = useState("");
  const [transGroup, setTransGroup] = useState("");
  const [propertyType, setPropertyType] = useState("");
  const [rooms, setRooms] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(0);

  const { data: filterOpts } = trpc.transactions.filterOptions.useQuery();
  const { data: stats } = trpc.transactions.stats.useQuery();

  const { data, isLoading } = trpc.transactions.list.useQuery({
    area: area || undefined,
    transGroup: transGroup || undefined,
    propertyType: propertyType || undefined,
    rooms: rooms || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const columns = data?.data?.columns || [];
  const rows = data?.data?.rows || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const areas = useMemo(() => filterOpts?.areas?.rows?.map((r: any) => String(r[0])).filter(Boolean) || [], [filterOpts]);
  const groups = useMemo(() => filterOpts?.groups?.rows?.map((r: any) => String(r[0])).filter(Boolean) || [], [filterOpts]);
  const propTypes = useMemo(() => filterOpts?.types?.rows?.map((r: any) => String(r[0])).filter(Boolean) || [], [filterOpts]);
  const roomOpts = useMemo(() => filterOpts?.roomsList?.rows?.map((r: any) => String(r[0])).filter(Boolean) || [], [filterOpts]);

  const totalTxns = stats?.totalTxns?.rows?.[0]?.[0] ? parseInt(stats.totalTxns.rows[0][0]) : 0;
  const salesByYear = (stats?.salesByYear?.rows || []).map((r: any) => ({
    year: String(r[0]), count: parseInt(r[1]), value: parseInt(r[2]),
  })).reverse();
  const salesByType = (stats?.salesByType?.rows || []).map((r: any) => ({
    name: String(r[0] || ""), count: parseInt(r[1]),
  }));

  const hasFilters = area || transGroup || propertyType || rooms || dateFrom || dateTo;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <ArrowRightLeft className="h-6 w-6" /> DLD Transactions
        </h1>
        <p className="text-muted-foreground text-sm">{totalTxns.toLocaleString()} transactions from Dubai Land Department</p>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Sales by Year</CardTitle></CardHeader>
          <CardContent>
            {salesByYear.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={salesByYear}>
                  <XAxis dataKey="year" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: any) => v.toLocaleString()} />
                  <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">Loading...</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">By Property Type</CardTitle></CardHeader>
          <CardContent>
            {salesByType.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={salesByType} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {salesByType.map((_: any, i: number) => (<Cell key={i} fill={COLORS[i % COLORS.length]} />))}
                  </Pie>
                  <Tooltip formatter={(v: any) => v.toLocaleString()} />
                </PieChart>
              </ResponsiveContainer>
            ) : <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">Loading...</div>}
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium"><Filter className="h-4 w-4" /> Filters</div>
          <div className="flex gap-2 flex-wrap">
            <Select value={area} onValueChange={(v) => { setArea(v === "all" ? "" : v); setPage(0); }}>
              <SelectTrigger className="w-[200px] h-8 text-xs"><SelectValue placeholder="Area" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Areas</SelectItem>
                {areas.slice(0, 50).map((a: string) => (<SelectItem key={a} value={a}>{a}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select value={transGroup} onValueChange={(v) => { setTransGroup(v === "all" ? "" : v); setPage(0); }}>
              <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Transaction Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {groups.map((g: string) => (<SelectItem key={g} value={g}>{g}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select value={propertyType} onValueChange={(v) => { setPropertyType(v === "all" ? "" : v); setPage(0); }}>
              <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Property Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Properties</SelectItem>
                {propTypes.map((p: string) => (<SelectItem key={p} value={p}>{p}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select value={rooms} onValueChange={(v) => { setRooms(v === "all" ? "" : v); setPage(0); }}>
              <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue placeholder="Rooms" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Rooms</SelectItem>
                {roomOpts.map((r: string) => (<SelectItem key={r} value={r}>{r}</SelectItem>))}
              </SelectContent>
            </Select>
            <Input type="date" className="w-[140px] h-8 text-xs" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setPage(0); }} placeholder="From" />
            <Input type="date" className="w-[140px] h-8 text-xs" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setPage(0); }} placeholder="To" />
            {hasFilters && (
              <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { setArea(""); setTransGroup(""); setPropertyType(""); setRooms(""); setDateFrom(""); setDateTo(""); setPage(0); }}>
                <X className="h-3 w-3 mr-1" /> Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium">Results</CardTitle>
            <Badge variant="outline">{total.toLocaleString()} records</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin h-6 w-6" /></div>
          ) : rows.length === 0 ? (
            <div className="flex items-center justify-center h-64 text-muted-foreground">No transactions found</div>
          ) : (
            <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background">
                  <tr className="border-b bg-muted/50">
                    {columns.slice(0, 12).map((col: string, i: number) => (
                      <th key={i} className="text-left p-2 font-medium text-xs whitespace-nowrap">{col.replace(/_/g, " ")}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row: any[], ri: number) => (
                    <tr key={ri} className="border-b hover:bg-muted/30 transition-colors">
                      {row.slice(0, 12).map((cell: any, ci: number) => (
                        <td key={ci} className="p-2 text-xs max-w-[180px] truncate">
                          {cell !== null && cell !== undefined ? String(cell) : "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total.toLocaleString()}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /> Prev</Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
