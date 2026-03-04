import { useState, useRef, useCallback, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import Sidebar from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Phone, User, Calendar, FileText, Link2, Trash2, Eye, Clock, CheckCircle, AlertCircle, ArrowLeft, Stethoscope, Loader2, Mic, MicOff, PhoneCall, PhoneOff } from "lucide-react";
import { format } from "date-fns";

interface PatientHistoryIntake {
  id: string;
  userId: string;
  patientId: string | null;
  patientPhone: string;
  patientName: string | null;
  rawDocBody: string;
  chiefComplaint: string | null;
  historyOfInjury: string | null;
  subsequentTreatment: string | null;
  currentSubjectiveComplaint: string | null;
  pastMedicalHistory: string | null;
  pastSurgicalHistory: string | null;
  medications: string | null;
  allergies: string | null;
  socialHistory: any;
  reviewOfSystems: any;
  status: string;
  createdAt: string;
  updatedAt: string;
  linkedAt: string | null;
}

interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export default function PatientIntakesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [selectedIntake, setSelectedIntake] = useState<PatientHistoryIntake | null>(null);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string>("");
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [historyAgentStatus, setHistoryAgentStatus] = useState<'idle' | 'connecting' | 'connected' | 'disconnected'>('idle');
  const [historyIsMuted, setHistoryIsMuted] = useState(false);
  const [historyMessages, setHistoryMessages] = useState<Array<{ role: string; text: string }>>([]);
  const historyConversationRef = useRef<any>(null);
  const historyMessagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    historyMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [historyMessages]);

  const startHistoryInterview = useCallback(async () => {
    try {
      setHistoryAgentStatus('connecting');
      setHistoryMessages([]);

      const { Conversation } = await import('@elevenlabs/client');

      const token = localStorage.getItem('auth_token');
      const response = await fetch('/api/history-agent/signed-url', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });

      if (!response.ok) {
        throw new Error('Failed to get signed URL');
      }

      const { signedUrl } = await response.json();

      const conversation = await Conversation.startSession({
        signedUrl,
        onConnect: () => {
          setHistoryAgentStatus('connected');
        },
        onDisconnect: () => {
          setHistoryAgentStatus('disconnected');
          historyConversationRef.current = null;
        },
        onMessage: (message: any) => {
          if (message.message) {
            setHistoryMessages(prev => [...prev, {
              role: message.source === 'user' ? 'patient' : 'agent',
              text: message.message
            }]);
          }
        },
        onError: (error: any) => {
          console.error('History agent error:', error);
          toast({
            title: "Connection Error",
            description: "Lost connection to the history agent.",
            variant: "destructive"
          });
        },
      });

      historyConversationRef.current = conversation;
    } catch (error: any) {
      console.error('Failed to start history interview:', error);
      setHistoryAgentStatus('idle');
      toast({
        title: "Failed to Connect",
        description: error.message || "Could not connect to the history-taking agent.",
        variant: "destructive"
      });
    }
  }, [toast]);

  const endHistoryInterview = useCallback(async () => {
    try {
      if (historyConversationRef.current) {
        await historyConversationRef.current.endSession();
        historyConversationRef.current = null;
      }
    } catch (e) {
      console.error('Error ending history session:', e);
    }
    setHistoryAgentStatus('disconnected');
    queryClient.invalidateQueries({ queryKey: ["/api/patient-history-intakes"] });
    queryClient.invalidateQueries({ queryKey: ["/api/patient-history-intakes/pending"] });
  }, [queryClient]);

  const toggleHistoryMute = useCallback(() => {
    if (historyConversationRef.current) {
      const newMuted = !historyIsMuted;
      setHistoryIsMuted(newMuted);
      historyConversationRef.current.setVolume({ volume: newMuted ? 0 : 1 });
    }
  }, [historyIsMuted]);

  const { data: intakes = [], isLoading } = useQuery<PatientHistoryIntake[]>({
    queryKey: ["/api/patient-history-intakes"],
    enabled: !!user
  });

  const { data: pendingIntakes = [] } = useQuery<PatientHistoryIntake[]>({
    queryKey: ["/api/patient-history-intakes/pending"],
    enabled: !!user
  });

  const { data: patients = [] } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
    enabled: !!user
  });

  const linkMutation = useMutation({
    mutationFn: async ({ intakeId, patientId }: { intakeId: string; patientId: string }) => {
      const response = await apiRequest("PATCH", `/api/patient-history-intakes/${intakeId}`, {
        patientId,
        status: "linked"
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patient-history-intakes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-history-intakes/pending"] });
      toast({
        title: "Patient Linked",
        description: "The intake has been linked to the patient record."
      });
      setLinkDialogOpen(false);
      setSelectedPatientId("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to link patient",
        variant: "destructive"
      });
    }
  });

  const generateConsultationMutation = useMutation({
    mutationFn: async (intakeId: string) => {
      const response = await apiRequest("POST", `/api/patient-history-intakes/${intakeId}/generate-consultation`, {});
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/patient-history-intakes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-history-intakes/pending"] });
      toast({
        title: "Consultation Note Created",
        description: "An initial consultation SOAP note has been generated from the intake data. You can find it in the patient's notes."
      });
      if (data?.soapNote?.patientId) {
        setLocation(`/patient-summary/${data.soapNote.patientId}`);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate consultation note. Make sure the intake is linked to a patient first.",
        variant: "destructive"
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (intakeId: string) => {
      const response = await apiRequest("DELETE", `/api/patient-history-intakes/${intakeId}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patient-history-intakes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-history-intakes/pending"] });
      toast({
        title: "Intake Deleted",
        description: "The patient history intake has been removed."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete intake",
        variant: "destructive"
      });
    }
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200"><Clock className="h-3 w-3 mr-1" />Pending</Badge>;
      case "linked":
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200"><CheckCircle className="h-3 w-3 mr-1" />Linked</Badge>;
      case "reviewed":
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200"><Eye className="h-3 w-3 mr-1" />Reviewed</Badge>;
      case "used":
        return <Badge variant="outline" className="bg-violet-50 text-violet-700 border-violet-200"><Stethoscope className="h-3 w-3 mr-1" />Used</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return format(new Date(dateStr), "MMM d, yyyy 'at' h:mm a");
    } catch {
      return dateStr;
    }
  };

  const IntakeCard = ({ intake }: { intake: PatientHistoryIntake }) => {
    const linkedPatient = patients.find(p => p.id === intake.patientId);
    
    return (
      <Card className="hover:shadow-md transition-shadow">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="space-y-1">
              <CardTitle className="text-lg flex items-center gap-2">
                <User className="h-4 w-4 text-indigo-600" />
                {intake.patientName || "Unknown Patient"}
              </CardTitle>
              <CardDescription className="flex items-center gap-2">
                <Phone className="h-3 w-3" />
                {intake.patientPhone}
              </CardDescription>
            </div>
            {getStatusBadge(intake.status)}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {intake.chiefComplaint && (
            <div className="text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">Chief Complaint: </span>
              <span className="text-slate-600 dark:text-slate-400">{intake.chiefComplaint.substring(0, 100)}{intake.chiefComplaint.length > 100 ? "..." : ""}</span>
            </div>
          )}
          
          {linkedPatient && (
            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
              <Link2 className="h-3 w-3" />
              Linked to: {linkedPatient.firstName} {linkedPatient.lastName}
            </div>
          )}
          
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Calendar className="h-3 w-3" />
            {formatDate(intake.createdAt)}
          </div>
          
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedIntake(intake);
                setViewDialogOpen(true);
              }}
            >
              <Eye className="h-4 w-4 mr-1" />
              View Details
            </Button>
            
            {!intake.patientId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedIntake(intake);
                  setLinkDialogOpen(true);
                }}
              >
                <Link2 className="h-4 w-4 mr-1" />
                Link Patient
              </Button>
            )}
            
            {intake.patientId && intake.status !== 'used' && (
              <Button
                variant="default"
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700"
                disabled={generateConsultationMutation.isPending}
                onClick={() => generateConsultationMutation.mutate(intake.id)}
              >
                {generateConsultationMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <Stethoscope className="h-4 w-4 mr-1" />
                )}
                Use for Consultation
              </Button>
            )}
            
            {intake.status === 'used' && (
              <Badge variant="outline" className="bg-violet-50 text-violet-700 border-violet-200">
                <Stethoscope className="h-3 w-3 mr-1" />
                Used in Note
              </Badge>
            )}
            
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={() => {
                if (confirm("Are you sure you want to delete this intake?")) {
                  deleteMutation.mutate(intake.id);
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-sm border-b border-slate-200/50 dark:border-slate-700/50 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLocation("/dashboard")}
                className="hover:bg-indigo-100 dark:hover:bg-slate-800"
                data-testid="button-back"
              >
                <ArrowLeft className="h-5 w-5 text-indigo-600" />
              </Button>
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Patient History Intakes</h2>
                <p className="text-slate-600 dark:text-slate-400">Review and manage patient history data from voice agent calls</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {pendingIntakes.length > 0 && (
                <Badge variant="default" className="bg-indigo-600">
                  <AlertCircle className="h-3 w-3 mr-1" />
                  {pendingIntakes.length} pending review
                </Badge>
              )}
              <Button
                onClick={() => {
                  setHistoryDialogOpen(true);
                  setHistoryAgentStatus('idle');
                  setHistoryMessages([]);
                }}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                <PhoneCall className="h-4 w-4 mr-2" />
                Start History Interview
              </Button>
            </div>
          </div>
        </header>

        <div className="flex-1 p-6 overflow-auto">
          <Tabs defaultValue="all" className="space-y-4">
            <TabsList>
              <TabsTrigger value="all">All Intakes ({intakes.length})</TabsTrigger>
              <TabsTrigger value="pending">
                Pending ({pendingIntakes.length})
              </TabsTrigger>
              <TabsTrigger value="linked">
                Linked ({intakes.filter(i => i.patientId).length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="all" className="space-y-4">
              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : intakes.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <FileText className="h-12 w-12 mx-auto text-slate-400 mb-4" />
                    <h3 className="text-lg font-medium text-slate-700 dark:text-slate-300">No Patient Intakes Yet</h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">
                      When your voice agent collects patient history, it will appear here.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {intakes.map(intake => (
                    <IntakeCard key={intake.id} intake={intake} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="pending" className="space-y-4">
              {pendingIntakes.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <CheckCircle className="h-12 w-12 mx-auto text-green-400 mb-4" />
                    <h3 className="text-lg font-medium text-slate-700 dark:text-slate-300">All Caught Up!</h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">
                      No pending intakes to review.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {pendingIntakes.map(intake => (
                    <IntakeCard key={intake.id} intake={intake} />
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="linked" className="space-y-4">
              {intakes.filter(i => i.patientId).length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <Link2 className="h-12 w-12 mx-auto text-slate-400 mb-4" />
                    <h3 className="text-lg font-medium text-slate-700 dark:text-slate-300">No Linked Intakes</h3>
                    <p className="text-slate-500 dark:text-slate-400 mt-1">
                      Link intakes to patient records to see them here.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {intakes.filter(i => i.patientId).map(intake => (
                    <IntakeCard key={intake.id} intake={intake} />
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>

      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-600" />
              Patient History Details
            </DialogTitle>
            <DialogDescription>
              {selectedIntake?.patientName || "Unknown Patient"} - {selectedIntake?.patientPhone}
            </DialogDescription>
          </DialogHeader>
          
          {selectedIntake && (
            <div className="space-y-4">
              {selectedIntake.chiefComplaint && (
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300">Chief Complaint</h4>
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{selectedIntake.chiefComplaint}</p>
                </div>
              )}
              
              {selectedIntake.historyOfInjury && (
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300">History of Injury</h4>
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{selectedIntake.historyOfInjury}</p>
                </div>
              )}
              
              {selectedIntake.subsequentTreatment && (
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300">Subsequent Treatment</h4>
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{selectedIntake.subsequentTreatment}</p>
                </div>
              )}
              
              {selectedIntake.currentSubjectiveComplaint && (
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300">Current Subjective Complaint</h4>
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{selectedIntake.currentSubjectiveComplaint}</p>
                </div>
              )}
              
              {selectedIntake.pastMedicalHistory && (
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300">Past Medical History</h4>
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{selectedIntake.pastMedicalHistory}</p>
                </div>
              )}
              
              {selectedIntake.pastSurgicalHistory && (
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300">Past Surgical History</h4>
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{selectedIntake.pastSurgicalHistory}</p>
                </div>
              )}
              
              {selectedIntake.medications && (
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300">Medications</h4>
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{selectedIntake.medications}</p>
                </div>
              )}
              
              {selectedIntake.allergies && (
                <div>
                  <h4 className="font-semibold text-slate-700 dark:text-slate-300">Allergies</h4>
                  <p className="text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{selectedIntake.allergies}</p>
                </div>
              )}
              
              <div className="pt-4 border-t">
                <h4 className="font-semibold text-slate-700 dark:text-slate-300 mb-2">Raw Transcript</h4>
                <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg text-sm whitespace-pre-wrap max-h-48 overflow-y-auto">
                  {selectedIntake.rawDocBody}
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
              Close
            </Button>
            {selectedIntake && !selectedIntake.patientId && (
              <Button onClick={() => {
                setViewDialogOpen(false);
                setLinkDialogOpen(true);
              }}>
                <Link2 className="h-4 w-4 mr-1" />
                Link to Patient
              </Button>
            )}
            {selectedIntake && selectedIntake.patientId && selectedIntake.status !== 'used' && (
              <Button
                className="bg-indigo-600 hover:bg-indigo-700"
                disabled={generateConsultationMutation.isPending}
                onClick={() => {
                  generateConsultationMutation.mutate(selectedIntake.id);
                  setViewDialogOpen(false);
                }}
              >
                {generateConsultationMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <Stethoscope className="h-4 w-4 mr-1" />
                )}
                Use for Consultation
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link to Patient</DialogTitle>
            <DialogDescription>
              Select the patient to link this intake to: {selectedIntake?.patientName || selectedIntake?.patientPhone}
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Select value={selectedPatientId} onValueChange={setSelectedPatientId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a patient..." />
              </SelectTrigger>
              <SelectContent>
                {patients.map(patient => (
                  <SelectItem key={patient.id} value={patient.id}>
                    {patient.firstName} {patient.lastName}
                    {patient.phone && ` (${patient.phone})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!selectedPatientId || linkMutation.isPending}
              onClick={() => {
                if (selectedIntake && selectedPatientId) {
                  linkMutation.mutate({
                    intakeId: selectedIntake.id,
                    patientId: selectedPatientId
                  });
                }
              }}
            >
              {linkMutation.isPending ? "Linking..." : "Link Patient"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={historyDialogOpen} onOpenChange={(open) => {
        if (!open) {
          if (historyAgentStatus === 'connected' || historyAgentStatus === 'connecting') {
            endHistoryInterview();
          }
          setHistoryAgentStatus('idle');
          setHistoryMessages([]);
        }
        setHistoryDialogOpen(open);
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Stethoscope className="h-5 w-5 text-emerald-600" />
              Patient History Interview
            </DialogTitle>
            <DialogDescription>
              AI-powered patient history collection. The agent will interview the patient and save structured history data.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex items-center justify-center gap-4">
              {historyAgentStatus === 'idle' && (
                <Button
                  onClick={startHistoryInterview}
                  className="bg-emerald-600 hover:bg-emerald-700"
                  size="lg"
                >
                  <PhoneCall className="h-5 w-5 mr-2" />
                  Start Interview
                </Button>
              )}

              {historyAgentStatus === 'connecting' && (
                <div className="flex items-center gap-2 text-slate-600">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Connecting to agent...
                </div>
              )}

              {historyAgentStatus === 'connected' && (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-sm font-medium text-emerald-600">Interview Active</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={toggleHistoryMute}
                  >
                    {historyIsMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={endHistoryInterview}
                  >
                    <PhoneOff className="h-4 w-4 mr-1" />
                    End
                  </Button>
                </div>
              )}

              {historyAgentStatus === 'disconnected' && (
                <div className="flex flex-col items-center gap-2">
                  <div className="flex items-center gap-2 text-slate-600">
                    <CheckCircle className="h-5 w-5 text-emerald-500" />
                    Interview Complete
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setHistoryDialogOpen(false);
                      setHistoryAgentStatus('idle');
                    }}
                  >
                    Close
                  </Button>
                </div>
              )}
            </div>

            {historyMessages.length > 0 && (
              <div className="border rounded-lg p-3 max-h-[300px] overflow-y-auto bg-slate-50 dark:bg-slate-800 space-y-2">
                {historyMessages.map((msg, i) => (
                  <div key={i} className={`text-sm ${msg.role === 'agent' ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}`}>
                    <span className="font-semibold">{msg.role === 'agent' ? 'Agent: ' : 'Patient: '}</span>
                    {msg.text}
                  </div>
                ))}
                <div ref={historyMessagesEndRef} />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
