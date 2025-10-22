import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, TrendingDown, AlertCircle, Activity, Users, Clock } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface OutcomePredictionProps {
  treatmentType: string;
  diagnosis: string;
  patientAge?: number;
  patientGender?: string;
  injuryDuration?: string;
  priorTreatments?: string[];
}

interface PredictionResult {
  successRate: number;
  averagePainReduction: number;
  returnToWorkRate: number;
  complicationRate: number;
  reoperationRate: number;
  averagePatientSatisfaction: number;
  totalCases: number;
  confidence: 'high' | 'medium' | 'low';
  recommendations: string[];
  similarCaseCount: number;
}

export function OutcomePrediction({
  treatmentType,
  diagnosis,
  patientAge,
  patientGender,
  injuryDuration,
  priorTreatments,
}: OutcomePredictionProps) {
  const { data: prediction, isLoading } = useQuery<PredictionResult>({
    queryKey: ["/api/analytics/predict-outcome", {
      treatmentType,
      diagnosis,
      patientAge,
      patientGender,
      injuryDuration,
      priorTreatments,
    }],
    enabled: !!treatmentType && !!diagnosis,
  });

  if (!treatmentType || !diagnosis) {
    return (
      <Alert data-testid="alert-missing-data">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Enter treatment type and diagnosis to see outcome predictions
        </AlertDescription>
      </Alert>
    );
  }

  if (isLoading) {
    return (
      <Card data-testid="card-loading">
        <CardHeader>
          <CardTitle>Analyzing Outcome Data...</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="h-8 bg-muted animate-pulse rounded" />
            <div className="h-8 bg-muted animate-pulse rounded" />
            <div className="h-8 bg-muted animate-pulse rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!prediction || prediction.totalCases === 0) {
    return (
      <Alert data-testid="alert-insufficient-data">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Insufficient historical data for this treatment/diagnosis combination. Continue documenting outcomes to build predictive insights.
        </AlertDescription>
      </Alert>
    );
  }

  const getConfidenceBadge = (confidence: string) => {
    const variants: Record<string, "default" | "secondary" | "outline"> = {
      high: "default",
      medium: "secondary",
      low: "outline",
    };
    return (
      <Badge variant={variants[confidence]} data-testid={`badge-confidence-${confidence}`}>
        {confidence} confidence
      </Badge>
    );
  };

  const getSuccessColor = (rate: number) => {
    if (rate >= 80) return "text-green-600 dark:text-green-400";
    if (rate >= 60) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <Card data-testid="card-outcome-prediction">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              AI Outcome Prediction
            </CardTitle>
            <CardDescription>
              Based on {prediction.totalCases} similar cases
            </CardDescription>
          </div>
          {getConfidenceBadge(prediction.confidence)}
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
            <TabsTrigger value="metrics" data-testid="tab-metrics">Metrics</TabsTrigger>
            <TabsTrigger value="insights" data-testid="tab-insights">Insights</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4" data-testid="content-overview">
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className={`text-3xl font-bold ${getSuccessColor(prediction.successRate)}`} data-testid="text-success-rate">
                      {prediction.successRate.toFixed(1)}%
                    </div>
                    <Progress value={prediction.successRate} className="h-2" />
                    <p className="text-xs text-muted-foreground">
                      {prediction.successRate >= 80
                        ? "Excellent prognosis"
                        : prediction.successRate >= 60
                        ? "Good prognosis"
                        : "Variable outcomes"}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Pain Reduction</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-indigo-600 dark:text-indigo-400" data-testid="text-pain-reduction">
                        {prediction.averagePainReduction.toFixed(1)}
                      </span>
                      <span className="text-sm text-muted-foreground">points</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                      <TrendingDown className="h-3 w-3" />
                      Average pain reduction on 0-10 scale
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Return to Work</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="text-3xl font-bold text-indigo-600 dark:text-indigo-400" data-testid="text-return-to-work">
                      {prediction.returnToWorkRate.toFixed(1)}%
                    </div>
                    <Progress value={prediction.returnToWorkRate} className="h-2" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Patient Satisfaction</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-indigo-600 dark:text-indigo-400" data-testid="text-satisfaction">
                        {prediction.averagePatientSatisfaction.toFixed(1)}
                      </span>
                      <span className="text-sm text-muted-foreground">/ 5.0</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                      <TrendingUp className="h-3 w-3" />
                      High satisfaction rate
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="metrics" className="space-y-4" data-testid="content-metrics">
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">Similar Cases</span>
                </div>
                <span className="text-sm text-muted-foreground" data-testid="text-similar-cases">
                  {prediction.totalCases} patients
                </span>
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  <span className="font-medium">Complication Rate</span>
                </div>
                <span className={`text-sm font-semibold ${prediction.complicationRate < 5 ? 'text-green-600' : 'text-amber-600'}`} data-testid="text-complication-rate">
                  {prediction.complicationRate.toFixed(1)}%
                </span>
              </div>

              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-red-600" />
                  <span className="font-medium">Reoperation Rate</span>
                </div>
                <span className={`text-sm font-semibold ${prediction.reoperationRate < 5 ? 'text-green-600' : 'text-red-600'}`} data-testid="text-reoperation-rate">
                  {prediction.reoperationRate.toFixed(1)}%
                </span>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="insights" className="space-y-3" data-testid="content-insights">
            {prediction.recommendations.length > 0 ? (
              <>
                <h4 className="font-semibold text-sm">AI Recommendations</h4>
                <div className="space-y-2">
                  {prediction.recommendations.map((rec, index) => (
                    <div
                      key={index}
                      className="p-3 bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-lg"
                      data-testid={`recommendation-${index}`}
                    >
                      <p className="text-sm text-indigo-900 dark:text-indigo-100">{rec}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <Alert>
                <Clock className="h-4 w-4" />
                <AlertDescription>
                  Continue documenting outcomes to unlock personalized recommendations
                </AlertDescription>
              </Alert>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
