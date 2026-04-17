import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Clock, ChevronLeft, ChevronRight, BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";

export default function TimelinePage() {
  const [board, setBoard] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [limit] = useState(100);

  const { data: activity, isLoading } = trpc.timeline.activity.useQuery({
    board: board || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    limit,
  });

  const { data: byMonth } = trpc.timeline.byMonth.useQuery();
  const { data: byBoard } = trpc.timeline.byBoard.useQuery();

  const monthlyData = useMemo(() => {
    if (!byMonth?.rows) return [];
    return byMonth.rows.map((r: any) => ({ month: String(r[0]), count: parseInt(r[1]) })).reverse();
  }, [byMonth]);

  const boardData = useMemo(() => {
    if (!byBoard?.rows) return [];
    return byBoard.rows.map((r: any) => ({ board: String(r[0] || "Unknown"), count: parseInt(r[1]) }));
  }, [byBoard]);

  const columns = activity?.columns || [];
  const rows = activity?.rows || [];

  const boardNames = useMemo(() => boardData.map((b: any) => b.board), [boardData]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Clock className="h-6 w-6" /> Timeline Activity
        </h1>
        <p className="text-muted-foreground text-sm">402K+ timeline events from Monday.com boards</p>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Activity by Month</CardTitle></CardHeader>
          <CardContent>
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={monthlyData}>
                  <XAxis dataKey="month" tick={{ fontSize: 9 }} angle={-45} textAnchor="end" height={50} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v: any) => v.toLocaleString()} />
                  <Line type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">Loading...</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Events by Board</CardTitle></CardHeader>
          <CardContent>
            {boardData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={boardData} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="board" tick={{ fontSize: 9 }} width={120} />
                  <Tooltip formatter={(v: any) => v.toLocaleString()} />
                  <Bar dataKey="count" fill="#A855F7" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">Loading...</div>}
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex gap-2 flex-wrap">
            <Select value={board} onValueChange={(v) => setBoard(v === "all" ? "" : v)}>
              <SelectTrigger className="w-[200px] h-8 text-xs"><SelectValue placeholder="Filter by Board" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Boards</SelectItem>
                {boardNames.map((b: string) => (<SelectItem key={b} value={b}>{b}</SelectItem>))}
              </SelectContent>
            </Select>
            <Input type="date" className="w-[140px] h-8 text-xs" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <Input type="date" className="w-[140px] h-8 text-xs" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      {/* Activity Table */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
            <Badge variant="outline">{rows.length} events</Badge>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin h-6 w-6" /></div>
          ) : rows.length === 0 ? (
            <div className="flex items-center justify-center h-64 text-muted-foreground">No events found</div>
          ) : (
            <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background">
                  <tr className="border-b bg-muted/50">
                    {columns.map((col: string, i: number) => (
                      <th key={i} className="text-left p-2 font-medium text-xs whitespace-nowrap">{col.replace(/_/g, " ")}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row: any[], ri: number) => (
                    <tr key={ri} className="border-b hover:bg-muted/30 transition-colors">
                      {row.map((cell: any, ci: number) => (
                        <td key={ci} className="p-2 text-xs max-w-[200px] truncate">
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
    </div>
  );
}
