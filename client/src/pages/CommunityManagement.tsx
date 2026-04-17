/**
 * Community Management Page
 * - View all communities with buyer/seller stats
 * - Rename communities
 * - Merge similar communities
 * - Edit zone assignments inline
 */
import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { ZONES, UNASSIGNED_ZONE, type Zone } from "@/hooks/useZoneStore";
import { useLocation } from "wouter";
import {
  Building2,
  ArrowLeft,
  Search,
  Edit3,
  Merge,
  Check,
  X,
  Users,
  TrendingUp,
  TrendingDown,
  MapPin,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type CommunityDetail = {
  id: number;
  name: string;
  contactCount: number;
  propertyCount: number;
  buyers: number;
  sellers: number;
  zoneId: string | null;
};

export default function CommunityManagement() {
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();

  // Data queries
  const communitiesQuery = trpc.communities.details.useQuery();
  const communities = (communitiesQuery.data ?? []) as CommunityDetail[];

  // Mutations
  const renameMutation = trpc.communities.rename.useMutation({
    onSuccess: () => {
      utils.communities.details.invalidate();
      utils.communities.list.invalidate();
      utils.zones.list.invalidate();
      utils.dashboard.stats.invalidate();
      toast.success("Community renamed successfully");
    },
    onError: err => toast.error(`Rename failed: ${err.message}`),
  });

  const mergeMutation = trpc.communities.merge.useMutation({
    onSuccess: () => {
      utils.communities.details.invalidate();
      utils.communities.list.invalidate();
      utils.zones.list.invalidate();
      utils.dashboard.stats.invalidate();
      toast.success("Communities merged successfully");
      setMergeMode(false);
      setMergeSelected([]);
      setMergeTarget("");
    },
    onError: err => toast.error(`Merge failed: ${err.message}`),
  });

  const zoneAssignMutation = trpc.zones.assign.useMutation({
    onSuccess: () => {
      utils.communities.details.invalidate();
      utils.zones.list.invalidate();
      utils.dashboard.stats.invalidate();
      toast.success("Zone updated");
    },
  });

  const zoneUnassignMutation = trpc.zones.unassign.useMutation({
    onSuccess: () => {
      utils.communities.details.invalidate();
      utils.zones.list.invalidate();
      utils.dashboard.stats.invalidate();
      toast.success("Zone removed");
    },
  });

  // State
  const [searchQuery, setSearchQuery] = useState("");
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeSelected, setMergeSelected] = useState<string[]>([]);
  const [mergeTarget, setMergeTarget] = useState("");
  const [sortField, setSortField] = useState<
    "name" | "contacts" | "properties" | "buyers" | "sellers"
  >("contacts");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [zoneDropdown, setZoneDropdown] = useState<string | null>(null);

  // Filter and sort
  const filtered = useMemo(() => {
    let list = [...communities];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(c => c.name.toLowerCase().includes(q));
    }
    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "contacts":
          cmp = a.contactCount - b.contactCount;
          break;
        case "properties":
          cmp = a.propertyCount - b.propertyCount;
          break;
        case "buyers":
          cmp = a.buyers - b.buyers;
          break;
        case "sellers":
          cmp = a.sellers - b.sellers;
          break;
      }
      return sortDir === "desc" ? -cmp : cmp;
    });
    return list;
  }, [communities, searchQuery, sortField, sortDir]);

  // Totals
  const totals = useMemo(() => {
    return communities.reduce(
      (acc, c) => ({
        contacts: acc.contacts + c.contactCount,
        properties: acc.properties + c.propertyCount,
        buyers: acc.buyers + c.buyers,
        sellers: acc.sellers + c.sellers,
      }),
      { contacts: 0, properties: 0, buyers: 0, sellers: 0 }
    );
  }, [communities]);

  const getZone = (zoneId: string | null): Zone => {
    if (!zoneId) return UNASSIGNED_ZONE;
    return ZONES.find(z => z.id === zoneId) || UNASSIGNED_ZONE;
  };

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortDir(d => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const SortIcon = ({ field }: { field: typeof sortField }) => {
    if (sortField !== field) return null;
    return sortDir === "desc" ? (
      <ChevronDown className="w-3.5 h-3.5 inline ml-0.5" />
    ) : (
      <ChevronUp className="w-3.5 h-3.5 inline ml-0.5" />
    );
  };

  const handleRenameStart = (name: string) => {
    setRenameId(name);
    setRenameValue(name);
  };

  const handleRenameConfirm = () => {
    if (!renameId || !renameValue.trim() || renameValue === renameId) {
      setRenameId(null);
      return;
    }
    renameMutation.mutate({ oldName: renameId, newName: renameValue.trim() });
    setRenameId(null);
  };

  const handleMergeToggle = (name: string) => {
    setMergeSelected(prev =>
      prev.includes(name) ? prev.filter(n => n !== name) : [...prev, name]
    );
  };

  const handleMergeConfirm = () => {
    if (mergeSelected.length < 2 || !mergeTarget) {
      toast.error("Select at least 2 communities and a target name");
      return;
    }
    const sources = mergeSelected.filter(n => n !== mergeTarget);
    mergeMutation.mutate({ sourceNames: sources, targetName: mergeTarget });
  };

  const handleZoneChange = (communityName: string, zoneId: string | null) => {
    if (zoneId) {
      zoneAssignMutation.mutate({ communityName, zoneId });
    } else {
      zoneUnassignMutation.mutate({ communityName });
    }
    setZoneDropdown(null);
  };

  if (communitiesQuery.isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      {/* Header */}
      <div className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/")}
              className="p-2 rounded-lg hover:bg-slate-100 transition"
            >
              <ArrowLeft className="w-5 h-5 text-slate-600" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-blue-600" />
                Community Management
              </h1>
              <p className="text-sm text-slate-500">
                {communities.length} communities
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {mergeMode ? (
              <>
                <span className="text-sm text-amber-600 font-medium">
                  {mergeSelected.length} selected for merge
                </span>
                {mergeSelected.length >= 2 && (
                  <select
                    className="text-sm border border-amber-300 rounded-lg px-3 py-1.5 bg-amber-50"
                    value={mergeTarget}
                    onChange={e => setMergeTarget(e.target.value)}
                  >
                    <option value="">Merge into...</option>
                    {mergeSelected.map(n => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                )}
                <Button
                  size="sm"
                  onClick={handleMergeConfirm}
                  disabled={
                    mergeSelected.length < 2 ||
                    !mergeTarget ||
                    mergeMutation.isPending
                  }
                  className="bg-amber-500 hover:bg-amber-600 text-white"
                >
                  {mergeMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Merge className="w-4 h-4 mr-1" />
                  )}
                  Merge
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setMergeMode(false);
                    setMergeSelected([]);
                    setMergeTarget("");
                  }}
                >
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setMergeMode(true)}
                className="text-amber-600 border-amber-300 hover:bg-amber-50"
              >
                <Merge className="w-4 h-4 mr-1" />
                Merge Communities
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-slate-500 text-sm mb-1">
              <Users className="w-4 h-4" /> Total Contacts
            </div>
            <div className="text-2xl font-bold text-slate-800">
              {totals.contacts.toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-slate-500 text-sm mb-1">
              <Building2 className="w-4 h-4" /> Total Properties
            </div>
            <div className="text-2xl font-bold text-slate-800">
              {totals.properties.toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-green-200 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-green-600 text-sm mb-1">
              <TrendingUp className="w-4 h-4" /> Total Buyers
            </div>
            <div className="text-2xl font-bold text-green-700">
              {totals.buyers.toLocaleString()}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-red-200 p-4 shadow-sm">
            <div className="flex items-center gap-2 text-red-500 text-sm mb-1">
              <TrendingDown className="w-4 h-4" /> Total Sellers
            </div>
            <div className="text-2xl font-bold text-red-600">
              {totals.sellers.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search communities..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
            />
          </div>
        </div>

        {/* Merge warning */}
        {mergeMode && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-amber-700">
              <strong>Merge Mode:</strong> Select 2 or more communities to
              merge, then choose which one to keep as the target. All contacts
              and properties from the other communities will be moved to the
              target. This action cannot be undone.
            </div>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {mergeMode && (
                    <th className="px-4 py-3 text-left w-10">
                      <span className="text-xs text-slate-500">Select</span>
                    </th>
                  )}
                  <th
                    className="px-4 py-3 text-left cursor-pointer hover:bg-slate-100 transition"
                    onClick={() => handleSort("name")}
                  >
                    <span className="font-semibold text-slate-600">
                      Community <SortIcon field="name" />
                    </span>
                  </th>
                  <th className="px-4 py-3 text-left">
                    <span className="font-semibold text-slate-600">Zone</span>
                  </th>
                  <th
                    className="px-4 py-3 text-right cursor-pointer hover:bg-slate-100 transition"
                    onClick={() => handleSort("contacts")}
                  >
                    <span className="font-semibold text-slate-600">
                      Contacts <SortIcon field="contacts" />
                    </span>
                  </th>
                  <th
                    className="px-4 py-3 text-right cursor-pointer hover:bg-slate-100 transition"
                    onClick={() => handleSort("properties")}
                  >
                    <span className="font-semibold text-slate-600">
                      Properties <SortIcon field="properties" />
                    </span>
                  </th>
                  <th
                    className="px-4 py-3 text-right cursor-pointer hover:bg-slate-100 transition"
                    onClick={() => handleSort("buyers")}
                  >
                    <span className="font-semibold text-green-600">
                      Buyers <SortIcon field="buyers" />
                    </span>
                  </th>
                  <th
                    className="px-4 py-3 text-right cursor-pointer hover:bg-slate-100 transition"
                    onClick={() => handleSort("sellers")}
                  >
                    <span className="font-semibold text-red-500">
                      Sellers <SortIcon field="sellers" />
                    </span>
                  </th>
                  <th className="px-4 py-3 text-center w-20">
                    <span className="font-semibold text-slate-600">
                      Actions
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c, idx) => {
                  const zone = getZone(c.zoneId);
                  const isRenaming = renameId === c.name;
                  const isMergeSelected = mergeSelected.includes(c.name);

                  return (
                    <tr
                      key={c.name}
                      className={`border-b border-slate-100 transition ${
                        isMergeSelected
                          ? "bg-amber-50"
                          : idx % 2 === 0
                            ? "bg-white"
                            : "bg-slate-50/50"
                      } hover:bg-blue-50/50`}
                    >
                      {mergeMode && (
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={isMergeSelected}
                            onChange={() => handleMergeToggle(c.name)}
                            className="w-4 h-4 rounded border-slate-300 text-amber-500 focus:ring-amber-400"
                          />
                        </td>
                      )}
                      <td className="px-4 py-3">
                        {isRenaming ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={renameValue}
                              onChange={e => setRenameValue(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === "Enter") handleRenameConfirm();
                                if (e.key === "Escape") setRenameId(null);
                              }}
                              className="px-2 py-1 border border-blue-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 w-64"
                              autoFocus
                            />
                            <button
                              onClick={handleRenameConfirm}
                              className="p-1 text-green-600 hover:bg-green-50 rounded"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setRenameId(null)}
                              className="p-1 text-red-500 hover:bg-red-50 rounded"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="font-medium text-slate-800">
                            {c.name}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 relative">
                        <button
                          onClick={() =>
                            setZoneDropdown(
                              zoneDropdown === c.name ? null : c.name
                            )
                          }
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition hover:opacity-80"
                          style={{
                            backgroundColor: zone.bgLight,
                            color: zone.color,
                          }}
                        >
                          <span>{zone.icon}</span>
                          <span>{zone.name}</span>
                          <ChevronDown className="w-3 h-3" />
                        </button>
                        {zoneDropdown === c.name && (
                          <div className="absolute top-full left-4 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1 min-w-[180px]">
                            {ZONES.map(z => (
                              <button
                                key={z.id}
                                onClick={() => handleZoneChange(c.name, z.id)}
                                className={`w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-slate-50 transition ${
                                  c.zoneId === z.id
                                    ? "bg-blue-50 font-medium"
                                    : ""
                                }`}
                              >
                                <span>{z.icon}</span>
                                <span>{z.name}</span>
                                {c.zoneId === z.id && (
                                  <Check className="w-3.5 h-3.5 text-blue-500 ml-auto" />
                                )}
                              </button>
                            ))}
                            <hr className="my-1 border-slate-100" />
                            <button
                              onClick={() => handleZoneChange(c.name, null)}
                              className="w-full text-left px-3 py-2 text-sm flex items-center gap-2 hover:bg-slate-50 transition text-slate-500"
                            >
                              <span>📌</span>
                              <span>Unassigned</span>
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700">
                        {c.contactCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700">
                        {c.propertyCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono text-green-700">
                          {c.buyers.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-mono text-red-600">
                          {c.sellers.toLocaleString()}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {!mergeMode && (
                          <button
                            onClick={() => handleRenameStart(c.name)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Rename community"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Click outside to close zone dropdown */}
      {zoneDropdown && (
        <div
          className="fixed inset-0 z-10"
          onClick={() => setZoneDropdown(null)}
        />
      )}
    </div>
  );
}
