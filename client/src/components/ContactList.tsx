/*
 * Contact List — Light colorful theme
 * Dense rows with property type indicators and zone badges
 */
import type { Contact } from "@/hooks/useContactsStore";
import {
  type ZoneAssignments,
  ZONES,
  UNASSIGNED_ZONE,
} from "@/hooks/useZoneStore";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Building,
  Home,
  Phone,
  Globe,
  ChevronLeft,
  ChevronRight,
  Layers,
} from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

interface ContactListProps {
  contacts: Contact[];
  selectedContact: Contact | null;
  onSelectContact: (contact: Contact) => void;
  totalFiltered: number;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  pageSize: number;
  assignments: ZoneAssignments;
}

function getPropertyTypes(contact: Contact): {
  apartments: number;
  villas: number;
  townhouses: number;
  other: number;
} {
  let apartments = 0,
    villas = 0,
    townhouses = 0,
    other = 0;
  (contact.properties ?? []).forEach(p => {
    const t = (p.propertyType || "").toLowerCase();
    if (t.includes("apartment") || t.includes("flat") || t.includes("studio"))
      apartments++;
    else if (t.includes("villa")) villas++;
    else if (t.includes("townhouse") || t.includes("town house")) townhouses++;
    else other++;
  });
  return { apartments, villas, townhouses, other };
}

export default function ContactList({
  contacts,
  selectedContact,
  onSelectContact,
  totalFiltered,
  currentPage,
  totalPages,
  onPageChange,
  assignments,
}: ContactListProps) {
  const getZoneColor = (community: string) => {
    const zoneId = assignments[community];
    if (!zoneId) return UNASSIGNED_ZONE.color;
    return ZONES.find(z => z.id === zoneId)?.color || UNASSIGNED_ZONE.color;
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Results header */}
      <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-gray-50/80">
        <span className="text-xs text-muted-foreground font-mono">
          {totalFiltered.toLocaleString()} results
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              disabled={currentPage === 1}
              onClick={() => onPageChange(currentPage - 1)}
            >
              <ChevronLeft className="w-3 h-3" />
            </Button>
            <span className="text-xs font-mono text-muted-foreground px-1">
              {currentPage}/{totalPages}
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              disabled={currentPage === totalPages}
              onClick={() => onPageChange(currentPage + 1)}
            >
              <ChevronRight className="w-3 h-3" />
            </Button>
          </div>
        )}
      </div>

      {/* Contact rows */}
      <ScrollArea className="flex-1">
        <div className="divide-y divide-border/50">
          {contacts.map((contact, i) => {
            const isSelected = selectedContact?.id === contact.id;
            const types = getPropertyTypes(contact);
            return (
              <motion.button
                key={contact.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: i * 0.01 }}
                onClick={() => onSelectContact(contact)}
                className={`w-full text-left px-4 py-3 transition-all ${
                  isSelected
                    ? "bg-primary/5 border-l-3 border-primary"
                    : "hover:bg-gray-50 border-l-3 border-transparent"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground truncate">
                        {contact.name}
                      </span>
                      {contact.totalProperties > 1 && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0 h-4 border-primary/30 text-primary bg-primary/5 font-mono flex-shrink-0"
                        >
                          <Layers className="w-2.5 h-2.5 mr-0.5" />
                          {contact.totalProperties}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="flex items-center gap-1 text-xs text-muted-foreground font-mono">
                        <Phone className="w-3 h-3" />
                        {contact.mobile}
                      </span>
                      {contact.country && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Globe className="w-3 h-3" />
                          {contact.country}
                        </span>
                      )}
                    </div>
                    {/* Property type indicators */}
                    <div className="flex items-center gap-1.5 mt-1.5">
                      {types.apartments > 0 && (
                        <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-600">
                          <Building className="w-2.5 h-2.5" />{" "}
                          {types.apartments} apt
                        </span>
                      )}
                      {types.villas > 0 && (
                        <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-green-50 text-green-600">
                          <Home className="w-2.5 h-2.5" /> {types.villas} villa
                        </span>
                      )}
                      {types.townhouses > 0 && (
                        <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-600">
                          <Home className="w-2.5 h-2.5" /> {types.townhouses} TH
                        </span>
                      )}
                      {types.other > 0 &&
                        types.apartments === 0 &&
                        types.villas === 0 &&
                        types.townhouses === 0 && (
                          <span className="flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-gray-50 text-gray-500">
                            {types.other} prop
                          </span>
                        )}
                    </div>
                    {/* Community badges with zone colors */}
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      {(contact.communities ?? []).slice(0, 3).map(comm => (
                        <span
                          key={comm}
                          className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                          style={{
                            backgroundColor: `${getZoneColor(comm)}10`,
                            color: getZoneColor(comm),
                            border: `1px solid ${getZoneColor(comm)}25`,
                          }}
                        >
                          {comm}
                        </span>
                      ))}
                      {(contact.communities ?? []).length > 3 && (
                        <span className="text-[10px] text-muted-foreground">
                          +{(contact.communities ?? []).length - 3}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </motion.button>
            );
          })}
          {contacts.length === 0 && (
            <div className="p-8 text-center text-muted-foreground text-sm">
              No contacts found matching your criteria.
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
