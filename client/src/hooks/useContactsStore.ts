import { useState, useEffect, useMemo, useCallback } from "react";
import { trpc } from "@/lib/trpc";

// Types matching the database schema
export interface Property {
  id: number;
  contactId: number;
  community: string;
  subCommunity?: string | null;
  unitNumber?: string | null;
  villaNumber?: string | null;
  buildingName?: string | null;
  propertyType?: string | null;
  beds?: string | null;
  sizeSqm?: string | null;
  sizeSqft?: string | null;
  plotSizeSqm?: string | null;
  transactionDate?: string | null;
  transactionValue?: string | null;
  transactionType?: string | null;
  partyType?: string | null;
  completionStatus?: string | null;
  sourceFile?: string | null;
}

export interface Contact {
  id: number;
  name: string;
  allNames?: string | null;
  mobile: string;
  whatsapp?: string | null;
  email?: string | null;
  secondaryMobile?: string | null;
  country?: string | null;
  passportId?: string | null;
  uaeId?: string | null;
  birthDate?: string | null;
  totalProperties: number;
  // Populated when fetching single contact
  properties?: Property[];
  communities?: string[];
}

export interface Community {
  id: number;
  name: string;
  contactCount: number;
  propertyCount: number;
}

export type ZoneAssignments = Record<string, string>;
export type SortField = "name" | "totalProperties" | "community" | "mobile";
export type SortDir = "asc" | "desc";

export function useContactsStore() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCommunity, setSelectedCommunity] = useState<string | null>(
    null
  );
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [multiPropertyOnly, setMultiPropertyOnly] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("totalProperties");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [countryFilter, setCountryFilter] = useState("");
  const [propertyTypeFilter, setPropertyTypeFilter] = useState("");
  const pageSize = 50;

  // Debounced search query for API calls
  const [debouncedQuery, setDebouncedQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch communities
  const communitiesQuery = trpc.communities.list.useQuery();

  // Fetch dashboard stats
  const dashboardQuery = trpc.dashboard.stats.useQuery();

  // Fetch zone assignments from server
  const zonesQuery = trpc.zones.list.useQuery();

  // Build zone assignments map from server data
  const serverZoneAssignments = useMemo(() => {
    if (!zonesQuery.data) return {};
    const map: ZoneAssignments = {};
    zonesQuery.data.forEach(za => {
      map[za.communityName] = za.zoneId;
    });
    return map;
  }, [zonesQuery.data]);

  // Fetch contacts with server-side search, filter, sort, paginate
  const contactsQuery = trpc.contacts.search.useQuery(
    {
      query: debouncedQuery || undefined,
      community: selectedCommunity || undefined,
      zone: selectedZone || undefined,
      country: countryFilter || undefined,
      propertyType: propertyTypeFilter || undefined,
      multiPropertyOnly: multiPropertyOnly || undefined,
      sortField: sortField,
      sortDir: sortDir,
      page: currentPage,
      pageSize: pageSize,
      zoneAssignments: serverZoneAssignments,
    },
    {
      placeholderData: (prev: any) => prev,
    }
  );

  // Fetch selected contact details (with properties)
  const contactDetailQuery = trpc.contacts.getById.useQuery(
    { id: selectedContact?.id ?? 0 },
    { enabled: !!selectedContact?.id }
  );

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    debouncedQuery,
    selectedCommunity,
    selectedZone,
    multiPropertyOnly,
    countryFilter,
    propertyTypeFilter,
    sortField,
    sortDir,
  ]);

  const resetFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedCommunity(null);
    setSelectedZone(null);
    setMultiPropertyOnly(false);
    setCountryFilter("");
    setPropertyTypeFilter("");
    setCurrentPage(1);
  }, []);

  // Derive data
  const contactsList = contactsQuery.data?.contacts ?? [];
  const totalFiltered = contactsQuery.data?.total ?? 0;
  const totalPages = Math.ceil(totalFiltered / pageSize);
  const communitiesList = communitiesQuery.data ?? [];
  const allCountries = dashboardQuery.data?.allCountries ?? [];
  const stats = dashboardQuery.data;

  // Contact detail with properties
  const contactDetail = contactDetailQuery.data ?? null;

  const loading = communitiesQuery.isLoading && contactsQuery.isLoading;
  const error =
    contactsQuery.error?.message || communitiesQuery.error?.message || null;

  return {
    // Data
    contacts: contactsList,
    communities: communitiesList,
    totalFiltered,
    totalPages,
    allCountries,
    stats,
    contactDetail,
    serverZoneAssignments,

    // Loading states
    loading,
    contactsLoading: contactsQuery.isFetching,
    error,

    // Filters
    searchQuery,
    setSearchQuery,
    selectedCommunity,
    setSelectedCommunity,
    selectedZone,
    setSelectedZone,
    selectedContact,
    setSelectedContact,
    multiPropertyOnly,
    setMultiPropertyOnly,
    currentPage,
    setCurrentPage,
    pageSize,
    resetFilters,
    sortField,
    sortDir,
    setSortField,
    setSortDir,
    countryFilter,
    setCountryFilter,
    propertyTypeFilter,
    setPropertyTypeFilter,

    // Refetch
    refetch: () => {
      contactsQuery.refetch();
      contactDetailQuery.refetch();
      dashboardQuery.refetch();
    },
  };
}
