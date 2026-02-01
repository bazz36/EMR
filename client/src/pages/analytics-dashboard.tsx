import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  PieChart, 
  Pie, 
  Cell,
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Users,
  FileText,
  BarChart3,
  Clock,
  Target,
  Award,
  AlertCircle,
  RefreshCw,
  Calendar,
  ArrowLeft
} from 'lucide-react';

interface ProviderPerformanceMetrics {
  totalSessions: number;
  averageSessionDuration: number;
  documentationQuality: number;
  patientSatisfactionScore: number;
  clinicalAccuracy: number;
  billingOptimization: number;
  timeEfficiency: number;
  voiceCommandUsage: number;
  trendsOverTime: {
    date: string;
    sessions: number;
    quality: number;
    efficiency: number;
  }[];
}

interface OutcomeAnalytics {
  totalOutcomes: number;
  averageSuccessRate: number;
  averagePainReduction: number;
  returnToWorkRate: number;
  patientSatisfaction: number;
  complicationRate: number;
  topTreatments: {
    treatmentType: string;
    successRate: number;
    totalCases: number;
  }[];
  trendsOverTime: {
    date: string;
    outcomes: number;
    successRate: number;
  }[];
}

interface CollaborationStats {
  totalTeamMembers: number;
  activeCollaborations: number;
  sharedPatients: number;
  teamEffectiveness: number;
}

interface ClinicalInsights {
  commonDiagnoses: {
    diagnosis: string;
    frequency: number;
    averageSessionTime: number;
    complications: string[];
  }[];
  procedureOutcomes: {
    procedure: string;
    successRate: number;
    averageDuration: number;
    recommendedImprovements: string[];
  }[];
  riskFactorAnalysis: {
    highRiskPatterns: string[];
    preventableComplications: string[];
    earlyWarningSignals: string[];
  };
}

const COLORS = ['#4F46E5', '#8B5CF6', '#A78BFA', '#84CC16', '#F59E0B', '#EF4444'];

const MetricCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  color = 'indigo',
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: any;
  trend?: { value: number; isPositive: boolean };
  color?: 'indigo' | 'violet' | 'green' | 'orange';
}) => {
  const colorMap = {
    indigo: 'text-indigo-600 bg-indigo-100',
    violet: 'text-violet-600 bg-violet-100',
    green: 'text-green-600 bg-green-100',
    orange: 'text-orange-600 bg-orange-100',
  };

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <p className="text-sm font-medium text-gray-600">{title}</p>
            <p className="text-3xl font-bold text-black mt-2">{value}</p>
            {subtitle && <p className="text-sm text-gray-500 mt-1">{subtitle}</p>}
            {trend && (
              <div className={`flex items-center mt-2 text-sm ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
                {trend.isPositive ? <TrendingUp className="w-4 h-4 mr-1" /> : <TrendingDown className="w-4 h-4 mr-1" />}
                {Math.abs(trend.value)}% vs last period
              </div>
            )}
          </div>
          <div className={`p-3 rounded-full ${colorMap[color]}`}>
            <Icon className="w-6 h-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default function AnalyticsDashboard() {
  const [, setLocation] = useLocation();
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d' | '1y'>('30d');

  const getTimeRangeParams = () => {
    const end = new Date();
    const start = new Date();
    
    switch (timeRange) {
      case '7d':
        start.setDate(start.getDate() - 7);
        break;
      case '30d':
        start.setDate(start.getDate() - 30);
        break;
      case '90d':
        start.setDate(start.getDate() - 90);
        break;
      case '1y':
        start.setFullYear(start.getFullYear() - 1);
        break;
    }

    return { start: start.toISOString(), end: end.toISOString() };
  };

  const { data: performanceData, isLoading: performanceLoading, refetch: refetchPerformance } = useQuery<ProviderPerformanceMetrics>({
    queryKey: ['/api/analytics/provider-performance', timeRange],
    queryFn: async () => {
      const params = getTimeRangeParams();
      const response = await fetch(`/api/analytics/provider-performance?start=${params.start}&end=${params.end}`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch performance data');
      return response.json();
    },
  });

  const { data: outcomeData, isLoading: outcomeLoading, refetch: refetchOutcomes } = useQuery<OutcomeAnalytics>({
    queryKey: ['/api/analytics/outcome-analytics', timeRange],
    queryFn: async () => {
      const params = getTimeRangeParams();
      const response = await fetch(`/api/analytics/outcome-analytics?start=${params.start}&end=${params.end}`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch outcome data');
      return response.json();
    },
  });

  const { data: collaborationData, isLoading: collaborationLoading, refetch: refetchCollaboration } = useQuery<CollaborationStats>({
    queryKey: ['/api/analytics/collaboration-stats'],
    queryFn: async () => {
      const response = await fetch('/api/analytics/collaboration-stats', {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch collaboration data');
      return response.json();
    },
  });

  const { data: clinicalData, isLoading: clinicalLoading, refetch: refetchClinical } = useQuery<ClinicalInsights>({
    queryKey: ['/api/analytics/clinical-insights', timeRange],
    queryFn: async () => {
      const params = getTimeRangeParams();
      const response = await fetch(`/api/analytics/clinical-insights?start=${params.start}&end=${params.end}`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch clinical data');
      return response.json();
    },
  });

  const refreshAll = () => {
    refetchPerformance();
    refetchOutcomes();
    refetchCollaboration();
    refetchClinical();
  };

  const isLoading = performanceLoading || outcomeLoading || collaborationLoading || clinicalLoading;

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation("/dashboard")}
              className="hover:bg-indigo-100"
              data-testid="button-back"
            >
              <ArrowLeft className="h-5 w-5 text-indigo-600" />
            </Button>
            <div>
              <h1 className="text-4xl font-bold text-black">Analytics Dashboard</h1>
              <p className="text-gray-600 mt-2">Comprehensive practice insights and performance metrics</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {/* Time Range Selector */}
            <div className="flex items-center gap-2 bg-white rounded-lg border border-gray-200 p-1">
              {(['7d', '30d', '90d', '1y'] as const).map((range) => (
                <Button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  variant={timeRange === range ? 'default' : 'ghost'}
                  size="sm"
                  className={timeRange === range ? 'bg-indigo-600 text-white' : 'text-gray-600'}
                  data-testid={`button-timerange-${range}`}
                >
                  {range === '7d' && '7 Days'}
                  {range === '30d' && '30 Days'}
                  {range === '90d' && '90 Days'}
                  {range === '1y' && '1 Year'}
                </Button>
              ))}
            </div>
            <Button
              onClick={refreshAll}
              variant="outline"
              size="sm"
              disabled={isLoading}
              data-testid="button-refresh-analytics"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="bg-white border border-gray-200">
            <TabsTrigger value="overview" data-testid="tab-overview">
              <BarChart3 className="w-4 h-4 mr-2" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="performance" data-testid="tab-performance">
              <Activity className="w-4 h-4 mr-2" />
              Performance
            </TabsTrigger>
            <TabsTrigger value="outcomes" data-testid="tab-outcomes">
              <Target className="w-4 h-4 mr-2" />
              Outcomes
            </TabsTrigger>
            <TabsTrigger value="collaboration" data-testid="tab-collaboration">
              <Users className="w-4 h-4 mr-2" />
              Collaboration
            </TabsTrigger>
            <TabsTrigger value="clinical" data-testid="tab-clinical">
              <FileText className="w-4 h-4 mr-2" />
              Clinical Insights
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {performanceLoading ? (
                Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)
              ) : performanceData ? (
                <>
                  <MetricCard
                    title="Total Sessions"
                    value={performanceData.totalSessions}
                    icon={FileText}
                    color="indigo"
                    subtitle={`Avg ${performanceData.averageSessionDuration.toFixed(1)} min`}
                  />
                  <MetricCard
                    title="Documentation Quality"
                    value={`${performanceData.documentationQuality.toFixed(1)}%`}
                    icon={Award}
                    color="violet"
                  />
                  <MetricCard
                    title="Patient Satisfaction"
                    value={performanceData.patientSatisfactionScore.toFixed(1)}
                    subtitle="out of 10"
                    icon={Users}
                    color="green"
                  />
                  <MetricCard
                    title="Time Efficiency"
                    value={`${performanceData.timeEfficiency.toFixed(1)}%`}
                    icon={Clock}
                    color="orange"
                  />
                </>
              ) : null}
            </div>

            {/* Outcome Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {outcomeLoading ? (
                Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)
              ) : outcomeData ? (
                <>
                  <MetricCard
                    title="Total Outcomes Tracked"
                    value={outcomeData.totalOutcomes}
                    icon={Target}
                    color="indigo"
                  />
                  <MetricCard
                    title="Success Rate"
                    value={`${outcomeData.averageSuccessRate.toFixed(1)}%`}
                    icon={Award}
                    color="green"
                  />
                  <MetricCard
                    title="Pain Reduction"
                    value={`${outcomeData.averagePainReduction.toFixed(1)}%`}
                    icon={TrendingUp}
                    color="violet"
                  />
                  <MetricCard
                    title="Return to Work"
                    value={`${outcomeData.returnToWorkRate.toFixed(1)}%`}
                    icon={Users}
                    color="orange"
                  />
                </>
              ) : null}
            </div>

            {/* Performance Trend Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-black">Performance Trends</CardTitle>
                <CardDescription>Session volume and quality metrics over time</CardDescription>
              </CardHeader>
              <CardContent>
                {performanceLoading ? (
                  <Skeleton className="h-80 w-full" />
                ) : performanceData && performanceData.trendsOverTime.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={performanceData.trendsOverTime}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis yAxisId="left" />
                      <YAxis yAxisId="right" orientation="right" />
                      <Tooltip />
                      <Legend />
                      <Line yAxisId="left" type="monotone" dataKey="sessions" stroke="#4F46E5" name="Sessions" strokeWidth={2} />
                      <Line yAxisId="right" type="monotone" dataKey="quality" stroke="#8B5CF6" name="Quality %" strokeWidth={2} />
                      <Line yAxisId="right" type="monotone" dataKey="efficiency" stroke="#84CC16" name="Efficiency %" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-80 text-gray-500">
                    <div className="text-center">
                      <BarChart3 className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>No performance data available</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Performance Tab */}
          <TabsContent value="performance" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {performanceLoading ? (
                Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-32" />)
              ) : performanceData ? (
                <>
                  <MetricCard
                    title="Clinical Accuracy"
                    value={`${performanceData.clinicalAccuracy.toFixed(1)}%`}
                    icon={Target}
                    color="indigo"
                  />
                  <MetricCard
                    title="Billing Optimization"
                    value={`${performanceData.billingOptimization.toFixed(1)}%`}
                    icon={Award}
                    color="violet"
                  />
                  <MetricCard
                    title="Voice Command Usage"
                    value={`${performanceData.voiceCommandUsage.toFixed(1)}%`}
                    icon={Activity}
                    color="green"
                  />
                  <MetricCard
                    title="Avg Session Time"
                    value={`${performanceData.averageSessionDuration.toFixed(1)} min`}
                    icon={Clock}
                    color="orange"
                  />
                  <MetricCard
                    title="Total Sessions"
                    value={performanceData.totalSessions}
                    icon={FileText}
                    color="indigo"
                  />
                </>
              ) : null}
            </div>
          </TabsContent>

          {/* Outcomes Tab */}
          <TabsContent value="outcomes" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Treatments Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-black">Top Treatments by Success Rate</CardTitle>
                  <CardDescription>Most effective treatment approaches</CardDescription>
                </CardHeader>
                <CardContent>
                  {outcomeLoading ? (
                    <Skeleton className="h-80 w-full" />
                  ) : outcomeData && outcomeData.topTreatments.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={outcomeData.topTreatments.slice(0, 5)}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="treatmentType" angle={-15} textAnchor="end" height={80} />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="successRate" fill="#4F46E5" name="Success Rate %" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-80 text-gray-500">
                      <div className="text-center">
                        <Target className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>No outcome data available</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Outcome Trends Chart */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-black">Outcome Success Trends</CardTitle>
                  <CardDescription>Treatment success rates over time</CardDescription>
                </CardHeader>
                <CardContent>
                  {outcomeLoading ? (
                    <Skeleton className="h-80 w-full" />
                  ) : outcomeData && outcomeData.trendsOverTime.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={outcomeData.trendsOverTime}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis yAxisId="left" />
                        <YAxis yAxisId="right" orientation="right" />
                        <Tooltip />
                        <Legend />
                        <Line yAxisId="left" type="monotone" dataKey="outcomes" stroke="#4F46E5" name="Outcomes" strokeWidth={2} />
                        <Line yAxisId="right" type="monotone" dataKey="successRate" stroke="#84CC16" name="Success Rate %" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-80 text-gray-500">
                      <div className="text-center">
                        <TrendingUp className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>No trend data available</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Outcome Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {outcomeLoading ? (
                Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32" />)
              ) : outcomeData ? (
                <>
                  <MetricCard
                    title="Patient Satisfaction"
                    value={`${outcomeData.patientSatisfaction.toFixed(1)}%`}
                    icon={Users}
                    color="green"
                  />
                  <MetricCard
                    title="Complication Rate"
                    value={`${outcomeData.complicationRate.toFixed(1)}%`}
                    icon={AlertCircle}
                    color="orange"
                  />
                  <MetricCard
                    title="Avg Pain Reduction"
                    value={`${outcomeData.averagePainReduction.toFixed(1)}%`}
                    icon={TrendingUp}
                    color="violet"
                  />
                </>
              ) : null}
            </div>
          </TabsContent>

          {/* Collaboration Tab */}
          <TabsContent value="collaboration" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
              {collaborationLoading ? (
                Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)
              ) : collaborationData ? (
                <>
                  <MetricCard
                    title="Total Team Members"
                    value={collaborationData.totalTeamMembers}
                    icon={Users}
                    color="indigo"
                  />
                  <MetricCard
                    title="Active Collaborations"
                    value={collaborationData.activeCollaborations}
                    icon={Activity}
                    color="green"
                  />
                  <MetricCard
                    title="Shared Patients"
                    value={collaborationData.sharedPatients}
                    icon={FileText}
                    color="violet"
                  />
                  <MetricCard
                    title="Team Effectiveness"
                    value={`${collaborationData.teamEffectiveness.toFixed(1)}%`}
                    icon={Award}
                    color="green"
                  />
                </>
              ) : null}
            </div>
          </TabsContent>

          {/* Clinical Insights Tab */}
          <TabsContent value="clinical" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Common Diagnoses */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-black">Common Diagnoses</CardTitle>
                  <CardDescription>Most frequent patient diagnoses</CardDescription>
                </CardHeader>
                <CardContent>
                  {clinicalLoading ? (
                    <Skeleton className="h-80 w-full" />
                  ) : clinicalData && clinicalData.commonDiagnoses.length > 0 ? (
                    <div className="space-y-3">
                      {clinicalData.commonDiagnoses.slice(0, 5).map((diagnosis, index) => (
                        <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div>
                            <p className="font-semibold text-black">{diagnosis.diagnosis}</p>
                            <p className="text-sm text-gray-600">
                              Avg session: {diagnosis.averageSessionTime.toFixed(1)} min
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-indigo-600">{diagnosis.frequency}</p>
                            <p className="text-sm text-gray-600">cases</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-80 text-gray-500">
                      <div className="text-center">
                        <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>No diagnosis data available</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Procedure Outcomes */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-black">Procedure Outcomes</CardTitle>
                  <CardDescription>Success rates by procedure type</CardDescription>
                </CardHeader>
                <CardContent>
                  {clinicalLoading ? (
                    <Skeleton className="h-80 w-full" />
                  ) : clinicalData && clinicalData.procedureOutcomes.length > 0 ? (
                    <div className="space-y-3">
                      {clinicalData.procedureOutcomes.slice(0, 5).map((procedure, index) => (
                        <div key={index} className="p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center justify-between mb-2">
                            <p className="font-semibold text-black">{procedure.procedure}</p>
                            <p className="font-bold text-green-600">{procedure.successRate.toFixed(1)}%</p>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-gradient-to-r from-indigo-500 to-violet-500 h-2 rounded-full" 
                              style={{ width: `${procedure.successRate}%` }}
                            ></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-80 text-gray-500">
                      <div className="text-center">
                        <Target className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>No procedure data available</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Risk Factor Analysis */}
            {clinicalData && clinicalData.riskFactorAnalysis && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-black">Risk Factor Analysis</CardTitle>
                  <CardDescription>Preventable complications and early warning signs</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {clinicalData.riskFactorAnalysis.preventableComplications.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-black mb-3 flex items-center">
                          <AlertCircle className="w-4 h-4 mr-2 text-orange-500" />
                          Preventable Complications
                        </h4>
                        <ul className="space-y-2">
                          {clinicalData.riskFactorAnalysis.preventableComplications.map((comp, index) => (
                            <li key={index} className="text-sm text-gray-700 flex items-start">
                              <span className="mr-2">•</span>
                              <span>{comp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
