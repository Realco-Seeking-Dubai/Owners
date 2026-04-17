import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Database, Play, Terminal } from "lucide-react";
import { toast } from "sonner";

const PRESET_QUERIES = [
  { label: "CRM Contacts (sample)", sql: "SELECT * FROM monday_crm_contacts LIMIT 50" },
  { label: "Contact Count", sql: "SELECT COUNT(*) as total FROM monday_crm_contacts" },
  { label: "Timeline Events (sample)", sql: "SELECT * FROM monday_crm_timeline LIMIT 50" },
  { label: "Timeline Count", sql: "SELECT COUNT(*) as total FROM monday_crm_timeline" },
  { label: "Assignments (sample)", sql: "SELECT * FROM monday_crm_assignments LIMIT 50" },
  { label: "DLD Transactions (sample)", sql: "SELECT * FROM transactions LIMIT 50" },
  { label: "DLD Areas Lookup", sql: "SELECT * FROM lkp_areas ORDER BY name_en LIMIT 50" },
  { label: "Show All Tables", sql: "SHOW TABLES IN default" },
  { label: "Top 10 Areas by Transactions", sql: "SELECT area_name_en, COUNT(*) as cnt, ROUND(AVG(actual_worth),0) as avg_value FROM transactions GROUP BY area_name_en ORDER BY cnt DESC LIMIT 10" },
  { label: "Source Board Distribution", sql: "SELECT source_boards, COUNT(*) as cnt FROM monday_crm_contacts GROUP BY source_boards ORDER BY cnt DESC" },
];

export default function DatabricksPage() {
  const [sql, setSql] = useState("SELECT COUNT(*) as total FROM monday_crm_contacts");
  const [result, setResult] = useState<{ columns: string[]; rows: any[][]; rowCount: number } | null>(null);

  const queryMutation = trpc.databricks.query.useMutation({
    onSuccess: (data) => {
      setResult(data);
      toast.success(`Query returned ${data.rowCount} rows`);
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });

  const runQuery = () => {
    if (!sql.trim()) return;
    queryMutation.mutate({ sql: sql.trim() });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Database className="h-6 w-6" /> Databricks Explorer
        </h1>
        <p className="text-muted-foreground text-sm">Run SQL queries against the Databricks SQL Warehouse</p>
      </div>

      {/* Preset Queries */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Quick Queries</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {PRESET_QUERIES.map((q) => (
              <Button key={q.label} variant="outline" size="sm" className="text-xs" onClick={() => { setSql(q.sql); }}>
                {q.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* SQL Editor */}
      <Card>
        <CardContent className="pt-4 space-y-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">SQL Query</span>
          </div>
          <textarea
            className="w-full h-32 p-3 rounded-md border bg-muted/50 text-sm font-mono resize-y focus:outline-none focus:ring-2 focus:ring-ring"
            value={sql}
            onChange={(e) => setSql(e.target.value)}
            placeholder="Enter SQL query..."
          />
          <div className="flex justify-end">
            <Button onClick={runQuery} disabled={queryMutation.isPending}>
              {queryMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
              Execute
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">Results</CardTitle>
              <Badge variant="outline">{result.rowCount} rows</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {result.rows.length === 0 ? (
              <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">No results</div>
            ) : (
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-background">
                    <tr className="border-b bg-muted/50">
                      {result.columns.map((col, i) => (
                        <th key={i} className="text-left p-2 font-medium text-xs whitespace-nowrap">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row, ri) => (
                      <tr key={ri} className="border-b hover:bg-muted/30 transition-colors">
                        {row.map((cell, ci) => (
                          <td key={ci} className="p-2 text-xs max-w-[250px] truncate">
                            {cell !== null && cell !== undefined ? String(cell) : "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
