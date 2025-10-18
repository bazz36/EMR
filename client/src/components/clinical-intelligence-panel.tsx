import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, TrendingUp, Brain, DollarSign, Activity } from "lucide-react";

interface ClinicalInsight {
  type: 'diagnosis_suggestion' | 'drug_interaction' | 'billing_optimization' | 'clinical_pathway' | 'risk_assessment';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  action: string;
  confidence: number;
  sources?: string[];
}

interface PatientRiskProfile {
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: Array<{
    factor: string;
    severity: 'mild' | 'moderate' | 'severe';
    impact: string;
  }>;
  readmissionRisk: number;
  complianceRisk: number;
  complicationRisk: number;
  recommendations: string[];
}

interface CommunicationAnalysis {
  patientEngagement: number;
  comprehensionLevel: number;
  emotionalState: 'calm' | 'anxious' | 'confused' | 'upset' | 'cooperative';
  communicationQuality: number;
  missedOpportunities: string[];
  educationGaps: string[];
}

interface BillingOptimization {
  currentLevel: string;
  suggestedLevel: string;
  justification: string;
  additionalDocumentation: string[];
  potentialRevenue: number;
  confidence: number;
}

interface ClinicalIntelligencePanelProps {
  transcript: string;
  doctorSegments?: string[];
  patientSegments?: string[];
  patientAge?: number;
  isVisible: boolean;
}

export default function ClinicalIntelligencePanel({
  transcript,
  doctorSegments = [],
  patientSegments = [],
  patientAge = 45,
  isVisible
}: ClinicalIntelligencePanelProps) {
  const [insights, setInsights] = useState<ClinicalInsight[]>([]);
  const [riskProfile, setRiskProfile] = useState<PatientRiskProfile | null>(null);
  const [communicationAnalysis, setCommunicationAnalysis] = useState<CommunicationAnalysis | null>(null);
  const [billingOptimization, setBillingOptimization] = useState<BillingOptimization | null>(null);
  const { toast } = useToast();

  const insightsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/clinical/insights", {
        transcript,
        patientHistory: "Orthopedic consultation",
        currentMedications: []
      });
      return response.json();
    },
    onSuccess: (data) => {
      setInsights(data.insights || []);
      toast({
        title: "Clinical Insights Generated",
        description: `Generated ${data.insights?.length || 0} clinical insights`
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to generate clinical insights",
        variant: "destructive"
      });
    }
  });

  const riskAssessmentMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/clinical/risk-assessment", {
        transcript,
        patientAge,
        comorbidities: [],
        socialHistory: ""
      });
      return response.json();
    },
    onSuccess: (data) => {
      setRiskProfile(data);
      toast({
        title: "Risk Assessment Complete",
        description: `Overall risk level: ${data.overallRisk}`
      });
    }
  });

  const communicationMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/clinical/communication-analysis", {
        doctorSegments,
        patientSegments
      });
      return response.json();
    },
    onSuccess: (data) => {
      setCommunicationAnalysis(data);
      toast({
        title: "Communication Analysis Complete",
        description: `Quality score: ${data.communicationQuality}%`
      });
    }
  });

  const billingMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/clinical/billing-optimization", {
        transcript,
        procedureType: "Orthopedic Consultation",
        visitDuration: 20
      });
      return response.json();
    },
    onSuccess: (data) => {
      setBillingOptimization(data);
      toast({
        title: "Billing Analysis Complete",
        description: `Suggested level: ${data.suggestedLevel}`
      });
    }
  });

  const runAllAnalyses = () => {
    insightsMutation.mutate();
    riskAssessmentMutation.mutate();
    if (doctorSegments.length > 0 && patientSegments.length > 0) {
      communicationMutation.mutate();
    }
    billingMutation.mutate();
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'secondary';
      default: return 'outline';
    }
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'critical': return 'text-red-600';
      case 'high': return 'text-orange-600';
      case 'medium': return 'text-yellow-600';
      default: return 'text-green-600';
    }
  };

  if (!isVisible || !transcript) return null;

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            Clinical Intelligence
          </CardTitle>
          <Button 
            onClick={runAllAnalyses}
            disabled={insightsMutation.isPending}
            size="sm"
          >
            {insightsMutation.isPending ? "Analyzing..." : "Generate Insights"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="insights" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="insights">Insights</TabsTrigger>
            <TabsTrigger value="risk">Risk Assessment</TabsTrigger>
            <TabsTrigger value="communication">Communication</TabsTrigger>
            <TabsTrigger value="billing">Billing</TabsTrigger>
          </TabsList>

          <TabsContent value="insights" className="mt-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="h-4 w-4" />
                <span className="font-medium">Clinical Decision Support</span>
              </div>
              {insights.length === 0 ? (
                <p className="text-muted-foreground">Click "Generate Insights" to analyze clinical data</p>
              ) : (
                <ScrollArea className="h-80">
                  {insights.map((insight, index) => (
                    <div key={index} className="mb-4 p-3 border rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium">{insight.title}</h4>
                        <Badge variant={getPriorityColor(insight.priority) as any}>
                          {insight.priority}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {insight.description}
                      </p>
                      <p className="text-sm font-medium mb-2">
                        Action: {insight.action}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="text-xs">Confidence:</span>
                        <Progress value={insight.confidence * 100} className="w-16 h-2" />
                        <span className="text-xs">{Math.round(insight.confidence * 100)}%</span>
                      </div>
                    </div>
                  ))}
                </ScrollArea>
              )}
            </div>
          </TabsContent>

          <TabsContent value="risk" className="mt-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="h-4 w-4" />
                <span className="font-medium">Patient Risk Profile</span>
              </div>
              {!riskProfile ? (
                <p className="text-muted-foreground">Click "Generate Insights" to assess patient risk</p>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 border rounded-lg">
                      <h4 className="font-medium mb-1">Overall Risk</h4>
                      <p className={`text-lg font-bold ${getRiskColor(riskProfile.overallRisk)}`}>
                        {riskProfile.overallRisk.toUpperCase()}
                      </p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <h4 className="font-medium mb-1">Readmission Risk</h4>
                      <div className="flex items-center gap-2">
                        <Progress value={riskProfile.readmissionRisk} className="flex-1" />
                        <span className="text-sm">{riskProfile.readmissionRisk}%</span>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="font-medium mb-2">Risk Factors</h4>
                    <div className="space-y-2">
                      {riskProfile.riskFactors.map((factor, index) => (
                        <div key={index} className="p-2 bg-muted rounded">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{factor.factor}</span>
                            <Badge variant={factor.severity === 'severe' ? 'destructive' : 'secondary'}>
                              {factor.severity}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">{factor.impact}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-medium mb-2">Recommendations</h4>
                    <ul className="space-y-1">
                      {riskProfile.recommendations.map((rec, index) => (
                        <li key={index} className="text-sm">• {rec}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="communication" className="mt-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-3">
                <Activity className="h-4 w-4" />
                <span className="font-medium">Communication Analysis</span>
              </div>
              {!communicationAnalysis ? (
                <p className="text-muted-foreground">
                  Speaker separation required for communication analysis
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 border rounded-lg">
                      <h4 className="font-medium mb-2">Patient Engagement</h4>
                      <div className="flex items-center gap-2">
                        <Progress value={communicationAnalysis.patientEngagement} className="flex-1" />
                        <span className="text-sm">{communicationAnalysis.patientEngagement}%</span>
                      </div>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <h4 className="font-medium mb-2">Comprehension Level</h4>
                      <div className="flex items-center gap-2">
                        <Progress value={communicationAnalysis.comprehensionLevel} className="flex-1" />
                        <span className="text-sm">{communicationAnalysis.comprehensionLevel}%</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3 border rounded-lg">
                    <h4 className="font-medium mb-1">Emotional State</h4>
                    <Badge variant="outline">{communicationAnalysis.emotionalState}</Badge>
                  </div>

                  <div>
                    <h4 className="font-medium mb-2">Missed Opportunities</h4>
                    <ul className="space-y-1">
                      {communicationAnalysis.missedOpportunities.map((opp, index) => (
                        <li key={index} className="text-sm">• {opp}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="billing" className="mt-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2 mb-3">
                <DollarSign className="h-4 w-4" />
                <span className="font-medium">Billing Optimization</span>
              </div>
              {!billingOptimization ? (
                <p className="text-muted-foreground">Click "Generate Insights" to optimize billing</p>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 border rounded-lg">
                      <h4 className="font-medium mb-1">Current Level</h4>
                      <p className="text-lg font-bold">{billingOptimization.currentLevel}</p>
                    </div>
                    <div className="p-3 border rounded-lg">
                      <h4 className="font-medium mb-1">Suggested Level</h4>
                      <p className="text-lg font-bold text-green-600">
                        {billingOptimization.suggestedLevel}
                      </p>
                    </div>
                  </div>

                  <div className="p-3 border rounded-lg">
                    <h4 className="font-medium mb-2">Potential Additional Revenue</h4>
                    <p className="text-2xl font-bold text-green-600">
                      ${billingOptimization.potentialRevenue.toFixed(2)}
                    </p>
                  </div>

                  <div>
                    <h4 className="font-medium mb-2">Justification</h4>
                    <p className="text-sm">{billingOptimization.justification}</p>
                  </div>

                  <div>
                    <h4 className="font-medium mb-2">Additional Documentation Needed</h4>
                    <ul className="space-y-1">
                      {billingOptimization.additionalDocumentation.map((doc, index) => (
                        <li key={index} className="text-sm">• {doc}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}