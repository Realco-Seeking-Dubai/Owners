import { trpc } from "@/lib/trpc";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Loader2, MapPin, ChevronRight, Globe, Building2, Plus, Pencil,
  Trash2, ArrowRightLeft, X, GripVertical, FolderTree, Search
} from "lucide-react";

type ZoneItem = {
  id: number;
  code: string;
  label: string;
  color: string;
  sortOrder: number;
  areas: { id: number; name: string }[];
  masterProjects: { id: number; name: string; area: string | null }[];
};

export default function ZonesPage() {
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);

  // Dialogs
  const [showAddZone, setShowAddZone] = useState(false);
  const [showEditZone, setShowEditZone] = useState<ZoneItem | null>(null);
  const [showAddArea, setShowAddArea] = useState<ZoneItem | null>(null);
  const [showAddProject, setShowAddProject] = useState<ZoneItem | null>(null);
  const [showMoveArea, setShowMoveArea] = useState<{ areaId: number; name: string; currentZoneId: number } | null>(null);
  const [showMoveProject, setShowMoveProject] = useState<{ projectId: number; name: string; currentZoneId: number } | null>(null);
  const [areaSearch, setAreaSearch] = useState("");

  const utils = trpc.useUtils();
  const { data: zonesData, isLoading } = trpc.zones.list.useQuery();
  const { data: dldAreas, isLoading: areasLoading } = trpc.zones.dldAreas.useQuery();
  const { data: areaTransactions, isLoading: txnLoading } = trpc.transactions.list.useQuery(
    { area: selectedArea || "", limit: 20, offset: 0 },
    { enabled: !!selectedArea }
  );

  // Mutations
  const createZone = trpc.zones.create.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); setShowAddZone(false); toast.success("Zone created"); } });
  const updateZone = trpc.zones.update.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); setShowEditZone(null); toast.success("Zone updated"); } });
  const deleteZone = trpc.zones.delete.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); toast.success("Zone deleted"); } });
  const addArea = trpc.zones.addArea.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); setShowAddArea(null); toast.success("Area added"); } });
  const removeArea = trpc.zones.removeArea.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); toast.success("Area removed"); } });
  const moveArea = trpc.zones.moveArea.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); setShowMoveArea(null); toast.success("Area moved"); } });
  const addProject = trpc.zones.addMasterProject.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); setShowAddProject(null); toast.success("Master Project added"); } });
  const removeProject = trpc.zones.removeMasterProject.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); toast.success("Master Project removed"); } });
  const moveProject = trpc.zones.moveMasterProject.useMutation({ onSuccess: () => { utils.zones.list.invalidate(); setShowMoveProject(null); toast.success("Master Project moved"); } });

  const zones = (zonesData || []) as ZoneItem[];
  const currentZone = zones.find(z => z.id.toString() === selectedZone);

  const dldAreaList = useMemo(() => {
    if (!dldAreas?.rows) return [];
    return dldAreas.rows.map((r: any) => ({ id: String(r[0]), nameEn: String(r[1]), nameAr: String(r[2] || "") }));
  }, [dldAreas]);

  // All assigned area names for reference
  const allAssignedAreas = useMemo(() => {
    return zones.flatMap(z => z.areas.map(a => a.name));
  }, [zones]);

  const totalAreas = zones.reduce((s, z) => s + z.areas.length, 0);
  const totalProjects = zones.reduce((s, z) => s + z.masterProjects.length, 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Globe className="h-6 w-6" /> Zones & Areas
          </h1>
          <p className="text-muted-foreground text-sm">
            {zones.length} zones · {totalAreas} areas · {totalProjects} master projects · {dldAreaList.length} DLD areas
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={editMode ? "default" : "outline"}
            size="sm"
            onClick={() => setEditMode(!editMode)}
            className="gap-1.5"
          >
            <Pencil className="h-3.5 w-3.5" />
            {editMode ? "Done Editing" : "Edit Zones"}
          </Button>
          {editMode && (
            <Button size="sm" onClick={() => setShowAddZone(true)} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Add Zone
            </Button>
          )}
        </div>
      </div>

      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-sm">
        <Button variant="ghost" size="sm" className="text-xs" onClick={() => { setSelectedZone(null); setSelectedArea(null); }}>
          All Zones
        </Button>
        {selectedZone && (
          <>
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
            <Button variant="ghost" size="sm" className="text-xs" onClick={() => setSelectedArea(null)}>
              {currentZone?.label || selectedZone}
            </Button>
          </>
        )}
        {selectedArea && (
          <>
            <ChevronRight className="h-3 w-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">{selectedArea}</span>
          </>
        )}
      </div>

      {/* Zone Grid */}
      {!selectedZone && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {zones.map((zone) => (
            <Card
              key={zone.id}
              className="cursor-pointer hover:border-primary/50 transition-all relative overflow-hidden"
              onClick={() => !editMode && setSelectedZone(zone.id.toString())}
            >
              {/* Color bar */}
              <div className="h-1.5" style={{ backgroundColor: zone.color }} />
              <CardContent className="pt-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className="font-mono text-xs"
                      style={{ borderColor: zone.color, color: zone.color }}
                    >
                      {zone.code}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {zone.areas.length} areas · {zone.masterProjects.length} projects
                    </span>
                  </div>
                  {editMode && (
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={(e) => { e.stopPropagation(); setShowEditZone(zone); }}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); if (confirm(`Delete zone "${zone.label}"? All areas and projects will be removed.`)) deleteZone.mutate({ id: zone.id }); }}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                </div>
                <h3 className="font-semibold text-sm mb-2">{zone.label}</h3>

                {/* Areas */}
                <div className="flex flex-wrap gap-1 mb-2">
                  {zone.areas.slice(0, 5).map((a) => (
                    <span key={a.id} className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground flex items-center gap-0.5">
                      <MapPin className="h-2 w-2" />{a.name}
                    </span>
                  ))}
                  {zone.areas.length > 5 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">+{zone.areas.length - 5} more</span>
                  )}
                </div>

                {/* Master Projects preview */}
                {zone.masterProjects.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {zone.masterProjects.slice(0, 4).map((p) => (
                      <span key={p.id} className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 flex items-center gap-0.5">
                        <FolderTree className="h-2 w-2" />{p.name}
                      </span>
                    ))}
                    {zone.masterProjects.length > 4 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600">+{zone.masterProjects.length - 4} more</span>
                    )}
                  </div>
                )}

                {editMode && (
                  <div className="flex gap-1 mt-3 pt-2 border-t">
                    <Button variant="outline" size="sm" className="text-[10px] h-6 gap-1 flex-1" onClick={(e) => { e.stopPropagation(); setShowAddArea(zone); }}>
                      <Plus className="h-2.5 w-2.5" /> Area
                    </Button>
                    <Button variant="outline" size="sm" className="text-[10px] h-6 gap-1 flex-1" onClick={(e) => { e.stopPropagation(); setShowAddProject(zone); }}>
                      <Plus className="h-2.5 w-2.5" /> Project
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Zone Detail View */}
      {selectedZone && !selectedArea && currentZone && (
        <div className="space-y-4">
          {/* Zone header with edit */}
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-2 rounded-full" style={{ backgroundColor: currentZone.color }} />
                  <div>
                    <h2 className="font-semibold text-lg">{currentZone.label}</h2>
                    <p className="text-xs text-muted-foreground">{currentZone.areas.length} areas · {currentZone.masterProjects.length} master projects</p>
                  </div>
                </div>
                {editMode && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="gap-1" onClick={() => setShowAddArea(currentZone)}>
                      <Plus className="h-3.5 w-3.5" /> Add Area
                    </Button>
                    <Button size="sm" variant="outline" className="gap-1" onClick={() => setShowAddProject(currentZone)}>
                      <Plus className="h-3.5 w-3.5" /> Add Master Project
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Areas Section */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <MapPin className="h-4 w-4" /> Areas ({currentZone.areas.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {currentZone.areas.map((area) => (
                  <div key={area.id} className="flex items-center gap-1 group">
                    <Button
                      variant="outline"
                      size="sm"
                      className="justify-start text-xs h-9 flex-1"
                      onClick={() => !editMode && setSelectedArea(area.name)}
                    >
                      <Building2 className="h-3 w-3 mr-1.5 shrink-0" /> {area.name}
                    </Button>
                    {editMode && (
                      <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="Move to another zone"
                          onClick={() => setShowMoveArea({ areaId: area.id, name: area.name, currentZoneId: currentZone.id })}>
                          <ArrowRightLeft className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive" title="Remove"
                          onClick={() => { if (confirm(`Remove "${area.name}" from ${currentZone.label}?`)) removeArea.mutate({ areaId: area.id }); }}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Master Projects Section */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FolderTree className="h-4 w-4" /> Master Projects ({currentZone.masterProjects.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {currentZone.masterProjects.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No master projects assigned to this zone yet.
                  {editMode && " Click 'Add Master Project' above to add one."}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {currentZone.masterProjects.map((proj) => (
                    <div key={proj.id} className="flex items-center gap-1 group">
                      <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-md border text-sm hover:bg-muted/50 transition-colors">
                        <FolderTree className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium text-xs truncate">{proj.name}</p>
                          {proj.area && <p className="text-[10px] text-muted-foreground truncate">{proj.area}</p>}
                        </div>
                      </div>
                      {editMode && (
                        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" title="Move to another zone"
                            onClick={() => setShowMoveProject({ projectId: proj.id, name: proj.name, currentZoneId: currentZone.id })}>
                            <ArrowRightLeft className="h-3 w-3" />
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive" title="Remove"
                            onClick={() => { if (confirm(`Remove "${proj.name}" from ${currentZone.label}?`)) removeProject.mutate({ projectId: proj.id }); }}>
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Area Detail - Transactions */}
      {selectedArea && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">{selectedArea} — Recent Transactions</CardTitle>
                <Badge variant="outline">{areaTransactions?.total?.toLocaleString() || "..."} total</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {txnLoading ? (
                <div className="flex items-center justify-center h-48"><Loader2 className="animate-spin h-6 w-6" /></div>
              ) : (areaTransactions?.data?.rows?.length || 0) === 0 ? (
                <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">No transactions found for this area</div>
              ) : (
                <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-background">
                      <tr className="border-b bg-muted/50">
                        {(areaTransactions?.data?.columns || []).slice(0, 10).map((col: string, i: number) => (
                          <th key={i} className="text-left p-2 font-medium text-xs whitespace-nowrap">{col.replace(/_/g, " ")}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(areaTransactions?.data?.rows || []).map((row: any[], ri: number) => (
                        <tr key={ri} className="border-b hover:bg-muted/30 transition-colors">
                          {row.slice(0, 10).map((cell: any, ci: number) => (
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
        </div>
      )}

      {/* DLD Areas Reference */}
      {!selectedZone && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">DLD Areas Lookup ({dldAreaList.length} areas)</CardTitle>
              <div className="relative w-48">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search DLD areas..."
                  className="h-7 text-xs pl-7"
                  value={areaSearch}
                  onChange={(e) => setAreaSearch(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {areasLoading ? (
              <div className="flex items-center justify-center h-32"><Loader2 className="animate-spin h-5 w-5" /></div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-1 max-h-[300px] overflow-y-auto">
                {dldAreaList
                  .filter((a: any) => !areaSearch || a.nameEn.toLowerCase().includes(areaSearch.toLowerCase()))
                  .map((a: any) => {
                    const isAssigned = allAssignedAreas.includes(a.nameEn);
                    return (
                      <div
                        key={a.id}
                        className={`text-xs p-1.5 rounded truncate ${isAssigned ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20" : "bg-muted/50"}`}
                        title={`${a.nameEn} / ${a.nameAr}${isAssigned ? " (assigned)" : ""}`}
                      >
                        {a.nameEn}
                        {isAssigned && <span className="text-[8px] ml-1">✓</span>}
                      </div>
                    );
                  })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ═══ Dialogs ═══ */}

      {/* Add Zone Dialog */}
      <AddZoneDialog
        open={showAddZone}
        onClose={() => setShowAddZone(false)}
        onSubmit={(data) => createZone.mutate(data)}
        loading={createZone.isPending}
      />

      {/* Edit Zone Dialog */}
      <EditZoneDialog
        zone={showEditZone}
        onClose={() => setShowEditZone(null)}
        onSubmit={(data) => updateZone.mutate(data)}
        loading={updateZone.isPending}
      />

      {/* Add Area Dialog */}
      <AddItemDialog
        open={!!showAddArea}
        title={`Add Area to ${showAddArea?.label || ""}`}
        label="Area Name"
        placeholder="e.g., Downtown Dubai"
        onClose={() => setShowAddArea(null)}
        onSubmit={(name) => showAddArea && addArea.mutate({ zoneId: showAddArea.id, areaName: name })}
        loading={addArea.isPending}
        suggestions={dldAreaList.map((a: any) => a.nameEn).filter((n: string) => !allAssignedAreas.includes(n))}
      />

      {/* Add Master Project Dialog */}
      <AddProjectDialog
        open={!!showAddProject}
        zone={showAddProject}
        areas={showAddProject?.areas || []}
        onClose={() => setShowAddProject(null)}
        onSubmit={(name, area) => showAddProject && addProject.mutate({ zoneId: showAddProject.id, projectName: name, areaName: area })}
        loading={addProject.isPending}
      />

      {/* Move Area Dialog */}
      <MoveDialog
        open={!!showMoveArea}
        title={`Move "${showMoveArea?.name}" to another zone`}
        zones={zones}
        currentZoneId={showMoveArea?.currentZoneId || 0}
        onClose={() => setShowMoveArea(null)}
        onSubmit={(newZoneId) => showMoveArea && moveArea.mutate({ areaId: showMoveArea.areaId, newZoneId })}
        loading={moveArea.isPending}
      />

      {/* Move Project Dialog */}
      <MoveDialog
        open={!!showMoveProject}
        title={`Move "${showMoveProject?.name}" to another zone`}
        zones={zones}
        currentZoneId={showMoveProject?.currentZoneId || 0}
        onClose={() => setShowMoveProject(null)}
        onSubmit={(newZoneId) => showMoveProject && moveProject.mutate({ projectId: showMoveProject.projectId, newZoneId })}
        loading={moveProject.isPending}
      />
    </div>
  );
}

// ═══ Add Zone Dialog ═══
function AddZoneDialog({ open, onClose, onSubmit, loading }: {
  open: boolean; onClose: () => void;
  onSubmit: (data: { code: string; label: string; color: string }) => void;
  loading: boolean;
}) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [color, setColor] = useState("#6B7280");

  const handleSubmit = () => {
    if (!code.trim() || !label.trim()) return;
    onSubmit({ code: code.trim().toUpperCase(), label: label.trim(), color });
    setCode(""); setLabel(""); setColor("#6B7280");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Add New Zone</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Zone Code</label>
            <Input placeholder="e.g., CORE" value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Zone Label</label>
            <Input placeholder="e.g., Core & Downtown" value={label} onChange={(e) => setLabel(e.target.value)} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Color</label>
            <div className="flex items-center gap-2 mt-1">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
              <Input value={color} onChange={(e) => setColor(e.target.value)} className="flex-1 font-mono text-sm" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <Button onClick={handleSubmit} disabled={loading || !code.trim() || !label.trim()}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create Zone"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══ Edit Zone Dialog ═══
function EditZoneDialog({ zone, onClose, onSubmit, loading }: {
  zone: ZoneItem | null; onClose: () => void;
  onSubmit: (data: { id: number; label?: string; color?: string; code?: string }) => void;
  loading: boolean;
}) {
  const [code, setCode] = useState("");
  const [label, setLabel] = useState("");
  const [color, setColor] = useState("");

  useState(() => {
    if (zone) { setCode(zone.code); setLabel(zone.label); setColor(zone.color); }
  });

  // Reset when zone changes
  if (zone && label === "" && code === "") {
    setCode(zone.code);
    setLabel(zone.label);
    setColor(zone.color);
  }

  return (
    <Dialog open={!!zone} onOpenChange={(v) => { if (!v) { onClose(); setCode(""); setLabel(""); setColor(""); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Edit Zone</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Zone Code</label>
            <Input value={code} onChange={(e) => setCode(e.target.value)} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Zone Label</label>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Color</label>
            <div className="flex items-center gap-2 mt-1">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-12 rounded border cursor-pointer" />
              <Input value={color} onChange={(e) => setColor(e.target.value)} className="flex-1 font-mono text-sm" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <Button onClick={() => zone && onSubmit({ id: zone.id, code, label, color })} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══ Add Item Dialog (for areas) ═══
function AddItemDialog({ open, title, label, placeholder, onClose, onSubmit, loading, suggestions }: {
  open: boolean; title: string; label: string; placeholder: string;
  onClose: () => void; onSubmit: (name: string) => void; loading: boolean;
  suggestions?: string[];
}) {
  const [value, setValue] = useState("");
  const [search, setSearch] = useState("");

  const filteredSuggestions = useMemo(() => {
    if (!suggestions) return [];
    const s = search.toLowerCase();
    return suggestions.filter(n => n.toLowerCase().includes(s)).slice(0, 20);
  }, [suggestions, search]);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { onClose(); setValue(""); setSearch(""); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">{label}</label>
            <Input
              placeholder={placeholder}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="mt-1"
            />
          </div>
          {suggestions && suggestions.length > 0 && (
            <div>
              <label className="text-xs font-medium text-muted-foreground">Or select from DLD areas (unassigned)</label>
              <div className="relative mt-1">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  className="pl-7 h-8 text-xs"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="mt-1 max-h-[150px] overflow-y-auto border rounded-md">
                {filteredSuggestions.map((s) => (
                  <button
                    key={s}
                    className="w-full text-left text-xs px-3 py-1.5 hover:bg-muted/50 transition-colors"
                    onClick={() => setValue(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <Button onClick={() => { onSubmit(value.trim()); setValue(""); setSearch(""); }} disabled={loading || !value.trim()}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══ Add Master Project Dialog ═══
function AddProjectDialog({ open, zone, areas, onClose, onSubmit, loading }: {
  open: boolean; zone: ZoneItem | null;
  areas: { id: number; name: string }[];
  onClose: () => void;
  onSubmit: (name: string, area?: string) => void;
  loading: boolean;
}) {
  const [name, setName] = useState("");
  const [area, setArea] = useState("");

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { onClose(); setName(""); setArea(""); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Add Master Project to {zone?.label}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Project Name</label>
            <Input placeholder="e.g., Burj Khalifa" value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Associated Area (optional)</label>
            <Select value={area} onValueChange={setArea}>
              <SelectTrigger className="mt-1"><SelectValue placeholder="Select area..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No specific area</SelectItem>
                {areas.map((a) => (
                  <SelectItem key={a.id} value={a.name}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <Button onClick={() => { onSubmit(name.trim(), area === "none" ? undefined : area); setName(""); setArea(""); }} disabled={loading || !name.trim()}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add Project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ═══ Move Dialog (for areas and projects) ═══
function MoveDialog({ open, title, zones, currentZoneId, onClose, onSubmit, loading }: {
  open: boolean; title: string; zones: ZoneItem[];
  currentZoneId: number;
  onClose: () => void; onSubmit: (newZoneId: number) => void;
  loading: boolean;
}) {
  const [targetZone, setTargetZone] = useState("");

  const otherZones = zones.filter(z => z.id !== currentZoneId);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { onClose(); setTargetZone(""); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Move to zone</label>
          <Select value={targetZone} onValueChange={setTargetZone}>
            <SelectTrigger className="mt-1"><SelectValue placeholder="Select target zone..." /></SelectTrigger>
            <SelectContent>
              {otherZones.map((z) => (
                <SelectItem key={z.id} value={z.id.toString()}>
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: z.color }} />
                    {z.label} ({z.code})
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <DialogFooter>
          <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
          <Button onClick={() => { onSubmit(parseInt(targetZone)); setTargetZone(""); }} disabled={loading || !targetZone}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Move"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
