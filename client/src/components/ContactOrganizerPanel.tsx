import { useMemo } from "react";
import { trpc } from "@/lib/trpc";
import type { Contact } from "@/hooks/useContactsStore";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Brain, GitMerge, History, Sparkles } from "lucide-react";

type ContactOrganizerPanelProps = {
  selectedContact: Contact | null;
  contacts: Contact[];
  onDataChanged: () => void;
};

function qualityScore(contact: Contact): number {
  let score = 0;
  if (!contact.country) score += 2;
  if (!contact.email) score += 1;
  if (!contact.whatsapp) score += 1;
  if (!contact.allNames) score += 1;
  return score;
}

export default function ContactOrganizerPanel({
  selectedContact,
  contacts,
  onDataChanged,
}: ContactOrganizerPanelProps) {
  const utils = trpc.useUtils();
  const { data: suggestions = [], isFetching: loadingSuggestions } =
    trpc.contacts.mergeSuggestions.useQuery({ limit: 12 });

  const { data: aiHistory = [] } = trpc.notes.getForContact.useQuery(
    { contactId: selectedContact?.id ?? 0 },
    { enabled: !!selectedContact?.id }
  );

  const normalizeMutation = trpc.contacts.normalize.useMutation({
    onSuccess: () => {
      toast.success("Contact normalized successfully");
      onDataChanged();
      utils.contacts.mergeSuggestions.invalidate();
    },
    onError: () => toast.error("Failed to normalize contact"),
  });

  const mergeMutation = trpc.contacts.merge.useMutation({
    onSuccess: () => {
      toast.success("Contacts merged and history updated");
      onDataChanged();
      utils.contacts.mergeSuggestions.invalidate();
    },
    onError: () => toast.error("Failed to merge contacts"),
  });

  const dynamicQueue = useMemo(
    () =>
      [...contacts]
        .sort(
          (a, b) =>
            qualityScore(b) - qualityScore(a) ||
            b.totalProperties - a.totalProperties
        )
        .filter(c => qualityScore(c) > 0)
        .slice(0, 6),
    [contacts]
  );

  return (
    <div className="space-y-4 p-4 bg-gradient-to-b from-indigo-50/60 to-white border-b border-border">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-semibold">AI Contact Organizer</h3>
        </div>
        <Badge variant="secondary" className="text-[10px]">
          Dynamic + Auto-Save
        </Badge>
      </div>

      <div className="rounded-lg border bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-medium">Normalize selected contact</p>
            <p className="text-[11px] text-muted-foreground">
              Cleans phone/email/name and appends AI history note.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() =>
              selectedContact &&
              normalizeMutation.mutate({ id: selectedContact.id })
            }
            disabled={!selectedContact || normalizeMutation.isPending}
          >
            <Sparkles className="w-3.5 h-3.5 mr-1" />
            Normalize
          </Button>
        </div>
      </div>

      <div className="rounded-lg border bg-white p-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <GitMerge className="w-3.5 h-3.5 text-amber-600" />
          <p className="text-xs font-medium">Merge Suggestions</p>
        </div>
        {loadingSuggestions ? (
          <p className="text-[11px] text-muted-foreground">
            Checking duplicates...
          </p>
        ) : suggestions.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">
            No duplicate clusters found.
          </p>
        ) : (
          suggestions.slice(0, 4).map(cluster => (
            <div key={cluster.normalizedMobile} className="rounded border p-2">
              <p className="text-[11px] font-medium">
                {cluster.normalizedMobile}
              </p>
              <p className="text-[10px] text-muted-foreground mb-1">
                Primary: {cluster.primary.name}
              </p>
              {cluster.duplicates.map(dup => (
                <div
                  key={dup.id}
                  className="flex items-center justify-between text-[11px] py-0.5"
                >
                  <span>{dup.name}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 text-[10px]"
                    disabled={mergeMutation.isPending}
                    onClick={() =>
                      mergeMutation.mutate({
                        primaryContactId: cluster.primary.id,
                        duplicateContactId: dup.id,
                        reason: "AI duplicate detection by normalized mobile",
                      })
                    }
                  >
                    Merge
                  </Button>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <div className="rounded-lg border bg-white p-3">
          <p className="text-xs font-medium mb-2">Dynamic Organization Queue</p>
          <div className="space-y-1">
            {dynamicQueue.map(contact => (
              <div
                key={contact.id}
                className="flex items-center justify-between text-[11px]"
              >
                <span className="truncate mr-2">{contact.name}</span>
                <Badge variant="outline">score {qualityScore(contact)}</Badge>
              </div>
            ))}
            {dynamicQueue.length === 0 && (
              <p className="text-[11px] text-muted-foreground">
                All visible contacts look clean.
              </p>
            )}
          </div>
        </div>

        <div className="rounded-lg border bg-white p-3">
          <div className="flex items-center gap-1.5 mb-2">
            <History className="w-3.5 h-3.5 text-emerald-600" />
            <p className="text-xs font-medium">AI History (selected contact)</p>
          </div>
          <div className="space-y-1 max-h-28 overflow-auto">
            {aiHistory
              .filter(n => n.content.startsWith("[AI]"))
              .slice(0, 6)
              .map(n => (
                <p key={n.id} className="text-[11px] text-muted-foreground">
                  {n.content}
                </p>
              ))}
            {aiHistory.filter(n => n.content.startsWith("[AI]")).length ===
              0 && (
              <p className="text-[11px] text-muted-foreground">
                No AI actions recorded yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
