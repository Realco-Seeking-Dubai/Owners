/*
 * Dashboard — Analytics overview using server-side stats
 * All numbers come from the API, not from paginated contacts
 */
import { useMemo } from "react";
import type { Contact, Community } from "@/hooks/useContactsStore";
import { ZONES, type ZoneAssignments } from "@/hooks/useZoneStore";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  Building2,
  Layers,
  Globe,
  Building,
  TrendingUp,
  Crown,
  MapPin,
  BarChart3,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { motion } from "framer-motion";

interface DashboardProps {
  contacts: Contact[];
  communities: Community[];
  stats: any;
  assignments: ZoneAssignments;
  onSelectCommunity: (name: string) => void;
  onSelectContact: (contact: Contact) => void;
}

const CHART_COLORS = [
  "#5B4CD6",
  "#0891B2",
  "#16A34A",
  "#D97706",
  "#DC2626",
  "#8B5CF6",
  "#EC4899",
  "#14B8A6",
  "#F59E0B",
  "#6366F1",
];

function StatCard({
  icon: Icon,
  label,
  value,
  color,
  subtext,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  color: string;
  subtext?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-xl border border-border p-4 hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            {label}
          </p>
          <p className="text-2xl font-bold mt-1" style={{ color }}>
            {typeof value === "number" ? value.toLocaleString() : value}
          </p>
          {subtext && (
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {subtext}
            </p>
          )}
        </div>
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: `${color}15` }}
        >
          <Icon className="w-5 h-5" style={{ color }} />
        </div>
      </div>
    </motion.div>
  );
}

export default function Dashboard({
  contacts,
  communities,
  stats,
  assignments,
  onSelectCommunity,
  onSelectContact,
}: DashboardProps) {
  // Use server-side stats for accurate numbers
  const totalContacts = stats?.totalContacts ?? 0;
  const totalProperties = stats?.totalProperties ?? 0;
  const totalCommunities = stats?.totalCommunities ?? 0;
  const multiOwnerCount = stats?.multiOwnerCount ?? 0;
  const withCountry = stats?.withCountry ?? 0;
  const withEmail = stats?.withEmail ?? 0;

  // Top owners from server stats
  const topOwners: any[] = stats?.topOwners ?? [];

  // Ownership distribution from server
  const ownershipDist: any[] = stats?.ownershipDist ?? [];
  const ownershipBuckets = useMemo(() => {
    if (!ownershipDist || ownershipDist.length === 0) return [];
    return ownershipDist.map((b: any) => ({
      name: b.bucket ?? b.name ?? "",
      value: Number(b.total ?? b.value ?? 0),
    }));
  }, [ownershipDist]);

  // Top countries from server
  const topCountries: any[] = stats?.topCountries ?? [];
  const countries = useMemo(() => {
    return topCountries.map((c: any) => ({
      name:
        (c.country ?? "").length > 25
          ? (c.country ?? "").slice(0, 22) + "..."
          : (c.country ?? ""),
      value: Number(c.total ?? 0),
    }));
  }, [topCountries]);

  // Community distribution (top 10)
  const communityData = useMemo(() => {
    return [...communities]
      .sort((a, b) => b.contactCount - a.contactCount)
      .slice(0, 10)
      .map(c => ({
        name: c.name,
        contacts: c.contactCount,
        properties: c.propertyCount,
      }));
  }, [communities]);

  // Zone distribution
  const zoneData = useMemo(() => {
    const data = ZONES.map(zone => {
      const zoneCommunities = communities.filter(
        c => assignments[c.name] === zone.id
      );
      const contactCount = zoneCommunities.reduce(
        (s, c) => s + c.contactCount,
        0
      );
      return {
        name: zone.name,
        value: contactCount,
        color: zone.color,
        icon: zone.icon,
      };
    }).filter(z => z.value > 0);

    const unassignedCount = communities
      .filter(c => !assignments[c.name])
      .reduce((s, c) => s + c.contactCount, 0);
    if (unassignedCount > 0) {
      data.push({
        name: "Unassigned",
        value: unassignedCount,
        color: "#6B7280",
        icon: "📌",
      });
    }
    return data;
  }, [communities, assignments]);

  return (
    <div className="h-full flex flex-col">
      <div className="p-5 border-b border-border bg-white">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-primary" />
          Dashboard Overview
        </h2>
        <p className="text-sm text-muted-foreground mt-0.5">
          Analytics and insights from {totalContacts.toLocaleString()} property
          owners across {totalCommunities} communities
        </p>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-5 space-y-6">
          {/* Stats cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard
              icon={Users}
              label="Total Contacts"
              value={totalContacts}
              color="#5B4CD6"
            />
            <StatCard
              icon={Building2}
              label="Communities"
              value={totalCommunities}
              color="#0891B2"
            />
            <StatCard
              icon={Layers}
              label="Total Properties"
              value={totalProperties}
              color="#16A34A"
            />
            <StatCard
              icon={TrendingUp}
              label="Multi-Owners"
              value={multiOwnerCount}
              color="#D97706"
            />
            <StatCard
              icon={Globe}
              label="With Country"
              value={withCountry}
              color="#DC2626"
            />
            <StatCard
              icon={Building}
              label="With Email"
              value={withEmail}
              color="#8B5CF6"
            />
          </div>

          {/* Charts row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Community distribution */}
            <div className="bg-white rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
                <Building2 className="w-4 h-4 text-primary" />
                Top Communities by Contacts
              </h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={communityData}
                  layout="vertical"
                  margin={{ left: 10, right: 20 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fontSize: 10 }}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: 12,
                      borderRadius: 8,
                      border: "1px solid #e5e7eb",
                    }}
                    formatter={(value: number) => [
                      value.toLocaleString(),
                      "Contacts",
                    ]}
                  />
                  <Bar
                    dataKey="contacts"
                    fill="#5B4CD6"
                    radius={[0, 4, 4, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Ownership distribution */}
            <div className="bg-white rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
                <Layers className="w-4 h-4 text-primary" />
                Properties per Owner
              </h3>
              {ownershipBuckets.length > 0 ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={ownershipBuckets}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        fontSize: 12,
                        borderRadius: 8,
                        border: "1px solid #e5e7eb",
                      }}
                      formatter={(value: number) => [
                        value.toLocaleString(),
                        "Owners",
                      ]}
                    />
                    <Bar dataKey="value" fill="#0891B2" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[280px] text-sm text-muted-foreground">
                  Loading ownership data...
                </div>
              )}
            </div>
          </div>

          {/* Second row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Country distribution */}
            <div className="bg-white rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
                <Globe className="w-4 h-4 text-primary" />
                Top Countries
              </h3>
              {countries.length > 0 ? (
                <div className="space-y-2">
                  {countries.map((country: any, i: number) => {
                    const maxVal = countries[0]?.value || 1;
                    const pct = (country.value / maxVal) * 100;
                    return (
                      <div
                        key={country.name}
                        className="flex items-center gap-2"
                      >
                        <span className="text-xs text-muted-foreground w-4 font-mono">
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-xs font-medium text-foreground truncate">
                              {country.name}
                            </span>
                            <span className="text-[10px] font-mono text-muted-foreground">
                              {country.value.toLocaleString()}
                            </span>
                          </div>
                          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ delay: i * 0.05, duration: 0.5 }}
                              className="h-full rounded-full"
                              style={{
                                backgroundColor:
                                  CHART_COLORS[i % CHART_COLORS.length],
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  Loading country data...
                </div>
              )}
            </div>

            {/* Zone distribution */}
            <div className="bg-white rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
                <MapPin className="w-4 h-4 text-primary" />
                Zone Distribution
              </h3>
              {zoneData.length > 0 ? (
                <div className="space-y-3">
                  {zoneData.map((zone, i) => {
                    const maxVal = Math.max(...zoneData.map(z => z.value));
                    const pct = (zone.value / maxVal) * 100;
                    return (
                      <div key={zone.name}>
                        <div className="flex items-center justify-between mb-1">
                          <span
                            className="text-xs font-medium flex items-center gap-1.5"
                            style={{ color: zone.color }}
                          >
                            <span>{zone.icon}</span> {zone.name}
                          </span>
                          <span className="text-[10px] font-mono text-muted-foreground">
                            {zone.value.toLocaleString()}
                          </span>
                        </div>
                        <div className="h-2.5 bg-gray-100 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ delay: i * 0.08, duration: 0.5 }}
                            className="h-full rounded-full"
                            style={{ backgroundColor: zone.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  No zones assigned yet. Use the Zone Wizard to assign
                  communities.
                </div>
              )}
            </div>
          </div>

          {/* Top property owners leaderboard */}
          <div className="bg-white rounded-xl border border-border p-4">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
              <Crown className="w-4 h-4 text-amber-500" />
              Top 15 Property Owners
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      #
                    </th>
                    <th className="text-left py-2 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Name
                    </th>
                    <th className="text-left py-2 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Mobile
                    </th>
                    <th className="text-left py-2 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Country
                    </th>
                    <th className="text-center py-2 px-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Properties
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {topOwners.map((owner: any, i: number) => (
                    <motion.tr
                      key={owner.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.03 }}
                      onClick={() => onSelectContact(owner)}
                      className="border-b border-border/50 hover:bg-gray-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-xs font-bold ${i < 3 ? "text-amber-500" : "text-muted-foreground"}`}
                        >
                          {i + 1}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-foreground text-xs">
                        {owner.name}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-muted-foreground">
                        {owner.mobile}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-muted-foreground">
                        {owner.country || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <Badge
                          variant="outline"
                          className="text-[10px] font-mono font-bold border-primary/30 text-primary bg-primary/5"
                        >
                          {owner.totalProperties}
                        </Badge>
                      </td>
                    </motion.tr>
                  ))}
                  {topOwners.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-sm text-muted-foreground"
                      >
                        Loading top property owners...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
