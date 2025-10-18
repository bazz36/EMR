import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Sidebar from "@/components/sidebar";
import PatientCard from "@/components/patient-card";
import AudioControls from "@/components/audio-controls";
import SimplifiedTranscription from "@/components/simplified-transcription";
import RecentNotes from "@/components/recent-notes";
import QuickStats from "@/components/quick-stats";
import { apiRequest } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { type Patient, type TranscriptionSession, type ProcedureTemplate } from "@shared/schema";

export default function Dashboard() {
  const [currentPatient, setCurrentPatient] = useState<Patient | null>(null);
  const [currentSession, setCurrentSession] = useState<TranscriptionSession | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<ProcedureTemplate | null>(null);
  const [transcriptionContent, setTranscriptionContent] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [sessionDuration, setSessionDuration] = useState(0);

  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  // Mutation to update session status
  const updateSessionStatusMutation = useMutation({
    mutationFn: async (data: { sessionId: number; status: string; duration?: number }) => {
      const response = await apiRequest("PATCH", `/api/sessions/${data.sessionId}`, {
        status: data.status,
        duration: data.duration || sessionDuration
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
    },
    onError: (error: any) => {
      console.error("Failed to update session status:", error);
    }
  });

  // Fetch available templates for smart detection
  const { data: availableTemplates = [] } = useQuery({
    queryKey: ["/api/templates"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/templates");
      return response.json();
    }
  });

  const createSessionMutation = useMutation({
    mutationFn: async () => {
      const sessionData = {
        patientId: currentPatient?.id || null, // Allow null patient initially
        templateId: selectedTemplate?.id || null,
        procedure: selectedTemplate?.name || "General Consultation",
        status: "recording" as const,
        duration: 0,
        wordCount: 0,
        confidence: 0
      };
      
      const response = await apiRequest("POST", "/api/sessions", sessionData);
      return response.json();
    },
    onSuccess: (newSession) => {
      setCurrentSession(newSession);
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      toast({
        title: "Recording Session Started",
        description: currentPatient 
          ? `Recording session for ${currentPatient.name} has been created.`
          : "Recording session started. You can add patient details anytime."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create session. Please try again.",
        variant: "destructive"
      });
    }
  });

  const saveTranscriptionMutation = useMutation({
    mutationFn: async () => {
      if (!currentSession) {
        throw new Error("Please create a session first by selecting 'Create Note'");
      }
      
      if (!transcriptionContent.trim() || transcriptionContent.trim().length < 20) {
        throw new Error("Please provide more content before saving the transcription");
      }
      
      // First generate structured medical note using AI (like Sully AI)
      const noteResponse = await apiRequest("POST", "/api/transcriptions/generate-note", {
        transcript: transcriptionContent,
        procedureType: currentSession.procedure || "General Orthopedic"
      });
      
      const structuredNote = await noteResponse.json();
      
      // Create transcription with structured note
      const transcriptionData = {
        sessionId: currentSession.id,
        content: structuredNote.structuredNote,
        rawTranscript: transcriptionContent,
        medicallyEnhanced: structuredNote.structuredNote,
        isFinalized: true
      };
      
      const transcriptionResponse = await apiRequest("POST", "/api/transcriptions", transcriptionData);
      
      // Update session with final details
      const sessionUpdate = {
        status: "completed" as const,
        duration: sessionDuration,
        wordCount: structuredNote.structuredNote.trim().split(/\s+/).length,
        confidence: Math.round(structuredNote.confidence * 100)
      };
      
      const sessionResponse = await apiRequest("PATCH", `/api/sessions/${currentSession.id}`, sessionUpdate);
      
      // Update the content to show the structured note
      setTranscriptionContent(structuredNote.structuredNote);
      
      // Set RFA data if procedures were detected
      if (structuredNote.detectedProcedures?.length > 0) {
        setRfaData({
          detectedProcedures: structuredNote.detectedProcedures,
          rfaSection: structuredNote.sections?.rfa
        });
      }
      
      return { 
        transcription: await transcriptionResponse.json(), 
        session: await sessionResponse.json(),
        structuredNote 
      };
    },
    onSuccess: ({ session, structuredNote }) => {
      setCurrentSession(session);
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/today"] });
      toast({
        title: "Medical Note Generated & Saved",
        description: `Created structured note with ${structuredNote.pertinentNegatives?.length || 0} intelligent pertinent negatives${structuredNote.rfaGenerated ? ' and RFA section' : ''}.`
      });
    },
    onError: (error: any) => {
      toast({
        title: "Save Failed",
        description: error.message || "Failed to generate and save medical note. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleNewSession = () => {
    createSessionMutation.mutate();
  };

  const handleSaveSession = async () => {
    if (!currentSession) {
      toast({
        title: "No Active Session",
        description: "Please create a session first by clicking 'Create Note'.",
        variant: "destructive"
      });
      return;
    }

    if (!transcriptionContent.trim()) {
      toast({
        title: "No Content",
        description: "Please add some transcription content before saving.",
        variant: "destructive"
      });
      return;
    }

    try {
      // Save transcription directly
      await apiRequest("POST", "/api/transcriptions", {
        sessionId: currentSession.id.toString(),
        content: transcriptionContent,
        rawTranscript: transcriptionContent,
        medicallyEnhanced: null,
        isFinalized: true
      });

      // Update session status
      await apiRequest("PATCH", `/api/sessions/${currentSession.id}`, {
        status: "completed",
        duration: sessionDuration,
        wordCount: transcriptionContent.trim().split(/\s+/).length
      });

      // Refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/today"] });

      toast({
        title: "Transcription Saved",
        description: "Your medical note has been saved successfully.",
      });

    } catch (error: any) {
      console.error("Save transcription error:", error);
      toast({
        title: "Save Failed",
        description: error.message || "Failed to save transcription. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleStopSession = async () => {
    if (!currentSession) {
      toast({
        title: "No Active Session",
        description: "There's no active session to stop.",
        variant: "destructive"
      });
      return;
    }

    try {
      // Stop recording if it's active
      if (isRecording) {
        setIsRecording(false);
      }

      // Auto-save transcription content first if it exists
      if (transcriptionContent.trim()) {
        await apiRequest("POST", "/api/transcriptions", {
          sessionId: currentSession.id.toString(),
          content: transcriptionContent,
          rawTranscript: transcriptionContent,
          medicallyEnhanced: null,
          isFinalized: true
        });
      }

      // Update session status to completed
      await apiRequest("PATCH", `/api/sessions/${currentSession.id}`, {
        status: "completed",
        duration: sessionDuration,
        wordCount: transcriptionContent.trim().split(/\s+/).length
      });

      // Clear current session and local storage
      setCurrentSession(null);
      setTranscriptionContent("");
      setSessionDuration(0);
      setSelectedTemplate(null);
      setCurrentPatient(null);
      
      // Clear localStorage
      localStorage.removeItem('orthomate_currentSession');
      localStorage.removeItem('orthomate_currentPatient');
      localStorage.removeItem('orthomate_transcriptionContent');
      localStorage.removeItem('orthomate_sessionDuration');

      // Refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/today"] });

      toast({
        title: "Session Completed",
        description: "Session has been stopped and saved successfully.",
      });

    } catch (error: any) {
      console.error("Stop session error:", error);
      toast({
        title: "Error Stopping Session",
        description: error.message || "Failed to stop the session. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Handle recording state changes and update session status
  const handleRecordingChange = (recording: boolean) => {
    setIsRecording(recording);
    
    if (currentSession && !recording) {
      // When recording stops, mark session as completed
      updateSessionStatusMutation.mutate({
        sessionId: Number(currentSession.id),
        status: "completed",
        duration: sessionDuration
      });
    } else if (currentSession && recording) {
      // When recording starts, mark session as recording
      updateSessionStatusMutation.mutate({
        sessionId: Number(currentSession.id),
        status: "recording"
      });
    }
  };

  // Cleanup stuck sessions on load
  useEffect(() => {
    const cleanupStuckSessions = async () => {
      try {
        await apiRequest("POST", "/api/sessions/cleanup");
        queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      } catch (error) {
        console.error("Failed to cleanup stuck sessions:", error);
      }
    };
    
    cleanupStuckSessions();
  }, [queryClient]);

  // Listen for save events from transcription area
  useEffect(() => {
    const handleSaveTranscription = (event: CustomEvent) => {
      handleSaveSession();
    };

    window.addEventListener('saveTranscription', handleSaveTranscription as EventListener);
    
    return () => {
      window.removeEventListener('saveTranscription', handleSaveTranscription as EventListener);
    };
  }, [transcriptionContent, currentSession]);

  // Auto-save transcription content and handle session persistence
  useEffect(() => {
    const handleAutoSave = () => {
      if (currentSession && transcriptionContent.trim()) {
        // Auto-save transcription content without changing session status
        apiRequest("POST", "/api/transcriptions", {
          sessionId: currentSession.id.toString(),
          content: transcriptionContent,
          rawTranscript: transcriptionContent,
          medicallyEnhanced: null,
          isFinalized: false
        }).catch(error => {
          console.error('Auto-save transcription failed:', error);
        });
        
        // Save session and patient data to localStorage for persistence with user ID
        localStorage.setItem('orthomate_currentSession', JSON.stringify(currentSession));
        localStorage.setItem('orthomate_userId', user?.id?.toString() || '');
        if (currentPatient) {
          localStorage.setItem('orthomate_currentPatient', JSON.stringify(currentPatient));
        }
        localStorage.setItem('orthomate_transcriptionContent', transcriptionContent);
        localStorage.setItem('orthomate_sessionDuration', sessionDuration.toString());
      }
    };

    // Periodic auto-save every 30 seconds if content exists
    let autoSaveInterval: NodeJS.Timeout;
    if (currentSession && transcriptionContent.trim()) {
      autoSaveInterval = setInterval(handleAutoSave, 30000);
    }

    // Listen for beforeunload event to save data
    window.addEventListener('beforeunload', handleAutoSave);
    
    return () => {
      if (autoSaveInterval) {
        clearInterval(autoSaveInterval);
      }
      window.removeEventListener('beforeunload', handleAutoSave);
    };
  }, [transcriptionContent, currentSession, currentPatient, sessionDuration]);

  // Restore session data on page load (only for the same user)
  useEffect(() => {
    const restoreSessionData = () => {
      // Only restore if user is authenticated to prevent cross-user data leakage
      if (!user?.id) return;
      
      try {
        const savedSession = localStorage.getItem('orthomate_currentSession');
        const savedPatient = localStorage.getItem('orthomate_currentPatient');
        const savedContent = localStorage.getItem('orthomate_transcriptionContent');
        const savedDuration = localStorage.getItem('orthomate_sessionDuration');
        const savedUserId = localStorage.getItem('orthomate_userId');
        
        // Only restore if the session belongs to the current user
        if (savedUserId && savedUserId !== user.id.toString()) {
          console.log('Session belongs to different user, clearing localStorage');
          localStorage.removeItem('orthomate_currentSession');
          localStorage.removeItem('orthomate_currentPatient');
          localStorage.removeItem('orthomate_transcriptionContent');
          localStorage.removeItem('orthomate_sessionDuration');
          localStorage.removeItem('orthomate_userId');
          return;
        }
        
        if (savedSession && !currentSession) {
          const session = JSON.parse(savedSession);
          setCurrentSession(session);
          console.log('Restored session for user:', user.id);
        }
        
        if (savedPatient && !currentPatient) {
          const patient = JSON.parse(savedPatient);
          // Verify patient belongs to current user
          if (patient.userId === user.id.toString()) {
            setCurrentPatient(patient);
            console.log('Restored patient for user:', user.id);
          }
        }
        
        if (savedContent && savedContent.trim() && !transcriptionContent.trim()) {
          setTranscriptionContent(savedContent);
          console.log('Restored transcription content for user:', user.id);
        }

        if (savedDuration && savedDuration !== '0') {
          setSessionDuration(parseInt(savedDuration));
          console.log('Restored session duration for user:', user.id);
        }
      } catch (error) {
        console.error('Error restoring session data:', error);
        // Clear corrupted data
        localStorage.removeItem('orthomate_currentSession');
        localStorage.removeItem('orthomate_currentPatient');
        localStorage.removeItem('orthomate_transcriptionContent');
        localStorage.removeItem('orthomate_sessionDuration');
        localStorage.removeItem('orthomate_userId');
      }
    };

    // Restore data on initial page load, but only when user is available
    if (user?.id) {
      restoreSessionData();
    }
  }, [user?.id]);

  // Clear localStorage when session is completed
  useEffect(() => {
    if (currentSession?.status === 'completed' && !isRecording) {
      setTimeout(() => {
        localStorage.removeItem('orthomate_currentSession');
        localStorage.removeItem('orthomate_currentPatient');
        localStorage.removeItem('orthomate_transcriptionContent');
        localStorage.removeItem('orthomate_sessionDuration');
        localStorage.removeItem('orthomate_userId');
        console.log('Cleared session persistence data');
      }, 5000); // Give 5 seconds delay to ensure everything is saved
    }
  }, [currentSession?.status, isRecording]);

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-white to-slate-100/50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900/50">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Modern Glass Header */}
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-lg border-b border-slate-200/60 dark:border-slate-700/60 px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h2 className="text-3xl font-bold gradient-text">
                OrthoPal AI Pro (Beta)
              </h2>
              <p className="text-slate-600 dark:text-slate-300 font-medium">AI-Powered Medical Documentation Platform</p>
              <p className="text-lg text-slate-500 dark:text-slate-400 font-medium italic">Made by doctors, for doctors</p>
            </div>
            <div className="flex items-center space-x-4">
              {currentSession && (
                <div className="flex items-center space-x-3 px-4 py-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-full border border-emerald-200 dark:border-emerald-800">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                  <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">
                    Session #{currentSession.id} Active
                  </span>
                </div>
              )}
              
              {currentSession && (
                <button 
                  className="px-4 py-2 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-lg hover:from-red-700 hover:to-red-800 transition-all duration-200 shadow-md hover:shadow-lg"
                  onClick={handleStopSession}
                  disabled={updateSessionStatusMutation.isPending}
                  title="Stop current session"
                >
                  <i className="fas fa-stop mr-2"></i>
                  {updateSessionStatusMutation.isPending ? "Stopping..." : "Stop Session"}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Simplified Content Area */}
        <div className="flex-1 p-6 overflow-auto">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Main Transcription Area - Takes up most space */}
              <div className="lg:col-span-3 space-y-6">
                {/* Patient Card - Simplified */}
                <PatientCard 
                  patient={currentPatient}
                  session={currentSession}
                  onPatientChange={setCurrentPatient}
                />
                
                {/* Main Transcription Component */}
                <SimplifiedTranscription
                  session={currentSession}
                  patient={currentPatient}
                  onTranscriptionUpdate={setTranscriptionContent}
                  onSessionCreate={handleNewSession}
                />
              </div>

              {/* Sidebar - Quick Stats and Recent Notes */}
              <div className="lg:col-span-1 space-y-4">
                <QuickStats />
                <RecentNotes />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

              
              <TranscriptionArea
                content={transcriptionContent}
                isRecording={isRecording}
                session={currentSession}
                onContentChange={setTranscriptionContent}
              />
              
              <RFADisplay 
                rfaData={rfaData}
                isVisible={!!rfaData}
              />
              

            </div>

            {/* Right Column - Templates & Notes */}
            <div className="space-y-6">
              <TemplatePanel
                selectedTemplate={selectedTemplate}
                onTemplateSelect={setSelectedTemplate}
                onTemplateApply={(template) => {
                  setTranscriptionContent(template.content);
                  setSelectedTemplate(template);
                }}
              />
              
              <EnhancedExport 
                content={transcriptionContent}
                rfaData={rfaData}
                patientName={currentPatient?.name}
                sessionId={currentSession?.id ? Number(currentSession.id) : undefined}
              />
              
              <RecentNotes 
                currentPatient={currentPatient}
              />
              
              <QuickStats />
              
              <EMRIntegrationPanel />
            </div>
          </div>
          
          {/* Advanced AI Panels */}
          <div className="lg:col-span-3 space-y-4 mt-4">
            {/* Live Decision Support - Sully AI Style */}
            <LiveDecisionSupportPanel
              transcript={transcriptionContent}
              patientAge={currentPatient ? 
                new Date().getFullYear() - new Date(currentPatient.dateOfBirth).getFullYear() : undefined}
              chiefComplaint={currentSession?.procedure}
              isVisible={transcriptionContent.length > 100}
              isRecording={isRecording}
            />

            {/* Clinical Intelligence Panel */}
            <ClinicalIntelligencePanel
              transcript={transcriptionContent}
              doctorSegments={conversationAnalysis?.role_based_transcript
                ?.filter((t: any) => t.speaker === 'Doctor')
                ?.map((t: any) => t.text) || []}
              patientSegments={conversationAnalysis?.role_based_transcript
                ?.filter((t: any) => t.speaker === 'Patient')
                ?.map((t: any) => t.text) || []}
              patientAge={currentPatient ? 
                new Date().getFullYear() - new Date(currentPatient.dateOfBirth).getFullYear() : 45}
              isVisible={transcriptionContent.length > 50}
            />

            {/* RFA Automation Panel */}
            <RFAAutomationPanel
              transcript={transcriptionContent}
              currentPatient={currentPatient}
              currentSession={currentSession}
              isVisible={transcriptionContent.length > 200 && !!currentPatient}
            />

            {/* Custom Note Generator */}
            <CustomNoteGenerator
              transcript={transcriptionContent}
              currentPatient={currentPatient}
              currentSession={currentSession}
              isVisible={transcriptionContent.length > 100}
            />
          </div>
        </div>

        {/* Voice Commands Component */}
        <VoiceCommands
          onNewPatient={() => {}} // Could implement patient creation dialog
          onSaveNote={handleSaveSession}
          onGenerateNote={() => {
            if (transcriptionContent.trim()) {
              // Trigger generate note functionality
              const generateEvent = new CustomEvent('generateNote');
              window.dispatchEvent(generateEvent);
            }
          }}
          onStartRecording={() => setIsRecording(true)}
          onStopRecording={() => setIsRecording(false)}
          isEnabled={voiceCommandsEnabled}
        />
      </div>
    </div>
  );
}
