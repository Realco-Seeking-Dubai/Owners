import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShieldCheck, AlertTriangle, CheckCircle } from "lucide-react";

export default function DataQuality() {
  const { data, isLoading, error } = trpc.dataQuality.report.useQuery();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64 text-destructive">
        <AlertTriangle className="h-5 w-5 mr-2" />
        {error.message}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No data available. Run Monday Sync first.
      </div>
    );
  }

  const completeness = data.completeness;
  const overallScore = Math.round(
    (completeness.phone + completeness.email + completeness.name + completeness.area) / 4
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <ShieldCheck className="h-6 w-6" />
          Data Quality
        </h1>
        <p className="text-muted-foreground mt-1">
          Completeness metrics and data health for {Number(data.totalContacts).toLocaleString()} contacts
        </p>
      </div>

      {/* Overall Score */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Overall Data Completeness</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <div className="text-4xl font-bold">
              {overallScore}%
            </div>
            <div className="flex-1">
              <Progress value={overallScore} className="h-3" />
            </div>
            {overallScore >= 80 ? (
              <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                <CheckCircle className="h-3 w-3 mr-1" /> Good
              </Badge>
            ) : overallScore >= 50 ? (
              <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                <AlertTriangle className="h-3 w-3 mr-1" /> Fair
              </Badge>
            ) : (
              <Badge variant="destructive">
                <AlertTriangle className="h-3 w-3 mr-1" /> Needs Work
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Field Completeness */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { label: "Name", value: completeness.name, missing: data.missingName },
          { label: "Phone", value: completeness.phone, missing: data.missingPhone },
          { label: "Email", value: completeness.email, missing: data.missingEmail },
          { label: "Area", value: completeness.area, missing: data.missingArea },
        ].map((field) => (
          <Card key={field.label}>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">{field.label}</span>
                <span className="text-sm text-muted-foreground">
                  {field.value}% complete
                </span>
              </div>
              <Progress value={field.value} className="h-2 mb-2" />
              <p className="text-xs text-muted-foreground">
                {Number(field.missing).toLocaleString()} records missing {field.label.toLowerCase()}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Duplicate Detection */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Duplicate Detection
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 border rounded-lg">
              <div className="text-3xl font-bold">{Number(data.duplicateGroups).toLocaleString()}</div>
              <p className="text-sm text-muted-foreground mt-1">Duplicate Groups</p>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-3xl font-bold">{Number(data.totalContacts).toLocaleString()}</div>
              <p className="text-sm text-muted-foreground mt-1">Total Contacts</p>
            </div>
            <div className="text-center p-4 border rounded-lg">
              <div className="text-3xl font-bold">
                {data.totalContacts > 0
                  ? ((Number(data.duplicateGroups) / Number(data.totalContacts)) * 100).toFixed(1)
                  : 0}%
              </div>
              <p className="text-sm text-muted-foreground mt-1">Duplication Rate</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Board Item Counts */}
      {data.boardItemCounts && data.boardItemCounts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Board Item Counts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.boardItemCounts.map((b: any, i: number) => (
                <div key={i} className="flex items-center justify-between p-2 border rounded">
                  <span className="text-sm">{String(b.sourceBoard || "Unknown").replace(/_/g, " ")}</span>
                  <Badge variant="secondary">{Number(b.cnt).toLocaleString()}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
