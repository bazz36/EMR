import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Brain, AlertTriangle, CheckCircle, Clock, TrendingUp, Stethoscope, FileText, Activity } from "lucide-react";

interface LiveDecisionSupport {
  suggestedQuestions: string[];
  diagnosticConsiderations: string[];
  recommendedTests: string[];
  treatmentSuggestions: string[];
  riskFlags: string[];
  followUpActions: string[];
  confidence: number;
  urgency: 'low' | 'medium' | 'high' | 'critical';
}

interface LiveDecisionSupportProps {
  transcript: string;
  patientAge?: number;
  chiefComplaint?: string;
  isVisible: boolean;
  isRecording: boolean;
}

export default function LiveDecisionSupportPanel({
  transcript,
  patientAge,
  chiefComplaint,
  isVisible,
  isRecording
}: LiveDecisionSupportProps) {
  const [support, setSupport] = useState<LiveDecisionSupport | null>(null);
  const [lastAnalyzed, setLastAnalyzed] = useState<string>("");
  const [activeTab, setActiveTab] = useState("suggestions");
  const { toast } = useToast();

  // Real-time analysis mutation
  const analyzeMutation = useMutation({
    mutationFn: async () => {
      if (!transcript || transcript.length < 100 || transcript === lastAnalyzed) {
        return null;
      }

      const response = await apiRequest("POST", "/api/clinical/live-support", {
        transcript,
        patientAge,
        chiefComplaint
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data) {
        setSupport(data);
        setLastAnalyzed(transcript);
        
        // Show critical alerts immediately
        if (data.urgency === 'critical' && data.riskFlags.length > 0) {
          toast({
            title: "Critical Alert",
            description: `${data.riskFlags.length} critical risk factors detected`,
            variant: "destructive"
          });
        }
      }
    },
    onError: (error: any) => {
      console.error("Live decision support error:", error);
    }
  });

  // Auto-analyze transcript changes every 10 seconds during recording
  useEffect(() => {
    if (!isVisible || !isRecording) return;

    const interval = setInterval(() => {
      if (transcript && transcript.length > 100 && transcript !== lastAnalyzed) {
        analyzeMutation.mutate();
      }
    }, 10000); // Analyze every 10 seconds

    return () => clearInterval(interval);
  }, [transcript, lastAnalyzed, isVisible, isRecording]);

  // Manual analysis trigger
  const handleManualAnalysis = () => {
    if (transcript && transcript.length > 50) {
      analyzeMutation.mutate();
    } else {
      toast({
        title: "Insufficient Content",
        description: "Please provide more transcript content for analysis.",
        variant: "destructive"
      });
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'critical': return 'bg-red-500';
      case 'high': return 'bg-orange-500';
      case 'medium': return 'bg-yellow-500';
      case 'low': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  const getUrgencyIcon = (urgency: string) => {
    switch (urgency) {
      case 'critical': return <AlertTriangle className="h-4 w-4" />;
      case 'high': return <TrendingUp className="h-4 w-4" />;
      case 'medium': return <Clock className="h-4 w-4" />;
      case 'low': return <CheckCircle className="h-4 w-4" />;
      default: return <Activity className="h-4 w-4" />;
    }
  };

  if (!isVisible) return null;

  return (
    <Card className="w-full bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-blue-500 rounded-lg">
              <Brain className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-xl font-bold text-blue-900 dark:text-blue-100">
                Live Decision Support
              </CardTitle>
              <CardDescription className="text-blue-700 dark:text-blue-300">
                Real-time clinical assistance powered by AI
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {support && (
              <Badge
                variant="secondary"
                className={`${getUrgencyColor(support.urgency)} text-white flex items-center space-x-1`}
              >
                {getUrgencyIcon(support.urgency)}
                <span className="capitalize">{support.urgency}</span>
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleManualAnalysis}
              disabled={analyzeMutation.isPending || !transcript}
              className="bg-white dark:bg-slate-800"
            >
              {analyzeMutation.isPending ? (
                <>
                  <Activity className="h-4 w-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Brain className="h-4 w-4 mr-2" />
                  Analyze Now
                </>
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        {!support && !analyzeMutation.isPending && (
          <div className="text-center py-8">
            <Brain className="h-12 w-12 text-blue-300 mx-auto mb-4" />
            <p className="text-blue-600 dark:text-blue-400 mb-4">
              Start recording or click "Analyze Now" to get live clinical decision support
            </p>
            <p className="text-sm text-blue-500 dark:text-blue-500">
              AI will provide real-time suggestions, risk assessments, and clinical guidance
            </p>
          </div>
        )}

        {analyzeMutation.isPending && (
          <div className="text-center py-8">
            <Activity className="h-8 w-8 text-blue-500 mx-auto mb-4 animate-spin" />
            <p className="text-blue-600 dark:text-blue-400">
              Analyzing transcript for clinical insights...
            </p>
          </div>
        )}

        {support && (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-4 bg-white dark:bg-slate-800">
              <TabsTrigger value="suggestions" className="text-xs">
                <Stethoscope className="h-3 w-3 mr-1" />
                Questions
                {support.suggestedQuestions.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                    {support.suggestedQuestions.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="diagnostics" className="text-xs">
                <FileText className="h-3 w-3 mr-1" />
                Diagnostics
                {support.diagnosticConsiderations.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                    {support.diagnosticConsiderations.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="tests" className="text-xs">
                <Activity className="h-3 w-3 mr-1" />
                Tests
                {support.recommendedTests.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                    {support.recommendedTests.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="alerts" className="text-xs">
                <AlertTriangle className="h-3 w-3 mr-1" />
                Alerts
                {support.riskFlags.length > 0 && (
                  <Badge variant="destructive" className="ml-1 h-4 px-1 text-xs">
                    {support.riskFlags.length}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="suggestions" className="mt-4">
              <div className="space-y-3">
                <h4 className="font-semibold text-blue-900 dark:text-blue-100 flex items-center">
                  <Stethoscope className="h-4 w-4 mr-2" />
                  Suggested Questions
                </h4>
                {support.suggestedQuestions.length > 0 ? (
                  support.suggestedQuestions.map((question, index) => (
                    <Alert key={index} className="bg-blue-50 dark:bg-blue-900/30 border-blue-200 dark:border-blue-700">
                      <CheckCircle className="h-4 w-4 text-blue-500" />
                      <AlertDescription className="text-blue-800 dark:text-blue-200">
                        {question}
                      </AlertDescription>
                    </Alert>
                  ))
                ) : (
                  <p className="text-blue-600 dark:text-blue-400 text-sm italic">
                    No specific questions suggested at this time.
                  </p>
                )}

                {support.treatmentSuggestions.length > 0 && (
                  <>
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100 mt-6 flex items-center">
                      <TrendingUp className="h-4 w-4 mr-2" />
                      Treatment Considerations
                    </h4>
                    {support.treatmentSuggestions.map((suggestion, index) => (
                      <Alert key={index} className="bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-700">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        <AlertDescription className="text-green-800 dark:text-green-200">
                          {suggestion}
                        </AlertDescription>
                      </Alert>
                    ))}
                  </>
                )}
              </div>
            </TabsContent>

            <TabsContent value="diagnostics" className="mt-4">
              <div className="space-y-3">
                <h4 className="font-semibold text-blue-900 dark:text-blue-100 flex items-center">
                  <FileText className="h-4 w-4 mr-2" />
                  Diagnostic Considerations
                </h4>
                {support.diagnosticConsiderations.length > 0 ? (
                  support.diagnosticConsiderations.map((consideration, index) => (
                    <Alert key={index} className="bg-purple-50 dark:bg-purple-900/30 border-purple-200 dark:border-purple-700">
                      <Brain className="h-4 w-4 text-purple-500" />
                      <AlertDescription className="text-purple-800 dark:text-purple-200">
                        {consideration}
                      </AlertDescription>
                    </Alert>
                  ))
                ) : (
                  <p className="text-blue-600 dark:text-blue-400 text-sm italic">
                    Continue the conversation to receive diagnostic suggestions.
                  </p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="tests" className="mt-4">
              <div className="space-y-3">
                <h4 className="font-semibold text-blue-900 dark:text-blue-100 flex items-center">
                  <Activity className="h-4 w-4 mr-2" />
                  Recommended Tests & Examinations
                </h4>
                {support.recommendedTests.length > 0 ? (
                  support.recommendedTests.map((test, index) => (
                    <Alert key={index} className="bg-orange-50 dark:bg-orange-900/30 border-orange-200 dark:border-orange-700">
                      <Activity className="h-4 w-4 text-orange-500" />
                      <AlertDescription className="text-orange-800 dark:text-orange-200">
                        {test}
                      </AlertDescription>
                    </Alert>
                  ))
                ) : (
                  <p className="text-blue-600 dark:text-blue-400 text-sm italic">
                    No specific tests recommended based on current conversation.
                  </p>
                )}

                {support.followUpActions.length > 0 && (
                  <>
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100 mt-6 flex items-center">
                      <Clock className="h-4 w-4 mr-2" />
                      Follow-up Actions
                    </h4>
                    {support.followUpActions.map((action, index) => (
                      <Alert key={index} className="bg-cyan-50 dark:bg-cyan-900/30 border-cyan-200 dark:border-cyan-700">
                        <Clock className="h-4 w-4 text-cyan-500" />
                        <AlertDescription className="text-cyan-800 dark:text-cyan-200">
                          {action}
                        </AlertDescription>
                      </Alert>
                    ))}
                  </>
                )}
              </div>
            </TabsContent>

            <TabsContent value="alerts" className="mt-4">
              <div className="space-y-3">
                <h4 className="font-semibold text-red-900 dark:text-red-100 flex items-center">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  Risk Flags & Alerts
                </h4>
                {support.riskFlags.length > 0 ? (
                  support.riskFlags.map((flag, index) => (
                    <Alert key={index} variant="destructive" className="bg-red-50 dark:bg-red-900/30">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle>Risk Factor Identified</AlertTitle>
                      <AlertDescription>{flag}</AlertDescription>
                    </Alert>
                  ))
                ) : (
                  <Alert className="bg-green-50 dark:bg-green-900/30 border-green-200 dark:border-green-700">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <AlertDescription className="text-green-800 dark:text-green-200">
                      No critical risk factors identified in the current conversation.
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </TabsContent>
          </Tabs>
        )}

        {support && (
          <div className="mt-6 pt-4 border-t border-blue-200 dark:border-blue-700">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center space-x-4">
                <span className="text-blue-600 dark:text-blue-400">
                  Confidence: {Math.round(support.confidence * 100)}%
                </span>
                <span className="text-blue-600 dark:text-blue-400">
                  Last Updated: {new Date().toLocaleTimeString()}
                </span>
              </div>
              {isRecording && (
                <Badge variant="outline" className="border-green-500 text-green-600">
                  <Activity className="h-3 w-3 mr-1 animate-pulse" />
                  Live Analysis Active
                </Badge>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}