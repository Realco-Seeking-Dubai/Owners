import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Search, MapPin, Calendar, Database, Tag, Columns3,
  Loader2, Building2, Users, ChevronRight, LayoutGrid, List, ChevronLeft
} from "lucide-react";

type ParsedTable = {
  areaName: string;
  type: "Owners" | "Sellers" | "Buyers";
  dataDate: string | null;
  rawName: string;
};

const TYPE_COLORS: Record<string, string> = {
  Owners: "bg-blue-500/15 text-blue-500 border-blue-500/30",
  Sellers: "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
  Buyers: "bg-amber-500/15 text-amber-500 border-amber-500/30",
};

const TYPE_BG: Record<string, string> = {
  Owners: "from-blue-500/5 to-transparent",
  Sellers: "from-emerald-500/5 to-transparent",
  Buyers: "from-amber-500/5 to-transparent",
};

export default function AreasPage() {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedTable, setSelectedTable] = useState<ParsedTable | null>(null);

  const { data: tables, isLoading } = trpc.owners.tablesEnhanced.useQuery();

  const filtered = useMemo(() => {
    if (!tables) return [];
    let list = tables as ParsedTable[];
    if (typeFilter !== "all") {
      list = list.filter(t => t.type === typeFilter);
    }
    if (search) {
      const s = search.toLowerCase();
      list = list.filter(t =>
        t.areaName.toLowerCase().includes(s) ||
        t.rawName.toLowerCase().includes(s) ||
        (t.dataDate && t.dataDate.toLowerCase().includes(s))
      );
    }
    return list;
  }, [tables, search, typeFilter]);

  // Group by area for summary
  const areaSummary = useMemo(() => {
    if (!tables) return { total: 0, owners: 0, sellers: 0, buyers: 0, withDate: 0 };
    const list = tables as ParsedTable[];
    return {
      total: list.length,
      owners: list.filter(t => t.type === "Owners").length,
      sellers: list.filter(t => t.type === "Sellers").length,
      buyers: list.filter(t => t.type === "Buyers").length,
      withDate: list.filter(t => t.dataDate).length,
    };
  }, [tables]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <MapPin className="h-6 w-6 text-emerald-500" /> Areas
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          All community databases organized by area — {areaSummary.total} tables across Dubai
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="cursor-pointer hover:border-foreground/20 transition-colors" onClick={() => setTypeFilter("all")}>
          <CardContent className="pt-3 pb-2.5 px-4">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Total Tables</p>
                <p className="text-xl font-bold">{areaSummary.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-blue-500/30 transition-colors" onClick={() => setTypeFilter("Owners")}>
          <CardContent className="pt-3 pb-2.5 px-4">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-500" />
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Owners</p>
                <p className="text-xl font-bold text-blue-500">{areaSummary.owners}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-emerald-500/30 transition-colors" onClick={() => setTypeFilter("Sellers")}>
          <CardContent className="pt-3 pb-2.5 px-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-emerald-500" />
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Sellers</p>
                <p className="text-xl font-bold text-emerald-500">{areaSummary.sellers}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:border-amber-500/30 transition-colors" onClick={() => setTypeFilter("Buyers")}>
          <CardContent className="pt-3 pb-2.5 px-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-500" />
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">Buyers</p>
                <p className="text-xl font-bold text-amber-500">{areaSummary.buyers}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3 pb-2.5 px-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-purple-500" />
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wide">With Data Date</p>
                <p className="text-xl font-bold text-purple-500">{areaSummary.withDate}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search areas, communities..."
            className="pl-9 h-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="Owners">Owners</SelectItem>
            <SelectItem value="Sellers">Sellers</SelectItem>
            <SelectItem value="Buyers">Buyers</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex border rounded-md">
          <Button variant={viewMode === "grid" ? "secondary" : "ghost"} size="sm" onClick={() => setViewMode("grid")} className="rounded-r-none px-2.5">
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button variant={viewMode === "list" ? "secondary" : "ghost"} size="sm" onClick={() => setViewMode("list")} className="rounded-l-none px-2.5">
            <List className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Grid View */}
      {!isLoading && viewMode === "grid" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((table) => (
            <Card
              key={table.rawName}
              className={`cursor-pointer hover:shadow-md transition-all hover:border-foreground/20 overflow-hidden`}
              onClick={() => setSelectedTable(table)}
            >
              <div className={`h-1 bg-gradient-to-r ${TYPE_BG[table.type]}`} />
              <CardContent className="pt-3 pb-3 px-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm truncate">{table.areaName}</h3>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <Badge variant="outline" className={`text-[10px] ${TYPE_COLORS[table.type]}`}>
                        {table.type}
                      </Badge>
                      {table.dataDate && (
                        <Badge variant="outline" className="text-[10px] bg-purple-500/10 text-purple-500 border-purple-500/30 gap-0.5">
                          <Calendar className="h-2.5 w-2.5" />
                          {table.dataDate}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                </div>
                <p className="text-[10px] text-muted-foreground mt-2 font-mono truncate">{table.rawName}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* List View */}
      {!isLoading && viewMode === "list" && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-medium text-xs">Area Name</th>
                  <th className="text-left p-3 font-medium text-xs">Type</th>
                  <th className="text-left p-3 font-medium text-xs">Data Date</th>
                  <th className="text-left p-3 font-medium text-xs">Table Name</th>
                  <th className="text-left p-3 font-medium text-xs w-10"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((table) => (
                  <tr
                    key={table.rawName}
                    className="border-b hover:bg-muted/30 cursor-pointer transition-colors"
                    onClick={() => setSelectedTable(table)}
                  >
                    <td className="p-3 font-medium">{table.areaName}</td>
                    <td className="p-3">
                      <Badge variant="outline" className={`text-xs ${TYPE_COLORS[table.type]}`}>{table.type}</Badge>
                    </td>
                    <td className="p-3">
                      {table.dataDate ? (
                        <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-500 border-purple-500/30 gap-1">
                          <Calendar className="h-3 w-3" />
                          {table.dataDate}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="p-3 text-xs text-muted-foreground font-mono">{table.rawName}</td>
                    <td className="p-3"><ChevronRight className="h-4 w-4 text-muted-foreground" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Empty state */}
      {!isLoading && filtered.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <MapPin className="h-10 w-10 mb-3 opacity-30" />
            <p>No areas found matching your search</p>
          </CardContent>
        </Card>
      )}

      {/* Detail Dialog */}
      <Dialog open={!!selectedTable} onOpenChange={(open) => !open && setSelectedTable(null)}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-emerald-500" />
              {selectedTable?.areaName}
            </DialogTitle>
          </DialogHeader>
          {selectedTable && <AreaDetailPanel table={selectedTable} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ═══ Area Detail Panel ═══
function AreaDetailPanel({ table }: { table: ParsedTable }) {
  const [detailTab, setDetailTab] = useState("info");
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const PAGE_SIZE = 30;

  const schema = trpc.owners.tableSchema.useQuery({ tableName: table.rawName });
  const taggings = trpc.owners.tableTaggings.useQuery({ tableName: table.rawName });
  const stats = trpc.owners.tableStats.useQuery({ tableName: table.rawName });
  const tableData = trpc.owners.tableData.useQuery({
    tableName: table.rawName,
    search: search || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  }, { enabled: detailTab === "data" });

  const totalRecords = stats.data?.totalCount || 0;

  return (
    <div className="flex-1 overflow-hidden flex flex-col">
      {/* Meta info */}
      <div className="flex items-center gap-2 flex-wrap mb-3">
        <Badge variant="outline" className={`${TYPE_COLORS[table.type]}`}>{table.type}</Badge>
        {table.dataDate && (
          <Badge variant="outline" className="bg-purple-500/10 text-purple-500 border-purple-500/30 gap-1">
            <Calendar className="h-3 w-3" /> Data Date: {table.dataDate}
          </Badge>
        )}
        {stats.data && (
          <Badge variant="outline" className="gap-1">
            <Database className="h-3 w-3" /> {totalRecords.toLocaleString()} records
          </Badge>
        )}
        <span className="text-xs text-muted-foreground font-mono">{table.rawName}</span>
      </div>

      <Tabs value={detailTab} onValueChange={setDetailTab} className="flex-1 flex flex-col overflow-hidden">
        <TabsList className="shrink-0">
          <TabsTrigger value="info" className="gap-1"><Columns3 className="h-3.5 w-3.5" /> Columns & Info</TabsTrigger>
          <TabsTrigger value="tags" className="gap-1"><Tag className="h-3.5 w-3.5" /> Owner Taggings</TabsTrigger>
          <TabsTrigger value="data" className="gap-1"><Database className="h-3.5 w-3.5" /> Data</TabsTrigger>
        </TabsList>

        {/* Columns & Info Tab */}
        <TabsContent value="info" className="flex-1 overflow-auto mt-3">
          {schema.isLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Columns3 className="h-4 w-4 text-blue-500" />
                    Database Columns ({schema.data?.columns?.length || 0})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
                    {schema.data?.columns?.map((col: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-2 rounded-md hover:bg-muted/50 text-sm">
                        <span className="font-medium flex items-center gap-1.5">
                          {col.name.toLowerCase().includes("tag") && <Tag className="h-3 w-3 text-amber-500" />}
                          {col.name}
                        </span>
                        <Badge variant="secondary" className="text-[10px]">{col.type}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Stats */}
              {stats.data && (
                <div className="grid grid-cols-2 gap-3">
                  {stats.data.propertyTypes && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-xs text-muted-foreground">Property Types</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-1">
                          {stats.data.propertyTypes.rows?.slice(0, 8).map((r: any, i: number) => (
                            <div key={i} className="flex justify-between text-xs">
                              <span>{r[0] || "Unknown"}</span>
                              <span className="text-muted-foreground">{Number(r[1]).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                  {stats.data.nationalities && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-xs text-muted-foreground">Top Nationalities</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-1">
                          {stats.data.nationalities.rows?.slice(0, 8).map((r: any, i: number) => (
                            <div key={i} className="flex justify-between text-xs">
                              <span>{r[0] || "Unknown"}</span>
                              <span className="text-muted-foreground">{Number(r[1]).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* Owner Taggings Tab */}
        <TabsContent value="tags" className="flex-1 overflow-auto mt-3">
          {taggings.isLoading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : !taggings.data?.hasTagsColumn ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Tag className="h-10 w-10 mb-3 opacity-30" />
                <p className="font-medium">No Tags Column</p>
                <p className="text-sm mt-1">This table does not have an Owner Taggings column</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Tag className="h-4 w-4 text-amber-500" />
                  Owner Taggings
                  <Badge variant="secondary" className="text-xs">Column: {taggings.data.tagColumnName}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {taggings.data.taggings.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No tagging values found</p>
                ) : (
                  <div className="space-y-1.5">
                    {taggings.data.taggings.map((t: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-2 rounded-md hover:bg-muted/50">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
                            {t.tag}
                          </Badge>
                        </div>
                        <span className="text-sm text-muted-foreground">{t.count.toLocaleString()} records</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Data Tab */}
        <TabsContent value="data" className="flex-1 overflow-hidden flex flex-col mt-3">
          <div className="relative mb-3 shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search records..."
              className="pl-9 h-9"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            />
          </div>
          <Card className="flex-1 overflow-hidden">
            {tableData.isLoading ? (
              <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin" /></div>
            ) : (
              <ScrollArea className="h-[350px]">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        {tableData.data?.data?.columns?.map((col: string, i: number) => (
                          <th key={i} className="text-left p-2 font-medium whitespace-nowrap">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tableData.data?.data?.rows?.map((row: any[], ri: number) => (
                        <tr key={ri} className="border-b hover:bg-muted/30">
                          {row.map((cell: any, ci: number) => (
                            <td key={ci} className="p-2 max-w-[180px] truncate">
                              {cell !== null && cell !== undefined ? String(cell) : "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </ScrollArea>
            )}
            {tableData.data && tableData.data.total > PAGE_SIZE && (
              <div className="flex items-center justify-between p-2 border-t text-xs">
                <span className="text-muted-foreground">
                  {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, tableData.data.total)} of {tableData.data.total.toLocaleString()}
                </span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)} className="h-7 px-2">
                    <ChevronLeft className="h-3 w-3" />
                  </Button>
                  <Button variant="ghost" size="sm" disabled={(page + 1) * PAGE_SIZE >= tableData.data.total} onClick={() => setPage(p => p + 1)} className="h-7 px-2">
                    <ChevronRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
