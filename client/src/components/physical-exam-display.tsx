import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Clock, AlertTriangle } from 'lucide-react';

interface PhysicalExamAnalysis {
  examType: string;
  examName: string;
  positiveFindings: string[];
  negativeFindings: string[];
  unmentionedTests: string[];
  completenessScore: number;
  mtusCompliance: string;
  functionalAssessment: string;
}

interface PhysicalExamDisplayProps {
  examAnalyses: PhysicalExamAnalysis[];
  standardizedDocumentation?: string;
}

export function PhysicalExamDisplay({ examAnalyses, standardizedDocumentation }: PhysicalExamDisplayProps) {
  if (!examAnalyses || examAnalyses.length === 0) {
    return null;
  }

  const getCompletenessColor = (score: number) => {
    if (score >= 90) return 'bg-green-500';
    if (score >= 70) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getCompletenessText = (score: number) => {
    if (score >= 90) return 'Excellent';
    if (score >= 70) return 'Good';
    return 'Needs Improvement';
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-blue-600" />
            Standardized Physical Examination Analysis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-sm text-muted-foreground mb-4">
            AI-powered analysis identifying examination types and applying standardized checklists with automatic negative inference for unmentioned tests.
          </div>
          
          <div className="space-y-6">
            {examAnalyses.map((exam, index) => (
              <div key={index} className="border rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">{exam.examName}</h3>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {exam.examType.toUpperCase()}
                    </Badge>
                    <div className="flex items-center gap-1">
                      <div 
                        className={`w-3 h-3 rounded-full ${getCompletenessColor(exam.completenessScore)}`}
                      />
                      <span className="text-sm font-medium">
                        {exam.completenessScore}% - {getCompletenessText(exam.completenessScore)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  {/* Positive Findings */}
                  {exam.positiveFindings.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="flex items-center gap-1 text-sm font-medium text-red-700 dark:text-red-400">
                        <XCircle className="h-4 w-4" />
                        Positive/Abnormal Findings ({exam.positiveFindings.length})
                      </h4>
                      <ul className="space-y-1">
                        {exam.positiveFindings.map((finding, idx) => (
                          <li key={idx} className="text-xs bg-red-50 dark:bg-red-950 p-2 rounded border-l-2 border-red-500">
                            {finding}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Negative Findings */}
                  {exam.negativeFindings.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="flex items-center gap-1 text-sm font-medium text-green-700 dark:text-green-400">
                        <CheckCircle className="h-4 w-4" />
                        Documented Normal Findings ({exam.negativeFindings.length})
                      </h4>
                      <ul className="space-y-1">
                        {exam.negativeFindings.map((finding, idx) => (
                          <li key={idx} className="text-xs bg-green-50 dark:bg-green-950 p-2 rounded border-l-2 border-green-500">
                            {finding}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Unmentioned Tests (Inferred Normal) */}
                  {exam.unmentionedTests.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="flex items-center gap-1 text-sm font-medium text-gray-600 dark:text-gray-400">
                        <Clock className="h-4 w-4" />
                        Inferred Normal ({exam.unmentionedTests.length})
                      </h4>
                      <div className="max-h-32 overflow-y-auto">
                        <ul className="space-y-1">
                          {exam.unmentionedTests.map((test, idx) => (
                            <li key={idx} className="text-xs bg-gray-50 dark:bg-gray-900 p-2 rounded border-l-2 border-gray-400">
                              {test}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>

                {/* MTUS Compliance */}
                <div className="pt-4 border-t">
                  <h4 className="text-sm font-medium mb-2">MTUS Compliance Assessment</h4>
                  <p className="text-xs text-muted-foreground bg-blue-50 dark:bg-blue-950 p-3 rounded">
                    {exam.mtusCompliance}
                  </p>
                </div>

                {/* Functional Assessment */}
                <div>
                  <h4 className="text-sm font-medium mb-2">Functional Assessment</h4>
                  <p className="text-xs text-muted-foreground bg-yellow-50 dark:bg-yellow-950 p-3 rounded">
                    {exam.functionalAssessment}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {standardizedDocumentation && (
            <div className="mt-6 pt-4 border-t">
              <h4 className="text-sm font-medium mb-3">Complete Standardized Documentation</h4>
              <div className="prose prose-sm max-w-none dark:prose-invert bg-gray-50 dark:bg-gray-900 p-4 rounded text-xs">
                <pre className="whitespace-pre-wrap font-sans">{standardizedDocumentation}</pre>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}