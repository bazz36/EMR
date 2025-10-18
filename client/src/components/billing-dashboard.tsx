import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow, startOfMonth, endOfMonth, subMonths, subDays, format } from "date-fns";
import { Link } from "wouter";
import { 
  DollarSign, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle,
  FileText,
  Clock,
  BarChart3,
  Target,
  RefreshCw,
  Download,
  Eye,
  Zap,
  Shield,
  ArrowLeft
} from "lucide-react";

interface BillingAnalysis {
  id: string;
  noteId: string;
  patientId?: string;
  sessionId?: string;
  cptCodes: string[];
  icd10Codes: string[];
  eAndMLevel: string;
  revenueEstimate: number;
  complianceScore: number;
  documentationGaps: string[];
  recommendations: string[];
  riskFactors: string[];
  optimizationOpportunities: string[];
  createdAt: string;
  updatedAt: string;
}

interface BillingInsight {
  totalRevenue: number;
  averageCompliance: number;
  totalNotes: number;
  commonGaps: string[];
  topRecommendations: string[];
  monthlyTrend: number;
  riskScore: number;
  opportunityValue: number;
}

interface BillabilityEnhancement {
  quickWins: Array<{
    action: string;
    expectedIncrease: number;
    difficulty: 'easy' | 'moderate' | 'complex';
    timeRequired: string;
    revenueImpact: string;
  }>;
  documentationEnhancements: Array<{
    category: string;
    missing: string;
    whatToAdd: string;
    codeImplication: string;
    revenueBoost: number;
  }>;
  levelUpgrades: Array<{
    currentLevel: string;
    suggestedLevel: string;
    requiredDocumentation: string[];
    additionalRevenue: number;
  }>;
  totalPotentialIncrease: number;
  implementationPriority: string[];
}

interface BillingDashboardProps {
  patientId?: string;
  sessionId?: string;
  className?: string;
}

const COMPLIANCE_LEVELS = [
  { min: 90, max: 100, label: "Excellent", color: "bg-green-500", textColor: "text-green-700" },
  { min: 80, max: 89, label: "Good", color: "bg-blue-500", textColor: "text-blue-700" },
  { min: 70, max: 79, label: "Fair", color: "bg-yellow-500", textColor: "text-yellow-700" },
  { min: 0, max: 69, label: "Needs Improvement", color: "bg-red-500", textColor: "text-red-700" }
];

const E_AND_M_LEVELS = [
  { code: "99213", level: "Level 3", description: "Established Patient, Low Complexity", baseReimbursement: 120 },
  { code: "99214", level: "Level 4", description: "Established Patient, Moderate Complexity", baseReimbursement: 180 },
  { code: "99215", level: "Level 5", description: "Established Patient, High Complexity", baseReimbursement: 250 },
  { code: "99203", level: "Level 3", description: "New Patient, Low Complexity", baseReimbursement: 180 },
  { code: "99204", level: "Level 4", description: "New Patient, Moderate Complexity", baseReimbursement: 275 },
  { code: "99205", level: "Level 5", description: "New Patient, High Complexity", baseReimbursement: 350 }
];

export default function BillingDashboard({ patientId, sessionId, className }: BillingDashboardProps) {
  const [selectedTimeRange, setSelectedTimeRange] = useState("30");
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedAnalysis, setSelectedAnalysis] = useState<BillingAnalysis | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Calculate date range
  const endDate = new Date();
  const startDate = subDays(endDate, parseInt(selectedTimeRange));

  // Get billing analyses
  const { data: analyses = [], isLoading: analysesLoading } = useQuery<BillingAnalysis[]>({
    queryKey: ["/api/billing-analysis", { patientId, sessionId, timeRange: selectedTimeRange }],
    queryFn: async () => {
      let url = "/api/billing-analysis?";
      if (patientId) url += `patientId=${patientId}&`;
      if (sessionId) url += `sessionId=${sessionId}&`;
      url += `startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`;
      
      const response = await apiRequest("GET", url);
      return response.json();
    }
  });

  // Get billing insights (aggregated data)
  const { data: insights } = useQuery<BillingInsight>({
    queryKey: ["/api/billing-analysis/insights", { patientId, sessionId, timeRange: selectedTimeRange }],
    queryFn: async () => {
      let url = "/api/billing-analysis/insights?";
      if (patientId) url += `patientId=${patientId}&`;
      if (sessionId) url += `sessionId=${sessionId}&`;
      url += `startDate=${startDate.toISOString()}&endDate=${endDate.toISOString()}`;
      
      const response = await apiRequest("GET", url);
      return response.json();
    }
  });

  // Get billability enhancement suggestions for current session
  const { data: enhancementSuggestions, refetch: refetchEnhancements } = useQuery<BillabilityEnhancement>({
    queryKey: ["/api/billing-analysis/enhance-suggestions", { sessionId, patientId }],
    queryFn: async () => {
      const response = await apiRequest("POST", "/api/billing-analysis/enhance-suggestions", {
        sessionId,
        patientId
      });
      return response.json();
    },
    enabled: !!sessionId // Only fetch when we have a specific session
  });

  // Generate billing analysis for all recent sessions
  const generateBulkAnalysisMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/billing-analysis/bulk", {
        patientId,
        analysisType: "comprehensive",
        timeRange: selectedTimeRange
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Bulk Analysis Generated",
        description: `Generated billing analysis for ${data.analysisCount} sessions.`,
      });
      // Invalidate both analyses and insights queries to ensure UI consistency
      queryClient.invalidateQueries({ queryKey: ["/api/billing-analysis"] });
      queryClient.invalidateQueries({ queryKey: ["/api/billing-analysis/insights"] });
    }
  });

  // Get compliance level info
  const getComplianceLevel = (score: number) => {
    return COMPLIANCE_LEVELS.find(level => score >= level.min && score <= level.max) || COMPLIANCE_LEVELS[3];
  };

  // Calculate revenue opportunity
  const calculateOpportunity = (analysis: BillingAnalysis) => {
    const currentLevel = E_AND_M_LEVELS.find(level => level.code === analysis.eAndMLevel);
    const maxLevel = E_AND_M_LEVELS[E_AND_M_LEVELS.length - 1];
    
    if (!currentLevel || !maxLevel) return 0;
    
    return Math.max(0, maxLevel.baseReimbursement - currentLevel.baseReimbursement);
  };

  // Export billing data
  const exportBillingData = () => {
    const csvContent = [
      ['Date', 'Patient ID', 'Session ID', 'CPT Codes', 'Revenue Estimate', 'Compliance Score', 'E&M Level'],
      ...analyses.map(analysis => [
        format(new Date(analysis.createdAt), 'MM/dd/yyyy'),
        analysis.patientId || 'N/A',
        analysis.sessionId || 'N/A', 
        analysis.cptCodes.join('; '),
        `$${analysis.revenueEstimate.toFixed(2)}`,
        `${analysis.complianceScore}%`,
        analysis.eAndMLevel
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `billing_analysis_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (analysesLoading) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            <span className="ml-3 text-gray-600">Loading billing analysis...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="min-h-screen dark:bg-slate-900">
      {/* Navigation Header */}
      <div className="sticky top-0 z-50 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-700 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 space-y-2 sm:space-y-0">
          <div className="flex items-center space-x-2 sm:space-x-4">
            <Link href="/">
              <Button variant="ghost" size="sm" className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100">
                <ArrowLeft className="w-4 h-4 mr-1 sm:mr-2" />
                <span className="hidden sm:inline">Back to App</span>
                <span className="sm:hidden">Back</span>
              </Button>
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center">
              <DollarSign className="w-5 h-5 sm:w-6 sm:h-6 text-green-600 mr-1 sm:mr-2" />
              <span className="hidden sm:inline">Billing Dashboard</span>
              <span className="sm:hidden">Billing</span>
            </h1>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-4 md:p-6">
        <Card className={className} data-testid="billing-dashboard">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-3">
            <Select value={selectedTimeRange} onValueChange={setSelectedTimeRange}>
              <SelectTrigger className="w-full sm:w-[140px]" data-testid="select-timerange">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7" data-testid="timerange-7">Last 7 days</SelectItem>
                <SelectItem value="30" data-testid="timerange-30">Last 30 days</SelectItem>
                <SelectItem value="90" data-testid="timerange-90">Last 3 months</SelectItem>
                <SelectItem value="180" data-testid="timerange-180">Last 6 months</SelectItem>
              </SelectContent>
            </Select>
            
            <Button
              onClick={() => generateBulkAnalysisMutation.mutate()}
              disabled={generateBulkAnalysisMutation.isPending}
              variant="outline"
              size="sm"
              className="w-full sm:w-auto"
              data-testid="button-generate-bulk"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Refresh
            </Button>

            <Button
              onClick={exportBillingData}
              disabled={analyses.length === 0}
              variant="outline"
              size="sm"
              className="w-full sm:w-auto"
              data-testid="button-export"
            >
              <Download className="w-4 h-4 mr-2" />
              Export
            </Button>
              </div>
            </div>
          </CardHeader>

      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
            <TabsTrigger value="analyses" data-testid="tab-analyses">Analyses ({analyses.length})</TabsTrigger>
            <TabsTrigger value="optimization" data-testid="tab-optimization">
              <Zap className="w-4 h-4 mr-1" />
              Revenue Boost
            </TabsTrigger>
            <TabsTrigger value="insights" data-testid="tab-insights">Insights</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            {insights ? (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4" data-testid="billing-overview">
                {/* Total Revenue */}
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                      <DollarSign className="w-4 h-4 text-green-600" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">
                      ${insights.totalRevenue.toFixed(2)}
                    </div>
                    <div className="flex items-center text-sm text-gray-600 mt-1">
                      {insights.monthlyTrend > 0 ? (
                        <TrendingUp className="w-3 h-3 text-green-500 mr-1" />
                      ) : (
                        <TrendingUp className="w-3 h-3 text-red-500 mr-1 rotate-180" />
                      )}
                      {Math.abs(insights.monthlyTrend).toFixed(1)}% vs last period
                    </div>
                  </CardContent>
                </Card>

                {/* Average Compliance */}
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium">Avg. Compliance</CardTitle>
                      <Shield className="w-4 h-4 text-blue-600" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-blue-600">
                      {insights.averageCompliance.toFixed(1)}%
                    </div>
                    <div className="mt-2">
                      <Progress value={insights.averageCompliance} className="h-2" />
                    </div>
                    <div className={`text-sm mt-1 font-medium ${getComplianceLevel(insights.averageCompliance).textColor}`}>
                      {getComplianceLevel(insights.averageCompliance).label}
                    </div>
                  </CardContent>
                </Card>

                {/* Total Notes */}
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium">Total Notes</CardTitle>
                      <FileText className="w-4 h-4 text-purple-600" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-purple-600">
                      {insights.totalNotes}
                    </div>
                    <div className="text-sm text-gray-600 mt-1">
                      Analyzed sessions
                    </div>
                  </CardContent>
                </Card>

                {/* Revenue Opportunity */}
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm font-medium">Opportunity</CardTitle>
                      <Target className="w-4 h-4 text-orange-600" />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-orange-600">
                      ${insights.opportunityValue.toFixed(2)}
                    </div>
                    <div className="text-sm text-gray-600 mt-1">
                      Potential revenue gain
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="text-center py-12" data-testid="no-overview-data">
                <BarChart3 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-900 text-xl font-semibold mb-2">No billing data available yet</p>
                <p className="text-gray-600 max-w-md mx-auto mb-6">
                  To see billing insights, you need to create SOAP notes with billing analyses first.
                </p>
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-6 max-w-xl mx-auto mb-6 text-left">
                  <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-3 flex items-center">
                    <CheckCircle className="w-5 h-5 mr-2" />
                    Quick Start Guide
                  </h3>
                  <ol className="space-y-2 text-sm text-blue-800 dark:text-blue-200">
                    <li className="flex items-start">
                      <span className="font-bold mr-2">1.</span>
                      <span>Go to Patient Notes and select a patient</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-bold mr-2">2.</span>
                      <span>Create a new session and record a patient encounter</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-bold mr-2">3.</span>
                      <span>Generate an AI SOAP note from your transcription</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-bold mr-2">4.</span>
                      <span>Click "Analyze Billing" to get CPT codes and revenue estimates</span>
                    </li>
                    <li className="flex items-start">
                      <span className="font-bold mr-2">5.</span>
                      <span>Return here to see aggregated billing insights and trends</span>
                    </li>
                  </ol>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Link href="/patients">
                    <Button variant="default" size="lg" data-testid="button-go-to-patient-notes">
                      <FileText className="w-4 h-4 mr-2" />
                      Go to Patient Notes
                    </Button>
                  </Link>
                  <Button
                    onClick={() => generateBulkAnalysisMutation.mutate()}
                    disabled={generateBulkAnalysisMutation.isPending}
                    variant="outline"
                    size="lg"
                    data-testid="button-generate-initial"
                  >
                    <Zap className="w-4 h-4 mr-2" />
                    {generateBulkAnalysisMutation.isPending ? "Analyzing..." : "Scan for Existing Notes"}
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="optimization" className="mt-6">
            {sessionId && enhancementSuggestions ? (
              <div className="space-y-6" data-testid="billing-optimization">
                {/* Revenue Impact Summary */}
                <Card className="bg-gradient-to-r from-green-50 to-blue-50 border-green-200">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="bg-green-500 text-white p-2 rounded-full">
                          <DollarSign className="w-6 h-6" />
                        </div>
                        <div>
                          <CardTitle className="text-2xl text-green-700">
                            ${enhancementSuggestions.totalPotentialIncrease}
                          </CardTitle>
                          <p className="text-sm text-green-600">Additional Revenue Potential per Visit</p>
                        </div>
                      </div>
                      <Button 
                        onClick={() => refetchEnhancements()}
                        variant="outline" 
                        size="sm"
                        data-testid="button-refresh-suggestions"
                      >
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Refresh
                      </Button>
                    </div>
                  </CardHeader>
                </Card>

                <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2">
                  {/* Quick Wins Section */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center text-lg">
                        <Zap className="w-5 h-5 mr-2 text-yellow-500" />
                        Quick Wins - Easy Revenue Boosts
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {enhancementSuggestions.quickWins.map((win, index) => (
                          <div key={index} className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                            <div className="flex items-start justify-between mb-2">
                              <Badge 
                                className={`${
                                  win.difficulty === 'easy' ? 'bg-green-500' :
                                  win.difficulty === 'moderate' ? 'bg-yellow-500' : 'bg-red-500'
                                } text-white`}
                              >
                                {win.difficulty.toUpperCase()} - {win.timeRequired}
                              </Badge>
                              <span className="font-bold text-green-600">+${win.expectedIncrease}</span>
                            </div>
                            <p className="text-sm font-medium text-gray-900 mb-2">{win.action}</p>
                            <p className="text-xs text-gray-600">{win.revenueImpact}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Documentation Enhancements */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center text-lg">
                        <FileText className="w-5 h-5 mr-2 text-blue-500" />
                        Documentation Enhancements
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {enhancementSuggestions.documentationEnhancements.map((enhancement, index) => (
                          <div key={index} className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                            <div className="flex items-start justify-between mb-2">
                              <Badge variant="outline" className="text-blue-700 border-blue-300">
                                {enhancement.category}
                              </Badge>
                              <span className="font-bold text-green-600">+${enhancement.revenueBoost}</span>
                            </div>
                            <p className="text-sm font-medium text-gray-900 mb-1">
                              <span className="text-red-600">Missing:</span> {enhancement.missing}
                            </p>
                            <p className="text-sm text-green-700 mb-2">
                              <span className="font-medium">Add:</span> {enhancement.whatToAdd}
                            </p>
                            <p className="text-xs text-gray-600">
                              <span className="font-medium">Impact:</span> {enhancement.codeImplication}
                            </p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Level Upgrades */}
                {enhancementSuggestions.levelUpgrades.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center text-lg">
                        <TrendingUp className="w-5 h-5 mr-2 text-purple-500" />
                        E&M Level Upgrades
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {enhancementSuggestions.levelUpgrades.map((upgrade, index) => (
                          <div key={index} className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center space-x-3">
                                <span className="text-sm text-gray-600">{upgrade.currentLevel}</span>
                                <span className="text-2xl">→</span>
                                <span className="text-sm font-bold text-purple-700">{upgrade.suggestedLevel}</span>
                              </div>
                              <span className="font-bold text-green-600">+${upgrade.additionalRevenue}</span>
                            </div>
                            <div className="space-y-2">
                              <p className="text-sm font-medium text-gray-900">Required Documentation:</p>
                              <ul className="space-y-1">
                                {upgrade.requiredDocumentation.map((req, idx) => (
                                  <li key={idx} className="flex items-start space-x-2">
                                    <CheckCircle className="w-3 h-3 text-green-500 shrink-0 mt-0.5" />
                                    <span className="text-xs text-gray-700">{req}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Implementation Priority */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center text-lg">
                      <Target className="w-5 h-5 mr-2 text-orange-500" />
                      Implementation Priority
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {enhancementSuggestions.implementationPriority.map((priority, index) => (
                        <div key={index} className="flex items-center space-x-3 p-2 bg-gray-50 rounded">
                          <Badge variant="outline" className="w-8 h-8 rounded-full flex items-center justify-center">
                            {index + 1}
                          </Badge>
                          <span className="text-sm font-medium">{priority}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : sessionId ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
                <p className="text-gray-600">Analyzing your documentation for billing optimization opportunities...</p>
              </div>
            ) : (
              <div className="text-center py-12">
                <Zap className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-900 text-lg font-semibold mb-2">Revenue Optimization Unavailable</p>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  Revenue boost suggestions are session-specific and require an active patient session
                </p>
                <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg p-4 max-w-lg mx-auto mb-6">
                  <p className="text-sm text-orange-900 dark:text-orange-100">
                    <strong>How to access:</strong> Go to Patient Notes, select a patient session with a SOAP note, 
                    and view the billing analysis panel. Revenue optimization suggestions appear there automatically.
                  </p>
                </div>
                <Link href="/patients">
                  <Button variant="default" size="sm" data-testid="button-go-to-sessions">
                    <FileText className="w-4 h-4 mr-2" />
                    Go to Patient Sessions
                  </Button>
                </Link>
              </div>
            )}
          </TabsContent>

          <TabsContent value="analyses" className="mt-6">
            <ScrollArea className="h-[500px]" data-testid="analyses-list">
              <div className="space-y-4">
                {analyses.map((analysis) => (
                  <Card 
                    key={analysis.id}
                    className="cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => setSelectedAnalysis(analysis)}
                    data-testid={`analysis-${analysis.id}`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <FileText className="w-4 h-4 text-blue-600" />
                          <span className="font-medium">
                            Analysis #{analysis.id.substring(0, 8)}
                          </span>
                          <Badge variant="outline">
                            {analysis.eAndMLevel}
                          </Badge>
                        </div>
                        <div className="text-sm text-gray-500">
                          {formatDistanceToNow(new Date(analysis.createdAt), { addSuffix: true })}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="grid gap-3 md:grid-cols-3">
                        <div>
                          <div className="text-sm text-gray-600">Revenue Estimate</div>
                          <div className="text-lg font-semibold text-green-600">
                            ${analysis.revenueEstimate.toFixed(2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Compliance Score</div>
                          <div className={`text-lg font-semibold ${getComplianceLevel(analysis.complianceScore).textColor}`}>
                            {analysis.complianceScore}%
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Opportunity</div>
                          <div className="text-lg font-semibold text-orange-600">
                            ${calculateOpportunity(analysis).toFixed(2)}
                          </div>
                        </div>
                      </div>

                      {analysis.documentationGaps.length > 0 && (
                        <Alert className="mt-3">
                          <AlertTriangle className="w-4 h-4" />
                          <AlertDescription>
                            {analysis.documentationGaps.length} documentation gap(s) identified
                          </AlertDescription>
                        </Alert>
                      )}
                    </CardContent>
                  </Card>
                ))}

                {analyses.length === 0 && (
                  <div className="text-center py-12" data-testid="no-analyses">
                    <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-900 text-lg font-semibold mb-2">No billing analyses found</p>
                    <p className="text-gray-600 mb-4">
                      No SOAP notes with billing analyses in the selected time range
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center mb-4">
                      <Button
                        onClick={() => setSelectedTimeRange("180")}
                        variant="outline"
                        size="sm"
                        data-testid="button-expand-timerange"
                      >
                        <Clock className="w-4 h-4 mr-2" />
                        Expand to 6 Months
                      </Button>
                      <Button
                        onClick={() => generateBulkAnalysisMutation.mutate()}
                        disabled={generateBulkAnalysisMutation.isPending}
                        variant="default"
                        size="sm"
                        data-testid="button-scan-notes"
                      >
                        <Zap className="w-4 h-4 mr-2" />
                        {generateBulkAnalysisMutation.isPending ? "Scanning..." : "Scan for Existing Notes"}
                      </Button>
                    </div>
                    <p className="text-sm text-gray-500">
                      Or create new SOAP notes with billing analyses in Patient Notes
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="insights" className="mt-6">
            {insights ? (
              <div className="space-y-6" data-testid="billing-insights">
                {/* Common Documentation Gaps */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center">
                      <AlertTriangle className="w-5 h-5 text-amber-500 mr-2" />
                      Common Documentation Gaps
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {insights.commonGaps?.length > 0 ? (
                      <div className="space-y-2">
                        {insights.commonGaps.slice(0, 5).map((gap, index) => (
                          <div key={index} className="flex items-center space-x-3 p-2 bg-amber-50 rounded-lg">
                            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                            <span className="text-sm">{gap}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-4">
                        <CheckCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
                        <p className="text-green-600 font-medium">No common gaps identified!</p>
                        <p className="text-sm text-gray-500">Great documentation quality</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Top Recommendations */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center">
                      <Target className="w-5 h-5 text-blue-500 mr-2" />
                      Top Recommendations
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {insights.topRecommendations?.slice(0, 5).map((recommendation, index) => (
                        <div key={index} className="flex items-start space-x-3 p-3 bg-blue-50 rounded-lg">
                          <div className="w-6 h-6 bg-blue-500 text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                            {index + 1}
                          </div>
                          <span className="text-sm text-blue-900">{recommendation}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="text-center py-12" data-testid="no-insights">
                <BarChart3 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-900 text-lg font-semibold mb-2">No insights available</p>
                <p className="text-gray-600 mb-4">
                  Insights are generated from billing analyses across multiple SOAP notes
                </p>
                <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4 max-w-md mx-auto mb-4">
                  <p className="text-sm text-purple-900 dark:text-purple-100">
                    <strong>Tip:</strong> Create at least 3-5 billing analyses to see meaningful patterns, 
                    common documentation gaps, and actionable recommendations
                  </p>
                </div>
                <Link href="/patients">
                  <Button variant="default" size="sm" data-testid="button-create-analyses">
                    <FileText className="w-4 h-4 mr-2" />
                    Create Billing Analyses
                  </Button>
                </Link>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Analysis Detail Modal */}
        {selectedAnalysis && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50" data-testid="analysis-modal">
            <Card className="max-w-2xl w-full max-h-[80vh] overflow-auto">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Analysis Details</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedAnalysis(null)}>
                    ×
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h4 className="font-medium mb-2">CPT Codes</h4>
                    <div className="space-y-1">
                      {selectedAnalysis.cptCodes.map((code, index) => (
                        <Badge key={index} variant="outline">{code}</Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-medium mb-2">ICD-10 Codes</h4>
                    <div className="space-y-1">
                      {selectedAnalysis.icd10Codes.map((code, index) => (
                        <Badge key={index} variant="outline" className="bg-blue-50">{code}</Badge>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium mb-2">Documentation Gaps</h4>
                  {selectedAnalysis.documentationGaps.length > 0 ? (
                    <ul className="space-y-1 text-sm text-red-700">
                      {selectedAnalysis.documentationGaps.map((gap, index) => (
                        <li key={index} className="flex items-start space-x-2">
                          <AlertTriangle className="w-3 h-3 text-red-500 shrink-0 mt-0.5" />
                          <span>{gap}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-green-600">No gaps identified</p>
                  )}
                </div>

                <div>
                  <h4 className="font-medium mb-2">Recommendations</h4>
                  <ul className="space-y-1 text-sm text-blue-700">
                    {selectedAnalysis.recommendations.map((rec, index) => (
                      <li key={index} className="flex items-start space-x-2">
                        <CheckCircle className="w-3 h-3 text-blue-500 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}