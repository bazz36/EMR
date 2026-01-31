import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  Calculator, 
  FileText, 
  Activity, 
  ChevronDown, 
  ChevronUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  BookOpen,
  Loader2,
  Scale,
  Percent
} from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface BodyPartImpairment {
  bodyPart: string;
  chapter: string;
  table: string;
  diagnosisBasedImpairment: number;
  romImpairment: number;
  strengthDeficit: number;
  sensoryDeficit: number;
  combinedImpairment: number;
  details: string[];
  romDetails?: {
    movement: string;
    measured: number;
    normal: number;
    impairmentPercent: number;
  }[];
}

interface ImpairmentRatingResult {
  id: string;
  patientId: number;
  patientName: string;
  dateOfInjury: string;
  evaluationDate: string;
  bodyPartsEvaluated: BodyPartImpairment[];
  wholePersonImpairment: number;
  combinedValues: string;
  maxMedicalImprovement: boolean;
  mmiDate?: string;
  apportionmentRequired: boolean;
  apportionmentPercent?: number;
  finalWholePersonImpairment: number;
  methodology: string;
  clinicalFindings: string[];
  imagingSummary: string[];
  proceduresSummary: string[];
  limitations: string[];
  recommendations: string[];
  amaReferences: string[];
  generatedAt: string;
}

interface ImpairmentRatingCalculatorProps {
  patientId: number;
  patientName: string;
  dateOfInjury?: string;
  bodyPart?: string;
  soapNotes?: string[];
  imagingResults?: string[];
  medicalRecords?: string[];
  physicalExamFindings?: string;
  diagnosisCodes?: string[];
  proceduresPerformed?: string[];
}

export function ImpairmentRatingCalculator({
  patientId,
  patientName,
  dateOfInjury = '',
  bodyPart = '',
  soapNotes = [],
  imagingResults = [],
  medicalRecords = [],
  physicalExamFindings = '',
  diagnosisCodes = [],
  proceduresPerformed = []
}: ImpairmentRatingCalculatorProps) {
  const { toast } = useToast();
  const [result, setResult] = useState<ImpairmentRatingResult | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    bodyParts: true,
    findings: false,
    references: false
  });

  // Check if there's enough data to calculate
  const hasEnoughData = patientId > 0 && 
    patientName.trim().length > 0 && 
    bodyPart.trim().length > 0 &&
    (soapNotes.length > 0 || physicalExamFindings.trim().length > 0 || imagingResults.length > 0);

  const calculateMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/impairment-rating/calculate', {
        patientId,
        patientName,
        dateOfInjury,
        bodyPart,
        soapNotes,
        imagingResults,
        medicalRecords,
        physicalExamFindings,
        diagnosisCodes,
        proceduresPerformed
      });
      
      // Handle non-2xx responses
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ message: 'Request failed' }));
        throw new Error(errorData.message || `Request failed with status ${response.status}`);
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      setResult(data);
      toast({
        title: "Impairment Rating Calculated",
        description: `Whole Person Impairment: ${data.finalWholePersonImpairment}%`,
      });
    },
    onError: (error) => {
      toast({
        title: "Calculation Failed",
        description: error instanceof Error ? error.message : "Failed to calculate impairment rating",
        variant: "destructive"
      });
    }
  });

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const getImpairmentColor = (value: number) => {
    if (value === 0) return 'text-green-600';
    if (value <= 10) return 'text-yellow-600';
    if (value <= 25) return 'text-orange-600';
    return 'text-red-600';
  };

  const getImpairmentBadgeColor = (value: number) => {
    if (value === 0) return 'bg-green-100 text-green-800 border-green-300';
    if (value <= 10) return 'bg-yellow-100 text-yellow-800 border-yellow-300';
    if (value <= 25) return 'bg-orange-100 text-orange-800 border-orange-300';
    return 'bg-red-100 text-red-800 border-red-300';
  };

  return (
    <Card className="border-2 border-indigo-200 dark:border-indigo-800">
      <CardHeader className="bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-950 dark:to-violet-950">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-100 dark:bg-indigo-900 rounded-lg">
              <Scale className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <CardTitle className="text-xl text-indigo-900 dark:text-indigo-100">
                AMA 5th Edition Impairment Rating
              </CardTitle>
              <CardDescription className="text-indigo-600 dark:text-indigo-400">
                Calculate permanent impairment based on clinical findings
              </CardDescription>
            </div>
          </div>
          <Button 
            onClick={() => calculateMutation.mutate()}
            disabled={calculateMutation.isPending || !hasEnoughData}
            className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
            title={!hasEnoughData ? "Requires patient data with at least one SOAP note, physical exam, or imaging result" : ""}
          >
            {calculateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Calculating...
              </>
            ) : (
              <>
                <Calculator className="h-4 w-4 mr-2" />
                Calculate Rating
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        {!result && !calculateMutation.isPending && (
          <div className="text-center py-8 text-slate-500">
            <Scale className="h-12 w-12 mx-auto mb-4 text-slate-400" />
            <p className="text-lg font-medium mb-2">
              {hasEnoughData ? 'Ready to Calculate Impairment Rating' : 'Insufficient Clinical Data'}
            </p>
            <p className="text-sm max-w-md mx-auto">
              {hasEnoughData 
                ? 'This tool will analyze the patient\'s SOAP notes, imaging results, and medical records to calculate a permanent impairment rating using AMA Guides 5th Edition methodology.'
                : 'Please ensure the patient has at least one documented visit with a SOAP note, physical exam, or imaging results before calculating an impairment rating.'
              }
            </p>
            {!hasEnoughData && (
              <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg max-w-md mx-auto">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
                  <AlertCircle className="h-4 w-4" />
                  <span className="text-sm font-medium">Required data:</span>
                </div>
                <ul className="mt-2 text-xs text-amber-600 dark:text-amber-400 text-left space-y-1">
                  <li>• Valid patient selection</li>
                  <li>• Injured body part documented</li>
                  <li>• At least one SOAP note, physical exam, or imaging result</li>
                </ul>
              </div>
            )}
          </div>
        )}

        {calculateMutation.isPending && (
          <div className="text-center py-8">
            <Loader2 className="h-12 w-12 mx-auto mb-4 text-indigo-600 animate-spin" />
            <p className="text-lg font-medium text-slate-700 dark:text-slate-300">Analyzing Clinical Data...</p>
            <p className="text-sm text-slate-500 mt-2">
              Evaluating medical records and applying AMA 5th Edition guidelines
            </p>
          </div>
        )}

        {result && (
          <div className="space-y-6">
            {/* Main Rating Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-indigo-950 dark:to-indigo-900 border-indigo-200">
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Percent className="h-5 w-5 text-indigo-600" />
                    <span className="text-sm font-medium text-indigo-700 dark:text-indigo-300">Whole Person Impairment</span>
                  </div>
                  <div className={`text-4xl font-bold ${getImpairmentColor(result.wholePersonImpairment)}`}>
                    {result.wholePersonImpairment}%
                  </div>
                  {result.apportionmentRequired && result.apportionmentPercent !== undefined && (
                    <div className="mt-2 text-sm text-slate-600">
                      After Apportionment: <span className="font-semibold">{result.finalWholePersonImpairment}%</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-violet-50 to-violet-100 dark:from-violet-950 dark:to-violet-900 border-violet-200">
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2 mb-2">
                    {result.maxMedicalImprovement ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600" />
                    ) : (
                      <Clock className="h-5 w-5 text-amber-600" />
                    )}
                    <span className="text-sm font-medium text-violet-700 dark:text-violet-300">MMI Status</span>
                  </div>
                  <div className="text-lg font-semibold">
                    {result.maxMedicalImprovement ? 'At MMI' : 'Not at MMI'}
                  </div>
                  {result.mmiDate && (
                    <div className="text-sm text-slate-600 mt-1">
                      Date: {result.mmiDate}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border-slate-200">
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2 mb-2">
                    <BookOpen className="h-5 w-5 text-slate-600" />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Methodology</span>
                  </div>
                  <div className="text-sm font-medium">
                    AMA Guides 5th Edition
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Evaluation Date: {result.evaluationDate}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Combined Values Calculation */}
            {result.combinedValues && (
              <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2 mb-2">
                  <Calculator className="h-4 w-4 text-slate-600" />
                  <span className="font-medium text-slate-700 dark:text-slate-300">Combined Values Calculation</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 font-mono">
                  {result.combinedValues}
                </p>
              </div>
            )}

            {/* Body Parts Evaluated */}
            <Collapsible open={expandedSections.bodyParts} onOpenChange={() => toggleSection('bodyParts')}>
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 bg-indigo-50 dark:bg-indigo-950 rounded-lg border border-indigo-200 hover:bg-indigo-100 transition-colors">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-indigo-600" />
                  <span className="font-medium text-indigo-900 dark:text-indigo-100">
                    Body Parts Evaluated ({result.bodyPartsEvaluated.length})
                  </span>
                </div>
                {expandedSections.bodyParts ? (
                  <ChevronUp className="h-5 w-5 text-indigo-600" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-indigo-600" />
                )}
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 space-y-3">
                {result.bodyPartsEvaluated.map((bodyPartData, index) => (
                  <Card key={index} className="border-l-4 border-l-indigo-500">
                    <CardContent className="pt-4">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-semibold text-lg text-slate-800 dark:text-slate-200">
                          {bodyPartData.bodyPart}
                        </h4>
                        <Badge className={getImpairmentBadgeColor(bodyPartData.combinedImpairment)}>
                          {bodyPartData.combinedImpairment}% WPI
                        </Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                        <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded">
                          <div className="text-xs text-slate-500">Diagnosis-Based</div>
                          <div className="font-semibold">{bodyPartData.diagnosisBasedImpairment}%</div>
                        </div>
                        <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded">
                          <div className="text-xs text-slate-500">ROM</div>
                          <div className="font-semibold">{bodyPartData.romImpairment}%</div>
                        </div>
                        <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded">
                          <div className="text-xs text-slate-500">Strength</div>
                          <div className="font-semibold">{bodyPartData.strengthDeficit}%</div>
                        </div>
                        <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded">
                          <div className="text-xs text-slate-500">Sensory</div>
                          <div className="font-semibold">{bodyPartData.sensoryDeficit}%</div>
                        </div>
                      </div>

                      <div className="text-xs text-slate-500 mb-2">
                        <span className="font-medium">Reference:</span> {bodyPartData.chapter} - {bodyPartData.table}
                      </div>

                      {bodyPartData.details.length > 0 && (
                        <div className="mt-3">
                          <div className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Findings:</div>
                          <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                            {bodyPartData.details.map((detail, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="text-indigo-500 mt-1">•</span>
                                <span>{detail}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {bodyPartData.romDetails && bodyPartData.romDetails.length > 0 && (
                        <div className="mt-4">
                          <div className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Range of Motion:</div>
                          <div className="overflow-x-auto">
                            <table className="min-w-full text-sm">
                              <thead>
                                <tr className="border-b">
                                  <th className="text-left py-1 px-2">Movement</th>
                                  <th className="text-center py-1 px-2">Measured</th>
                                  <th className="text-center py-1 px-2">Normal</th>
                                  <th className="text-right py-1 px-2">Impairment</th>
                                </tr>
                              </thead>
                              <tbody>
                                {bodyPartData.romDetails.map((rom, i) => (
                                  <tr key={i} className="border-b border-slate-100">
                                    <td className="py-1 px-2">{rom.movement}</td>
                                    <td className="text-center py-1 px-2">{rom.measured}°</td>
                                    <td className="text-center py-1 px-2">{rom.normal}°</td>
                                    <td className="text-right py-1 px-2 font-medium">{rom.impairmentPercent}%</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </CollapsibleContent>
            </Collapsible>

            {/* Clinical Findings */}
            <Collapsible open={expandedSections.findings} onOpenChange={() => toggleSection('findings')}>
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 bg-violet-50 dark:bg-violet-950 rounded-lg border border-violet-200 hover:bg-violet-100 transition-colors">
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-violet-600" />
                  <span className="font-medium text-violet-900 dark:text-violet-100">
                    Clinical Findings & Summary
                  </span>
                </div>
                {expandedSections.findings ? (
                  <ChevronUp className="h-5 w-5 text-violet-600" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-violet-600" />
                )}
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 space-y-4 p-4 bg-white dark:bg-slate-950 rounded-lg border">
                {result.clinicalFindings.length > 0 && (
                  <div>
                    <h5 className="font-medium text-slate-700 dark:text-slate-300 mb-2">Clinical Findings</h5>
                    <ul className="space-y-1">
                      {result.clinicalFindings.map((finding, i) => (
                        <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                          {finding}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.imagingSummary.length > 0 && (
                  <div>
                    <h5 className="font-medium text-slate-700 dark:text-slate-300 mb-2">Imaging Summary</h5>
                    <ul className="space-y-1">
                      {result.imagingSummary.map((item, i) => (
                        <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                          <span className="text-violet-500">•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.proceduresSummary.length > 0 && (
                  <div>
                    <h5 className="font-medium text-slate-700 dark:text-slate-300 mb-2">Procedures Performed</h5>
                    <ul className="space-y-1">
                      {result.proceduresSummary.map((item, i) => (
                        <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                          <span className="text-violet-500">•</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.limitations.length > 0 && (
                  <div>
                    <h5 className="font-medium text-slate-700 dark:text-slate-300 mb-2">Functional Limitations</h5>
                    <ul className="space-y-1">
                      {result.limitations.map((item, i) => (
                        <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.recommendations.length > 0 && (
                  <div>
                    <h5 className="font-medium text-slate-700 dark:text-slate-300 mb-2">Recommendations</h5>
                    <ul className="space-y-1">
                      {result.recommendations.map((item, i) => (
                        <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                          <span className="text-indigo-500">→</span>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>

            {/* AMA References */}
            <Collapsible open={expandedSections.references} onOpenChange={() => toggleSection('references')}>
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 bg-slate-50 dark:bg-slate-900 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors">
                <div className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-slate-600" />
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    AMA Guides References
                  </span>
                </div>
                {expandedSections.references ? (
                  <ChevronUp className="h-5 w-5 text-slate-600" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-slate-600" />
                )}
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 p-4 bg-white dark:bg-slate-950 rounded-lg border">
                {result.amaReferences.length > 0 ? (
                  <ul className="space-y-2">
                    {result.amaReferences.map((ref, i) => (
                      <li key={i} className="text-sm text-slate-600 dark:text-slate-400 flex items-start gap-2">
                        <Badge variant="outline" className="mt-0.5 flex-shrink-0">§</Badge>
                        {ref}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">No specific references available</p>
                )}
              </CollapsibleContent>
            </Collapsible>

            <Separator />

            <div className="text-xs text-slate-500 text-center">
              Generated: {new Date(result.generatedAt).toLocaleString()} | Rating ID: {result.id}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
