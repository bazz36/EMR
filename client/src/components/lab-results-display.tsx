import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Upload, FileText, TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, Beaker } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface LabResult {
  id: string;
  testName: string;
  testCode?: string;
  value: string;
  unit?: string;
  normalRangeLow?: string;
  normalRangeHigh?: string;
  status: "normal" | "abnormal" | "critical" | "pending";
  category?: string;
  orderedBy?: string;
  labName?: string;
  specimenType?: string;
  collectedAt?: Date;
  resultedAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface LabResultsDisplayProps {
  patientId: string;
}

export default function LabResultsDisplay({ patientId }: LabResultsDisplayProps) {
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [documentText, setDocumentText] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: labResults = [], isLoading } = useQuery<LabResult[]>({
    queryKey: ["/api/patients", patientId, "lab-results"],
    enabled: !!patientId,
  });

  const extractLabsMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await apiRequest("POST", `/api/patients/${patientId}/lab-results/extract`, {
        documentText: text,
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Lab Results Extracted!",
        description: `Successfully extracted ${data.labResults.length} lab results.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId, "lab-results"] });
      setShowUploadDialog(false);
      setDocumentText("");
    },
    onError: (error) => {
      console.error("Extraction error:", error);
      toast({
        title: "Extraction Failed",
        description: "Unable to extract lab results from the document. Please try again.",
        variant: "destructive",
      });
    },
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "normal":
        return "text-green-600 bg-green-50 border-green-200 dark:text-green-400 dark:bg-green-950 dark:border-green-800";
      case "abnormal":
        return "text-red-600 bg-red-50 border-red-200 dark:text-red-400 dark:bg-red-950 dark:border-red-800";
      case "critical":
        return "text-red-700 bg-red-100 border-red-300 dark:text-red-300 dark:bg-red-900 dark:border-red-700";
      case "pending":
        return "text-gray-600 bg-gray-50 border-gray-200 dark:text-gray-400 dark:bg-gray-900 dark:border-gray-700";
      default:
        return "text-gray-600 bg-gray-50 border-gray-200";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "normal":
        return <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />;
      case "abnormal":
        return <TrendingUp className="h-4 w-4 text-red-600 dark:text-red-400" />;
      case "critical":
        return <AlertTriangle className="h-4 w-4 text-red-700 dark:text-red-300" />;
      case "pending":
        return <FileText className="h-4 w-4 text-gray-600 dark:text-gray-400" />;
      default:
        return null;
    }
  };

  // Group lab results by category
  const groupedLabResults = labResults.reduce((acc, lab) => {
    const category = lab.category || "Other";
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(lab);
    return acc;
  }, {} as Record<string, LabResult[]>);

  return (
    <div className="space-y-4" data-testid="lab-results-display">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Beaker className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-semibold">Laboratory Results</h3>
        </div>
        <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" data-testid="button-upload-labs">
              <Upload className="mr-2 h-4 w-4" />
              Upload Lab Report
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Upload & Extract Lab Results</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-3">
                  Paste the text content from your lab report below. Our AI will automatically extract and categorize all lab values.
                </p>
                <Textarea
                  placeholder="Paste lab report text here...&#10;&#10;Example:&#10;Complete Blood Count (CBC)&#10;WBC: 7.2 K/uL (Normal: 4.0-11.0)&#10;RBC: 4.8 M/uL (Normal: 4.2-5.4)&#10;Hemoglobin: 14.5 g/dL (Normal: 12.0-16.0)&#10;..."
                  value={documentText}
                  onChange={(e) => setDocumentText(e.target.value)}
                  rows={12}
                  className="font-mono text-sm"
                  data-testid="textarea-lab-document"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowUploadDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => extractLabsMutation.mutate(documentText)}
                  disabled={!documentText.trim() || extractLabsMutation.isPending}
                  data-testid="button-extract-labs"
                >
                  {extractLabsMutation.isPending ? (
                    <>
                      <FileText className="mr-2 h-4 w-4 animate-pulse" />
                      Extracting...
                    </>
                  ) : (
                    <>
                      <Beaker className="mr-2 h-4 w-4" />
                      Extract Lab Results
                    </>
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Loading lab results...</div>
      ) : labResults.length === 0 ? (
        <Alert>
          <AlertDescription>
            No lab results on file. Upload a lab report to get started.
          </AlertDescription>
        </Alert>
      ) : (
        <ScrollArea className="h-[600px]">
          <div className="space-y-6">
            {Object.entries(groupedLabResults).map(([category, labs]) => (
              <Card key={category}>
                <CardHeader>
                  <CardTitle className="text-base">{category}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {labs.map((lab) => (
                      <div
                        key={lab.id}
                        className={`p-4 rounded-lg border-2 ${getStatusColor(lab.status)} transition-colors`}
                        data-testid={`lab-result-${lab.testCode || lab.testName}`}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              {getStatusIcon(lab.status)}
                              <h4 className="font-semibold">{lab.testName}</h4>
                              {lab.testCode && (
                                <Badge variant="outline" className="text-xs">
                                  {lab.testCode}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-baseline gap-3 mt-2">
                              <span className="text-2xl font-bold">
                                {lab.value}
                              </span>
                              {lab.unit && (
                                <span className="text-sm text-muted-foreground">{lab.unit}</span>
                              )}
                            </div>
                            {(lab.normalRangeLow || lab.normalRangeHigh) && (
                              <div className="text-sm text-muted-foreground mt-1">
                                Normal range: {lab.normalRangeLow || "—"} - {lab.normalRangeHigh || "—"}
                                {lab.unit && ` ${lab.unit}`}
                              </div>
                            )}
                            {lab.notes && (
                              <div className="text-sm mt-2 flex items-start gap-2">
                                <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                                <span>{lab.notes}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
                              {lab.resultedAt && (
                                <span>
                                  {formatDistanceToNow(new Date(lab.resultedAt), { addSuffix: true })}
                                </span>
                              )}
                              {lab.labName && <span>{lab.labName}</span>}
                              {lab.specimenType && <span>Specimen: {lab.specimenType}</span>}
                            </div>
                          </div>
                          <Badge
                            variant={lab.status === "normal" ? "secondary" : "destructive"}
                            className="ml-4"
                          >
                            {(lab.status || "pending").toUpperCase()}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
