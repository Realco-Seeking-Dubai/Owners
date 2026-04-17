/*
 * Home Page — Light colorful theme with tabbed navigation
 * Tabs: Dashboard | Contacts | Areas | Zone Wizard
 * Three-column layout for Contacts tab
 */
import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  useContactsStore,
  type SortField,
  type SortDir,
} from "@/hooks/useContactsStore";
import { useZoneStore, ZONES } from "@/hooks/useZoneStore";
import CommunitySidebar from "@/components/CommunitySidebar";
import ContactList from "@/components/ContactList";
import ContactDetail from "@/components/ContactDetail";
import SearchBar from "@/components/SearchBar";
import AreasView from "@/components/AreasView";
import ZoneWizard from "@/components/ZoneWizard";
import Dashboard from "@/components/Dashboard";
import ContactOrganizerPanel from "@/components/ContactOrganizerPanel";
import {
  Loader2,
  Building2,
  Database,
  Users,
  MapPin,
  Sparkles,
  BarChart3,
  Menu,
  X,
  Settings2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";

type TabId = "dashboard" | "contacts" | "organizer" | "areas" | "wizard";

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const [, navigate] = useLocation();

  const store = useContactsStore();
  const zoneStore = useZoneStore();
  const [activeTab, setActiveTab] = useState<TabId>("dashboard");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const {
    contacts,
    communities,
    totalFiltered,
    totalPages,
    allCountries,
    stats,
    contactDetail,
    loading: dataLoading,
    contactsLoading,
    error,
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
  } = store;

  const handleSortChange = useCallback(
    (field: SortField, dir: SortDir) => {
      setSortField(field);
      setSortDir(dir);
    },
    [setSortField, setSortDir]
  );

  if (dataLoading && !contacts.length) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-blue-400 flex items-center justify-center shadow-lg">
            <Building2 className="w-8 h-8 text-white" />
          </div>
          <Loader2 className="w-5 h-5 animate-spin text-primary absolute -bottom-1 -right-1" />
        </div>
        <div className="text-center">
          <h1 className="text-xl font-bold text-foreground">
            Loading Contact Database
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Connecting to your property owners database...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center bg-white">
        <div className="text-center">
          <Database className="w-12 h-12 text-destructive mx-auto mb-4" />
          <h1 className="text-xl font-bold text-foreground">
            Failed to Load Database
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{error}</p>
        </div>
      </div>
    );
  }

  const tabs: { id: TabId; label: string; icon: typeof Users }[] = [
    { id: "dashboard", label: "Dashboard", icon: BarChart3 },
    { id: "contacts", label: "Contacts", icon: Users },
    { id: "organizer", label: "AI Organizer", icon: Sparkles },
    { id: "areas", label: "Areas", icon: MapPin },
    { id: "wizard", label: "Zone Wizard", icon: Sparkles },
  ];

  // Use the contact detail (with properties) when available, otherwise the selected contact
  const displayContact = contactDetail ?? selectedContact;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-background">
      {/* Top header with tabs */}
      <header className="border-b border-border bg-white shadow-sm relative z-20">
        <div className="flex items-center justify-between px-4 py-2">
          <div className="flex items-center gap-3">
            {/* Mobile menu toggle */}
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden h-8 w-8 p-0"
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            >
              {mobileSidebarOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </Button>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-blue-400 flex items-center justify-center shadow-sm">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div className="hidden sm:block">
              <h1 className="text-sm font-bold text-foreground leading-tight">
                Property Owners Database
              </h1>
              <p className="text-[10px] text-muted-foreground leading-tight">
                Real Estate Intelligence Platform
              </p>
            </div>
          </div>

          {/* Tab navigation */}
          <nav className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
            {tabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-all ${
                    isActive
                      ? "bg-white text-primary shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone quick indicators + Community Management */}
          <div className="hidden xl:flex items-center gap-1">
            <button
              onClick={() => navigate("/communities")}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium transition-all hover:shadow-sm bg-gray-100 text-gray-600 hover:bg-gray-200 mr-1"
              title="Manage Communities"
            >
              <Settings2 className="w-3 h-3" />
              <span>Manage</span>
            </button>
            {ZONES.map(zone => {
              const count = zoneStore.getCommunitiesForZone(
                zone.id,
                communities.map(c => c.name)
              ).length;
              return (
                <button
                  key={zone.id}
                  onClick={() => navigate(`/zone/${zone.id}`)}
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium transition-all hover:shadow-sm"
                  style={{
                    backgroundColor:
                      selectedZone === zone.id ? zone.color : zone.bgLight,
                    color: selectedZone === zone.id ? "white" : zone.color,
                  }}
                  title={`${zone.name}: ${count} communities`}
                >
                  <span>{zone.icon}</span>
                  <span className="font-mono">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Tab content */}
      {activeTab === "dashboard" && (
        <div className="flex-1 overflow-hidden">
          <Dashboard
            contacts={contacts}
            communities={communities}
            stats={stats}
            assignments={zoneStore.assignments}
            onSelectCommunity={name => {
              setSelectedCommunity(name);
              setSelectedZone(null);
              setActiveTab("contacts");
            }}
            onSelectContact={contact => {
              setSelectedContact(contact);
              setActiveTab("contacts");
            }}
          />
        </div>
      )}

      {activeTab === "contacts" && (
        <>
          {/* Search bar */}
          <SearchBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            multiPropertyOnly={multiPropertyOnly}
            onMultiPropertyToggle={setMultiPropertyOnly}
            totalContacts={stats?.totalContacts ?? 0}
            totalCommunities={stats?.totalCommunities ?? 0}
            multiOwnerCount={stats?.multiOwnerCount ?? 0}
            filteredCount={totalFiltered}
            selectedCommunity={selectedCommunity}
            selectedZone={selectedZone}
            onSelectZone={setSelectedZone}
            onResetFilters={resetFilters}
            assignments={zoneStore.assignments}
            sortField={sortField}
            sortDir={sortDir}
            onSortChange={handleSortChange}
            countryFilter={countryFilter}
            onCountryFilterChange={setCountryFilter}
            propertyTypeFilter={propertyTypeFilter}
            onPropertyTypeFilterChange={setPropertyTypeFilter}
            filteredContacts={contacts}
            allCountries={allCountries}
          />

          {/* Three-column layout */}
          <div className="flex-1 flex overflow-hidden relative">
            {/* Mobile sidebar overlay */}
            <AnimatePresence>
              {mobileSidebarOpen && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 bg-black/20 z-30 lg:hidden"
                    onClick={() => setMobileSidebarOpen(false)}
                  />
                  <motion.div
                    initial={{ x: -280 }}
                    animate={{ x: 0 }}
                    exit={{ x: -280 }}
                    transition={{ type: "spring", damping: 25, stiffness: 300 }}
                    className="fixed left-0 top-0 bottom-0 z-40 w-64 lg:hidden"
                  >
                    <CommunitySidebar
                      communities={communities}
                      selectedCommunity={selectedCommunity}
                      onSelectCommunity={name => {
                        setSelectedCommunity(name);
                        setMobileSidebarOpen(false);
                      }}
                      totalContacts={stats?.totalContacts ?? 0}
                      assignments={zoneStore.assignments}
                      selectedZone={selectedZone}
                      onSelectZone={setSelectedZone}
                    />
                  </motion.div>
                </>
              )}
            </AnimatePresence>

            {/* Left sidebar — Communities (desktop) */}
            <div className="w-56 flex-shrink-0 hidden lg:block">
              <CommunitySidebar
                communities={communities}
                selectedCommunity={selectedCommunity}
                onSelectCommunity={setSelectedCommunity}
                totalContacts={stats?.totalContacts ?? 0}
                assignments={zoneStore.assignments}
                selectedZone={selectedZone}
                onSelectZone={setSelectedZone}
              />
            </div>

            {/* Center — Contact list */}
            <div className="flex-1 border-r border-border min-w-0">
              <ContactList
                contacts={contacts}
                selectedContact={selectedContact}
                onSelectContact={setSelectedContact}
                totalFiltered={totalFiltered}
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                pageSize={pageSize}
                assignments={zoneStore.assignments}
              />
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
                  className="w-96 flex-shrink-0 hidden md:block"
                >
                  <ContactDetail
                    contact={displayContact}
                    onClose={() => setSelectedContact(null)}
                    assignments={zoneStore.assignments}
                    onContactUpdated={() => store.refetch()}
                  />
                </motion.div>
              ) : (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="w-96 flex-shrink-0 hidden md:flex items-center justify-center bg-gray-50/50"
                >
                  <div className="text-center p-8">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/10 to-blue-100 mx-auto mb-4 flex items-center justify-center">
                      <Users className="w-8 h-8 text-primary/40" />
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
          </div>

          {/* Mobile contact detail overlay */}
          <AnimatePresence>
            {displayContact && (
              <motion.div
                initial={{ opacity: 0, y: "100%" }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: "100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 300 }}
                className="fixed inset-0 z-50 md:hidden bg-background"
              >
                <ContactDetail
                  contact={displayContact}
                  onClose={() => setSelectedContact(null)}
                  assignments={zoneStore.assignments}
                  onContactUpdated={() => store.refetch()}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {activeTab === "organizer" && (
        <div className="flex-1 overflow-auto">
          <ContactOrganizerPanel
            selectedContact={displayContact}
            contacts={contacts}
            onDataChanged={() => store.refetch()}
          />
        </div>
      )}

      {activeTab === "areas" && (
        <div className="flex-1 overflow-hidden">
          <AreasView
            communities={communities}
            assignments={zoneStore.assignments}
            onSelectCommunity={name => {
              setSelectedCommunity(name);
              setSelectedZone(null);
              setActiveTab("contacts");
            }}
            onSelectZone={zoneId => {
              setSelectedZone(zoneId);
              setSelectedCommunity(null);
              setActiveTab("contacts");
            }}
          />
        </div>
      )}

      {activeTab === "wizard" && (
        <div className="flex-1 overflow-hidden">
          <ZoneWizard
            communities={communities}
            assignments={zoneStore.assignments}
            onAssign={zoneStore.assignCommunity}
            onUnassign={zoneStore.unassignCommunity}
            onBulkAssign={zoneStore.bulkAssign}
            getZoneForCommunity={zoneStore.getZoneForCommunity}
          />
        </div>
      )}
    </div>
  );
}
