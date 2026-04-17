/*
 * Search Bar — Advanced filters, sorting, CSV export
 * Light colorful theme with expandable filter panel
 */
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Search,
  X,
  Building2,
  Users,
  Layers,
  MapPin,
  Filter,
  Download,
  SortAsc,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  ZONES,
  UNASSIGNED_ZONE,
  type ZoneAssignments,
} from "@/hooks/useZoneStore";
import type { Contact, SortField, SortDir } from "@/hooks/useContactsStore";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

interface SearchBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  multiPropertyOnly: boolean;
  onMultiPropertyToggle: (val: boolean) => void;
  totalContacts: number;
  totalCommunities: number;
  multiOwnerCount: number;
  filteredCount: number;
  selectedCommunity: string | null;
  selectedZone: string | null;
  onSelectZone: (zoneId: string | null) => void;
  onResetFilters: () => void;
  assignments: ZoneAssignments;
  sortField: SortField;
  sortDir: SortDir;
  onSortChange: (field: SortField, dir: SortDir) => void;
  countryFilter: string;
  onCountryFilterChange: (val: string) => void;
  propertyTypeFilter: string;
  onPropertyTypeFilterChange: (val: string) => void;
  filteredContacts: Contact[];
  allCountries: string[];
}

function exportToCSV(contacts: Contact[]) {
  const headers = [
    "Name",
    "Mobile",
    "Email",
    "WhatsApp",
    "Secondary Mobile",
    "Country",
    "Total Properties",
    "Communities",
  ];
  const rows = contacts.map(c => {
    return [
      `"${c.name}"`,
      c.mobile,
      c.email || "",
      c.whatsapp || "",
      c.secondaryMobile || "",
      c.country || "",
      c.totalProperties,
      `"${(c.communities ?? []).join(", ")}"`,
    ].join(",");
  });

  const csv = [headers.join(","), ...rows].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `property_owners_export_${new Date().toISOString().split("T")[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  toast.success(`Exported ${contacts.length} contacts to CSV`);
}

export default function SearchBar({
  searchQuery,
  onSearchChange,
  multiPropertyOnly,
  onMultiPropertyToggle,
  totalContacts,
  totalCommunities,
  multiOwnerCount,
  filteredCount,
  selectedCommunity,
  selectedZone,
  onSelectZone,
  onResetFilters,
  assignments,
  sortField,
  sortDir,
  onSortChange,
  countryFilter,
  onCountryFilterChange,
  propertyTypeFilter,
  onPropertyTypeFilterChange,
  filteredContacts,
  allCountries,
}: SearchBarProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const activeFilterCount = [
    selectedCommunity,
    selectedZone,
    multiPropertyOnly,
    countryFilter,
    propertyTypeFilter,
  ].filter(Boolean).length;

  return (
    <div className="border-b border-border bg-white">
      {/* Top stats bar */}
      <div className="px-4 py-2 flex items-center justify-between border-b border-border/50 bg-gray-50/50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary" />
            <span className="font-mono text-xs text-primary font-bold">
              {totalContacts.toLocaleString()}
            </span>
            <span className="text-[10px] text-muted-foreground">contacts</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="font-mono text-xs text-foreground">
              {totalCommunities}
            </span>
            <span className="text-[10px] text-muted-foreground">
              communities
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="font-mono text-xs text-foreground">
              {multiOwnerCount.toLocaleString()}
            </span>
            <span className="text-[10px] text-muted-foreground">
              multi-owners
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs gap-1.5"
            onClick={() => exportToCSV(filteredContacts)}
          >
            <Download className="w-3 h-3" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Search bar */}
      <div className="px-4 py-3 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            placeholder="Search by name, mobile, email, community, country..."
            className="pl-10 pr-10 bg-gray-50 border-border h-9 text-sm font-mono placeholder:font-sans placeholder:text-muted-foreground/50 focus:border-primary/50 focus:ring-primary/20"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Multi-property filter */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-gray-50 border border-border">
          <Switch
            checked={multiPropertyOnly}
            onCheckedChange={onMultiPropertyToggle}
            className="scale-75"
          />
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            Multi-property
          </span>
        </div>

        {/* Advanced filters toggle */}
        <Button
          variant={showAdvanced ? "default" : "outline"}
          size="sm"
          className="h-9 text-xs gap-1.5"
          onClick={() => setShowAdvanced(!showAdvanced)}
        >
          <Filter className="w-3.5 h-3.5" />
          Filters
          {activeFilterCount > 0 && (
            <Badge
              variant="secondary"
              className="h-4 w-4 p-0 flex items-center justify-center text-[9px] bg-primary text-white"
            >
              {activeFilterCount}
            </Badge>
          )}
          {showAdvanced ? (
            <ChevronUp className="w-3 h-3" />
          ) : (
            <ChevronDown className="w-3 h-3" />
          )}
        </Button>

        {/* Sort */}
        <div className="flex items-center gap-1">
          <Select
            value={sortField}
            onValueChange={v => onSortChange(v as SortField, sortDir)}
          >
            <SelectTrigger className="h-9 w-32 text-xs">
              <SortAsc className="w-3 h-3 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">Name</SelectItem>
              <SelectItem value="totalProperties">Properties</SelectItem>
              <SelectItem value="community">Community</SelectItem>
              <SelectItem value="mobile">Mobile</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            className="h-9 w-9 p-0"
            onClick={() =>
              onSortChange(sortField, sortDir === "asc" ? "desc" : "asc")
            }
            title={sortDir === "asc" ? "Ascending" : "Descending"}
          >
            {sortDir === "asc" ? "↑" : "↓"}
          </Button>
        </div>

        {/* Clear all */}
        {(selectedCommunity ||
          searchQuery ||
          multiPropertyOnly ||
          selectedZone ||
          countryFilter ||
          propertyTypeFilter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onResetFilters}
            className="text-xs text-muted-foreground hover:text-foreground h-8"
          >
            Clear all
          </Button>
        )}
      </div>

      {/* Advanced filter panel */}
      <AnimatePresence>
        {showAdvanced && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-3 flex items-center gap-3 flex-wrap">
              {/* Country filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Country:</span>
                <Select
                  value={countryFilter || "all"}
                  onValueChange={v =>
                    onCountryFilterChange(v === "all" ? "" : v)
                  }
                >
                  <SelectTrigger className="h-7 w-44 text-xs">
                    <SelectValue placeholder="All countries" />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    <SelectItem value="all">All countries</SelectItem>
                    {allCountries.map(c => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Property type filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Type:</span>
                <Select
                  value={propertyTypeFilter || "all"}
                  onValueChange={v =>
                    onPropertyTypeFilterChange(v === "all" ? "" : v)
                  }
                >
                  <SelectTrigger className="h-7 w-36 text-xs">
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    <SelectItem value="apartment">Apartment</SelectItem>
                    <SelectItem value="villa">Villa</SelectItem>
                    <SelectItem value="townhouse">Townhouse</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Zone filter */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Zone:</span>
                <div className="flex items-center gap-1">
                  {ZONES.map(zone => (
                    <button
                      key={zone.id}
                      onClick={() =>
                        onSelectZone(selectedZone === zone.id ? null : zone.id)
                      }
                      className="flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium transition-all border"
                      style={{
                        backgroundColor:
                          selectedZone === zone.id ? zone.color : "white",
                        borderColor:
                          selectedZone === zone.id ? zone.color : "#E5E7EB",
                        color: selectedZone === zone.id ? "white" : zone.color,
                      }}
                    >
                      <span>{zone.icon}</span>
                      <span>{zone.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active filter badges */}
      {(selectedCommunity ||
        multiPropertyOnly ||
        selectedZone ||
        countryFilter ||
        propertyTypeFilter) && (
        <div className="px-4 pb-2 flex items-center gap-2 flex-wrap">
          {selectedZone && (
            <Badge
              variant="secondary"
              className="text-xs gap-1 cursor-pointer hover:opacity-80"
              onClick={() => onSelectZone(null)}
              style={{
                backgroundColor: (
                  ZONES.find(z => z.id === selectedZone) || UNASSIGNED_ZONE
                ).bgLight,
                color: (
                  ZONES.find(z => z.id === selectedZone) || UNASSIGNED_ZONE
                ).color,
              }}
            >
              {(ZONES.find(z => z.id === selectedZone) || UNASSIGNED_ZONE).icon}{" "}
              {(ZONES.find(z => z.id === selectedZone) || UNASSIGNED_ZONE).name}
              <X className="w-3 h-3 ml-0.5" />
            </Badge>
          )}
          {selectedCommunity && (
            <Badge variant="secondary" className="text-xs gap-1">
              <MapPin className="w-3 h-3" />
              {selectedCommunity}
            </Badge>
          )}
          {countryFilter && (
            <Badge
              variant="secondary"
              className="text-xs gap-1 cursor-pointer hover:opacity-80"
              onClick={() => onCountryFilterChange("")}
            >
              🌍 {countryFilter}
              <X className="w-3 h-3 ml-0.5" />
            </Badge>
          )}
          {propertyTypeFilter && (
            <Badge
              variant="secondary"
              className="text-xs gap-1 cursor-pointer hover:opacity-80"
              onClick={() => onPropertyTypeFilterChange("")}
            >
              🏠 {propertyTypeFilter}
              <X className="w-3 h-3 ml-0.5" />
            </Badge>
          )}
          {multiPropertyOnly && (
            <Badge
              variant="secondary"
              className="text-xs gap-1 cursor-pointer hover:opacity-80"
              onClick={() => onMultiPropertyToggle(false)}
            >
              Multi-property only
              <X className="w-3 h-3 ml-0.5" />
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
