import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { formatDistanceToNow, format } from "date-fns";
import { CalendarDays, FileText, Stethoscope, AlertTriangle, TrendingUp, Clock } from "lucide-react";
import type { Patient, TranscriptionSession, SoapNote } from "@shared/schema";

interface PatientHistorySummaryProps {
  patient: Patient;
  trigger?: React.ReactNode;
}

interface SessionWithContent extends TranscriptionSession {
  soapNote?: SoapNote;
  transcription?: any;
}

interface PatientSummary {
  totalVisits: number;
  lastVisitDate: string;
  commonComplaints: string[];
  proceduresPerformed: string[];
  currentConditions: string[];
  visitTimeline: SessionWithContent[];
  riskFactors: string[];
  treatmentOutcomes: string[];
}

export default function PatientHistorySummary({ patient, trigger }: PatientHistorySummaryProps) {
  const [selectedVisit, setSelectedVisit] = useState<SessionWithContent | null>(null);

  // Fetch all sessions for this patient
  const { data: patientSessions = [], isLoading } = useQuery<SessionWithContent[]>({
    queryKey: ["/api/sessions/patient", patient.id],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/sessions?patientId=${patient.id}&limit=50`);
      const sessions = await response.json();
      
      // Fetch SOAP notes and transcriptions for each session
      const sessionsWithContent = await Promise.all(
        sessions.map(async (session: TranscriptionSession) => {
          try {
            let soapNote = null;
            let transcription = null;
            
            try {
              const soapResponse = await apiRequest("GET", `/api/soap-notes/session/${session.id}`);
              if (soapResponse.ok) {
                soapNote = await soapResponse.json();
              }
            } catch (error) {
              // SOAP note doesn't exist
            }
            
            try {
              const transcriptionResponse = await apiRequest("GET", `/api/transcriptions/session/${session.id}`);
              if (transcriptionResponse.ok) {
                transcription = await transcriptionResponse.json();
              }
            } catch (error) {
              // Transcription doesn't exist
            }
            
            return {
              ...session,
              soapNote,
              transcription
            };
          } catch (error) {
            return session;
          }
        })
      );
      
      return sessionsWithContent.sort((a, b) => {
        const aTime = typeof a.createdAt === 'string' ? new Date(a.createdAt) : a.createdAt;
        const bTime = typeof b.createdAt === 'string' ? new Date(b.createdAt) : b.createdAt;
        return bTime.getTime() - aTime.getTime();
      });
    }
  });

  // Generate patient summary from sessions
  const generatePatientSummary = (sessions: SessionWithContent[]): PatientSummary => {
    const complaints = new Set<string>();
    const procedures = new Set<string>();
    const conditions = new Set<string>();
    const riskFactors = new Set<string>();
    const outcomes = new Set<string>();

    sessions.forEach(session => {
      // Extract data from SOAP notes
      if (session.soapNote) {
        // Extract chief complaints
        const subjective = session.soapNote.subjective || "";
        const chiefComplaint = session.soapNote.chiefComplaint || "";
        if (chiefComplaint) complaints.add(chiefComplaint);
        
        // Extract conditions from assessment
        const assessment = session.soapNote.assessment || "";
        if (assessment) {
          const conditionMatches = assessment.match(/(?:diagnosis|condition|findings?):?\s*([^.]+)/gi);
          conditionMatches?.forEach(match => {
            const condition = match.replace(/(?:diagnosis|condition|findings?):?\s*/i, "").trim();
            if (condition && condition.length > 3) conditions.add(condition);
          });
        }
      }

      // Extract data from transcriptions
      if (session.transcription?.content) {
        const content = session.transcription.content;
        
        // Extract chief complaints
        const ccMatch = content.match(/Chief Complaint:?\s*([^.]+)/i);
        if (ccMatch) complaints.add(ccMatch[1].trim());
        
        // Extract procedures mentioned
        const procedureKeywords = [
          "injection", "arthroscopy", "surgery", "physical therapy", "MRI", "X-ray", 
          "ultrasound", "cortisone", "steroid", "manipulation", "examination"
        ];
        
        procedureKeywords.forEach(keyword => {
          const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
          if (regex.test(content)) {
            procedures.add(keyword.charAt(0).toUpperCase() + keyword.slice(1));
          }
        });

        // Extract risk factors
        const riskKeywords = [
          "diabetes", "smoking", "obesity", "hypertension", "previous surgery", 
          "chronic pain", "family history", "allergies"
        ];
        
        riskKeywords.forEach(risk => {
          const regex = new RegExp(`\\b${risk}\\b`, 'gi');
          if (regex.test(content)) {
            riskFactors.add(risk.charAt(0).toUpperCase() + risk.slice(1));
          }
        });
      }

      // Extract procedure from session data
      if (session.procedure && session.procedure !== "General Orthopedic") {
        procedures.add(session.procedure);
      }
    });

    return {
      totalVisits: sessions.length,
      lastVisitDate: sessions[0]?.createdAt ? (typeof sessions[0].createdAt === 'string' ? sessions[0].createdAt : sessions[0].createdAt.toISOString()) : "",
      commonComplaints: Array.from(complaints).slice(0, 5),
      proceduresPerformed: Array.from(procedures).slice(0, 8),
      currentConditions: Array.from(conditions).slice(0, 5),
      visitTimeline: sessions.slice(0, 10),
      riskFactors: Array.from(riskFactors).slice(0, 6),
      treatmentOutcomes: Array.from(outcomes)
    };
  };

  const patientSummary = generatePatientSummary(patientSessions);

  const getVisitTypeColor = (session: SessionWithContent) => {
    const content = session.transcription?.content?.toLowerCase() || "";
    const procedure = session.procedure?.toLowerCase() || "";
    
    if (content.includes("follow") || content.includes("post") || procedure.includes("follow")) {
      return "bg-blue-100 text-blue-700";
    } else if (content.includes("initial") || content.includes("new") || procedure.includes("initial")) {
      return "bg-green-100 text-green-700";
    } else if (content.includes("emergency") || content.includes("urgent")) {
      return "bg-red-100 text-red-700";
    } else {
      return "bg-gray-100 text-gray-700";
    }
  };

  const getVisitTypeIcon = (session: SessionWithContent) => {
    const content = session.transcription?.content?.toLowerCase() || "";
    
    if (content.includes("follow") || content.includes("post")) {
      return <TrendingUp className="w-3 h-3" />;
    } else if (content.includes("initial") || content.includes("new")) {
      return <FileText className="w-3 h-3" />;
    } else if (content.includes("emergency") || content.includes("urgent")) {
      return <AlertTriangle className="w-3 h-3" />;
    } else {
      return <Stethoscope className="w-3 h-3" />;
    }
  };

  const extractKeyFindings = (content: string) => {
    if (!content) return [];
    
    const findings: string[] = [];
    const lines = content.split('\n');
    
    // Look for assessment/diagnosis section
    let inAssessment = false;
    for (const line of lines) {
      if (line.toLowerCase().includes('assessment') || line.toLowerCase().includes('plan')) {
        inAssessment = true;
        continue;
      }
      
      if (inAssessment && line.trim() && !line.startsWith('#')) {
        findings.push(line.trim());
        if (findings.length >= 3) break;
      }
    }
    
    return findings.slice(0, 3);
  };

  if (isLoading) {
    return (
      <Dialog>
        <DialogTrigger asChild>
          {trigger || <Button variant="outline" size="sm">View History</Button>}
        </DialogTrigger>
        <DialogContent className="max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Loading Patient History...</DialogTitle>
          </DialogHeader>
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-gray-200 rounded w-3/4"></div>
            <div className="h-4 bg-gray-200 rounded w-1/2"></div>
            <div className="h-4 bg-gray-200 rounded w-2/3"></div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            View History ({patientSummary.totalVisits})
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-6xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-blue-600 font-semibold">
                  {patient.name?.[0]}{patient.name?.split(' ')[1]?.[0] || ''}
                </span>
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {patient.name}
                </h2>
                <p className="text-sm text-slate-600">Patient History Summary</p>
              </div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant="secondary" className="flex items-center gap-1">
                <CalendarDays className="w-3 h-3" />
                {patientSummary.totalVisits} Visits
              </Badge>
              {patientSummary.lastVisitDate && (
                <Badge variant="outline">
                  Last: {formatDistanceToNow(new Date(patientSummary.lastVisitDate))} ago
                </Badge>
              )}
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[70vh]">
          {/* Summary Cards */}
          <div className="lg:col-span-1 space-y-4">
            {/* Chief Complaints */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-500" />
                  Common Complaints
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {patientSummary.commonComplaints.length > 0 ? (
                  patientSummary.commonComplaints.map((complaint, index) => (
                    <Badge key={index} variant="outline" className="text-xs">
                      {complaint}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-gray-500">No complaints recorded</p>
                )}
              </CardContent>
            </Card>

            {/* Procedures */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-blue-500" />
                  Procedures & Treatments
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {patientSummary.proceduresPerformed.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {patientSummary.proceduresPerformed.map((procedure, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {procedure}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No procedures recorded</p>
                )}
              </CardContent>
            </Card>

            {/* Risk Factors */}
            {patientSummary.riskFactors.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                    Risk Factors
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-1">
                    {patientSummary.riskFactors.map((risk, index) => (
                      <Badge key={index} variant="destructive" className="text-xs">
                        {risk}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Visit Timeline */}
          <div className="lg:col-span-2">
            <Card className="h-full">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Clock className="w-4 h-4 text-green-500" />
                  Visit Timeline
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[50vh] px-4">
                  <div className="space-y-3">
                    {patientSummary.visitTimeline.map((session, index) => {
                      const keyFindings = extractKeyFindings(session.transcription?.content || "");
                      const hasContent = session.soapNote || session.transcription?.content;
                      
                      return (
                        <div
                          key={session.id}
                          className={`p-4 border rounded-lg transition-all cursor-pointer ${
                            selectedVisit?.id === session.id 
                              ? 'border-blue-500 bg-blue-50' 
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                          onClick={() => setSelectedVisit(selectedVisit?.id === session.id ? null : session)}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-3">
                              <Badge className={`${getVisitTypeColor(session)} flex items-center gap-1`}>
                                {getVisitTypeIcon(session)}
                                Visit #{patientSummary.totalVisits - index}
                              </Badge>
                              <span className="text-sm text-gray-600">
                                {format(new Date(session.createdAt), 'MMM dd, yyyy')}
                              </span>
                            </div>
                            {hasContent && (
                              <Badge variant="outline" className="text-xs">
                                {session.soapNote ? 'SOAP Note' : 'Transcript'}
                              </Badge>
                            )}
                          </div>

                          <div className="space-y-1">
                            <p className="font-medium text-sm text-slate-900">
                              {session.procedure || "General Consultation"}
                            </p>
                            
                            {keyFindings.length > 0 && (
                              <div className="space-y-1">
                                {keyFindings.map((finding, idx) => (
                                  <p key={idx} className="text-xs text-gray-600 pl-2 border-l-2 border-gray-200">
                                    {finding.length > 100 ? finding.substring(0, 100) + '...' : finding}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Expanded content */}
                          {selectedVisit?.id === session.id && hasContent && (
                            <div className="mt-4 pt-4 border-t border-gray-200">
                              <ScrollArea className="max-h-60">
                                <div className="prose prose-sm max-w-none">
                                  {session.soapNote ? (
                                    <div className="space-y-2">
                                      {session.soapNote.chiefComplaint && (
                                        <div>
                                          <strong>Chief Complaint:</strong>
                                          <p className="text-sm mt-1">{session.soapNote.chiefComplaint}</p>
                                        </div>
                                      )}
                                      {session.soapNote.assessment && (
                                        <div>
                                          <strong>Assessment:</strong>
                                          <p className="text-sm mt-1">{session.soapNote.assessment}</p>
                                        </div>
                                      )}
                                      {session.soapNote.plan && (
                                        <div>
                                          <strong>Plan:</strong>
                                          <p className="text-sm mt-1">{session.soapNote.plan}</p>
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="text-sm whitespace-pre-wrap">
                                      {session.transcription?.content?.substring(0, 800)}
                                      {session.transcription?.content?.length > 800 && '...'}
                                    </div>
                                  )}
                                </div>
                              </ScrollArea>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}