import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import Sidebar from "@/components/sidebar";
import QuickStats from "@/components/quick-stats";
import RecentNotes from "@/components/recent-notes";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useContinuousSpeech } from "@/hooks/use-continuous-speech";
import { type Patient, type TranscriptionSession, type ProcedureTemplate } from "@shared/schema";
import { usePatient } from "@/contexts/PatientContext";
import { 
  Mic, 
  Square, 
  FileText, 
  UserPlus,
  Clock,
  User,
  Stethoscope,
  Download,
  CheckCircle,
  AlertCircle,
  Users,
  ClipboardList,
  BookOpen,
  Loader2,
  ArrowLeft,
  Search,
  TrendingUp,
  AlertTriangle,
  CircleCheck
} from "lucide-react";

// Visit types with icons and colors
const VISIT_TYPES = [
  { value: "initial", label: "Initial Consultation", icon: UserPlus, color: "bg-blue-500", description: "New patient evaluation" },
  { value: "follow_up", label: "Follow-Up Visit", icon: Clock, color: "bg-green-500", description: "Return visit" },
  { value: "post_surgical", label: "Post-Surgical", icon: Stethoscope, color: "bg-purple-500", description: "Post-op check" },
  { value: "workers_comp", label: "Workers' Comp", icon: AlertCircle, color: "bg-orange-500", description: "Work injury" },
  { value: "personal_injury", label: "Personal Injury", icon: AlertCircle, color: "bg-red-500", description: "Accident related" },
  { value: "second_opinion", label: "Second Opinion", icon: Users, color: "bg-teal-500", description: "Consultation review" }
];

// Common procedures by body region
const PROCEDURES_BY_REGION = {
  knee: ["Knee Arthroscopy", "Total Knee Replacement", "Meniscus Repair", "ACL Reconstruction", "Knee Injection"],
  shoulder: ["Shoulder Arthroscopy", "Rotator Cuff Repair", "Shoulder Replacement", "Labral Repair", "Shoulder Injection"],
  spine: ["Lumbar Fusion", "Cervical Fusion", "Discectomy", "Laminectomy", "Epidural Injection"],
  hip: ["Hip Replacement", "Hip Arthroscopy", "Hip Fracture Repair", "Hip Injection", "Hip Resurfacing"],
  ankle: ["Ankle Arthroscopy", "Ankle Fusion", "Ankle Fracture Repair", "Achilles Repair", "Ankle Injection"],
  hand: ["Carpal Tunnel Release", "Trigger Finger Release", "Hand Fracture Repair", "Tendon Repair", "Joint Injection"],
  general: ["Consultation", "X-ray Review", "MRI Review", "Physical Therapy Evaluation", "General Injection"]
};

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { selectedPatient: globalPatient, setSelectedPatient: setGlobalPatient } = usePatient();
  
  // Patient and session state - initialize with global patient if available
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(globalPatient);
  const [currentSession, setCurrentSession] = useState<TranscriptionSession | null>(null);
  const [selectedVisitType, setSelectedVisitType] = useState("initial");
  const [selectedProcedure, setSelectedProcedure] = useState("Consultation");
  const [selectedRegion, setSelectedRegion] = useState("general");
  
  // Recording and transcription state
  const [transcriptionContent, setTranscriptionContent] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [sessionDuration, setSessionDuration] = useState(0);
  
  // UI state
  const [showNewPatientDialog, setShowNewPatientDialog] = useState(false);
  const [newPatientName, setNewPatientName] = useState("");
  const [newPatientMRN, setNewPatientMRN] = useState("");
  const [newPatientDOB, setNewPatientDOB] = useState("");
  const shouldAutoSaveRef = useRef(false);
  
  // Generated note preview state
  const [showNotePreview, setShowNotePreview] = useState(false);
  const [generatedNote, setGeneratedNote] = useState<{
    id?: string | number;
    soapNoteId?: string | number;
    chiefComplaint?: string;
    subjective?: string;
    objective?: string;
    assessment?: string;
    plan?: string;
    content?: string;
  } | null>(null);
  
  // Note analysis state
  const [noteAnalysis, setNoteAnalysis] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  // Sync local patient state with global context when navigating from patient pages
  useEffect(() => {
    if (globalPatient && !selectedPatient) {
      setSelectedPatient(globalPatient);
    }
  }, [globalPatient]);

  // Fetch patients
  const { data: patientsData } = useQuery({
    queryKey: ["/api/patients"]
  });
  const patients = Array.isArray(patientsData) ? patientsData : [];

  const { data: intakeData } = useQuery<{ hasIntake: boolean; intake?: any }>({
    queryKey: [`/api/patients/${selectedPatient?.id}/latest-intake`],
    enabled: !!selectedPatient?.id,
  });

  // Helper function to format patient name as "Last, First"
  const formatPatientName = (name: string): string => {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return name; // Single name, return as-is
    
    const lastName = parts[parts.length - 1];
    const firstName = parts.slice(0, -1).join(' ');
    return `${lastName}, ${firstName}`;
  };

  // Helper function to get last name for sorting
  const getLastName = (name: string): string => {
    const parts = name.trim().split(/\s+/);
    return parts[parts.length - 1].toLowerCase();
  };

  // Sort patients alphabetically by last name
  const sortedPatients = [...patients].sort((a: Patient, b: Patient) => {
    return getLastName(a.name).localeCompare(getLastName(b.name));
  });

  // Continuous speech recognition
  const {
    isActive: isListening,
    transcript,
    startSession: startListening,
    stopSession: stopListening,
    wordCount: speechWordCount
  } = useContinuousSpeech({
    onTranscriptUpdate: (content: string) => {
      setTranscriptionContent(content);
    }
  });

  // Update word count
  useEffect(() => {
    const words = transcriptionContent.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  }, [transcriptionContent]);

  // Session duration timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRecording) {
      interval = setInterval(() => {
        setSessionDuration(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRecording]);

  // Auto-save when recording stops
  useEffect(() => {
    if (shouldAutoSaveRef.current && !isRecording && !isListening && currentSession) {
      // Add a small delay to ensure final transcript is captured
      const timer = setTimeout(() => {
        shouldAutoSaveRef.current = false;
        
        const finalTranscript = transcript || transcriptionContent;
        console.log('=== FRONTEND AUTO-SAVE TRIGGERED ===');
        console.log('isRecording:', isRecording);
        console.log('isListening:', isListening);
        console.log('transcript from hook:', transcript?.substring(0, 100));
        console.log('transcriptionContent from state:', transcriptionContent?.substring(0, 100));
        console.log('finalTranscript length:', finalTranscript.length);
        console.log('finalTranscript preview:', finalTranscript.substring(0, 200));
        console.log('Session ID:', currentSession.id);
        
        if (finalTranscript.trim().length >= 20) {
          console.log('Sending transcription save request...');
          apiRequest("POST", "/api/transcriptions", {
            sessionId: currentSession.id.toString(),
            content: finalTranscript,
            rawTranscript: finalTranscript,
            medicallyEnhanced: null,
            isFinalized: false
          })
            .then((response) => {
              console.log('Auto-save successful, response:', response.status);
              toast({
                title: "Recording Stopped & Saved",
                description: `Raw notes auto-saved (${finalTranscript.split(' ').length} words). You can now generate a SOAP note or continue editing.`,
              });
              queryClient.invalidateQueries({ queryKey: [`/api/sessions/${currentSession.id}`] });
            })
            .catch((error) => {
              console.error('Auto-save failed:', error);
              toast({
                title: "Recording Stopped",
                description: `Transcription captured (${finalTranscript.split(' ').length} words). Auto-save failed - please save manually.`,
                variant: "destructive"
              });
            });
        } else {
          console.log('Transcript too short for auto-save. Length:', finalTranscript.trim().length);
          toast({
            title: "Recording Stopped",
            description: finalTranscript.trim().length === 0 
              ? "No transcription content captured. Please try recording again."
              : "Recording too short to auto-save. Please add more content.",
          });
        }
      }, 500); // 500ms delay to ensure final transcript is captured
      
      return () => clearTimeout(timer);
    }
  }, [isRecording, isListening, transcript, transcriptionContent, currentSession, toast, queryClient]);

  // Create new patient mutation
  const createPatientMutation = useMutation({
    mutationFn: async () => {
      if (!newPatientName.trim()) {
        throw new Error("Patient name is required");
      }
      if (!newPatientMRN.trim()) {
        throw new Error("MRN is required");
      }
      if (!newPatientDOB) {
        throw new Error("Date of birth is required");
      }
      
      const response = await apiRequest("POST", "/api/patients", {
        name: newPatientName.trim(),
        mrn: newPatientMRN.trim(),
        dateOfBirth: newPatientDOB,
      });
      return response.json();
    },
    onSuccess: (newPatient) => {
      setSelectedPatient(newPatient);
      setShowNewPatientDialog(false);
      setNewPatientName("");
      setNewPatientMRN("");
      setNewPatientDOB("");
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      toast({
        title: "Patient Added",
        description: `${newPatient.name} has been added to your patient list.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add patient.",
        variant: "destructive"
      });
    }
  });

  // Create session mutation
  const createSessionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPatient) {
        throw new Error("Please select a patient first");
      }

      const visitType = VISIT_TYPES.find(v => v.value === selectedVisitType);
      
      const response = await apiRequest("POST", "/api/sessions", {
        patientId: selectedPatient.id,
        procedure: selectedProcedure,
        status: "recording",
        duration: 0,
        wordCount: 0,
        confidence: 0,
        visitType: selectedVisitType,
        visitDescription: visitType?.description || ""
      });
      return response.json();
    },
    onSuccess: (newSession) => {
      setCurrentSession(newSession);
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create session.",
        variant: "destructive"
      });
    }
  });

  // Generate SOAP note mutation
  const generateSOAPMutation = useMutation({
    mutationFn: async () => {
      // Stop recording if active, then generate the note
      if (isRecording) {
        shouldAutoSaveRef.current = false;
        stopListening();
        setIsRecording(false);
      }
      
      if (!currentSession || !transcriptionContent.trim()) {
        throw new Error("No transcription content available");
      }

      const response = await apiRequest("POST", "/api/transcriptions/advanced", {
        rawTranscript: transcriptionContent,
        sessionId: currentSession.id.toString(),
        patientId: selectedPatient?.id || "unknown",
        procedureType: selectedProcedure,
        visitType: selectedVisitType,
        isAmbientMode: false
      });
      return response.json();
    },
    onSuccess: async (data) => {
      // Update session status to completed before clearing local state
      if (currentSession) {
        try {
          await apiRequest("PATCH", `/api/sessions/${currentSession.id}`, {
            status: "completed",
            duration: sessionDuration
          });
        } catch (error) {
          console.error("Failed to update session status:", error);
        }
      }
      
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      
      // Parse SOAP note sections from the response
      const soapNoteContent = data.soapNote || data.content || '';
      const parsedNote: {
        id?: string | number;
        soapNoteId?: string | number;
        chiefComplaint?: string;
        subjective?: string;
        objective?: string;
        assessment?: string;
        plan?: string;
        content?: string;
      } = { content: soapNoteContent };
      
      // Extract sections from SOAP note string (handles both markdown headers and traditional formats)
      if (soapNoteContent) {
        // Extract Chief Complaint (markdown ###### Chief Complaint or traditional Chief Complaint:)
        const ccMatch = soapNoteContent.match(/(?:#{1,6}\s*Chief Complaint|Chief Complaint:|CC:)\s*([\s\S]*?)(?=\n#{1,6}\s|(?:History of Present Illness|HPI|Subjective|Medical History)[:|\n]|$)/i);
        if (ccMatch) parsedNote.chiefComplaint = ccMatch[1].trim();
        
        // Extract History of Present Illness / Subjective (includes everything under Subjective section)
        const subjMatch = soapNoteContent.match(/(?:#{1,6}\s*(?:Subjective|History of Present Illness)|Subjective:|S:|HPI:)\s*([\s\S]*?)(?=\n#{1,6}\s*(?:Objective|Physical Exam)|Objective:|O:|$)/i);
        if (subjMatch) parsedNote.subjective = subjMatch[1].trim();
        
        // Extract Objective
        const objMatch = soapNoteContent.match(/(?:#{1,6}\s*(?:Objective|Physical Exam)|Objective:|O:)\s*([\s\S]*?)(?=\n#{1,6}\s*(?:Assessment|Impression)|Assessment:|A:|$)/i);
        if (objMatch) parsedNote.objective = objMatch[1].trim();
        
        // Extract Assessment
        const assessMatch = soapNoteContent.match(/(?:#{1,6}\s*(?:Assessment|Impression)|Assessment:|A:)\s*([\s\S]*?)(?=\n#{1,6}\s*(?:Plan|Recommendations)|Plan:|P:|$)/i);
        if (assessMatch) parsedNote.assessment = assessMatch[1].trim();
        
        // Extract Plan
        const planMatch = soapNoteContent.match(/(?:#{1,6}\s*(?:Plan|Recommendations)|Plan:|P:)\s*([\s\S]*?)$/i);
        if (planMatch) parsedNote.plan = planMatch[1].trim();
      }
      
      // Store the generated note with ID and show preview modal
      parsedNote.id = currentSession?.id;
      parsedNote.soapNoteId = data.soapNoteId || data.id;
      setGeneratedNote(parsedNote);
      setShowNotePreview(true);
      
      toast({
        title: "SOAP Note Generated",
        description: "Review your note below.",
      });

      window.dispatchEvent(new CustomEvent("soapNoteCreated", {
        detail: { soapNote: { ...parsedNote, id: data.soapNoteId || data.id }, patient: selectedPatient }
      }));
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate SOAP note.",
        variant: "destructive"
      });
    }
  });

  // Start recording session
  const handleStartRecording = async () => {
    try {
      if (!currentSession) {
        await createSessionMutation.mutateAsync();
      }
      
      startListening();
      setIsRecording(true);
      setSessionDuration(0);
      
      toast({
        title: "Recording Started",
        description: `Documentation started for ${selectedPatient?.name}`,
      });
    } catch (error) {
      toast({
        title: "Recording Error",
        description: "Failed to start recording. Please check microphone permissions.",
        variant: "destructive"
      });
    }
  };

  // Stop recording
  const handleStopRecording = async () => {
    // Set flag to trigger auto-save via useEffect
    shouldAutoSaveRef.current = true;
    
    // Stop listening
    stopListening();
    setIsRecording(false);
    
    // Update session status to paused with current duration
    if (currentSession) {
      try {
        await apiRequest("PATCH", `/api/sessions/${currentSession.id}`, {
          status: "paused",
          duration: sessionDuration
        });
        queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      } catch (error) {
        console.error("Failed to update session status:", error);
        toast({
          title: "Recording Stopped",
          description: "Failed to update session status. Please try again.",
          variant: "destructive"
        });
      }
    }
  };

  // Save transcription without ending session
  const saveTranscriptionMutation = useMutation({
    mutationFn: async () => {
      if (!currentSession) {
        throw new Error("Please create a session first");
      }
      
      if (!transcriptionContent.trim() || transcriptionContent.trim().length < 20) {
        throw new Error("Please provide more content before saving");
      }

      console.log('Saving transcription with content length:', transcriptionContent.length);

      const response = await apiRequest("POST", "/api/transcriptions", {
        sessionId: currentSession.id.toString(),
        content: transcriptionContent,
        rawTranscript: transcriptionContent,
        medicallyEnhanced: undefined,
        isFinalized: true
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Transcription Saved",
        description: "Your medical documentation has been saved successfully.",
      });
      // Use specific query invalidation to avoid resetting session state
      queryClient.invalidateQueries({ queryKey: [`/api/sessions/${currentSession?.id}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
    },
    onError: (error: any) => {
      toast({
        title: "Save Failed",
        description: error.message || "Failed to save transcription. Please try again.",
        variant: "destructive"
      });
    }
  });

  const summarizeNotesMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPatient) throw new Error("No patient selected");
      const response = await apiRequest("POST", `/api/patients/${selectedPatient.id}/summarize-notes`);
      return response.json();
    },
    onSuccess: (data: { summary: string; noteCount: number; patientName: string }) => {
      const separator = transcriptionContent.trim() ? '\n\n---\n\n' : '';
      setTranscriptionContent(data.summary + separator + transcriptionContent);
      toast({
        title: "Previous Notes Summarized",
        description: `Summary of ${data.noteCount} previous visit(s) added to your note.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Summarization Failed",
        description: error.message || "Could not summarize previous notes. The patient may not have any prior visits.",
        variant: "destructive"
      });
    }
  });

  // Go back to setup (stop recording and return to patient/visit selection)
  const handleGoBack = () => {
    if (isRecording || isListening) {
      shouldAutoSaveRef.current = false;
      stopListening();
      setIsRecording(false);
    }
    setCurrentSession(null);
    setTranscriptionContent("");
    setSessionDuration(0);
  };

  // Complete session and prepare for next patient
  const handleCompleteSession = () => {
    setCurrentSession(null);
    setSelectedPatient(null);
    setTranscriptionContent("");
    setIsRecording(false);
    setSessionDuration(0);
    setSelectedVisitType("initial");
    setSelectedProcedure("Consultation");
    setSelectedRegion("general");
    
    // Clear localStorage
    localStorage.removeItem('orthomate_currentSession');
    localStorage.removeItem('orthomate_currentPatient');
    localStorage.removeItem('orthomate_transcriptionContent');
    localStorage.removeItem('orthomate_sessionDuration');

    queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
    queryClient.invalidateQueries({ queryKey: ["/api/stats/today"] });
  };

  // Analyze clinic note
  const handleAnalyzeNote = async () => {
    const noteId = generatedNote?.soapNoteId || generatedNote?.id;
    if (!noteId) {
      toast({ title: "No Note ID", description: "Cannot analyze - note ID not found.", variant: "destructive" });
      return;
    }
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

  // Format duration
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header with patient selection */}
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-lg border-b border-slate-200/60 dark:border-slate-700/60 px-8 py-4">
          <div className="max-w-7xl mx-auto">
            {!isRecording ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h1 className="text-3xl font-bold gradient-text">New Clinic Note</h1>
                  <div className="flex items-center space-x-4">
                    <Badge variant="outline" className="text-sm">
                      {Array.isArray(patients) ? patients.length : 0} Patients
                    </Badge>
                  </div>
                </div>

                {/* Patient Selection */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {/* Patient Selector */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center">
                        <User className="h-4 w-4 mr-2" />
                        Select Patient
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Select
                        value={selectedPatient?.id?.toString() || ""}
                        onValueChange={(value) => {
                          const patient = patients.find((p: Patient) => p.id?.toString() === value);
                          setSelectedPatient(patient || null);
                        }}
                      >
                        <SelectTrigger className="w-full" data-testid="patient-dropdown">
                          <SelectValue placeholder="Select a patient..." />
                        </SelectTrigger>
                        <SelectContent>
                          {sortedPatients.map((patient: Patient) => (
                            <SelectItem 
                              key={patient.id} 
                              value={patient.id?.toString() || ""}
                              data-testid={`patient-option-${patient.id}`}
                            >
                              <div className="flex flex-col">
                                <span className="font-medium">{formatPatientName(patient.name)}</span>
                                {patient.mrn && (
                                  <span className="text-xs text-slate-500">MRN: {patient.mrn}</span>
                                )}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      
                      <Separator />
                      
                      <Dialog open={showNewPatientDialog} onOpenChange={setShowNewPatientDialog}>
                        <DialogTrigger asChild>
                          <Button variant="outline" className="w-full" data-testid="add-new-patient-button">
                            <UserPlus className="h-4 w-4 mr-2" />
                            Add New Patient
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Add New Patient</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4">
                            <div>
                              <Label htmlFor="name">Patient Name *</Label>
                              <Input
                                id="name"
                                value={newPatientName}
                                onChange={(e) => setNewPatientName(e.target.value)}
                                placeholder="Enter patient name"
                                data-testid="new-patient-name-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="mrn">Medical Record Number (MRN) *</Label>
                              <Input
                                id="mrn"
                                value={newPatientMRN}
                                onChange={(e) => setNewPatientMRN(e.target.value)}
                                placeholder="Enter MRN"
                                data-testid="new-patient-mrn-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="dob">Date of Birth *</Label>
                              <Input
                                id="dob"
                                type="date"
                                value={newPatientDOB}
                                onChange={(e) => setNewPatientDOB(e.target.value)}
                                data-testid="new-patient-dob-input"
                              />
                            </div>
                            <div className="flex justify-end space-x-2 pt-4">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  setShowNewPatientDialog(false);
                                  setNewPatientName("");
                                  setNewPatientMRN("");
                                  setNewPatientDOB("");
                                }}
                                data-testid="cancel-new-patient-button"
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                onClick={() => createPatientMutation.mutate()}
                                disabled={createPatientMutation.isPending || !newPatientName.trim() || !newPatientMRN.trim() || !newPatientDOB}
                                data-testid="submit-new-patient-button"
                              >
                                {createPatientMutation.isPending ? "Creating..." : "Create Patient"}
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </CardContent>
                  </Card>

                  {/* Visit Type */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center">
                        <Clock className="h-4 w-4 mr-2" />
                        Visit Type
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Select value={selectedVisitType} onValueChange={setSelectedVisitType}>
                        <SelectTrigger data-testid="visit-type-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {VISIT_TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              <div className="flex items-center space-x-2">
                                <div className={`w-3 h-3 rounded-full ${type.color}`}></div>
                                <div>
                                  <div className="font-medium">{type.label}</div>
                                  <div className="text-xs text-slate-500">{type.description}</div>
                                </div>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </CardContent>
                  </Card>

                  {/* Procedure/Region */}
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center">
                        <Stethoscope className="h-4 w-4 mr-2" />
                        Procedure Focus
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Select value={selectedRegion} onValueChange={setSelectedRegion}>
                        <SelectTrigger data-testid="region-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="general">General</SelectItem>
                          <SelectItem value="knee">Knee</SelectItem>
                          <SelectItem value="shoulder">Shoulder</SelectItem>
                          <SelectItem value="spine">Spine</SelectItem>
                          <SelectItem value="hip">Hip</SelectItem>
                          <SelectItem value="ankle">Ankle/Foot</SelectItem>
                          <SelectItem value="hand">Hand/Wrist</SelectItem>
                        </SelectContent>
                      </Select>
                      
                      <Select value={selectedProcedure} onValueChange={setSelectedProcedure}>
                        <SelectTrigger data-testid="procedure-select">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PROCEDURES_BY_REGION[selectedRegion as keyof typeof PROCEDURES_BY_REGION]?.map((procedure) => (
                            <SelectItem key={procedure} value={procedure}>
                              {procedure}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </CardContent>
                  </Card>
                </div>

                {selectedPatient && intakeData?.hasIntake && intakeData.intake && (
                  <Card className="border-indigo-200 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-950/20">
                    <CardContent className="py-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-indigo-100 dark:bg-indigo-900/40 rounded-lg">
                            <ClipboardList className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                          </div>
                          <div>
                            <div className="font-medium text-indigo-900 dark:text-indigo-200">
                              Patient History Intake Available
                            </div>
                            <div className="text-sm text-indigo-700 dark:text-indigo-400">
                              {intakeData.intake.chiefComplaint 
                                ? `Chief Complaint: ${intakeData.intake.chiefComplaint.substring(0, 80)}${intakeData.intake.chiefComplaint.length > 80 ? '...' : ''}`
                                : 'History collected via voice agent'}
                            </div>
                          </div>
                        </div>
                        <Button
                          variant="outline"
                          className="border-indigo-300 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-600 dark:text-indigo-300 dark:hover:bg-indigo-900/40"
                          onClick={() => {
                            const intake = intakeData.intake;
                            const parts: string[] = [];
                            if (intake.chiefComplaint) parts.push(`Chief Complaint: ${intake.chiefComplaint}`);
                            if (intake.historyOfInjury) parts.push(`History of Injury: ${intake.historyOfInjury}`);
                            if (intake.pastMedicalHistory) parts.push(`Past Medical History: ${intake.pastMedicalHistory}`);
                            if (intake.pastSurgicalHistory) parts.push(`Past Surgical History: ${intake.pastSurgicalHistory}`);
                            if (intake.medications) parts.push(`Medications: ${intake.medications}`);
                            if (intake.allergies) parts.push(`Allergies: ${intake.allergies}`);
                            if (intake.activitiesOfDailyLiving) parts.push(`Activities of Daily Living: ${intake.activitiesOfDailyLiving}`);
                            if (intake.jobDescription) parts.push(`Job Description: ${intake.jobDescription}`);
                            setTranscriptionContent(parts.join('\n\n'));
                            setSelectedVisitType("initial");
                            toast({
                              title: "Intake Data Loaded",
                              description: "Patient history from voice agent has been loaded into the session."
                            });
                          }}
                        >
                          <ClipboardList className="h-4 w-4 mr-2" />
                          Load Intake Data
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Start Button */}
                {selectedPatient && (
                  <div className="text-center">
                    <div className="mb-4">
                      <div className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                        Ready to start with {selectedPatient.name}
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400">
                        {VISIT_TYPES.find(v => v.value === selectedVisitType)?.label} • {selectedProcedure}
                      </div>
                    </div>
                    <Button
                      size="lg"
                      onClick={handleStartRecording}
                      className="bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white px-8 py-3 text-lg font-medium shadow-lg"
                      data-testid="start-recording-button"
                    >
                      <Mic className="h-5 w-5 mr-2" />
                      Start Recording Session
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              /* Recording Header */
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleGoBack}
                    className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </Button>
                  <div className="w-4 h-4 bg-red-500 rounded-full animate-pulse"></div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200">
                      Recording - {selectedPatient?.name}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {VISIT_TYPES.find(v => v.value === selectedVisitType)?.label} • {selectedProcedure}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-6">
                  <div className="text-right">
                    <div className="text-sm text-slate-500">Duration</div>
                    <div className="text-lg font-bold text-slate-700 dark:text-slate-300">
                      {formatDuration(sessionDuration)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-slate-500">Words</div>
                    <div className="text-lg font-bold text-slate-700 dark:text-slate-300">
                      {wordCount}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 overflow-auto">
          {(isRecording || (currentSession && transcriptionContent.trim())) ? (
            /* Recording Interface */
            <div className="max-w-6xl mx-auto px-8 py-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <Card className="h-full">
                    <CardHeader>
                      <CardTitle className="flex items-center">
                        <Mic className="h-5 w-5 mr-2 text-red-500" />
                        New Clinic Note
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Textarea
                        value={transcriptionContent}
                        onChange={(e) => setTranscriptionContent(e.target.value)}
                        placeholder="Speak naturally... AI is listening and transcribing."
                        className="min-h-96 resize-none text-base leading-relaxed"
                        data-testid="transcription-textarea"
                      />
                      
                      <div className="mt-4 pt-4 border-t space-y-3">
                        <div className="flex justify-center">
                          <Button
                            size="lg"
                            onClick={() => generateSOAPMutation.mutate()}
                            disabled={!transcriptionContent.trim() || generateSOAPMutation.isPending}
                            className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white px-8 py-3 text-base font-semibold shadow-lg"
                            data-testid="generate-soap-button"
                          >
                            {generateSOAPMutation.isPending ? (
                              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                            ) : (
                              <CheckCircle className="h-5 w-5 mr-2" />
                            )}
                            {generateSOAPMutation.isPending ? "Generating Note..." : "Generate Note"}
                          </Button>
                        </div>
                        
                        <div className="flex justify-between items-center">
                          <div className="flex items-center space-x-4 text-sm text-slate-600 dark:text-slate-400">
                            <span>Words: {wordCount}</span>
                            <span>Duration: {formatDuration(sessionDuration)}</span>
                            {isListening && (
                              <Badge variant="outline" className="text-green-600 border-green-600">
                                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse mr-1"></div>
                                Listening
                              </Badge>
                            )}
                          </div>
                          
                          <div className="flex space-x-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => summarizeNotesMutation.mutate()}
                              disabled={summarizeNotesMutation.isPending}
                              className="border-violet-300 text-violet-700 hover:bg-violet-50 dark:border-violet-600 dark:text-violet-300 dark:hover:bg-violet-900/40"
                            >
                              {summarizeNotesMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <BookOpen className="h-4 w-4 mr-2" />
                              )}
                              {summarizeNotesMutation.isPending ? "Summarizing..." : "Summarize Previous Notes"}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => saveTranscriptionMutation.mutate()}
                              disabled={saveTranscriptionMutation.isPending}
                              data-testid="save-transcription-button"
                            >
                              <FileText className="h-4 w-4 mr-2" />
                              {saveTranscriptionMutation.isPending ? "Saving..." : "Save Raw Notes"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="space-y-4">
                  <QuickStats />
                  <RecentNotes currentPatient={selectedPatient} />
                </div>
              </div>
            </div>
          ) : (
            /* Pre-recording setup or completed state */
            <div className="max-w-6xl mx-auto px-8 py-8">
              {!selectedPatient ? (
                <div className="text-center py-12">
                  <User className="h-16 w-16 mx-auto text-slate-400 mb-4" />
                  <h3 className="text-xl font-semibold text-slate-600 dark:text-slate-400 mb-2">
                    Select a Patient to Begin
                  </h3>
                  <p className="text-slate-500">
                    Search for an existing patient or add a new one to start your clinical documentation.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2">
                    <Card>
                      <CardHeader>
                        <CardTitle>Session Ready</CardTitle>
                      </CardHeader>
                      <CardContent className="text-center py-8">
                        <div className="space-y-4">
                          <div className="text-lg">
                            <strong>{selectedPatient.name}</strong>
                            {selectedPatient.mrn && <div className="text-sm text-slate-500">MRN: {selectedPatient.mrn}</div>}
                          </div>
                          <div className="text-slate-600">
                            {VISIT_TYPES.find(v => v.value === selectedVisitType)?.label} • {selectedProcedure}
                          </div>
                          <Button
                            size="lg"
                            onClick={handleStartRecording}
                            className="bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white px-8 py-3 text-lg font-medium"
                            data-testid="start-recording-ready-button"
                          >
                            <Mic className="h-5 w-5 mr-2" />
                            Start Recording
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                  
                  <div className="space-y-4">
                    <QuickStats />
                    <RecentNotes currentPatient={selectedPatient} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* SOAP Note Preview Modal */}
      <Dialog open={showNotePreview} onOpenChange={setShowNotePreview}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <FileText className="h-5 w-5 text-indigo-600" />
              Generated SOAP Note - {selectedPatient?.name}
            </DialogTitle>
          </DialogHeader>
          
          {generatedNote && (
            <div className="space-y-4 mt-4">
              {/* Chief Complaint */}
              {generatedNote.chiefComplaint && (
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                  <h4 className="font-semibold text-blue-700 dark:text-blue-300 mb-2">Chief Complaint</h4>
                  <p className="text-slate-700 dark:text-slate-300">{generatedNote.chiefComplaint}</p>
                </div>
              )}
              
              {/* Subjective */}
              {generatedNote.subjective && (
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                  <h4 className="font-semibold text-green-700 dark:text-green-300 mb-2">Subjective</h4>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{generatedNote.subjective}</p>
                </div>
              )}
              
              {/* Objective */}
              {generatedNote.objective && (
                <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg">
                  <h4 className="font-semibold text-purple-700 dark:text-purple-300 mb-2">Objective</h4>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{generatedNote.objective}</p>
                </div>
              )}
              
              {/* Assessment */}
              {generatedNote.assessment && (
                <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg">
                  <h4 className="font-semibold text-orange-700 dark:text-orange-300 mb-2">Assessment</h4>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{generatedNote.assessment}</p>
                </div>
              )}
              
              {/* Plan */}
              {generatedNote.plan && (
                <div className="bg-teal-50 dark:bg-teal-900/20 p-4 rounded-lg">
                  <h4 className="font-semibold text-teal-700 dark:text-teal-300 mb-2">Plan</h4>
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{generatedNote.plan}</p>
                </div>
              )}
              
              {/* Full content fallback if structured fields not available */}
              {!generatedNote.subjective && !generatedNote.objective && generatedNote.content && (
                <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
                  <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{generatedNote.content}</p>
                </div>
              )}
              
              {/* Empty state if no content available */}
              {!generatedNote.subjective && !generatedNote.objective && !generatedNote.content && (
                <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg text-center">
                  <p className="text-amber-700 dark:text-amber-300">Note generated but content format not recognized. Please check the patient chart for the full note.</p>
                </div>
              )}
              
              {/* Analyze Note Button */}
              <div className="flex justify-center pt-2">
                <Button
                  onClick={handleAnalyzeNote}
                  disabled={isAnalyzing}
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
                <div className="space-y-4 pt-2">
                  <Separator />
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Search className="h-5 w-5 text-amber-500" />
                    Clinic Note Analysis
                  </h3>
                  
                  {/* Completeness Score */}
                  <div className="flex items-center gap-4 p-4 rounded-lg bg-slate-50 dark:bg-slate-800">
                    <div className={`text-3xl font-bold ${noteAnalysis.completenessScore >= 80 ? 'text-green-600' : noteAnalysis.completenessScore >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                      {noteAnalysis.completenessScore}%
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">Documentation Completeness</p>
                      {noteAnalysis.mdmLevel && (
                        <p className="text-sm text-slate-500">MDM Level: {noteAnalysis.mdmLevel}</p>
                      )}
                      {noteAnalysis.suggestedEMLevel && (
                        <p className="text-sm text-slate-500">Suggested E/M: {typeof noteAnalysis.suggestedEMLevel === 'string' ? noteAnalysis.suggestedEMLevel : noteAnalysis.suggestedEMLevel.code || noteAnalysis.suggestedEMLevel}</p>
                      )}
                    </div>
                  </div>

                  {/* Strengths */}
                  {noteAnalysis.strengths?.length > 0 && (
                    <div className="p-4 rounded-lg bg-green-50 dark:bg-green-900/20">
                      <h4 className="font-semibold text-green-700 dark:text-green-300 flex items-center gap-1 mb-2">
                        <CircleCheck className="h-4 w-4" /> Strengths
                      </h4>
                      <ul className="space-y-1">
                        {noteAnalysis.strengths.map((s: string, i: number) => (
                          <li key={i} className="text-sm text-green-800 dark:text-green-200">• {s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Missing Sections */}
                  {noteAnalysis.missingSections?.length > 0 && (
                    <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20">
                      <h4 className="font-semibold text-red-700 dark:text-red-300 flex items-center gap-1 mb-2">
                        <AlertTriangle className="h-4 w-4" /> Missing or Incomplete Areas
                      </h4>
                      <div className="space-y-2">
                        {noteAnalysis.missingSections.map((m: any, i: number) => (
                          <div key={i} className="text-sm">
                            <span className="font-medium text-red-800 dark:text-red-200">{m.section}:</span>
                            <span className="text-red-700 dark:text-red-300 ml-1">{m.description}</span>
                            {m.impact && <span className="text-red-500 dark:text-red-400 ml-1 italic">({m.impact})</span>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Billing Recommendations */}
                  {noteAnalysis.billingRecommendations?.length > 0 && (
                    <div className="p-4 rounded-lg bg-indigo-50 dark:bg-indigo-900/20">
                      <h4 className="font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1 mb-2">
                        <TrendingUp className="h-4 w-4" /> Billing Optimization
                      </h4>
                      <div className="space-y-3">
                        {noteAnalysis.billingRecommendations.map((r: any, i: number) => (
                          <div key={i} className="text-sm border-l-2 border-indigo-400 pl-3">
                            <div className="font-medium text-indigo-800 dark:text-indigo-200">
                              {r.currentCode ? `${r.currentCode} → ` : ''}{r.recommendedCode}
                            </div>
                            <p className="text-indigo-700 dark:text-indigo-300">{r.rationale}</p>
                            {r.documentationNeeded && (
                              <p className="text-indigo-500 dark:text-indigo-400 italic text-xs mt-1">Needed: {r.documentationNeeded}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Additional Diagnoses */}
                  {noteAnalysis.additionalDiagnoses?.length > 0 && (
                    <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                      <h4 className="font-semibold text-blue-700 dark:text-blue-300 mb-2">Additional ICD Codes Supported</h4>
                      <div className="space-y-2">
                        {noteAnalysis.additionalDiagnoses.map((d: any, i: number) => (
                          <div key={i} className="text-sm">
                            <Badge variant="outline" className="text-xs border-blue-300 text-blue-700 mr-2">{d.code}</Badge>
                            <span className="text-blue-800 dark:text-blue-200">{d.description}</span>
                            {d.rationale && <p className="text-blue-600 dark:text-blue-400 text-xs mt-0.5 ml-1">{d.rationale}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Additional Procedures */}
                  {noteAnalysis.additionalProcedures?.length > 0 && (
                    <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-900/20">
                      <h4 className="font-semibold text-emerald-700 dark:text-emerald-300 mb-2">Additional CPT Codes</h4>
                      <div className="space-y-2">
                        {noteAnalysis.additionalProcedures.map((p: any, i: number) => (
                          <div key={i} className="text-sm">
                            <Badge variant="outline" className="text-xs border-emerald-300 text-emerald-700 mr-2">{p.code}</Badge>
                            <span className="text-emerald-800 dark:text-emerald-200">{p.description}</span>
                            {p.rationale && <p className="text-emerald-600 dark:text-emerald-400 text-xs mt-0.5 ml-1">{p.rationale}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Documentation Tips */}
                  {noteAnalysis.documentationTips?.length > 0 && (
                    <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20">
                      <h4 className="font-semibold text-amber-700 dark:text-amber-300 mb-2">Documentation Tips</h4>
                      <ul className="space-y-1">
                        {noteAnalysis.documentationTips.map((tip: string, i: number) => (
                          <li key={i} className="text-sm text-amber-800 dark:text-amber-200">• {tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowNotePreview(false);
                    setGeneratedNote(null);
                    setNoteAnalysis(null);
                    handleCompleteSession();
                  }}
                >
                  Start New Note
                </Button>
                <Button
                  className="bg-indigo-600 hover:bg-indigo-700"
                  onClick={() => {
                    if (selectedPatient) {
                      setGlobalPatient(selectedPatient);
                    }
                    const noteId = generatedNote?.soapNoteId || generatedNote?.id;
                    setShowNotePreview(false);
                    setGeneratedNote(null);
                    setNoteAnalysis(null);
                    setLocation(noteId ? `/patient-summary?noteId=${noteId}` : "/patient-summary");
                  }}
                >
                  View in Patient Chart
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}