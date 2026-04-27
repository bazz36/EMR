import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { FileText, Send, Clock, CheckCircle, XCircle, AlertTriangle, Download, Eye, RefreshCw, Paperclip, FileCheck, Stethoscope, FileImage, Gavel, ClipboardList, GraduationCap } from "lucide-react";
import ScholarSearchPanel from "./scholar-search-panel";

interface RFARequest {
  id: string;
  patientId: number;
  requestedProcedure: string;
  urgency: 'routine' | 'urgent' | 'emergent';
  status: 'draft' | 'submitted' | 'approved' | 'denied' | 'pending';
  medicalNecessity: {
    diagnosis: string;
    symptoms: string[];
    functionalLimitations: string[];
    conservativeTreatments: string[];
    failedTreatments: string[];
    progressionOfSymptoms: string;
  };
  clinicalFindings: {
    physicalExam: string;
    imagingResults: string[];
    labResults: string[];
    functionalAssessments: string[];
  };
  proposedTreatment: {
    procedureCode: string;
    procedureName: string;
    expectedOutcome: string;
    alternativeTreatments: string[];
    risksAndBenefits: string[];
  };
  submissionDate?: Date;
  authorizationNumber?: string;
  createdAt: Date;
}

interface RFAAutomationPanelProps {
  transcript: string;
  currentPatient?: any;
  currentSession?: any;
  isVisible: boolean;
}

interface AvailableDocument {
  id: string;
  type: string;
  category: string;
  title: string;
  date: string;
  summary?: string;
  content?: string;
}

function getDocTypeIcon(type: string) {
  switch (type) {
    case 'clinic_note': return <Stethoscope className="h-4 w-4 text-blue-500" />;
    case 'imaging': return <FileImage className="h-4 w-4 text-purple-500" />;
    case 'qme_report': 
    case 'ame_report': 
    case 'pqme_report': 
    case 'medical_legal': return <Gavel className="h-4 w-4 text-amber-600" />;
    case 'rfa': return <ClipboardList className="h-4 w-4 text-orange-500" />;
    case 'denial': return <XCircle className="h-4 w-4 text-red-500" />;
    case 'work_status': return <FileCheck className="h-4 w-4 text-green-500" />;
    case 'therapy_notes': return <FileText className="h-4 w-4 text-teal-500" />;
    case 'operative_report': return <FileText className="h-4 w-4 text-indigo-500" />;
    default: return <FileText className="h-4 w-4 text-gray-500" />;
  }
}

export default function RFAAutomationPanel({
  transcript,
  currentPatient,
  currentSession,
  isVisible
}: RFAAutomationPanelProps) {
  const [currentRFA, setCurrentRFA] = useState<RFARequest | null>(null);
  const [activeTab, setActiveTab] = useState("generate");
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set());
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: availableDocs = [], isLoading: docsLoading } = useQuery<AvailableDocument[]>({
    queryKey: ['/api/rfa/available-documents', currentPatient?.id],
    enabled: !!currentPatient?.id && isVisible,
  });

  const toggleDoc = (docId: string) => {
    setSelectedDocIds(prev => {
      const next = new Set(prev);
      if (next.has(docId)) next.delete(docId);
      else next.add(docId);
      return next;
    });
  };

  const selectAllDocs = () => {
    if (selectedDocIds.size === availableDocs.length) {
      setSelectedDocIds(new Set());
    } else {
      setSelectedDocIds(new Set(availableDocs.map(d => d.id)));
    }
  };

  const docCategories = availableDocs.reduce<Record<string, AvailableDocument[]>>((acc, doc) => {
    const cat = doc.category || 'Other';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(doc);
    return acc;
  }, {});

  const generateRFAMutation = useMutation({
    mutationFn: async () => {
      if (!transcript || !currentSession?.procedure) {
        throw new Error("Transcript and procedure type are required");
      }

      const supportingDocuments = availableDocs
        .filter(d => selectedDocIds.has(d.id))
        .map(d => ({
          type: d.type,
          title: d.title,
          content: d.content || d.summary || '',
          date: d.date
        }));

      const response = await apiRequest("POST", "/api/rfa/generate", {
        patientData: currentPatient,
        sessionData: currentSession,
        transcript,
        procedureType: currentSession.procedure,
        insuranceCarrier: currentPatient?.insuranceCarrier || 'general',
        supportingDocuments: supportingDocuments.length > 0 ? supportingDocuments : undefined
      });
      return response.json();
    },
    onSuccess: (rfa: RFARequest) => {
      setCurrentRFA(rfa);
      setActiveTab("review");
      toast({
        title: "RFA Generated Successfully",
        description: "Review the generated RFA before submission",
      });
    },
    onError: (error: any) => {
      toast({
        title: "RFA Generation Failed",
        description: error.message || "Failed to generate RFA",
        variant: "destructive"
      });
    }
  });

  // Submit RFA mutation
  const submitRFAMutation = useMutation({
    mutationFn: async (rfaId: string) => {
      const response = await apiRequest("POST", "/api/rfa/submit", { rfaId });
      return response.json();
    },
    onSuccess: (result) => {
      if (result.success) {
        toast({
          title: "RFA Submitted Successfully",
          description: `Confirmation #: ${result.confirmationNumber}`,
        });
        setActiveTab("status");
        queryClient.invalidateQueries({ queryKey: ['/api/rfa/patient', currentPatient?.id] });
      }
    },
    onError: (error: any) => {
      toast({
        title: "RFA Submission Failed",
        description: error.message || "Failed to submit RFA",
        variant: "destructive"
      });
    }
  });

  // Get patient RFAs
  const { data: patientRFAs, isLoading: rfasLoading } = useQuery<RFARequest[]>({
    queryKey: ['/api/rfa/patient', currentPatient?.id],
    enabled: !!currentPatient?.id && isVisible,
    refetchInterval: 30000 // Refresh every 30 seconds
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'denied': return <XCircle className="h-4 w-4 text-red-500" />;
      case 'pending': return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'submitted': return <Send className="h-4 w-4 text-blue-500" />;
      case 'draft': return <FileText className="h-4 w-4 text-gray-500" />;
      default: return <AlertTriangle className="h-4 w-4 text-orange-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return 'bg-green-50 border-green-200 text-green-800';
      case 'denied': return 'bg-red-50 border-red-200 text-red-800';
      case 'pending': return 'bg-yellow-50 border-yellow-200 text-yellow-800';
      case 'submitted': return 'bg-blue-50 border-blue-200 text-blue-800';
      case 'draft': return 'bg-gray-50 border-gray-200 text-gray-800';
      default: return 'bg-orange-50 border-orange-200 text-orange-800';
    }
  };

  const getUrgencyColor = (urgency: string) => {
    switch (urgency) {
      case 'emergent': return 'bg-red-500';
      case 'urgent': return 'bg-orange-500';
      case 'routine': return 'bg-green-500';
      default: return 'bg-gray-500';
    }
  };

  if (!isVisible) return null;

  return (
    <Card className="w-full bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border-purple-200 dark:border-purple-800">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-purple-500 rounded-lg">
              <FileText className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-xl font-bold text-purple-900 dark:text-purple-100">
                RFA Automation
              </CardTitle>
              <CardDescription className="text-purple-700 dark:text-purple-300">
                Automated Request for Authorization processing
              </CardDescription>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['/api/rfa/patient'] })}
            className="bg-white dark:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </CardHeader>
      
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4 bg-white dark:bg-slate-800">
            <TabsTrigger value="generate" className="text-xs">
              <FileText className="h-3 w-3 mr-1" />
              Generate
            </TabsTrigger>
            <TabsTrigger value="review" className="text-xs">
              <Eye className="h-3 w-3 mr-1" />
              Review
              {currentRFA && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                  Ready
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="status" className="text-xs">
              <Clock className="h-3 w-3 mr-1" />
              Status
              {patientRFAs && patientRFAs.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                  {patientRFAs.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs">
              <Download className="h-3 w-3 mr-1" />
              History
            </TabsTrigger>
            <TabsTrigger value="literature" className="text-xs">
              <GraduationCap className="h-3 w-3 mr-1" />
              Literature
            </TabsTrigger>
          </TabsList>

          <TabsContent value="generate" className="mt-4">
            <div className="space-y-4">
              <Alert className="bg-purple-50 dark:bg-purple-900/30 border-purple-200 dark:border-purple-700">
                <FileText className="h-4 w-4 text-purple-500" />
                <AlertTitle className="text-purple-800 dark:text-purple-200">
                  Automatic RFA Generation
                </AlertTitle>
                <AlertDescription className="text-purple-700 dark:text-purple-300">
                  Generate a complete Request for Authorization. Select which records to include in the RFA packet below.
                </AlertDescription>
              </Alert>

              {currentPatient && currentSession ? (
                <div className="space-y-3">
                  <div className="p-4 bg-white dark:bg-slate-800 rounded-lg border">
                    <h4 className="font-semibold text-purple-900 dark:text-purple-100 mb-2">
                      RFA Information
                    </h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium">Patient:</span> {currentPatient.name}
                      </div>
                      <div>
                        <span className="font-medium">Procedure:</span> {currentSession.procedure}
                      </div>
                      <div>
                        <span className="font-medium">Insurance:</span> {currentPatient.insuranceCarrier || 'General'}
                      </div>
                      <div>
                        <span className="font-medium">Transcript Length:</span> {transcript.length} characters
                      </div>
                    </div>
                  </div>

                  <div className="p-4 bg-white dark:bg-slate-800 rounded-lg border">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-purple-900 dark:text-purple-100 flex items-center gap-2">
                        <Paperclip className="h-4 w-4" />
                        Records to Include in RFA Packet
                      </h4>
                      {availableDocs.length > 0 && (
                        <Button variant="ghost" size="sm" onClick={selectAllDocs} className="text-xs h-7">
                          {selectedDocIds.size === availableDocs.length ? 'Deselect All' : 'Select All'}
                        </Button>
                      )}
                    </div>

                    {docsLoading ? (
                      <div className="flex items-center gap-2 text-sm text-slate-500 py-3">
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Loading available records...
                      </div>
                    ) : availableDocs.length === 0 ? (
                      <p className="text-sm text-slate-500 py-2">
                        No additional records found for this patient. The current transcript will still be used to generate the RFA.
                      </p>
                    ) : (
                      <ScrollArea className="max-h-[200px]">
                        <div className="space-y-3">
                          {Object.entries(docCategories).map(([category, docs]) => (
                            <div key={category}>
                              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-1.5">
                                {category}
                              </p>
                              <div className="space-y-1">
                                {docs.map((doc) => (
                                  <label
                                    key={doc.id}
                                    className={`flex items-start gap-2.5 p-2 rounded-md cursor-pointer transition-colors ${
                                      selectedDocIds.has(doc.id)
                                        ? 'bg-purple-50 dark:bg-purple-900/30 border border-purple-200 dark:border-purple-700'
                                        : 'hover:bg-slate-50 dark:hover:bg-slate-700/50 border border-transparent'
                                    }`}
                                  >
                                    <Checkbox
                                      checked={selectedDocIds.has(doc.id)}
                                      onCheckedChange={() => toggleDoc(doc.id)}
                                      className="mt-0.5"
                                    />
                                    <div className="flex items-start gap-2 flex-1 min-w-0">
                                      {getDocTypeIcon(doc.type)}
                                      <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium truncate">{doc.title}</p>
                                        <div className="flex items-center gap-2 text-xs text-slate-500">
                                          {doc.date && <span>{doc.date}</span>}
                                          {doc.summary && <span className="truncate">· {doc.summary}</span>}
                                        </div>
                                      </div>
                                    </div>
                                  </label>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </ScrollArea>
                    )}

                    {selectedDocIds.size > 0 && (
                      <div className="mt-2 pt-2 border-t">
                        <p className="text-xs text-purple-600 dark:text-purple-400">
                          {selectedDocIds.size} record{selectedDocIds.size !== 1 ? 's' : ''} selected for inclusion in the RFA packet
                        </p>
                      </div>
                    )}
                  </div>

                  <Button
                    onClick={() => generateRFAMutation.mutate()}
                    disabled={generateRFAMutation.isPending || !transcript}
                    className="w-full bg-purple-600 hover:bg-purple-700"
                  >
                    {generateRFAMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Generating RFA...
                      </>
                    ) : (
                      <>
                        <FileText className="h-4 w-4 mr-2" />
                        Generate RFA{selectedDocIds.size > 0 ? ` with ${selectedDocIds.size} Record${selectedDocIds.size !== 1 ? 's' : ''}` : ''}
                      </>
                    )}
                  </Button>
                </div>
              ) : (
                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    Patient information and session data are required to generate an RFA.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </TabsContent>

          <TabsContent value="review" className="mt-4">
            {currentRFA ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Badge className={`${getUrgencyColor(currentRFA.urgency)} text-white`}>
                      {currentRFA.urgency.toUpperCase()}
                    </Badge>
                    <span className="font-semibold">{currentRFA.requestedProcedure}</span>
                  </div>
                  <Badge variant="outline" className={getStatusColor(currentRFA.status)}>
                    {getStatusIcon(currentRFA.status)}
                    <span className="ml-1 capitalize">{currentRFA.status}</span>
                  </Badge>
                </div>

                <ScrollArea className="h-64">
                  <div className="space-y-4">
                    <div className="p-3 bg-white dark:bg-slate-800 rounded-lg">
                      <h4 className="font-semibold mb-2">Medical Necessity</h4>
                      <p className="text-sm mb-2"><strong>Diagnosis:</strong> {currentRFA.medicalNecessity.diagnosis}</p>
                      <p className="text-sm mb-2"><strong>Symptoms:</strong> {currentRFA.medicalNecessity.symptoms.join(', ')}</p>
                      <p className="text-sm mb-2"><strong>Failed Treatments:</strong> {currentRFA.medicalNecessity.failedTreatments.join(', ')}</p>
                      <p className="text-sm"><strong>Progression:</strong> {currentRFA.medicalNecessity.progressionOfSymptoms}</p>
                    </div>

                    <div className="p-3 bg-white dark:bg-slate-800 rounded-lg">
                      <h4 className="font-semibold mb-2">Clinical Findings</h4>
                      <p className="text-sm mb-2"><strong>Physical Exam:</strong> {currentRFA.clinicalFindings.physicalExam}</p>
                      <p className="text-sm mb-2"><strong>Imaging:</strong> {currentRFA.clinicalFindings.imagingResults.join(', ')}</p>
                      <p className="text-sm"><strong>Assessments:</strong> {currentRFA.clinicalFindings.functionalAssessments.join(', ')}</p>
                    </div>

                    <div className="p-3 bg-white dark:bg-slate-800 rounded-lg">
                      <h4 className="font-semibold mb-2">Proposed Treatment</h4>
                      <p className="text-sm mb-2"><strong>Procedure:</strong> {currentRFA.proposedTreatment.procedureName} ({currentRFA.proposedTreatment.procedureCode})</p>
                      <p className="text-sm mb-2"><strong>Expected Outcome:</strong> {currentRFA.proposedTreatment.expectedOutcome}</p>
                      <p className="text-sm"><strong>Benefits:</strong> {currentRFA.proposedTreatment.risksAndBenefits.join(', ')}</p>
                    </div>
                  </div>
                </ScrollArea>

                {currentRFA.status === 'draft' && (
                  <div className="flex space-x-2">
                    <Button
                      onClick={() => submitRFAMutation.mutate(currentRFA.id)}
                      disabled={submitRFAMutation.isPending}
                      className="flex-1 bg-green-600 hover:bg-green-700"
                    >
                      {submitRFAMutation.isPending ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4 mr-2" />
                          Submit RFA
                        </>
                      )}
                    </Button>
                    <Button variant="outline" className="flex-1">
                      <Download className="h-4 w-4 mr-2" />
                      Export PDF
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-purple-300 mx-auto mb-4" />
                <p className="text-purple-600 dark:text-purple-400">
                  No RFA generated yet. Go to the Generate tab to create a new RFA.
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="status" className="mt-4">
            <ScrollArea className="h-64">
              {rfasLoading ? (
                <div className="text-center py-8">
                  <RefreshCw className="h-8 w-8 text-purple-300 mx-auto mb-2 animate-spin" />
                  <p className="text-purple-600 dark:text-purple-400">Loading RFA status...</p>
                </div>
              ) : patientRFAs && patientRFAs.length > 0 ? (
                <div className="space-y-3">
                  {patientRFAs.map((rfa: RFARequest) => (
                    <div key={rfa.id} className="p-3 bg-white dark:bg-slate-800 rounded-lg border">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <Badge className={`${getUrgencyColor(rfa.urgency)} text-white text-xs`}>
                            {rfa.urgency}
                          </Badge>
                          <span className="font-medium text-sm">{rfa.requestedProcedure}</span>
                        </div>
                        <Badge variant="outline" className={`${getStatusColor(rfa.status)} text-xs`}>
                          {getStatusIcon(rfa.status)}
                          <span className="ml-1 capitalize">{rfa.status}</span>
                        </Badge>
                      </div>
                      
                      <div className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
                        <p><strong>Created:</strong> {new Date(rfa.createdAt).toLocaleDateString()}</p>
                        {rfa.submissionDate && (
                          <p><strong>Submitted:</strong> {new Date(rfa.submissionDate).toLocaleDateString()}</p>
                        )}
                        {rfa.authorizationNumber && (
                          <p><strong>Auth #:</strong> {rfa.authorizationNumber}</p>
                        )}
                      </div>
                      
                      <div className="flex space-x-2 mt-2">
                        <Button size="sm" variant="outline" className="text-xs">
                          <Eye className="h-3 w-3 mr-1" />
                          View Details
                        </Button>
                        {rfa.status === 'denied' && (
                          <Button size="sm" variant="outline" className="text-xs text-red-600">
                            <FileText className="h-3 w-3 mr-1" />
                            Generate Appeal
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-purple-300 mx-auto mb-4" />
                  <p className="text-purple-600 dark:text-purple-400">
                    No RFAs found for this patient.
                  </p>
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="history" className="mt-4">
            <div className="text-center py-8">
              <Download className="h-12 w-12 text-purple-300 mx-auto mb-4" />
              <p className="text-purple-600 dark:text-purple-400 mb-4">
                RFA history and document management
              </p>
              <div className="space-y-2">
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-2" />
                  Export All RFAs
                </Button>
                <Button variant="outline" size="sm">
                  <FileText className="h-4 w-4 mr-2" />
                  RFA Templates
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="literature" className="mt-4">
            <ScholarSearchPanel
              diagnosis={currentRFA?.medicalNecessity?.diagnosis || currentSession?.chiefComplaint || ""}
              treatment={currentSession?.procedure || ""}
              bodyPart={currentPatient?.primaryAnatomicalCategory || ""}
              onInsertCitation={(text) => {
                navigator.clipboard.writeText(text);
                toast({
                  title: "Citation Copied",
                  description: "Citation copied to clipboard. Paste it into your note or RFA.",
                });
              }}
              onInsertSupport={(text) => {
                navigator.clipboard.writeText(text);
                toast({
                  title: "Support Statement Copied",
                  description: "Full literature support statement copied. Ready to paste into RFA or clinical note.",
                });
              }}
            />
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}