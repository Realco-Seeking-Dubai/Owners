import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Users, Building2, ArrowRightLeft, Clock, TrendingUp, MapPin } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, CartesianGrid, Legend } from "recharts";

const COLORS = ["#00FF87", "#3B82F6", "#A855F7", "#F59E0B", "#EC4899", "#06B6D4", "#EF4444", "#84CC16", "#F97316", "#6366F1"];

export default function Home() {
  const { data: stats, isLoading: loadingStats } = trpc.dashboard.stats.useQuery();
  const { data: txnStats, isLoading: loadingTxn } = trpc.dashboard.transactionStats.useQuery();

  if (loadingStats) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="animate-spin h-8 w-8 text-muted-foreground" />
        <span className="ml-3 text-muted-foreground">Loading live data from Databricks...</span>
      </div>
    );
  }

  const db = stats?.databricks;
  const local = stats?.local;

  const totalContacts = db?.contactCount?.rows?.[0]?.[0] ? parseInt(db.contactCount.rows[0][0]) : 0;
  const totalTimeline = db?.timelineCount?.rows?.[0]?.[0] ? parseInt(db.timelineCount.rows[0][0]) : 0;
  const totalTxns = txnStats?.totalTxns?.rows?.[0]?.[0] ? parseInt(txnStats.totalTxns.rows[0][0]) : 0;

  const sourceData = (db?.sourceBreakdown?.rows || []).slice(0, 15).map((r: any) => ({
    name: String(r[0] || "").replace(/\s+/g, " ").trim(),
    count: parseInt(r[1]),
  }));

  const roleData = (db?.roleBreakdown?.rows || []).map((r: any) => ({
    name: String(r[0] || "Unknown"),
    count: parseInt(r[1]),
  }));

  const topAreas = (db?.topAreas?.rows || []).slice(0, 10).map((r: any) => ({
    area: String(r[0] || ""),
    count: parseInt(r[1]),
    avgValue: parseInt(r[2]),
  }));

  const timelineBoards = (db?.recentTimeline?.rows || []).slice(0, 10).map((r: any) => ({
    board: String(r[0] || ""),
    events: parseInt(r[1]),
  }));

  const salesByYear = (txnStats?.salesByYear?.rows || []).map((r: any) => ({
    year: String(r[0]),
    count: parseInt(r[1]),
    totalValue: parseInt(r[2]),
  })).reverse();

  const salesByType = (txnStats?.salesByType?.rows || []).map((r: any) => ({
    name: String(r[0] || ""),
    count: parseInt(r[1]),
    avgValue: parseInt(r[2]),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Realco Intelligence Hub</h1>
        <p className="text-muted-foreground">Live aggregated data from Monday.com, Databricks & DLD</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Users className="h-3.5 w-3.5" /> CRM Contacts
            </div>
            <div className="text-xl font-bold">{totalContacts.toLocaleString()}</div>
            <div className="text-xs text-muted-foreground">Databricks</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Clock className="h-3.5 w-3.5" /> Timeline Events
            </div>
            <div className="text-xl font-bold">{totalTimeline.toLocaleString()}</div>
            <div className="text-xs text-muted-foreground">Activity log</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <ArrowRightLeft className="h-3.5 w-3.5" /> DLD Transactions
            </div>
            <div className="text-xl font-bold">{totalTxns.toLocaleString()}</div>
            <div className="text-xs text-muted-foreground">All time</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Building2 className="h-3.5 w-3.5" /> Local Synced
            </div>
            <div className="text-xl font-bold">{(local?.totalContacts || 0).toLocaleString()}</div>
            <div className="text-xs text-muted-foreground">Monday boards</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <MapPin className="h-3.5 w-3.5" /> Source Boards
            </div>
            <div className="text-xl font-bold">{sourceData.length}</div>
            <div className="text-xs text-muted-foreground">Active boards</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <TrendingUp className="h-3.5 w-3.5" /> Duplicates
            </div>
            <div className="text-xl font-bold">{(local?.duplicateGroups || 0).toLocaleString()}</div>
            <div className="text-xs text-muted-foreground">Groups found</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Contacts by Source Board</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={sourceData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: any) => v.toLocaleString()} />
                <Bar dataKey="count" fill="#00FF87" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Contact Roles Distribution</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={roleData} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {roleData.map((_: any, i: number) => (<Cell key={i} fill={COLORS[i % COLORS.length]} />))}
                </Pie>
                <Tooltip formatter={(v: any) => v.toLocaleString()} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">DLD Sales by Year</CardTitle></CardHeader>
          <CardContent>
            {loadingTxn ? (
              <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin" /></div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={salesByYear}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: any) => v.toLocaleString()} />
                  <Legend />
                  <Line type="monotone" dataKey="count" stroke="#3B82F6" name="Transactions" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Top Transaction Areas (Sales)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topAreas} layout="vertical" margin={{ left: 10, right: 20 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="area" width={130} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: any) => v.toLocaleString()} />
                <Bar dataKey="count" fill="#A855F7" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Timeline Events by Board</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={timelineBoards} layout="vertical" margin={{ left: 10, right: 20 }}>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="board" width={120} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: any) => v.toLocaleString()} />
                <Bar dataKey="events" fill="#F59E0B" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Sales by Property Type</CardTitle></CardHeader>
          <CardContent>
            {loadingTxn ? (
              <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin" /></div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={salesByType} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={100} label={({ name, percent }: any) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {salesByType.map((_: any, i: number) => (<Cell key={i} fill={COLORS[i % COLORS.length]} />))}
                  </Pie>
                  <Tooltip formatter={(v: any) => v.toLocaleString()} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
