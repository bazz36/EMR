import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Sidebar from "@/components/sidebar";
import PatientCard from "@/components/patient-card";
import SimplifiedTranscription from "@/components/simplified-transcription";
import RecentNotes from "@/components/recent-notes";
import QuickStats from "@/components/quick-stats";
import { HeaderSelector, HeaderManager } from "@/components/clinic-note-headers";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Settings2 } from "lucide-react";
import { type Patient, type TranscriptionSession, type ProcedureTemplate } from "@shared/schema";

export default function Dashboard() {
  const [currentPatient, setCurrentPatient] = useState<Patient | null>(null);
  const [currentSession, setCurrentSession] = useState<TranscriptionSession | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<ProcedureTemplate | null>(null);
  const [transcriptionContent, setTranscriptionContent] = useState("");
  const [sessionDuration, setSessionDuration] = useState(0);
  const [selectedHeaders, setSelectedHeaders] = useState<string[]>([]);
  const [showHeaderManager, setShowHeaderManager] = useState(false);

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

  // Create session mutation
  const createSessionMutation = useMutation({
    mutationFn: async () => {
      const sessionData = {
        patientId: currentPatient?.id || null,
        templateId: selectedTemplate?.id || null,
        procedure: selectedTemplate?.name || "General Consultation",
        status: "recording" as const,
        duration: 0,
        wordCount: 0,
        confidence: 0,
        selectedHeaders: selectedHeaders.length > 0 ? selectedHeaders : null
      };
      
      const response = await apiRequest("POST", "/api/sessions", sessionData);
      return response.json();
    },
    onSuccess: (newSession) => {
      setCurrentSession(newSession);
      setSelectedHeaders([]); // Clear selections after session creation
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      toast({
        title: "Session Started",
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

  // Handle new session creation
  const handleNewSession = async () => {
    try {
      createSessionMutation.mutate();
    } catch (error: any) {
      console.error("Create session error:", error);
      toast({
        title: "Error Creating Session",
        description: error.message || "Failed to create a new session. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Handle session stop
  const handleStopSession = async () => {
    if (!currentSession) {
      toast({
        title: "No Active Session",
        description: "There is no active session to stop.",
        variant: "destructive"
      });
      return;
    }

    try {
      // Update session status to completed
      updateSessionStatusMutation.mutate({
        sessionId: Number(currentSession.id),
        status: "completed",
        duration: sessionDuration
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
  }, [transcriptionContent, currentSession, currentPatient, sessionDuration, user?.id]);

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
        }
        
        if (savedPatient && !currentPatient) {
          const patient = JSON.parse(savedPatient);
          setCurrentPatient(patient);
        }
        
        if (savedContent && !transcriptionContent) {
          setTranscriptionContent(savedContent);
        }
        
        if (savedDuration) {
          setSessionDuration(parseInt(savedDuration));
        }
        
      } catch (error) {
        console.error('Failed to restore session data:', error);
        // Clear corrupted localStorage data
        localStorage.removeItem('orthomate_currentSession');
        localStorage.removeItem('orthomate_currentPatient');
        localStorage.removeItem('orthomate_transcriptionContent');
        localStorage.removeItem('orthomate_sessionDuration');
        localStorage.removeItem('orthomate_userId');
      }
    };
    
    restoreSessionData();
  }, [user?.id]);

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-slate-50 via-white to-slate-100/50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900/50">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden md:ml-0">
        {/* Simplified Header */}
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-lg border-b border-slate-200/60 dark:border-slate-700/60 px-4 md:px-8 py-6 pt-20 md:pt-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
            <div className="space-y-1">
              <h2 className="text-2xl md:text-3xl font-bold gradient-text">
                OrthoPal AI Pro (Beta)
              </h2>
              <p className="text-sm md:text-base text-slate-600 dark:text-slate-300 font-medium">AI-Powered Medical Documentation Platform</p>
              <p className="text-base md:text-lg text-slate-500 dark:text-slate-400 font-medium italic">Made by doctors, for doctors</p>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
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
        <div className="flex-1 p-4 md:p-6 overflow-auto">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 md:gap-6">
              {/* Main Transcription Area - Takes up most space */}
              <div className="lg:col-span-3 space-y-4 md:space-y-6">
                {/* Patient Card - Simplified */}
                <PatientCard 
                  patient={currentPatient}
                  session={currentSession}
                  onPatientChange={setCurrentPatient}
                  currentTranscription={transcriptionContent}
                />
                
                {/* Header Selector - Show when no active session */}
                {!currentSession && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-medium text-slate-600">Configure Note Sections</h3>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowHeaderManager(true)}
                        className="text-indigo-600 border-indigo-200 hover:bg-indigo-50"
                      >
                        <Settings2 className="h-4 w-4 mr-1" />
                        Manage Headers
                      </Button>
                    </div>
                    <HeaderSelector
                      selectedHeaders={selectedHeaders}
                      onSelectionChange={setSelectedHeaders}
                    />
                  </div>
                )}
                
                {/* Main Transcription Component */}
                <SimplifiedTranscription
                  session={currentSession}
                  patient={currentPatient}
                  onTranscriptionUpdate={setTranscriptionContent}
                  onSessionCreate={handleNewSession}
                />
              </div>
              
              {/* Header Manager Dialog */}
              <HeaderManager
                open={showHeaderManager}
                onOpenChange={setShowHeaderManager}
              />

              {/* Sidebar - Quick Stats and Recent Notes */}
              <div className="lg:col-span-1 space-y-4">
                <QuickStats />
                <RecentNotes currentPatient={currentPatient} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}