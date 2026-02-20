import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { type Patient, type TranscriptionSession } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { FileText, Loader2, Search, TrendingUp, AlertTriangle, CircleCheck } from "lucide-react";
import { useLocation } from "wouter";

interface RecentNotesProps {
  currentPatient: Patient | null;
}

interface SessionWithPatient extends TranscriptionSession {
  patient?: Patient;
}

interface SOAPNote {
  id?: string;
  chiefComplaint?: string;
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  icdCodes?: string[];
  cptCodes?: string[];
  content?: string;
  createdAt?: string;
}

export default function RecentNotes({ currentPatient }: RecentNotesProps) {
  const [selectedSession, setSelectedSession] = useState<SessionWithPatient | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [soapNote, setSoapNote] = useState<SOAPNote | null>(null);
  const [loadingNote, setLoadingNote] = useState(false);
  const [noteAnalysis, setNoteAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: recentSessions = [], isLoading } = useQuery<SessionWithPatient[]>({
    queryKey: ["/api/sessions/recent"],
    refetchInterval: 30000
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-600';
      case 'recording':
        return 'bg-red-100 text-red-600';
      case 'paused':
        return 'bg-yellow-100 text-yellow-600';
      case 'draft':
        return 'bg-blue-100 text-blue-600';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  const handleAnalyzeNote = async (noteId: number | string) => {
    setIsAnalyzing(true);
    setNoteAnalysis(null);
    try {
      const response = await apiRequest("POST", `/api/soap-notes/${noteId}/analyze`);
      const data = await response.json();
      setNoteAnalysis(data);
    } catch (error: any) {
      toast({ title: "Analysis Failed", description: error.message || "Could not analyze note.", variant: "destructive" });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSessionClick = async (session: SessionWithPatient) => {
    setSelectedSession(session);
    setSoapNote(null);
    setNoteAnalysis(null);
    setShowDetailModal(true);

    if (session.status === 'completed') {
      setLoadingNote(true);
      try {
        const response = await apiRequest("GET", `/api/soap-notes/session/${session.id}`);
        if (response.ok) {
          const data = await response.json();
          setSoapNote(data);
        }
      } catch (error) {
        console.error("Failed to fetch SOAP note:", error);
      } finally {
        setLoadingNote(false);
      }
    }
  };

  const renderSOAPSection = (title: string, content: string | undefined | null) => {
    if (!content) return null;
    return (
      <div>
        <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-300 mb-1">{title}</h4>
        <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{content}</p>
      </div>
    );
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-900">Recent Notes</h3>
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="p-3 border border-slate-200 rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div className="h-4 bg-slate-200 rounded w-32"></div>
                    <div className="h-3 bg-slate-200 rounded w-16"></div>
                  </div>
                  <div className="h-3 bg-slate-200 rounded mb-2"></div>
                  <div className="h-3 bg-slate-200 rounded w-24"></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="card-hover transition-enhanced relative">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900 gradient-text">Recent Notes</h3>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-blue-600 hover:text-blue-700 animate-button"
            onClick={() => setLocation("/patient-notes")}
            data-testid="view-all-recent-notes"
          >
            View All
          </Button>
        </div>
        
        <ScrollArea className="h-64">
          <div className="space-y-3">
            {recentSessions.length > 0 ? (
              recentSessions.map((session, index) => (
                <div
                  key={session.id}
                  className={`p-3 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group slide-in-up interactive-hover float-animation float-delay-${(index % 3) + 1}`}
                  onClick={() => handleSessionClick(session)}
                  data-testid={`recent-session-${session.id}`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <p className="font-medium text-slate-900 text-sm">
                      {session.patient?.name || 'Unknown Patient'}
                    </p>
                    <span className="text-xs text-slate-500">
                      {formatDistanceToNow(new Date(session.updatedAt), { addSuffix: true })}
                    </span>
                  </div>
                  
                  <p className="text-sm text-slate-600 line-clamp-2 mb-2">
                    {session.procedure} - Session Duration: {Math.floor(session.duration / 60).toString().padStart(2, '0')}:{(session.duration % 60).toString().padStart(2, '0')}
                  </p>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Badge
                        variant="secondary"
                        className={`text-xs ${getStatusColor(session.status)}`}
                      >
                        {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                      </Badge>
                      <span className="text-xs text-slate-500">•</span>
                      <span className="text-xs text-slate-500">{session.procedure}</span>
                    </div>
                    
                    {session.confidence > 0 && (
                      <span className="text-xs text-slate-500">
                        {session.confidence}% confidence
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <FileText className="h-10 w-10 mx-auto text-slate-300 mb-3" />
                <p className="text-slate-500">No recent notes</p>
                <p className="text-sm text-slate-400">Start a transcription session to see notes here</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>

      <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <FileText className="h-5 w-5 text-indigo-600" />
              <span>{selectedSession?.patient?.name || 'Unknown Patient'} - {selectedSession?.procedure}</span>
            </DialogTitle>
          </DialogHeader>
          
          {selectedSession && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-1">
                  <p className="text-slate-500">Patient</p>
                  <p className="font-medium">{selectedSession.patient?.name || 'Unknown Patient'}</p>
                  {selectedSession.patient?.mrn && (
                    <p className="text-slate-500 text-xs">MRN: {selectedSession.patient.mrn}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-slate-500">Session</p>
                  <p className="font-medium">{selectedSession.procedure}</p>
                  <p className="text-slate-500 text-xs">
                    {new Date(selectedSession.updatedAt).toLocaleDateString()} • Duration: {Math.floor(selectedSession.duration / 60)}:{(selectedSession.duration % 60).toString().padStart(2, '0')}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Badge variant="secondary" className={getStatusColor(selectedSession.status)}>
                  {selectedSession.status.charAt(0).toUpperCase() + selectedSession.status.slice(1)}
                </Badge>
              </div>

              <Separator />

              {selectedSession.status === 'completed' && (
                <>
                  {loadingNote ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-6 w-6 animate-spin text-indigo-500 mr-2" />
                      <span className="text-slate-500">Loading note...</span>
                    </div>
                  ) : soapNote ? (
                    <div className="space-y-4">
                      <h3 className="font-semibold text-base text-slate-900 dark:text-slate-100">SOAP Note</h3>
                      
                      {soapNote.chiefComplaint && renderSOAPSection("Chief Complaint", soapNote.chiefComplaint)}
                      {renderSOAPSection("Subjective", soapNote.subjective)}
                      {renderSOAPSection("Objective", soapNote.objective)}
                      {renderSOAPSection("Assessment", soapNote.assessment)}
                      {renderSOAPSection("Plan", soapNote.plan)}

                      {!soapNote.subjective && !soapNote.objective && !soapNote.assessment && !soapNote.plan && soapNote.content && (
                        <div>
                          <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-300 mb-1">Note Content</h4>
                          <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{soapNote.content}</p>
                        </div>
                      )}

                      {((soapNote.icdCodes && soapNote.icdCodes.length > 0) || (soapNote.cptCodes && soapNote.cptCodes.length > 0)) && (
                        <div className="flex flex-wrap gap-2 pt-2">
                          {soapNote.icdCodes?.map((code, i) => (
                            <Badge key={`icd-${i}`} variant="outline" className="text-xs border-blue-300 text-blue-700">ICD: {code}</Badge>
                          ))}
                          {soapNote.cptCodes?.map((code, i) => (
                            <Badge key={`cpt-${i}`} variant="outline" className="text-xs border-green-300 text-green-700">CPT: {code}</Badge>
                          ))}
                        </div>
                      )}

                      {/* Analyze Note Button */}
                      <div className="flex justify-center pt-3">
                        <Button
                          onClick={() => soapNote.id && handleAnalyzeNote(soapNote.id)}
                          disabled={isAnalyzing || !soapNote.id}
                          className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white px-6"
                        >
                          {isAnalyzing ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          ) : (
                            <Search className="h-4 w-4 mr-2" />
                          )}
                          {isAnalyzing ? "Analyzing..." : "Analyze Note"}
                        </Button>
                      </div>

                      {/* Analysis Results */}
                      {noteAnalysis && (
                        <div className="space-y-3 pt-2">
                          <Separator />
                          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <Search className="h-4 w-4 text-amber-500" />
                            Clinic Note Analysis
                          </h3>

                          <div className="flex items-center gap-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
                            <div className={`text-2xl font-bold ${noteAnalysis.completenessScore >= 80 ? 'text-green-600' : noteAnalysis.completenessScore >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                              {noteAnalysis.completenessScore}%
                            </div>
                            <div>
                              <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">Documentation Completeness</p>
                              {noteAnalysis.mdmLevel && <p className="text-xs text-slate-500">MDM: {noteAnalysis.mdmLevel}</p>}
                              {noteAnalysis.suggestedEMLevel && <p className="text-xs text-slate-500">E/M: {typeof noteAnalysis.suggestedEMLevel === 'string' ? noteAnalysis.suggestedEMLevel : noteAnalysis.suggestedEMLevel.code || noteAnalysis.suggestedEMLevel}</p>}
                            </div>
                          </div>

                          {noteAnalysis.strengths?.length > 0 && (
                            <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20">
                              <h4 className="font-semibold text-sm text-green-700 dark:text-green-300 flex items-center gap-1 mb-1">
                                <CircleCheck className="h-3 w-3" /> Strengths
                              </h4>
                              <ul className="space-y-0.5">
                                {noteAnalysis.strengths.map((s: string, i: number) => (
                                  <li key={i} className="text-xs text-green-800 dark:text-green-200">• {s}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {noteAnalysis.missingSections?.length > 0 && (
                            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20">
                              <h4 className="font-semibold text-sm text-red-700 dark:text-red-300 flex items-center gap-1 mb-1">
                                <AlertTriangle className="h-3 w-3" /> Missing Areas
                              </h4>
                              <div className="space-y-1">
                                {noteAnalysis.missingSections.map((m: any, i: number) => (
                                  <div key={i} className="text-xs">
                                    <span className="font-medium text-red-800 dark:text-red-200">{m.section}:</span>
                                    <span className="text-red-700 dark:text-red-300 ml-1">{m.description}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {noteAnalysis.billingRecommendations?.length > 0 && (
                            <div className="p-3 rounded-lg bg-indigo-50 dark:bg-indigo-900/20">
                              <h4 className="font-semibold text-sm text-indigo-700 dark:text-indigo-300 flex items-center gap-1 mb-1">
                                <TrendingUp className="h-3 w-3" /> Billing Optimization
                              </h4>
                              <div className="space-y-2">
                                {noteAnalysis.billingRecommendations.map((r: any, i: number) => (
                                  <div key={i} className="text-xs border-l-2 border-indigo-400 pl-2">
                                    <div className="font-medium text-indigo-800 dark:text-indigo-200">
                                      {r.currentCode ? `${r.currentCode} → ` : ''}{r.recommendedCode}
                                    </div>
                                    <p className="text-indigo-700 dark:text-indigo-300">{r.rationale}</p>
                                    {r.documentationNeeded && (
                                      <p className="text-indigo-500 dark:text-indigo-400 italic mt-0.5">Needed: {r.documentationNeeded}</p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {noteAnalysis.additionalDiagnoses?.length > 0 && (
                            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                              <h4 className="font-semibold text-sm text-blue-700 dark:text-blue-300 mb-1">Additional ICD Codes</h4>
                              <div className="space-y-1">
                                {noteAnalysis.additionalDiagnoses.map((d: any, i: number) => (
                                  <div key={i} className="text-xs">
                                    <Badge variant="outline" className="text-[10px] border-blue-300 text-blue-700 mr-1">{d.code}</Badge>
                                    <span className="text-blue-800 dark:text-blue-200">{d.description}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {noteAnalysis.documentationTips?.length > 0 && (
                            <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20">
                              <h4 className="font-semibold text-sm text-amber-700 dark:text-amber-300 mb-1">Documentation Tips</h4>
                              <ul className="space-y-0.5">
                                {noteAnalysis.documentationTips.map((tip: string, i: number) => (
                                  <li key={i} className="text-xs text-amber-800 dark:text-amber-200">• {tip}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-6 text-slate-500">
                      <p>No saved note found for this session.</p>
                    </div>
                  )}
                </>
              )}

              {selectedSession.status !== 'completed' && (
                <div className="text-center py-6 text-slate-500">
                  <p>This session is still in progress. Complete the recording and generate a note first.</p>
                </div>
              )}

              <div className="flex justify-end pt-4 border-t">
                <Button variant="outline" onClick={() => setShowDetailModal(false)}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
