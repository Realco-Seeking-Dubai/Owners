import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Search, ChevronLeft, ChevronRight, Phone, Mail, User, Clock, Filter, X } from "lucide-react";

const PAGE_SIZE = 50;

export default function Contacts() {
  const [tab, setTab] = useState("databricks");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(0);
  const [sourceBoard, setSourceBoard] = useState("");
  const [role, setRole] = useState("");
  const [hasPhone, setHasPhone] = useState(false);
  const [hasEmail, setHasEmail] = useState(false);
  const [sortBy, setSortBy] = useState("last_seen_at");
  const [sortDir, setSortDir] = useState("DESC");
  const [selectedContact, setSelectedContact] = useState<string | null>(null);
  // Local tab filters
  const [localSearch, setLocalSearch] = useState("");
  const [localDebouncedSearch, setLocalDebouncedSearch] = useState("");
  const [localPage, setLocalPage] = useState(0);
  const [localSource, setLocalSource] = useState("");

  const [timer, setTimer] = useState<any>(null);
  const handleSearch = (val: string, isLocal?: boolean) => {
    if (isLocal) { setLocalSearch(val); } else { setSearch(val); }
    if (timer) clearTimeout(timer);
    const t = setTimeout(() => {
      if (isLocal) { setLocalDebouncedSearch(val); setLocalPage(0); }
      else { setDebouncedSearch(val); setPage(0); }
    }, 400);
    setTimer(t);
  };

  // Databricks enriched contacts
  const { data: boards } = trpc.contacts.sourceBoards.useQuery();
  const { data: dbData, isLoading: dbLoading } = trpc.contacts.databricksList.useQuery({
    limit: PAGE_SIZE, offset: page * PAGE_SIZE,
    search: debouncedSearch || undefined,
    sourceBoard: sourceBoard || undefined,
    role: role || undefined,
    hasPhone: hasPhone || undefined,
    hasEmail: hasEmail || undefined,
    sortBy, sortDir,
  }, { enabled: tab === "databricks" });

  // Local contacts
  const { data: localData, isLoading: localLoading } = trpc.contacts.list.useQuery({
    limit: PAGE_SIZE, offset: localPage * PAGE_SIZE,
    search: localDebouncedSearch || undefined,
    sourceBoard: localSource || undefined,
  }, { enabled: tab === "local" });

  // Contact detail from Databricks
  const { data: detail, isLoading: loadingDetail } = trpc.contacts.databricksDetail.useQuery(
    { contactId: selectedContact! },
    { enabled: !!selectedContact }
  );

  const boardOptions = useMemo(() => {
    if (!boards?.rows) return [];
    return boards.rows.map((r: any) => ({ label: String(r[0]), count: parseInt(r[1]) }));
  }, [boards]);

  const dbContacts = dbData?.data?.rows || [];
  const dbTotal = dbData?.total || 0;
  const dbTotalPages = Math.ceil(dbTotal / PAGE_SIZE);

  const localContacts = localData?.contacts || [];
  const localTotal = localData?.total || 0;
  const localTotalPages = Math.ceil(localTotal / PAGE_SIZE);

  const hasFilters = sourceBoard || role || hasPhone || hasEmail;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Network Contacts</h1>
        <p className="text-muted-foreground text-sm">Search and filter across 220K+ contacts</p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v)}>
        <TabsList>
          <TabsTrigger value="databricks">Databricks ({dbTotal.toLocaleString()})</TabsTrigger>
          <TabsTrigger value="local">Local Synced ({localTotal.toLocaleString()})</TabsTrigger>
        </TabsList>

        {/* ─── Databricks Tab ─── */}
        <TabsContent value="databricks" className="space-y-4">
          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search by name, phone, email..." value={search} onChange={(e) => handleSearch(e.target.value)} className="pl-9" />
                </div>
                <Select value={sortBy} onValueChange={(v) => { setSortBy(v); setPage(0); }}>
                  <SelectTrigger className="w-[160px]"><SelectValue placeholder="Sort by" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="last_seen_at">Last Seen</SelectItem>
                    <SelectItem value="first_seen_at">First Seen</SelectItem>
                    <SelectItem value="full_name">Name</SelectItem>
                    <SelectItem value="confidence_score">Confidence</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" size="icon" onClick={() => setSortDir(d => d === "DESC" ? "ASC" : "DESC")}>
                  {sortDir === "DESC" ? "↓" : "↑"}
                </Button>
              </div>
              <div className="flex gap-2 flex-wrap items-center">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <Select value={sourceBoard} onValueChange={(v) => { setSourceBoard(v === "all" ? "" : v); setPage(0); }}>
                  <SelectTrigger className="w-[180px] h-8 text-xs"><SelectValue placeholder="Source Board" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Boards</SelectItem>
                    {boardOptions.map((b: any) => (<SelectItem key={b.label} value={b.label}>{b.label} ({b.count.toLocaleString()})</SelectItem>))}
                  </SelectContent>
                </Select>
                <Select value={role} onValueChange={(v) => { setRole(v === "all" ? "" : v); setPage(0); }}>
                  <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue placeholder="Role" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Roles</SelectItem>
                    <SelectItem value="Buyer">Buyer</SelectItem>
                    <SelectItem value="Seller">Seller</SelectItem>
                    <SelectItem value="Agent">Agent</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant={hasPhone ? "default" : "outline"} size="sm" className="h-8 text-xs" onClick={() => { setHasPhone(!hasPhone); setPage(0); }}>
                  <Phone className="h-3 w-3 mr-1" /> Has Phone
                </Button>
                <Button variant={hasEmail ? "default" : "outline"} size="sm" className="h-8 text-xs" onClick={() => { setHasEmail(!hasEmail); setPage(0); }}>
                  <Mail className="h-3 w-3 mr-1" /> Has Email
                </Button>
                {hasFilters && (
                  <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => { setSourceBoard(""); setRole(""); setHasPhone(false); setHasEmail(false); setPage(0); }}>
                    <X className="h-3 w-3 mr-1" /> Clear
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {dbLoading ? (
                <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin h-6 w-6" /></div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="text-left p-3 font-medium">Name</th>
                        <th className="text-left p-3 font-medium">Phone</th>
                        <th className="text-left p-3 font-medium">Email</th>
                        <th className="text-left p-3 font-medium">Roles</th>
                        <th className="text-left p-3 font-medium">Buyer Status</th>
                        <th className="text-left p-3 font-medium">Source</th>
                        <th className="text-left p-3 font-medium">Score</th>
                        <th className="text-left p-3 font-medium">Last Seen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dbContacts.map((row: any, i: number) => (
                        <tr key={i} className="border-b hover:bg-muted/30 cursor-pointer transition-colors" onClick={() => setSelectedContact(row[0])}>
                          <td className="p-3 font-medium">{row[1] || "—"}</td>
                          <td className="p-3 text-muted-foreground font-mono text-xs">{row[2] || "—"}</td>
                          <td className="p-3 text-muted-foreground text-xs">{row[3] || "—"}</td>
                          <td className="p-3">{row[4] ? <Badge variant="outline" className="text-xs">{row[4]}</Badge> : "—"}</td>
                          <td className="p-3">{row[5] ? <Badge className="text-xs">{row[5]}</Badge> : "—"}</td>
                          <td className="p-3 text-xs text-muted-foreground max-w-[150px] truncate">{row[8] || "—"}</td>
                          <td className="p-3">{row[9] ? <span className="text-xs font-mono">{parseFloat(row[9]).toFixed(1)}</span> : "—"}</td>
                          <td className="p-3 text-xs text-muted-foreground">{row[11] ? new Date(row[11]).toLocaleDateString() : "—"}</td>
                        </tr>
                      ))}
                      {dbContacts.length === 0 && (<tr><td colSpan={8} className="p-8 text-center text-muted-foreground">No contacts found</td></tr>)}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, dbTotal)} of {dbTotal.toLocaleString()}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /> Prev</Button>
              <Button variant="outline" size="sm" disabled={page >= dbTotalPages - 1} onClick={() => setPage(p => p + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        </TabsContent>

        {/* ─── Local Tab ─── */}
        <TabsContent value="local" className="space-y-4">
          <Card>
            <CardContent className="pt-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search local contacts..." value={localSearch} onChange={(e) => handleSearch(e.target.value, true)} className="pl-9" />
                </div>
                <Select value={localSource} onValueChange={(v) => { setLocalSource(v === "all" ? "" : v); setLocalPage(0); }}>
                  <SelectTrigger className="w-[180px]"><SelectValue placeholder="All Sources" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Sources</SelectItem>
                    <SelectItem value="SEEKING_DUBAI">SEEKING DUBAI</SelectItem>
                    <SelectItem value="MASTER_CONTACTS_SHARD30">MASTER SHARD30</SelectItem>
                    <SelectItem value="NETWORK_MANAGER">NETWORK MANAGER</SelectItem>
                    <SelectItem value="LEAD_TANK">LEAD TANK</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              {localLoading ? (
                <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin h-6 w-6" /></div>
              ) : localContacts.length === 0 ? (
                <div className="flex items-center justify-center h-64 text-muted-foreground">No local contacts. Run Monday Sync first.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="text-left p-3 font-medium">Name</th>
                        <th className="text-left p-3 font-medium">Phone</th>
                        <th className="text-left p-3 font-medium">Email</th>
                        <th className="text-left p-3 font-medium">Source</th>
                        <th className="text-left p-3 font-medium">Status</th>
                        <th className="text-left p-3 font-medium">Area</th>
                        <th className="text-left p-3 font-medium">Agent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {localContacts.map((c: any) => (
                        <tr key={c.id} className="border-b hover:bg-muted/30 cursor-pointer transition-colors">
                          <td className="p-3 font-medium">{c.fullName || "—"}</td>
                          <td className="p-3 text-muted-foreground font-mono text-xs">{c.phoneNormalized || "—"}</td>
                          <td className="p-3 text-muted-foreground text-xs">{c.emailNormalized || "—"}</td>
                          <td className="p-3"><Badge variant="outline" className="text-xs">{(c.sourceBoard || "").replace(/_/g, " ")}</Badge></td>
                          <td className="p-3">{c.buyerStatus ? <Badge className="text-xs">{c.buyerStatus}</Badge> : "—"}</td>
                          <td className="p-3 text-muted-foreground text-xs">{c.area || "—"}</td>
                          <td className="p-3 text-muted-foreground text-xs">{c.assignedAgent || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {localTotalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Showing {localPage * PAGE_SIZE + 1}–{Math.min((localPage + 1) * PAGE_SIZE, localTotal)} of {localTotal.toLocaleString()}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={localPage === 0} onClick={() => setLocalPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /> Prev</Button>
                <Button variant="outline" size="sm" disabled={localPage >= localTotalPages - 1} onClick={() => setLocalPage(p => p + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Contact Detail Dialog */}
      <Dialog open={!!selectedContact} onOpenChange={() => setSelectedContact(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><User className="h-5 w-5" /> Contact Detail</DialogTitle>
          </DialogHeader>
          {loadingDetail ? (
            <div className="flex items-center justify-center h-32"><Loader2 className="animate-spin" /></div>
          ) : detail?.contact?.rows?.[0] ? (
            <ScrollArea className="max-h-[60vh]">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {detail.contact.columns.map((col: string, i: number) => {
                    const val = detail.contact.rows[0][i];
                    if (!val) return null;
                    return (
                      <div key={col}>
                        <span className="text-muted-foreground text-xs">{col.replace(/_/g, " ")}</span>
                        <div className="font-medium">{String(val)}</div>
                      </div>
                    );
                  })}
                </div>
                {detail.timeline?.rows?.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-sm mb-2 flex items-center gap-2"><Clock className="h-4 w-4" /> Timeline ({detail.timeline.rows.length} events)</h3>
                    <div className="space-y-2">
                      {detail.timeline.rows.slice(0, 20).map((ev: any, i: number) => (
                        <div key={i} className="border rounded p-2 text-xs">
                          <div className="flex justify-between">
                            <Badge variant="outline" className="text-xs">{ev[3] || "event"}</Badge>
                            <span className="text-muted-foreground">{ev[1] ? new Date(ev[1]).toLocaleString() : ""}</span>
                          </div>
                          <div className="mt-1">{ev[4] || ev[5] || "Activity recorded"}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          ) : (
            <div className="text-center text-muted-foreground py-8">Contact not found</div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
