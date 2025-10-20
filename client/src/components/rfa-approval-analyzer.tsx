import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, XCircle, AlertTriangle, TrendingUp, FileCheck, Shield } from "lucide-react";

interface RFAApprovalAnalyzerProps {
  soapNote: string;
  procedure: string;
  icdCodes?: string[];
  cptCodes?: string[];
  patientAge: number;
  sessionId?: string;
}

export default function RFAApprovalAnalyzer({
  soapNote,
  procedure,
  icdCodes = [],
  cptCodes = [],
  patientAge,
  sessionId
}: RFAApprovalAnalyzerProps) {
  const [analysis, setAnalysis] = useState<any>(null);
  const { toast } = useToast();

  const analyzeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/rfa/analyze-approval", {
        soapNote,
        procedure,
        icdCodes,
        cptCodes,
        patientAge,
        insuranceType: 'workers_comp'
      });
      return response.json();
    },
    onSuccess: (data) => {
      setAnalysis(data);
      toast({
        title: "Analysis Complete",
        description: `Approval likelihood: ${data.approvalLikelihood}. Review recommendations below.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to analyze RFA approval likelihood",
        variant: "destructive"
      });
    }
  });

  const getLikelihoodColor = (likelihood: string) => {
    switch (likelihood) {
      case 'very-high':
        return 'bg-green-100 text-green-800';
      case 'high':
        return 'bg-blue-100 text-blue-800';
      case 'moderate':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-orange-100 text-orange-800';
      case 'very-low':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'high':
        return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case 'medium':
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      case 'low':
        return <AlertTriangle className="h-5 w-5 text-blue-500" />;
      default:
        return null;
    }
  };

  const getPriorityBadge = (priority: string) => {
    const colors = {
      urgent: 'bg-red-100 text-red-800',
      high: 'bg-orange-100 text-orange-800',
      medium: 'bg-yellow-100 text-yellow-800',
      low: 'bg-blue-100 text-blue-800'
    };
    return colors[priority as keyof typeof colors] || colors.medium;
  };

  return (
    <div className="space-y-6">
      <Card className="border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-indigo-50">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-purple-500 rounded-lg">
                <Shield className="h-5 w-5 text-white" />
              </div>
              <span className="text-black">RFA Approval Analyzer</span>
            </div>
            <Button
              onClick={() => analyzeMutation.mutate()}
              disabled={analyzeMutation.isPending || !soapNote}
              className="bg-purple-600 hover:bg-purple-700"
              data-testid="button-analyze-rfa"
            >
              {analyzeMutation.isPending ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                  Analyzing...
                </>
              ) : (
                <>
                  <FileCheck className="h-4 w-4 mr-2" />
                  Analyze for Approval
                </>
              )}
            </Button>
          </CardTitle>
        </CardHeader>

        {!analysis && !analyzeMutation.isPending && (
          <CardContent>
            <Alert>
              <TrendingUp className="h-4 w-4" />
              <AlertDescription className="text-black">
                Click "Analyze for Approval" to get a comprehensive pre-submission review that identifies potential denial risks and provides specific recommendations to improve your approval chances.
              </AlertDescription>
            </Alert>
          </CardContent>
        )}

        {analysis && (
          <CardContent className="space-y-6">
            {/* Overall Score */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-black">Overall Approval Score</h3>
                <Badge className={getLikelihoodColor(analysis.approvalLikelihood)}>
                  {analysis.approvalLikelihood.replace('-', ' ').toUpperCase()}
                </Badge>
              </div>
              <Progress value={analysis.overallScore} className="h-3" />
              <p className="text-sm text-black">{analysis.overallScore}/100</p>
            </div>

            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center">
                    <p className="text-sm text-black mb-2">Medical Necessity</p>
                    <p className="text-3xl font-bold text-purple-600">{analysis.medicalNecessityScore}%</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center">
                    <p className="text-sm text-black mb-2">Documentation Completeness</p>
                    <p className="text-3xl font-bold text-blue-600">{analysis.documentationCompleteness.score}%</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center">
                    <p className="text-sm text-black mb-2">MTUS Compliance</p>
                    <p className="text-3xl font-bold text-green-600">{analysis.mtusCompliance.score}%</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Tabbed Details */}
            <Tabs defaultValue="risks" className="w-full">
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="risks">Risks</TabsTrigger>
                <TabsTrigger value="improvements">Improvements</TabsTrigger>
                <TabsTrigger value="recommendations">Actions</TabsTrigger>
                <TabsTrigger value="strengths">Strengths</TabsTrigger>
                <TabsTrigger value="denials">Common Denials</TabsTrigger>
              </TabsList>

              <TabsContent value="risks" className="space-y-3">
                <ScrollArea className="h-96">
                  {analysis.denialRiskFactors.length === 0 ? (
                    <Alert className="bg-green-50 border-green-200">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <AlertDescription className="text-green-800">
                        No significant denial risk factors identified!
                      </AlertDescription>
                    </Alert>
                  ) : (
                    analysis.denialRiskFactors.map((risk: any, index: number) => (
                      <Card key={index} className="mb-3 border-l-4 border-l-red-500">
                        <CardContent className="pt-4">
                          <div className="flex items-start space-x-3">
                            {getSeverityIcon(risk.severity)}
                            <div className="flex-1">
                              <div className="flex items-center justify-between mb-2">
                                <Badge variant="outline" className="text-black">{risk.category}</Badge>
                                <Badge className={risk.severity === 'critical' ? 'bg-red-100 text-red-800' : 'bg-orange-100 text-orange-800'}>
                                  {risk.severity}
                                </Badge>
                              </div>
                              <h4 className="font-semibold text-black mb-2">{risk.issue}</h4>
                              <p className="text-sm text-black mb-2"><strong>Impact:</strong> {risk.impact}</p>
                              <div className="bg-blue-50 p-3 rounded-md">
                                <p className="text-sm text-blue-900"><strong>Recommendation:</strong> {risk.recommendation}</p>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="improvements" className="space-y-3">
                <ScrollArea className="h-96">
                  {analysis.requiredImprovements.map((improvement: any, index: number) => (
                    <Card key={index} className="mb-3">
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between mb-3">
                          <Badge variant="outline" className="text-black">{improvement.section}</Badge>
                          <Badge className={getPriorityBadge(improvement.priority)}>
                            {improvement.priority}
                          </Badge>
                        </div>
                        <h4 className="font-semibold text-red-600 mb-2">Missing: {improvement.missing}</h4>
                        <div className="bg-green-50 p-3 rounded-md">
                          <p className="text-sm text-green-900"><strong>Add:</strong> {improvement.whatToAdd}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="recommendations" className="space-y-3">
                <ScrollArea className="h-96">
                  {analysis.specificRecommendations.map((rec: any, index: number) => (
                    <Card key={index} className="mb-3 border-l-4 border-l-purple-500">
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between mb-3">
                          <Badge className="bg-purple-100 text-purple-800">{rec.expectedImpact} Impact</Badge>
                          <span className="text-sm text-black">⏱️ {rec.timeToImplement}</span>
                        </div>
                        <h4 className="font-semibold text-black mb-2">✅ {rec.action}</h4>
                        <p className="text-sm text-black mb-2">{rec.rationale}</p>
                      </CardContent>
                    </Card>
                  ))}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="strengths" className="space-y-3">
                <ScrollArea className="h-96">
                  {analysis.strengthsIdentified.map((strength: string, index: number) => (
                    <Card key={index} className="mb-3 bg-green-50 border-green-200">
                      <CardContent className="pt-4">
                        <div className="flex items-center space-x-3">
                          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
                          <p className="text-black">{strength}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </ScrollArea>
              </TabsContent>

              <TabsContent value="denials" className="space-y-3">
                <ScrollArea className="h-96">
                  {analysis.commonDenialReasons.map((denial: any, index: number) => (
                    <Card key={index} className="mb-3">
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between mb-3">
                          <Badge className={
                            denial.riskLevel === 'high' ? 'bg-red-100 text-red-800' :
                            denial.riskLevel === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-blue-100 text-blue-800'
                          }>
                            {denial.riskLevel} risk
                          </Badge>
                        </div>
                        <h4 className="font-semibold text-black mb-2">⚠️ {denial.reason}</h4>
                        <div className="bg-blue-50 p-3 rounded-md">
                          <p className="text-sm text-blue-900"><strong>Mitigation:</strong> {denial.mitigation}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
