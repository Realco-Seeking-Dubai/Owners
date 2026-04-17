import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Search, Building2, ChevronLeft, ChevronRight, Users, MapPin } from "lucide-react";

export default function Owners() {
  const [selectedTable, setSelectedTable] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);
  const [propertyType, setPropertyType] = useState("");
  const [nationality, setNationality] = useState("");
  const PAGE_SIZE = 50;

  const [timer, setTimer] = useState<any>(null);
  const handleSearch = (val: string) => {
    setSearch(val);
    if (timer) clearTimeout(timer);
    const t = setTimeout(() => { setDebouncedSearch(val); setPage(0); }, 400);
    setTimer(t);
  };

  // Get list of owners tables
  const { data: tables, isLoading: tablesLoading } = trpc.owners.tables.useQuery();

  // Get data from selected table
  const { data: tableData, isLoading: dataLoading } = trpc.owners.tableData.useQuery({
    tableName: selectedTable,
    search: debouncedSearch || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
    propertyType: propertyType || undefined,
    nationality: nationality || undefined,
  }, { enabled: !!selectedTable });

  // Get stats for selected table
  const { data: stats } = trpc.owners.tableStats.useQuery(
    { tableName: selectedTable },
    { enabled: !!selectedTable }
  );

  // Use enhanced table listing for better names
  const { data: enhancedTables } = trpc.owners.tablesEnhanced.useQuery();

  const tableList = useMemo(() => {
    if (!enhancedTables) {
      // Fallback to old tables
      if (!tables?.rows) return [];
      return tables.rows.map((r: any) => ({
        name: String(r[0]),
        displayName: String(r[0]).replace(/^(owners_|sellers_|buyers_)/, "").replace(/_/g, " "),
        type: String(r[0]).startsWith("sellers_") ? "Sellers" : String(r[0]).startsWith("buyers_") ? "Buyers" : "Owners",
        dataDate: null as string | null,
      }));
    }
    return (enhancedTables as any[]).map((t: any) => ({
      name: t.rawName,
      displayName: t.areaName,
      type: t.type,
      dataDate: t.dataDate,
    }));
  }, [tables, enhancedTables]);

  const columns = tableData?.data?.columns || [];
  const rows = tableData?.data?.rows || [];

  const totalRecords = typeof stats?.totalCount === 'number' ? stats.totalCount : 0;
  const totalPages = Math.ceil(totalRecords / PAGE_SIZE);

  const topNationalities = useMemo(() => {
    if (!stats?.nationalities?.rows) return [];
    return stats.nationalities.rows.slice(0, 5).map((r: any) => ({ name: String(r[0] || "Unknown"), count: parseInt(r[1]) }));
  }, [stats]);

  const topPropertyTypes = useMemo(() => {
    if (!stats?.propertyTypes?.rows) return [];
    return stats.propertyTypes.rows.slice(0, 5).map((r: any) => ({ name: String(r[0] || "Unknown"), count: parseInt(r[1]) }));
  }, [stats]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Building2 className="h-6 w-6" /> Owners Database
        </h1>
        <p className="text-muted-foreground text-sm">
          {tableList.length} community tables from Databricks — DLD data, portfolio, areas
        </p>
      </div>

      {/* Community Selector */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex gap-2">
            <Select value={selectedTable} onValueChange={(v) => { setSelectedTable(v); setPage(0); setDebouncedSearch(""); setSearch(""); }}>
              <SelectTrigger className="w-[300px]">
                <SelectValue placeholder="Select a community table..." />
              </SelectTrigger>
              <SelectContent>
                {tablesLoading ? (
                  <SelectItem value="loading" disabled>Loading tables...</SelectItem>
                ) : (
                  tableList.map((t: any) => (
                    <SelectItem key={t.name} value={t.name}>
                      <span className="capitalize">{t.type}: {t.displayName}</span>
                      {t.dataDate && <span className="text-xs text-muted-foreground ml-1">({t.dataDate})</span>}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search owners by name, phone..." value={search} onChange={(e) => handleSearch(e.target.value)} className="pl-9" disabled={!selectedTable} />
            </div>
          </div>

          {selectedTable && (
            <div className="flex gap-2 flex-wrap">
              {topPropertyTypes.length > 0 && (
                <Select value={propertyType} onValueChange={(v) => { setPropertyType(v === "all" ? "" : v); setPage(0); }}>
                  <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Property Type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    {topPropertyTypes.map((t: any) => (
                      <SelectItem key={t.name} value={t.name}>{t.name} ({t.count})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {topNationalities.length > 0 && (
                <Select value={nationality} onValueChange={(v) => { setNationality(v === "all" ? "" : v); setPage(0); }}>
                  <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Nationality" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Nationalities</SelectItem>
                    {topNationalities.map((n: any) => (
                      <SelectItem key={n.name} value={n.name}>{n.name} ({n.count})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Stats Cards */}
      {selectedTable && stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1"><Users className="h-3.5 w-3.5" /> Total Records</div>
              <div className="text-xl font-bold">{totalRecords.toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1"><MapPin className="h-3.5 w-3.5" /> Top Nationality</div>
              <div className="text-xl font-bold">{topNationalities[0]?.name || "—"}</div>
              <div className="text-xs text-muted-foreground">{topNationalities[0]?.count.toLocaleString() || 0} records</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1"><Building2 className="h-3.5 w-3.5" /> Top Property</div>
              <div className="text-xl font-bold">{topPropertyTypes[0]?.name || "—"}</div>
              <div className="text-xs text-muted-foreground">{topPropertyTypes[0]?.count.toLocaleString() || 0} records</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1"><Users className="h-3.5 w-3.5" /> Nationalities</div>
              <div className="text-xl font-bold">{stats?.nationalities?.rows?.length || 0}</div>
              <div className="text-xs text-muted-foreground">Distinct</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Data Table */}
      {!selectedTable ? (
        <Card>
          <CardContent className="flex items-center justify-center h-64 text-muted-foreground">
            Select a community table above to view owners data
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            {dataLoading ? (
              <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin h-6 w-6" /></div>
            ) : rows.length === 0 ? (
              <div className="flex items-center justify-center h-64 text-muted-foreground">No records found</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50">
                      {columns.map((col: string, i: number) => (
                        <th key={i} className="text-left p-3 font-medium text-xs whitespace-nowrap">
                          {col.replace(/_/g, " ")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row: any[], ri: number) => (
                      <tr key={ri} className="border-b hover:bg-muted/30 transition-colors">
                        {row.map((cell: any, ci: number) => (
                          <td key={ci} className="p-3 text-xs max-w-[200px] truncate">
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
      )}

      {/* Pagination */}
      {selectedTable && totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, totalRecords)} of {totalRecords.toLocaleString()}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="h-4 w-4" /> Prev
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
