/*
 * Zone Page — Dedicated page for each zone showing its communities
 * and allowing drill-down to individual contacts.
 * Route: /zone/:zoneId
 */
import { useState, useCallback, useMemo, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { ZONES, UNASSIGNED_ZONE, type Zone } from "@/hooks/useZoneStore";
import type {
  Contact,
  Property,
  Community,
  SortField,
  SortDir,
} from "@/hooks/useContactsStore";
import ContactDetail from "@/components/ContactDetail";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Building2,
  Users,
  ChevronLeft,
  ChevronRight,
  Search,
  Phone,
  Mail,
  Globe,
  Home as HomeIcon,
  ArrowLeft,
  Loader2,
  MapPin,
  X,
  Filter,
  SortAsc,
  SortDesc,
  Layers,
  ChevronDown,
  TrendingUp,
  TrendingDown,
  Settings2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function ZonePage() {
  const params = useParams<{ zoneId: string }>();
  const [, navigate] = useLocation();
  const zoneId = params.zoneId || "";

  // Find the zone definition
  const zone = ZONES.find(z => z.id === zoneId) || UNASSIGNED_ZONE;

  // State
  const [selectedCommunity, setSelectedCommunity] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortField, setSortField] = useState<SortField>("totalProperties");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const pageSize = 50;

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedQuery, selectedCommunity, sortField, sortDir]);

  // Fetch zone assignments
  const zonesQuery = trpc.zones.list.useQuery();
  const zoneAssignments = useMemo(() => {
    if (!zonesQuery.data) return {};
    const map: Record<string, string> = {};
    zonesQuery.data.forEach(za => {
      map[za.communityName] = za.zoneId;
    });
    return map;
  }, [zonesQuery.data]);

  // Fetch all communities (with buyer/seller stats)
  const communitiesQuery = trpc.communities.details.useQuery();
  const allCommunities = communitiesQuery.data ?? [];

  // Filter communities belonging to this zone
  const zoneCommunities = useMemo(() => {
    return allCommunities.filter(c => zoneAssignments[c.name] === zoneId);
  }, [allCommunities, zoneAssignments, zoneId]);

  // Total contacts and properties in this zone
  const zoneTotalContacts = useMemo(
    () => zoneCommunities.reduce((sum, c) => sum + c.contactCount, 0),
    [zoneCommunities]
  );
  const zoneTotalProperties = useMemo(
    () => zoneCommunities.reduce((sum, c) => sum + c.propertyCount, 0),
    [zoneCommunities]
  );

  // Fetch contacts when a community is selected
  const contactsQuery = trpc.contacts.search.useQuery(
    {
      query: debouncedQuery || undefined,
      community: selectedCommunity || undefined,
      zone: selectedCommunity ? undefined : zoneId,
      sortField,
      sortDir,
      page: currentPage,
      pageSize,
      zoneAssignments,
    },
    {
      enabled: !!selectedCommunity || !!debouncedQuery,
      placeholderData: (prev: any) => prev,
    }
  );

  // Fetch contact detail
  const contactDetailQuery = trpc.contacts.getById.useQuery(
    { id: selectedContact?.id ?? 0 },
    { enabled: !!selectedContact?.id }
  );

  const contacts = contactsQuery.data?.contacts ?? [];
  const totalFiltered = contactsQuery.data?.total ?? 0;
  const totalPages = Math.ceil(totalFiltered / pageSize);
  const displayContact = contactDetailQuery.data ?? selectedContact;

  // Handle back navigation
  const handleBack = useCallback(() => {
    if (selectedContact) {
      setSelectedContact(null);
    } else if (selectedCommunity) {
      setSelectedCommunity(null);
      setSearchQuery("");
    } else {
      navigate("/");
    }
  }, [selectedContact, selectedCommunity, navigate]);

  // Breadcrumb
  const breadcrumbs = useMemo(() => {
    const crumbs = [
      { label: "Home", onClick: () => navigate("/") },
      {
        label: zone.name,
        onClick: () => {
          setSelectedCommunity(null);
          setSelectedContact(null);
          setSearchQuery("");
        },
      },
    ];
    if (selectedCommunity) {
      crumbs.push({
        label: selectedCommunity,
        onClick: () => setSelectedContact(null),
      });
    }
    if (selectedContact) {
      crumbs.push({ label: selectedContact.name, onClick: () => {} });
    }
    return crumbs;
  }, [zone.name, selectedCommunity, selectedContact, navigate]);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background">
      {/* Zone Header */}
      <header
        className="border-b shadow-sm relative z-20"
        style={{
          backgroundColor: zone.bgLight,
          borderColor: `${zone.color}30`,
        }}
      >
        <div className="px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBack}
                className="h-8 w-8 p-0"
                style={{ color: zone.color }}
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm text-lg"
                style={{ backgroundColor: zone.color, color: "white" }}
              >
                {zone.icon}
              </div>
              <div>
                <h1
                  className="text-lg font-bold leading-tight"
                  style={{ color: zone.color }}
                >
                  {zone.name} Zone
                </h1>
                <p className="text-xs text-muted-foreground leading-tight">
                  {zoneCommunities.length} communities ·{" "}
                  {zoneTotalContacts.toLocaleString()} contacts ·{" "}
                  {zoneTotalProperties.toLocaleString()} properties
                </p>
              </div>
            </div>

            {/* Breadcrumb */}
            <nav className="hidden sm:flex items-center gap-1 text-xs text-muted-foreground">
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="w-3 h-3" />}
                  <button
                    onClick={crumb.onClick}
                    className={`hover:underline ${i === breadcrumbs.length - 1 ? "font-semibold" : ""}`}
                    style={{
                      color:
                        i === breadcrumbs.length - 1 ? zone.color : undefined,
                    }}
                  >
                    {crumb.label}
                  </button>
                </span>
              ))}
            </nav>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Main content area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!selectedCommunity && !debouncedQuery ? (
            /* Community Cards Grid */
            <ScrollArea className="flex-1">
              <div className="p-4 sm:p-6">
                {/* Search across all zone contacts */}
                <div className="mb-6">
                  <div className="relative max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder={`Search contacts in ${zone.name} zone...`}
                      className="pl-10 h-10"
                    />
                  </div>
                </div>

                {zoneCommunities.length === 0 ? (
                  <div className="text-center py-20">
                    <MapPin
                      className="w-16 h-16 mx-auto mb-4"
                      style={{ color: `${zone.color}40` }}
                    />
                    <h2 className="text-xl font-bold text-foreground mb-2">
                      No Communities Assigned
                    </h2>
                    <p className="text-sm text-muted-foreground mb-4">
                      No communities have been assigned to the {zone.name} zone
                      yet.
                    </p>
                    <div className="flex items-center gap-2 justify-center">
                      <Button
                        variant="outline"
                        onClick={() => navigate("/")}
                        style={{ borderColor: zone.color, color: zone.color }}
                      >
                        Go to Zone Wizard
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => navigate("/communities")}
                      >
                        <Settings2 className="w-4 h-4 mr-1" />
                        Manage Communities
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {zoneCommunities
                      .sort((a, b) => b.contactCount - a.contactCount)
                      .map((community, index) => (
                        <motion.button
                          key={community.name}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.03 }}
                          onClick={() => setSelectedCommunity(community.name)}
                          className="text-left p-5 rounded-xl border bg-white hover:shadow-lg transition-all group"
                          style={{ borderColor: `${zone.color}20` }}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div
                              className="w-10 h-10 rounded-lg flex items-center justify-center"
                              style={{ backgroundColor: zone.bgLight }}
                            >
                              <Building2
                                className="w-5 h-5"
                                style={{ color: zone.color }}
                              />
                            </div>
                            <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                          <h3 className="font-semibold text-foreground text-sm mb-2 group-hover:text-primary transition-colors">
                            {community.name}
                          </h3>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Users className="w-3.5 h-3.5" />
                              {community.contactCount.toLocaleString()} contacts
                            </span>
                            <span className="flex items-center gap-1">
                              <Layers className="w-3.5 h-3.5" />
                              {community.propertyCount.toLocaleString()}{" "}
                              properties
                            </span>
                          </div>
                          {/* Buyer/Seller stats */}
                          {((community as any).buyers > 0 ||
                            (community as any).sellers > 0) && (
                            <div className="flex items-center gap-3 text-xs mt-1">
                              <span className="flex items-center gap-1 text-green-600">
                                <TrendingUp className="w-3 h-3" />
                                {(
                                  (community as any).buyers || 0
                                ).toLocaleString()}{" "}
                                buyers
                              </span>
                              <span className="flex items-center gap-1 text-red-500">
                                <TrendingDown className="w-3 h-3" />
                                {(
                                  (community as any).sellers || 0
                                ).toLocaleString()}{" "}
                                sellers
                              </span>
                            </div>
                          )}
                          {/* Progress bar showing relative size */}
                          <div className="mt-3 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.min(100, (community.contactCount / Math.max(...zoneCommunities.map(c => c.contactCount))) * 100)}%`,
                                backgroundColor: zone.color,
                                opacity: 0.6,
                              }}
                            />
                          </div>
                        </motion.button>
                      ))}
                  </div>
                )}
              </div>
            </ScrollArea>
          ) : (
            /* Contact List View */
            <>
              {/* Community header + search */}
              <div className="px-4 sm:px-6 py-3 border-b border-border bg-white">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedCommunity(null);
                        setSearchQuery("");
                      }}
                      className="h-7 px-2"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                      Back
                    </Button>
                    {selectedCommunity && (
                      <div className="flex items-center gap-2">
                        <Building2
                          className="w-4 h-4"
                          style={{ color: zone.color }}
                        />
                        <span className="font-semibold text-sm">
                          {selectedCommunity}
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-xs font-mono"
                          style={{
                            backgroundColor: zone.bgLight,
                            color: zone.color,
                          }}
                        >
                          {totalFiltered.toLocaleString()} contacts
                        </Badge>
                      </div>
                    )}
                    {!selectedCommunity && debouncedQuery && (
                      <div className="flex items-center gap-2">
                        <Search
                          className="w-4 h-4"
                          style={{ color: zone.color }}
                        />
                        <span className="font-semibold text-sm">
                          Search results
                        </span>
                        <Badge
                          variant="secondary"
                          className="text-xs font-mono"
                        >
                          {totalFiltered.toLocaleString()} found
                        </Badge>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Sort controls */}
                    <select
                      value={sortField}
                      onChange={e => setSortField(e.target.value as SortField)}
                      className="h-7 text-xs border rounded-md px-2 bg-white"
                    >
                      <option value="totalProperties">Properties</option>
                      <option value="name">Name</option>
                      <option value="mobile">Mobile</option>
                    </select>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() =>
                        setSortDir(sortDir === "asc" ? "desc" : "asc")
                      }
                    >
                      {sortDir === "asc" ? (
                        <SortAsc className="w-3.5 h-3.5" />
                      ) : (
                        <SortDesc className="w-3.5 h-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search by name, mobile, email..."
                    className="pl-10 h-9 text-sm"
                  />
                </div>
              </div>

              {/* Contact list */}
              <ScrollArea className="flex-1">
                {contactsQuery.isLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2
                      className="w-6 h-6 animate-spin"
                      style={{ color: zone.color }}
                    />
                  </div>
                ) : contacts.length === 0 ? (
                  <div className="text-center py-20">
                    <Users className="w-12 h-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-sm text-muted-foreground">
                      No contacts found
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {contacts.map(contact => (
                      <button
                        key={contact.id}
                        onClick={() => setSelectedContact(contact)}
                        className={`w-full text-left px-4 sm:px-6 py-3 hover:bg-gray-50 transition-colors ${
                          selectedContact?.id === contact.id
                            ? "bg-primary/5 border-l-2"
                            : ""
                        }`}
                        style={
                          selectedContact?.id === contact.id
                            ? { borderLeftColor: zone.color }
                            : {}
                        }
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold"
                              style={{ backgroundColor: zone.color }}
                            >
                              {contact.name.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-sm text-foreground truncate">
                                {contact.name}
                              </div>
                              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                                <span className="flex items-center gap-1">
                                  <Phone className="w-3 h-3" />
                                  {contact.mobile}
                                </span>
                                {contact.email && (
                                  <span className="flex items-center gap-1 hidden sm:flex">
                                    <Mail className="w-3 h-3" />
                                    <span className="truncate max-w-[150px]">
                                      {contact.email}
                                    </span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {contact.country && (
                              <Badge
                                variant="outline"
                                className="text-[10px] hidden sm:flex"
                              >
                                <Globe className="w-3 h-3 mr-1" />
                                {contact.country}
                              </Badge>
                            )}
                            <Badge
                              className="text-[10px] font-mono"
                              style={{
                                backgroundColor: zone.bgLight,
                                color: zone.color,
                              }}
                            >
                              <HomeIcon className="w-3 h-3 mr-1" />
                              {contact.totalProperties}
                            </Badge>
                            <ChevronRight className="w-4 h-4 text-muted-foreground" />
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-t border-border bg-white">
                    <span className="text-xs text-muted-foreground">
                      Page {currentPage} of {totalPages} ·{" "}
                      {totalFiltered.toLocaleString()} contacts
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Button>
                      {/* Page numbers */}
                      {Array.from(
                        { length: Math.min(5, totalPages) },
                        (_, i) => {
                          let page: number;
                          if (totalPages <= 5) {
                            page = i + 1;
                          } else if (currentPage <= 3) {
                            page = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            page = totalPages - 4 + i;
                          } else {
                            page = currentPage - 2 + i;
                          }
                          return (
                            <Button
                              key={page}
                              variant={
                                page === currentPage ? "default" : "outline"
                              }
                              size="sm"
                              className="h-7 w-7 p-0 text-xs"
                              onClick={() => setCurrentPage(page)}
                              style={
                                page === currentPage
                                  ? { backgroundColor: zone.color }
                                  : {}
                              }
                            >
                              {page}
                            </Button>
                          );
                        }
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7"
                        disabled={currentPage >= totalPages}
                        onClick={() =>
                          setCurrentPage(p => Math.min(totalPages, p + 1))
                        }
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                )}
              </ScrollArea>
            </>
          )}
        </div>

        {/* Right panel — Contact detail */}
        <AnimatePresence mode="wait">
          {displayContact ? (
            <motion.div
              key={displayContact.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.2 }}
              className="w-96 flex-shrink-0 hidden lg:block border-l border-border"
            >
              <ContactDetail
                contact={displayContact}
                onClose={() => setSelectedContact(null)}
                assignments={zoneAssignments}
                onContactUpdated={() => {
                  contactsQuery.refetch();
                  contactDetailQuery.refetch();
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-96 flex-shrink-0 hidden lg:flex items-center justify-center"
              style={{ backgroundColor: `${zone.bgLight}50` }}
            >
              <div className="text-center p-8">
                <div
                  className="w-20 h-20 rounded-2xl mx-auto mb-4 flex items-center justify-center text-3xl"
                  style={{ backgroundColor: zone.bgLight }}
                >
                  {zone.icon}
                </div>
                <p className="text-sm text-muted-foreground">
                  Select a contact to view their
                  <br />
                  property portfolio and details
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Mobile contact detail overlay */}
        <AnimatePresence>
          {displayContact && (
            <motion.div
              initial={{ opacity: 0, y: "100%" }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="fixed inset-0 z-50 lg:hidden bg-background"
            >
              <ContactDetail
                contact={displayContact}
                onClose={() => setSelectedContact(null)}
                assignments={zoneAssignments}
                onContactUpdated={() => {
                  contactsQuery.refetch();
                  contactDetailQuery.refetch();
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
