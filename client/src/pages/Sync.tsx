import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, RefreshCw, Play, CheckCircle, XCircle, Clock, Zap } from "lucide-react";
import { toast } from "sonner";

export default function Sync() {
  const { data: logs, isLoading: logsLoading, refetch: refetchLogs } = trpc.sync.logs.useQuery();
  const { data: boards } = trpc.sync.boards.useQuery();
  const [syncing, setSyncing] = useState<string | null>(null);

  const importAllMutation = trpc.sync.importAll.useMutation({
    onSuccess: (results) => {
      setSyncing(null);
      refetchLogs();
      const success = results.filter((r: any) => !r.error).length;
      const failed = results.filter((r: any) => r.error).length;
      toast.success(`Sync complete: ${success} boards imported, ${failed} failed`);
    },
    onError: (err) => {
      setSyncing(null);
      toast.error(`Sync failed: ${err.message}`);
    },
  });

  const normalizeMutation = trpc.sync.normalize.useMutation({
    onSuccess: (result) => {
      setSyncing(null);
      refetchLogs();
      toast.success(`Normalization complete: ${result.duplicateGroups} duplicate groups found`);
    },
    onError: (err) => {
      setSyncing(null);
      toast.error(`Normalization failed: ${err.message}`);
    },
  });

  const handleSyncAll = () => {
    setSyncing("all");
    importAllMutation.mutate();
  };

  const handleNormalize = () => {
    setSyncing("normalize");
    normalizeMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <RefreshCw className="h-6 w-6" />
          Monday.com Sync
        </h1>
        <p className="text-muted-foreground mt-1">
          Import board data and run normalization pipeline
        </p>
      </div>

      {/* Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Play className="h-4 w-4" />
              Import All Boards
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Import all 10 Monday.com boards ({boards?.length || 0} configured) into the local database.
              This reads from pre-fetched JSON data files.
            </p>
            <Button onClick={handleSyncAll} disabled={!!syncing}>
              {syncing === "all" ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Start Full Import
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Zap className="h-4 w-4" />
              Run Normalization
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Normalize phone numbers (last 9 digits), emails (lowercase), and detect duplicate groups
              across all imported contacts.
            </p>
            <Button onClick={handleNormalize} disabled={!!syncing} variant="secondary">
              {syncing === "normalize" ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Normalizing...
                </>
              ) : (
                <>
                  <Zap className="h-4 w-4 mr-2" />
                  Run Normalization
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Board Config */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configured Boards</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(boards || []).map((b: any) => (
              <div key={b.boardId} className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <p className="text-sm font-medium">{b.name.replace(/_/g, " ")}</p>
                  <p className="text-xs text-muted-foreground">ID: {b.boardId}</p>
                </div>
                <Badge variant="outline" className="text-xs">{b.type}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Sync Logs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Sync History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !logs || logs.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
              No sync history yet. Run an import to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-2 font-medium">Board</th>
                    <th className="text-left p-2 font-medium">Type</th>
                    <th className="text-left p-2 font-medium">Status</th>
                    <th className="text-left p-2 font-medium">Processed</th>
                    <th className="text-left p-2 font-medium">Created</th>
                    <th className="text-left p-2 font-medium">Updated</th>
                    <th className="text-left p-2 font-medium">Skipped</th>
                    <th className="text-left p-2 font-medium">Started</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log: any) => (
                    <tr key={log.id} className="border-b">
                      <td className="p-2 text-xs">{log.boardName || "—"}</td>
                      <td className="p-2">
                        <Badge variant="outline" className="text-xs">{log.syncType}</Badge>
                      </td>
                      <td className="p-2">
                        {log.status === "completed" ? (
                          <Badge className="text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Done
                          </Badge>
                        ) : log.status === "failed" ? (
                          <Badge variant="destructive" className="text-xs">
                            <XCircle className="h-3 w-3 mr-1" />
                            Failed
                          </Badge>
                        ) : (
                          <Badge className="text-xs">
                            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                            {log.status}
                          </Badge>
                        )}
                      </td>
                      <td className="p-2 text-xs">{log.itemsProcessed ?? "—"}</td>
                      <td className="p-2 text-xs">{log.itemsCreated ?? "—"}</td>
                      <td className="p-2 text-xs">{log.itemsUpdated ?? "—"}</td>
                      <td className="p-2 text-xs">{log.itemsSkipped ?? "—"}</td>
                      <td className="p-2 text-xs text-muted-foreground">
                        {log.startedAt ? new Date(log.startedAt).toLocaleString() : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
