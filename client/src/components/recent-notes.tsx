import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { type Patient, type TranscriptionSession } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import { FileText, Brain, Download, CheckCircle } from "lucide-react";
import { useLocation } from "wouter";

interface RecentNotesProps {
  currentPatient: Patient | null;
}

interface SessionWithPatient extends TranscriptionSession {
  patient?: Patient;
}

export default function RecentNotes({ currentPatient }: RecentNotesProps) {
  const [selectedSession, setSelectedSession] = useState<SessionWithPatient | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: recentSessions = [], isLoading } = useQuery<SessionWithPatient[]>({
    queryKey: ["/api/sessions/recent"],
    refetchInterval: 30000 // Refresh every 30 seconds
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

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return 'fas fa-check-circle';
      case 'recording':
        return 'fas fa-microphone animate-pulse';
      case 'paused':
        return 'fas fa-pause-circle';
      case 'draft':
        return 'fas fa-edit';
      default:
        return 'fas fa-file';
    }
  };

  // Generate SOAP note from existing session
  const generateSOAPMutation = useMutation({
    mutationFn: async (session: SessionWithPatient) => {
      // First, get the transcription content for this session
      const transcriptionResponse = await apiRequest("GET", `/api/transcriptions/${session.id}`);
      
      if (!transcriptionResponse.ok) {
        throw new Error("No transcription found for this session. Please record and save a transcription first.");
      }
      
      const transcriptionData = await transcriptionResponse.json();
      
      if (!transcriptionData || (!transcriptionData.content && !transcriptionData.rawTranscript)) {
        throw new Error("No transcription content found. Please record and save a transcription first.");
      }
      
      const transcriptContent = transcriptionData.content || transcriptionData.rawTranscript;

      const response = await apiRequest("POST", "/api/transcriptions/advanced", {
        rawTranscript: transcriptContent,
        sessionId: session.id.toString(),
        patientId: session.patient?.id || "unknown",
        procedureType: session.procedure || "General Consultation",
        visitType: session.visitType || "initial",
        isAmbientMode: false
      });
      return response.json();
    },
    onSuccess: async () => {
      // Update session status to completed after successful SOAP generation
      if (selectedSession) {
        try {
          await apiRequest("PATCH", `/api/sessions/${selectedSession.id}`, {
            status: "completed",
            duration: selectedSession.duration
          });
        } catch (error) {
          console.error("Failed to update session status:", error);
        }
      }
      
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      toast({
        title: "SOAP Note Generated",
        description: "AI-powered structured note has been created and saved.",
      });
      setShowDetailModal(false);
      setSelectedSession(null);
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate SOAP note.",
        variant: "destructive"
      });
    }
  });

  const handleSessionClick = (session: SessionWithPatient) => {
    setSelectedSession(session);
    setShowDetailModal(true);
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
                        <i className={`${getStatusIcon(session.status)} mr-1`}></i>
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
                <i className="fas fa-file-medical text-4xl text-slate-300 mb-4"></i>
                <p className="text-slate-500">No recent notes</p>
                <p className="text-sm text-slate-400">Start a transcription session to see notes here</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </CardContent>

      {/* Session Detail Modal */}
      <Dialog open={showDetailModal} onOpenChange={setShowDetailModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <FileText className="h-5 w-5" />
              <span>Session Details</span>
            </DialogTitle>
          </DialogHeader>
          
          {selectedSession && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h4 className="font-medium text-slate-900 mb-2">Patient Information</h4>
                  <p className="text-sm text-slate-600">Name: {selectedSession.patient?.name || 'Unknown Patient'}</p>
                  {selectedSession.patient?.mrn && (
                    <p className="text-sm text-slate-600">MRN: {selectedSession.patient.mrn}</p>
                  )}
                </div>
                <div>
                  <h4 className="font-medium text-slate-900 mb-2">Session Information</h4>
                  <p className="text-sm text-slate-600">Procedure: {selectedSession.procedure}</p>
                  <p className="text-sm text-slate-600">
                    Duration: {Math.floor(selectedSession.duration / 60)}:{(selectedSession.duration % 60).toString().padStart(2, '0')}
                  </p>
                  <p className="text-sm text-slate-600">
                    Date: {new Date(selectedSession.updatedAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Badge
                  variant="secondary"
                  className={`${getStatusColor(selectedSession.status)}`}
                >
                  <i className={`${getStatusIcon(selectedSession.status)} mr-1`}></i>
                  {selectedSession.status.charAt(0).toUpperCase() + selectedSession.status.slice(1)}
                </Badge>
                {selectedSession.confidence > 0 && (
                  <span className="text-sm text-slate-500">
                    {selectedSession.confidence}% confidence
                  </span>
                )}
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setShowDetailModal(false)}>
                  Close
                </Button>
                {selectedSession.status === 'completed' && (
                  <Button
                    onClick={() => generateSOAPMutation.mutate(selectedSession)}
                    disabled={generateSOAPMutation.isPending}
                    className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800"
                    data-testid="generate-soap-button"
                  >
                    <Brain className="h-4 w-4 mr-2" />
                    {generateSOAPMutation.isPending ? "Generating..." : "Generate SOAP Note"}
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
