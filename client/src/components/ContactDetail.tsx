/*
 * Contact Detail — With inline editing, private notes, and tags
 * Light colorful theme with property portfolio timeline
 */
import { useState, useEffect, useRef } from "react";
import type { Contact, Property } from "@/hooks/useContactsStore";
import { ZONES, type ZoneAssignments } from "@/hooks/useZoneStore";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Streamdown } from "streamdown";
import {
  Building2,
  Phone,
  Mail,
  Globe,
  Calendar,
  DollarSign,
  Home,
  Building,
  MapPin,
  X,
  MessageCircle,
  CreditCard,
  Fingerprint,
  Layers,
  Copy,
  Check,
  ExternalLink,
  User,
  Pencil,
  Save,
  XCircle,
  StickyNote,
  Plus,
  Trash2,
  Tag,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

interface ContactDetailProps {
  contact: Contact;
  onClose: () => void;
  assignments: ZoneAssignments;
  onContactUpdated?: () => void;
}

function formatCurrency(val: number): string {
  if (val >= 1000000) return `AED ${(val / 1000000).toFixed(2)}M`;
  if (val >= 1000) return `AED ${(val / 1000).toFixed(0)}K`;
  return `AED ${val.toLocaleString()}`;
}

function getPropertyTypeInfo(type?: string): {
  label: string;
  icon: typeof Building;
  color: string;
  bg: string;
} {
  const t = (type || "").toLowerCase();
  if (t.includes("apartment") || t.includes("flat") || t.includes("studio"))
    return {
      label: "Apartment",
      icon: Building,
      color: "#2563EB",
      bg: "#EFF6FF",
    };
  if (t.includes("villa"))
    return { label: "Villa", icon: Home, color: "#16A34A", bg: "#F0FDF4" };
  if (t.includes("townhouse") || t.includes("town house"))
    return { label: "Townhouse", icon: Home, color: "#D97706", bg: "#FFFBEB" };
  return {
    label: type || "Property",
    icon: Building2,
    color: "#6B7280",
    bg: "#F9FAFB",
  };
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      toast.success(`${label} copied to clipboard`);
      setTimeout(() => setCopied(false), 2000);
    });
  };
  return (
    <button
      onClick={handleCopy}
      className="text-muted-foreground hover:text-primary transition-colors p-0.5 rounded"
      title={`Copy ${label}`}
    >
      {copied ? (
        <Check className="w-3 h-3 text-green-500" />
      ) : (
        <Copy className="w-3 h-3" />
      )}
    </button>
  );
}

// ─── Tag Colors ─────────────────────────────────────────────────────────
const TAG_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#6b7280",
  "#a855f7",
];

// ─── Note editor helpers ─────────────────────────────────────────────────
function NoteTabBar({
  active,
  onChange,
}: {
  active: "write" | "preview";
  onChange: (t: "write" | "preview") => void;
}) {
  return (
    <div className="flex gap-0 mb-1 border-b border-amber-200">
      {(["write", "preview"] as const).map(tab => (
        <button
          key={tab}
          className={`text-[10px] px-2.5 py-1 font-medium capitalize transition-colors ${active === tab ? "border-b-2 border-amber-500 text-amber-600 -mb-px" : "text-muted-foreground hover:text-foreground"}`}
          onClick={() => onChange(tab)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

function NotePreview({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  return (
    <div
      className={`text-xs min-h-[60px] px-3 py-2 rounded-md border prose prose-xs max-w-none ${className ?? ""}`}
    >
      {content.trim() ? (
        <Streamdown>{content}</Streamdown>
      ) : (
        <span className="text-muted-foreground italic">Nothing to preview</span>
      )}
    </div>
  );
}

// ─── Notes Section ──────────────────────────────────────────────────────
function NotesSection({ contactId }: { contactId: number }) {
  const [newNote, setNewNote] = useState("");
  const [newNoteTab, setNewNoteTab] = useState<"write" | "preview">("write");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editTab, setEditTab] = useState<"write" | "preview">("write");
  const [expanded, setExpanded] = useState(true);

  const { data: notes = [], refetch } = trpc.notes.getForContact.useQuery({
    contactId,
  });
  const createNote = trpc.notes.create.useMutation({
    onSuccess: () => {
      refetch();
      setNewNote("");
      setNewNoteTab("write");
      toast.success("Note added");
    },
    onError: () => toast.error("Failed to add note"),
  });
  const updateNote = trpc.notes.update.useMutation({
    onSuccess: () => {
      refetch();
      setEditingId(null);
      setEditTab("write");
      toast.success("Note updated");
    },
    onError: () => toast.error("Failed to update note"),
  });
  const deleteNote = trpc.notes.delete.useMutation({
    onSuccess: () => {
      refetch();
      toast.success("Note deleted");
    },
    onError: () => toast.error("Failed to delete note"),
  });

  return (
    <div className="bg-white rounded-lg border border-border p-3">
      <button
        className="flex items-center justify-between w-full text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="flex items-center gap-1.5">
          <StickyNote className="w-3.5 h-3.5 text-amber-500" />
          Private Notes ({notes.length})
        </span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {/* Add new note */}
            <div className="mb-3">
              <NoteTabBar active={newNoteTab} onChange={setNewNoteTab} />
              {newNoteTab === "write" ? (
                <Textarea
                  value={newNote}
                  onChange={e => setNewNote(e.target.value)}
                  placeholder="Add a private note... (supports markdown)"
                  className="text-xs min-h-[60px] resize-none bg-amber-50/50 border-amber-200 focus:border-amber-400"
                />
              ) : (
                <NotePreview
                  content={newNote}
                  className="bg-amber-50/50 border-amber-200"
                />
              )}
            </div>
            {newNote.trim() && (
              <div className="flex justify-end gap-2 mb-3">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs"
                  onClick={() => setNewNote("")}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="h-7 text-xs bg-amber-500 hover:bg-amber-600 text-white"
                  onClick={() =>
                    createNote.mutate({ contactId, content: newNote.trim() })
                  }
                  disabled={createNote.isPending}
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Save Note
                </Button>
              </div>
            )}

            {/* Existing notes */}
            <div className="space-y-2">
              {notes.map((note: any) => (
                <motion.div
                  key={note.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-2.5 rounded-md bg-amber-50/70 border border-amber-100 group"
                >
                  {editingId === note.id ? (
                    <div>
                      <NoteTabBar active={editTab} onChange={setEditTab} />
                      {editTab === "write" ? (
                        <Textarea
                          value={editContent}
                          onChange={e => setEditContent(e.target.value)}
                          className="text-xs min-h-[60px] resize-none mb-2 bg-white"
                        />
                      ) : (
                        <NotePreview
                          content={editContent}
                          className="bg-white border-border mb-2"
                        />
                      )}
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 text-[10px]"
                          onClick={() => {
                            setEditingId(null);
                            setEditTab("write");
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          className="h-6 text-[10px] bg-amber-500 hover:bg-amber-600 text-white"
                          onClick={() =>
                            updateNote.mutate({
                              id: note.id,
                              content: editContent,
                            })
                          }
                          disabled={updateNote.isPending}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="text-xs text-foreground prose prose-xs max-w-none">
                        <Streamdown>{note.content}</Streamdown>
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[9px] text-muted-foreground">
                          {new Date(note.createdAt).toLocaleDateString(
                            "en-GB",
                            {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )}
                          {note.updatedAt &&
                            note.updatedAt !== note.createdAt &&
                            " (edited)"}
                        </span>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            className="p-1 rounded hover:bg-amber-200/50 text-muted-foreground hover:text-foreground"
                            onClick={() => {
                              setEditingId(note.id);
                              setEditContent(note.content);
                            }}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            className="p-1 rounded hover:bg-red-100 text-muted-foreground hover:text-red-500"
                            onClick={() => deleteNote.mutate({ id: note.id })}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Tags Section ───────────────────────────────────────────────────────
function TagsSection({ contactId }: { contactId: number }) {
  const [showCreate, setShowCreate] = useState(false);
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState(TAG_COLORS[0]);
  const [showPicker, setShowPicker] = useState(false);
  const [expanded, setExpanded] = useState(true);

  const { data: allTags = [], refetch: refetchTags } =
    trpc.tags.list.useQuery();
  const { data: contactTags = [], refetch: refetchContactTags } =
    trpc.tags.getForContact.useQuery({ contactId });

  const createTag = trpc.tags.create.useMutation({
    onSuccess: newTag => {
      refetchTags();
      if (newTag) {
        addToContact.mutate({ contactId, tagId: newTag.id });
      }
      setNewTagName("");
      setShowCreate(false);
      toast.success("Tag created");
    },
    onError: () => toast.error("Failed to create tag (may already exist)"),
  });

  const addToContact = trpc.tags.addToContact.useMutation({
    onSuccess: () => {
      refetchContactTags();
      toast.success("Tag added");
    },
    onError: () => toast.error("Failed to add tag"),
  });

  const removeFromContact = trpc.tags.removeFromContact.useMutation({
    onSuccess: () => {
      refetchContactTags();
      toast.success("Tag removed");
    },
    onError: () => toast.error("Failed to remove tag"),
  });

  const deleteTagMut = trpc.tags.delete.useMutation({
    onSuccess: () => {
      refetchTags();
      refetchContactTags();
      toast.success("Tag deleted");
    },
    onError: () => toast.error("Failed to delete tag"),
  });

  const contactTagIds = new Set(contactTags.map((t: any) => t.tagId));
  const availableTags = allTags.filter((t: any) => !contactTagIds.has(t.id));

  return (
    <div className="bg-white rounded-lg border border-border p-3">
      <button
        className="flex items-center justify-between w-full text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-indigo-500" />
          Tags ({contactTags.length})
        </span>
        {expanded ? (
          <ChevronUp className="w-3.5 h-3.5" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {/* Current tags on this contact */}
            <div className="flex flex-wrap gap-1.5 mb-2">
              {contactTags.map((ct: any) => (
                <motion.span
                  key={ct.tagId}
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium text-white"
                  style={{ backgroundColor: ct.tagColor }}
                >
                  {ct.tagName}
                  <button
                    className="ml-0.5 hover:bg-white/20 rounded-full p-0.5"
                    onClick={() =>
                      removeFromContact.mutate({ contactId, tagId: ct.tagId })
                    }
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </motion.span>
              ))}
              {contactTags.length === 0 && (
                <span className="text-[11px] text-muted-foreground italic">
                  No tags yet
                </span>
              )}
            </div>

            {/* Add existing tag */}
            {availableTags.length > 0 && (
              <div className="mb-2">
                <div className="flex flex-wrap gap-1">
                  {availableTags.map((tag: any) => (
                    <button
                      key={tag.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border border-dashed hover:border-solid transition-all group"
                      style={{ borderColor: tag.color, color: tag.color }}
                      onClick={() =>
                        addToContact.mutate({ contactId, tagId: tag.id })
                      }
                      title={`Add "${tag.name}" tag`}
                    >
                      <Plus className="w-2.5 h-2.5" />
                      {tag.name}
                      <span
                        role="button"
                        tabIndex={0}
                        className="ml-0.5 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-all cursor-pointer"
                        onClick={e => {
                          e.stopPropagation();
                          if (
                            confirm(
                              `Delete tag "${tag.name}" from all contacts?`
                            )
                          ) {
                            deleteTagMut.mutate({ id: tag.id });
                          }
                        }}
                        onKeyDown={e => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.stopPropagation();
                            if (
                              confirm(
                                `Delete tag "${tag.name}" from all contacts?`
                              )
                            ) {
                              deleteTagMut.mutate({ id: tag.id });
                            }
                          }
                        }}
                        title="Delete tag permanently"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Create new tag */}
            {showCreate ? (
              <div className="p-2 rounded-md bg-indigo-50/50 border border-indigo-100">
                <div className="flex gap-2 items-center mb-2">
                  <Input
                    value={newTagName}
                    onChange={e => setNewTagName(e.target.value)}
                    placeholder="Tag name..."
                    className="h-7 text-xs flex-1"
                    autoFocus
                    onKeyDown={e => {
                      if (e.key === "Enter" && newTagName.trim()) {
                        createTag.mutate({
                          name: newTagName.trim(),
                          color: newTagColor,
                        });
                      }
                    }}
                  />
                  <div className="relative">
                    <button
                      className="w-7 h-7 rounded-md border border-border"
                      style={{ backgroundColor: newTagColor }}
                      onClick={() => setShowPicker(!showPicker)}
                      title="Pick color"
                    />
                    {showPicker && (
                      <div className="absolute right-0 top-8 z-50 p-2 bg-white rounded-lg shadow-lg border border-border grid grid-cols-4 gap-1.5">
                        {TAG_COLORS.map(c => (
                          <button
                            key={c}
                            className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${
                              c === newTagColor
                                ? "border-foreground scale-110"
                                : "border-transparent"
                            }`}
                            style={{ backgroundColor: c }}
                            onClick={() => {
                              setNewTagColor(c);
                              setShowPicker(false);
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex justify-end gap-1.5">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[10px]"
                    onClick={() => setShowCreate(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    className="h-6 text-[10px] bg-indigo-500 hover:bg-indigo-600 text-white"
                    onClick={() =>
                      createTag.mutate({
                        name: newTagName.trim(),
                        color: newTagColor,
                      })
                    }
                    disabled={!newTagName.trim() || createTag.isPending}
                  >
                    Create & Add
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[10px] w-full border-dashed border-indigo-300 text-indigo-500 hover:bg-indigo-50"
                onClick={() => setShowCreate(true)}
              >
                <Plus className="w-3 h-3 mr-1" />
                Create New Tag
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Inline Edit Field ──────────────────────────────────────────────────
function EditableField({
  icon: Icon,
  label,
  value,
  fieldKey,
  editing,
  editValues,
  setEditValues,
  mono = false,
}: {
  icon: any;
  label: string;
  value?: string | null;
  fieldKey: string;
  editing: boolean;
  editValues: Record<string, string>;
  setEditValues: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  mono?: boolean;
}) {
  if (!editing && !value) return null;

  return (
    <div className="flex items-center gap-2 text-sm group">
      <Icon className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
      {editing ? (
        <Input
          value={editValues[fieldKey] ?? value ?? ""}
          onChange={e =>
            setEditValues(prev => ({ ...prev, [fieldKey]: e.target.value }))
          }
          placeholder={label}
          className="h-7 text-xs flex-1"
        />
      ) : (
        <>
          <span
            className={`flex-1 ${mono ? "font-mono" : ""} ${fieldKey === "email" ? "text-primary truncate" : "text-foreground"}`}
          >
            {value}
            {fieldKey === "secondaryMobile" && (
              <span className="text-[9px] text-muted-foreground ml-1">
                (2nd)
              </span>
            )}
          </span>
          {value && <CopyButton text={value} label={label} />}
        </>
      )}
    </div>
  );
}

// ─── Property Card ──────────────────────────────────────────────────────
function PropertyCard({
  property,
  index,
  assignments,
}: {
  property: Property;
  index: number;
  assignments: ZoneAssignments;
}) {
  const typeInfo = getPropertyTypeInfo(property.propertyType ?? undefined);
  const TypeIcon = typeInfo.icon;
  const zoneId = assignments[property.community];
  const zone = zoneId ? ZONES.find(z => z.id === zoneId) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="relative pl-6"
    >
      <div className="absolute left-2 top-0 bottom-0 w-px bg-border" />
      <div
        className="absolute left-0.5 top-3 w-3 h-3 rounded-full border-2 bg-white"
        style={{ borderColor: typeInfo.color }}
      />

      <div className="p-3 rounded-lg bg-white border border-border hover:border-gray-300 hover:shadow-sm transition-all mb-2">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span
              className="w-6 h-6 rounded flex items-center justify-center"
              style={{ backgroundColor: typeInfo.bg }}
            >
              <TypeIcon
                className="w-3.5 h-3.5"
                style={{ color: typeInfo.color }}
              />
            </span>
            <div>
              <span className="text-xs font-semibold text-foreground">
                {property.community}
              </span>
              {zone && (
                <span
                  className="ml-1.5 text-[9px] px-1 py-0.5 rounded font-medium"
                  style={{ backgroundColor: zone.bgLight, color: zone.color }}
                >
                  {zone.icon} {zone.name}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Badge
              variant="outline"
              className="text-[9px] px-1.5 py-0 h-4"
              style={{
                borderColor: `${typeInfo.color}40`,
                color: typeInfo.color,
                backgroundColor: typeInfo.bg,
              }}
            >
              {typeInfo.label}
            </Badge>
            {property.partyType && (
              <Badge
                variant="outline"
                className={`text-[9px] px-1 py-0 h-4 ${
                  property.partyType === "Buyer"
                    ? "border-green-300 text-green-600 bg-green-50"
                    : property.partyType === "Seller"
                      ? "border-red-300 text-red-500 bg-red-50"
                      : "border-border text-muted-foreground"
                }`}
              >
                {property.partyType}
              </Badge>
            )}
          </div>
        </div>

        {property.subCommunity &&
          property.subCommunity !== property.community && (
            <p className="text-[11px] text-muted-foreground mb-1.5 flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {property.subCommunity}
            </p>
          )}

        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
          {property.unitNumber && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Unit:</span>
              <span className="font-mono text-foreground">
                {property.unitNumber}
              </span>
            </div>
          )}
          {property.buildingName && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Building:</span>
              <span className="text-foreground truncate">
                {property.buildingName}
              </span>
            </div>
          )}
          {property.beds && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Beds:</span>
              <span className="font-mono text-foreground">{property.beds}</span>
            </div>
          )}
          {property.sizeSqm && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Size:</span>
              <span className="font-mono text-foreground">
                {Number(property.sizeSqm).toFixed(0)} sqm
              </span>
            </div>
          )}
          {property.plotSizeSqm && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Plot:</span>
              <span className="font-mono text-foreground">
                {Number(property.plotSizeSqm).toFixed(0)} sqm
              </span>
            </div>
          )}
          {property.completionStatus && (
            <div className="flex items-center gap-1.5">
              <span className="text-muted-foreground">Status:</span>
              <span className="text-foreground">
                {property.completionStatus}
              </span>
            </div>
          )}
        </div>

        {(property.transactionDate || property.transactionValue) && (
          <>
            <Separator className="my-2 bg-border/50" />
            <div className="flex items-center gap-3 text-[11px]">
              {property.transactionDate && (
                <span className="flex items-center gap-1 text-muted-foreground">
                  <Calendar className="w-3 h-3" />
                  {property.transactionDate}
                </span>
              )}
              {property.transactionValue && (
                <span className="flex items-center gap-1 text-primary font-mono font-medium">
                  <DollarSign className="w-3 h-3" />
                  {formatCurrency(Number(property.transactionValue))}
                </span>
              )}
              {property.transactionType && (
                <span className="text-muted-foreground">
                  {property.transactionType}
                </span>
              )}
            </div>
          </>
        )}

        {property.sourceFile && (
          <p className="text-[9px] text-muted-foreground/60 mt-1.5 truncate">
            Source: {property.sourceFile}
          </p>
        )}
      </div>
    </motion.div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────
export default function ContactDetail({
  contact,
  onClose,
  assignments,
  onContactUpdated,
}: ContactDetailProps) {
  const props = contact.properties ?? [];
  const comms = Array.from(new Set(contact.communities ?? []));
  const totalValue = props.reduce(
    (sum, p) => sum + (Number(p.transactionValue) || 0),
    0
  );

  const [editing, setEditing] = useState(false);
  const [editValues, setEditValues] = useState<Record<string, string>>({});

  const updateContact = trpc.contacts.update.useMutation({
    onSuccess: () => {
      toast.success("Contact updated");
      setEditing(false);
      setEditValues({});
      onContactUpdated?.();
    },
    onError: () => toast.error("Failed to update contact"),
  });

  const handleSave = () => {
    const data: Record<string, string | null> = {};
    for (const [key, val] of Object.entries(editValues)) {
      data[key] = val.trim() || null;
    }
    // Always include name and mobile as non-null
    if (data.name === null) delete data.name;
    if (data.mobile === null) delete data.mobile;
    updateContact.mutate({ id: contact.id, data });
  };

  const handleCancelEdit = () => {
    setEditing(false);
    setEditValues({});
  };

  const handleStartEdit = () => {
    setEditValues({
      name: contact.name || "",
      mobile: contact.mobile || "",
      whatsapp: contact.whatsapp || "",
      email: contact.email || "",
      secondaryMobile: contact.secondaryMobile || "",
      country: contact.country || "",
      passportId: contact.passportId || "",
      uaeId: contact.uaeId || "",
      birthDate: contact.birthDate || "",
    });
    setEditing(true);
  };

  // Count property types
  const typeCounts: Record<string, number> = {};
  props.forEach(p => {
    const info = getPropertyTypeInfo(p.propertyType ?? undefined);
    typeCounts[info.label] = (typeCounts[info.label] || 0) + 1;
  });

  const cleanMobile = contact.mobile.replace(/[^0-9+]/g, "");
  const whatsappNumber =
    contact.whatsapp?.replace(/[^0-9+]/g, "") || cleanMobile;

  const displayName = editing ? editValues.name || contact.name : contact.name;

  return (
    <div className="h-full flex flex-col bg-gray-50/50">
      {/* Header */}
      <div className="p-4 border-b border-border bg-white">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary/10 to-blue-100 flex items-center justify-center flex-shrink-0">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              {editing ? (
                <Input
                  value={editValues.name ?? contact.name}
                  onChange={e =>
                    setEditValues(prev => ({ ...prev, name: e.target.value }))
                  }
                  className="h-8 text-base font-bold"
                />
              ) : (
                <h2 className="text-base font-bold text-foreground truncate">
                  {contact.name}
                </h2>
              )}
              {!editing &&
                contact.allNames &&
                (() => {
                  try {
                    const names =
                      typeof contact.allNames === "string"
                        ? JSON.parse(contact.allNames)
                        : contact.allNames;
                    return Array.isArray(names) && names.length > 1 ? (
                      <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
                        AKA:{" "}
                        {names
                          .filter((n: string) => n !== contact.name)
                          .join(", ")}
                      </p>
                    ) : null;
                  } catch {
                    return null;
                  }
                })()}
            </div>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {editing ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-red-500"
                  onClick={handleCancelEdit}
                  title="Cancel editing"
                >
                  <XCircle className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-green-600 hover:text-green-700"
                  onClick={handleSave}
                  disabled={updateContact.isPending}
                  title="Save changes"
                >
                  <Save className="w-4 h-4" />
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-muted-foreground hover:text-primary"
                onClick={handleStartEdit}
                title="Edit contact"
              >
                <Pencil className="w-4 h-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 flex-shrink-0"
              onClick={onClose}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Quick stats */}
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/8 border border-primary/15">
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span className="text-xs font-mono font-bold text-primary">
              {contact.totalProperties}
            </span>
            <span className="text-[10px] text-primary/70">properties</span>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 border border-border">
            <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-xs font-mono text-foreground">
              {comms.length}
            </span>
            <span className="text-[10px] text-muted-foreground">areas</span>
          </div>
          {totalValue > 0 && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-green-50 border border-green-100">
              <DollarSign className="w-3.5 h-3.5 text-green-600" />
              <span className="text-xs font-mono text-green-700 font-medium">
                {formatCurrency(totalValue)}
              </span>
            </div>
          )}
          {Object.entries(typeCounts).map(([type, count]) => {
            const info = getPropertyTypeInfo(type);
            return (
              <div
                key={type}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-medium"
                style={{
                  backgroundColor: info.bg,
                  borderColor: `${info.color}20`,
                  color: info.color,
                }}
              >
                {count} {type}
                {count > 1 ? "s" : ""}
              </div>
            );
          })}
        </div>

        {/* Quick action buttons */}
        <div className="flex items-center gap-2 mt-3">
          <a
            href={`https://wa.me/${whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500 text-white text-xs font-medium hover:bg-green-600 transition-colors"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>
          <a
            href={`tel:${cleanMobile}`}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500 text-white text-xs font-medium hover:bg-blue-600 transition-colors"
          >
            <Phone className="w-3.5 h-3.5" />
            Call
          </a>
          {contact.email && (
            <a
              href={`mailto:${contact.email}`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500 text-white text-xs font-medium hover:bg-purple-600 transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              Email
            </a>
          )}
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {/* Tags Section */}
          <TagsSection contactId={contact.id} />

          {/* Contact Info */}
          <div className="bg-white rounded-lg border border-border p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Contact Information
              </h3>
              {!editing && (
                <button
                  className="text-muted-foreground hover:text-primary transition-colors"
                  onClick={handleStartEdit}
                  title="Edit contact info"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="space-y-2">
              <EditableField
                icon={Phone}
                label="Mobile"
                value={contact.mobile}
                fieldKey="mobile"
                editing={editing}
                editValues={editValues}
                setEditValues={setEditValues}
                mono
              />
              <EditableField
                icon={MessageCircle}
                label="WhatsApp"
                value={contact.whatsapp}
                fieldKey="whatsapp"
                editing={editing}
                editValues={editValues}
                setEditValues={setEditValues}
                mono
              />
              <EditableField
                icon={Phone}
                label="Secondary Mobile"
                value={contact.secondaryMobile}
                fieldKey="secondaryMobile"
                editing={editing}
                editValues={editValues}
                setEditValues={setEditValues}
                mono
              />
              <EditableField
                icon={Mail}
                label="Email"
                value={contact.email}
                fieldKey="email"
                editing={editing}
                editValues={editValues}
                setEditValues={setEditValues}
              />
              <EditableField
                icon={Globe}
                label="Country"
                value={contact.country}
                fieldKey="country"
                editing={editing}
                editValues={editValues}
                setEditValues={setEditValues}
              />
              <EditableField
                icon={CreditCard}
                label="Passport/ID"
                value={contact.passportId}
                fieldKey="passportId"
                editing={editing}
                editValues={editValues}
                setEditValues={setEditValues}
                mono
              />
              <EditableField
                icon={Fingerprint}
                label="UAE ID"
                value={contact.uaeId}
                fieldKey="uaeId"
                editing={editing}
                editValues={editValues}
                setEditValues={setEditValues}
                mono
              />
              <EditableField
                icon={Calendar}
                label="Birth Date"
                value={contact.birthDate}
                fieldKey="birthDate"
                editing={editing}
                editValues={editValues}
                setEditValues={setEditValues}
              />
            </div>
            {editing && (
              <div className="flex justify-end gap-2 mt-3 pt-2 border-t border-border">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs"
                  onClick={handleCancelEdit}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="h-7 text-xs bg-primary hover:bg-primary/90 text-white"
                  onClick={handleSave}
                  disabled={updateContact.isPending}
                >
                  <Save className="w-3 h-3 mr-1" />
                  Save Changes
                </Button>
              </div>
            )}
          </div>

          {/* Notes Section */}
          <NotesSection contactId={contact.id} />

          {/* Communities overview */}
          <div className="bg-white rounded-lg border border-border p-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Communities ({comms.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {comms.map(comm => {
                const zoneId = assignments[comm];
                const zone = zoneId ? ZONES.find(z => z.id === zoneId) : null;
                const propCount = props.filter(
                  p => p.community === comm
                ).length;
                return (
                  <div
                    key={comm}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px]"
                    style={{
                      backgroundColor: zone ? zone.bgLight : "#F9FAFB",
                      borderColor: zone ? `${zone.color}30` : "#E5E7EB",
                      color: zone ? zone.color : "#374151",
                    }}
                  >
                    {zone && <span className="text-[10px]">{zone.icon}</span>}
                    <span className="font-medium">{comm}</span>
                    <span className="font-mono text-[9px] opacity-70">
                      ({propCount})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Property Portfolio Timeline */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Property Portfolio ({contact.totalProperties})
            </h3>
            <div className="space-y-0">
              {props.map((prop, i) => (
                <PropertyCard
                  key={i}
                  property={prop}
                  index={i}
                  assignments={assignments}
                />
              ))}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
