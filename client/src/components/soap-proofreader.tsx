import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, XCircle, AlertTriangle, FileCheck, Sparkles } from "lucide-react";

interface ProofreadingIssue {
  type: 'body_part_inconsistency' | 'missing_section' | 'medical_accuracy' | 'clarity' | 'completeness';
  severity: 'critical' | 'warning' | 'suggestion';
  section: string;
  description: string;
  suggestion?: string;
  bodyPart?: string;
  requiresConfirmation: boolean;
}

interface ProofreadingResult {
  isAppropriate: boolean;
  overallQuality: 'excellent' | 'good' | 'needs_improvement' | 'poor';
  issues: ProofreadingIssue[];
  bodyPartsFound: {
    subjective: string[];
    objective: string[];
    assessment: string[];
    plan: string[];
  };
  recommendations: string[];
}

interface SOAPProofreaderProps {
  soapNoteId: string;
  onIssuesResolved?: () => void;
}

export default function SOAPProofreader({ soapNoteId, onIssuesResolved }: SOAPProofreaderProps) {
  const [showResults, setShowResults] = useState(false);
  const [proofreadingResult, setProofreadingResult] = useState<ProofreadingResult | null>(null);
  const [confirmedIssues, setConfirmedIssues] = useState<Set<number>>(new Set());
  const { toast } = useToast();

  const proofreadMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/soap-notes/${soapNoteId}/proofread`, {});
      return response.json();
    },
    onSuccess: (data: ProofreadingResult) => {
      setProofreadingResult(data);
      setShowResults(true);
      
      if (data.issues.length === 0) {
        toast({
          title: "Perfect! ✓",
          description: "No issues found. Your SOAP note looks great!",
        });
      } else {
        toast({
          title: "Proofreading Complete",
          description: `Found ${data.issues.length} ${data.issues.length === 1 ? 'item' : 'items'} for review.`,
        });
      }
    },
    onError: (error) => {
      console.error("Proofreading error:", error);
      toast({
        title: "Proofreading Failed",
        description: "Unable to analyze the SOAP note. Please try again.",
        variant: "destructive",
      });
    },
  });

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      case 'suggestion':
        return <FileCheck className="h-5 w-5 text-blue-500" />;
      default:
        return null;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'destructive';
      case 'warning':
        return 'default';
      case 'suggestion':
        return 'secondary';
      default:
        return 'default';
    }
  };

  const getQualityBadge = (quality: string) => {
    const colors = {
      excellent: 'bg-green-500',
      good: 'bg-blue-500',
      needs_improvement: 'bg-yellow-500',
      poor: 'bg-red-500',
    };
    return (
      <Badge className={`${colors[quality as keyof typeof colors]} text-white`}>
        {quality.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  const handleConfirmIssue = (index: number) => {
    const newConfirmed = new Set(confirmedIssues);
    if (newConfirmed.has(index)) {
      newConfirmed.delete(index);
    } else {
      newConfirmed.add(index);
    }
    setConfirmedIssues(newConfirmed);
  };

  const handleResolveAll = () => {
    if (onIssuesResolved) {
      onIssuesResolved();
    }
    setShowResults(false);
    toast({
      title: "Issues Acknowledged",
      description: "You can now edit the SOAP note to address these items.",
    });
  };

  return (
    <>
      <Button
        onClick={() => proofreadMutation.mutate()}
        disabled={proofreadMutation.isPending}
        variant="outline"
        className="border-purple-500 text-purple-600 hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-950"
        data-testid="button-proofread-soap"
      >
        {proofreadMutation.isPending ? (
          <>
            <Sparkles className="mr-2 h-4 w-4 animate-pulse" />
            Analyzing...
          </>
        ) : (
          <>
            <FileCheck className="mr-2 h-4 w-4" />
            Proofread Note
          </>
        )}
      </Button>

      <Dialog open={showResults} onOpenChange={setShowResults}>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileCheck className="h-6 w-6 text-purple-600" />
              SOAP Note Quality Review
            </DialogTitle>
          </DialogHeader>

          {proofreadingResult && (
            <ScrollArea className="h-[60vh] pr-4">
              <div className="space-y-4">
                {/* Overall Quality */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center justify-between">
                      <span>Overall Quality</span>
                      {getQualityBadge(proofreadingResult.overallQuality)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {proofreadingResult.isAppropriate
                        ? "✓ This note meets medical documentation standards."
                        : "⚠ This note may need revision before finalization."}
                    </p>
                  </CardContent>
                </Card>

                {/* Body Parts Found */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Body Parts Mentioned</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {Object.entries(proofreadingResult.bodyPartsFound).map(([section, parts]) => (
                      parts.length > 0 && (
                        <div key={section}>
                          <h4 className="font-semibold text-sm capitalize mb-2">{section}:</h4>
                          <div className="flex flex-wrap gap-2">
                            {parts.map((part, idx) => (
                              <Badge key={idx} variant="outline">
                                {part}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )
                    ))}
                  </CardContent>
                </Card>

                {/* Issues */}
                {proofreadingResult.issues.length > 0 ? (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">
                        Issues Found ({proofreadingResult.issues.length})
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {proofreadingResult.issues.map((issue, idx) => (
                        <Alert key={idx} variant={getSeverityColor(issue.severity) as any}>
                          <div className="flex items-start gap-3">
                            {getSeverityIcon(issue.severity)}
                            <div className="flex-1 space-y-2">
                              <div className="flex items-start justify-between">
                                <AlertTitle className="text-base">
                                  {issue.section} - {issue.type.replace(/_/g, ' ')}
                                </AlertTitle>
                                <Badge variant="outline" className="ml-2">
                                  {issue.severity}
                                </Badge>
                              </div>
                              <AlertDescription className="text-sm">
                                {issue.description}
                              </AlertDescription>
                              {issue.bodyPart && (
                                <p className="text-xs text-muted-foreground">
                                  <strong>Affected:</strong> {issue.bodyPart}
                                </p>
                              )}
                              {issue.suggestion && (
                                <div className="mt-2 p-2 bg-muted rounded text-sm">
                                  <strong>Suggestion:</strong> {issue.suggestion}
                                </div>
                              )}
                              {issue.requiresConfirmation && (
                                <div className="mt-3 flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    id={`confirm-${idx}`}
                                    checked={confirmedIssues.has(idx)}
                                    onChange={() => handleConfirmIssue(idx)}
                                    className="h-4 w-4"
                                    data-testid={`checkbox-confirm-issue-${idx}`}
                                  />
                                  <label htmlFor={`confirm-${idx}`} className="text-sm cursor-pointer">
                                    This is intentional / I've reviewed this
                                  </label>
                                </div>
                              )}
                            </div>
                          </div>
                        </Alert>
                      ))}
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800">
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="h-8 w-8 text-green-600" />
                        <div>
                          <h3 className="font-semibold text-green-900 dark:text-green-100">
                            No Issues Found!
                          </h3>
                          <p className="text-sm text-green-700 dark:text-green-300">
                            Your SOAP note is well-structured and complete.
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Recommendations */}
                {proofreadingResult.recommendations.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">General Recommendations</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="list-disc list-inside space-y-2">
                        {proofreadingResult.recommendations.map((rec, idx) => (
                          <li key={idx} className="text-sm text-muted-foreground">
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </CardContent>
                  </Card>
                )}

                <div className="flex justify-end gap-2 pt-4">
                  <Button variant="outline" onClick={() => setShowResults(false)} data-testid="button-close-proofread">
                    Close
                  </Button>
                  {proofreadingResult.issues.length > 0 && (
                    <Button onClick={handleResolveAll} data-testid="button-acknowledge-issues">
                      Acknowledge & Edit Note
                    </Button>
                  )}
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
