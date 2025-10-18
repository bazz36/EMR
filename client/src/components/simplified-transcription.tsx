import { useState, useEffect, useRef } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useContinuousSpeech } from "@/hooks/use-continuous-speech";
import { type TranscriptionSession, type Patient } from "@shared/schema";
import { Mic, MicOff, Pause, Play, FileText, Download, Brain, Wand2 } from "lucide-react";

interface SimplifiedTranscriptionProps {
  session: TranscriptionSession | null;
  patient: Patient | null;
  onTranscriptionUpdate: (content: string) => void;
  onSessionCreate: () => void;
}

export default function SimplifiedTranscription({
  session,
  patient,
  onTranscriptionUpdate,
  onSessionCreate
}: SimplifiedTranscriptionProps) {
  const [transcriptionContent, setTranscriptionContent] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [generatedSOAP, setGeneratedSOAP] = useState("");
  const [showSOAP, setShowSOAP] = useState(false);
  const [showSuccessPanel, setShowSuccessPanel] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const shouldAutoSaveRef = useRef(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Continuous speech recognition hook
  const {
    isActive: isListening,
    isPaused: isRecordingPaused,
    transcript,
    startSession: startListening,
    stopSession: stopListening,
    pauseSession: pauseListening,
    resumeSession: resumeListening,
    wordCount: speechWordCount
  } = useContinuousSpeech({
    onTranscriptUpdate: (content: string) => {
      setTranscriptionContent(content);
      onTranscriptionUpdate(content);
    }
  });

  // Update transcription content when transcript changes
  useEffect(() => {
    if (transcript) {
      setTranscriptionContent(transcript);
      onTranscriptionUpdate(transcript);
    }
  }, [transcript, onTranscriptionUpdate]);

  // Update word count
  useEffect(() => {
    const words = transcriptionContent.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  }, [transcriptionContent]);

  // Auto-save when recording stops
  useEffect(() => {
    if (shouldAutoSaveRef.current && !isRecording && !isListening) {
      // Add a small delay to ensure final transcript is captured
      const timer = setTimeout(() => {
        shouldAutoSaveRef.current = false;
        
        const finalTranscript = transcript || transcriptionContent;
        console.log('=== FRONTEND AUTO-SAVE TRIGGERED (Simplified View) ===');
        console.log('isRecording:', isRecording);
        console.log('isListening:', isListening);
        console.log('transcript from hook:', transcript?.substring(0, 100));
        console.log('transcriptionContent from state:', transcriptionContent?.substring(0, 100));
        console.log('finalTranscript length:', finalTranscript.length);
        console.log('finalTranscript preview:', finalTranscript.substring(0, 200));
        console.log('Session ID:', session?.id);
        
        if (session && finalTranscript.trim().length >= 20) {
          console.log('Sending transcription save request...');
          apiRequest("POST", "/api/transcriptions", {
            sessionId: session.id.toString(),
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
              queryClient.invalidateQueries({ queryKey: [`/api/sessions/${session.id}`] });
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
  }, [isRecording, isListening, transcript, transcriptionContent, session, toast, queryClient]);

  // Generate SOAP note mutation - saves directly to Patient Notes
  const generateSOAPMutation = useMutation({
    mutationFn: async () => {
      // Use the latest transcript from speech recognition or current content
      const finalContent = transcript || transcriptionContent;
      
      if (!finalContent.trim() || finalContent.trim().length < 20) {
        throw new Error("Please provide more content before generating a SOAP note");
      }

      if (!session) {
        throw new Error("Please create a session first");
      }

      console.log('Generating SOAP note with content length:', finalContent.length);
      console.log('Generating SOAP note preview:', finalContent.substring(0, 100) + '...');

      const response = await apiRequest("POST", "/api/transcriptions/advanced", {
        rawTranscript: finalContent,
        sessionId: session.id.toString(),
        patientId: patient?.id || "unknown",
        procedureType: session?.procedure || "General Orthopedic",
        isAmbientMode: false
      });
      return response.json();
    },
    onSuccess: (data) => {
      const soapContent = data.soapNote || data.structuredNote || data.medicalNote || data.content;
      
      // Store generated SOAP content and show success panel
      setGeneratedSOAP(soapContent || "SOAP note generated successfully");
      setShowSuccessPanel(true);
      
      // Invalidate queries to refresh Patient Notes tab
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      queryClient.invalidateQueries({ queryKey: [`/api/sessions/${session?.id}`] });
      
      toast({
        title: "SOAP Note Generated & Saved",
        description: "AI-powered structured medical note has been saved to Patient Notes tab.",
      });
      
      // Clear the transcription area for next patient (delayed to keep success panel visible)
      setTimeout(() => {
        setTranscriptionContent("");
        onTranscriptionUpdate("");
      }, 100);
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate SOAP note. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Save transcription mutation
  const saveTranscriptionMutation = useMutation({
    mutationFn: async () => {
      if (!session) {
        throw new Error("Please create a session first");
      }
      
      // Use the latest transcript from speech recognition or current content
      const finalContent = transcript || transcriptionContent;
      
      if (!finalContent.trim() || finalContent.trim().length < 20) {
        throw new Error("Please provide more content before saving");
      }

      console.log('Saving transcription with content length:', finalContent.length);
      console.log('Saving transcription preview:', finalContent.substring(0, 100) + '...');

      const response = await apiRequest("POST", "/api/transcriptions", {
        sessionId: session.id.toString(),
        content: finalContent,
        rawTranscript: finalContent,
        medicallyEnhanced: generatedSOAP || null,
        isFinalized: true
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Transcription Saved",
        description: "Your medical documentation has been saved successfully.",
      });
      // Use more specific query invalidation to avoid resetting session state
      queryClient.invalidateQueries({ queryKey: [`/api/sessions/${session?.id}`] });
      // Only invalidate recent sessions if needed for other components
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

  const handleStartRecording = async () => {
    if (!session) {
      onSessionCreate();
      return;
    }

    try {
      startListening();
      setIsRecording(true);
      toast({
        title: "Recording Started",
        description: "Speak naturally - AI will capture and enhance your medical documentation.",
      });
    } catch (error) {
      toast({
        title: "Recording Error",
        description: "Failed to start recording. Please check microphone permissions.",
        variant: "destructive"
      });
    }
  };

  const handleStopRecording = () => {
    // Set flag to trigger auto-save via useEffect
    shouldAutoSaveRef.current = true;
    
    // Stop listening
    stopListening();
    setIsRecording(false);
  };

  const handlePauseRecording = () => {
    pauseListening();
    toast({
      title: "Recording Paused",
      description: "Click Resume to continue recording.",
    });
  };

  const handleResumeRecording = () => {
    resumeListening();
    toast({
      title: "Recording Resumed",
      description: "Continue speaking - transcription is active.",
    });
  };

  const handleGenerateSOAP = () => {
    generateSOAPMutation.mutate();
  };

  const handleSaveTranscription = () => {
    saveTranscriptionMutation.mutate();
  };

  const downloadSOAP = () => {
    if (!generatedSOAP) return;
    
    const content = `Patient: ${patient?.name || 'Unknown'}\nMRN: ${patient?.mrn || 'N/A'}\nDate: ${new Date().toLocaleDateString()}\n\n${generatedSOAP}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SOAP_Note_${patient?.name?.replace(/\s+/g, '_') || 'Patient'}_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Main Transcription Card */}
      <Card className="border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-500 rounded-lg">
                <Mic className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl text-blue-900">Smart Medical Transcription</span>
              {isRecording && (
                <Badge className="bg-red-500 text-white animate-pulse">
                  Recording
                </Badge>
              )}
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-blue-700">
                {wordCount} words
              </span>
              <Badge variant="outline" className="text-blue-700 border-blue-300">
                AI Enhanced
              </Badge>
            </div>
          </CardTitle>
        </CardHeader>
        
        <CardContent className="space-y-4">
          {/* Recording Control Buttons */}
          <div className="flex justify-center gap-4">
            {!session ? (
              <Button
                onClick={onSessionCreate}
                size="lg"
                className="bg-gradient-to-r from-teal-600 to-blue-600 hover:from-teal-700 hover:to-blue-700 text-white px-8 py-4 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                data-testid="button-start-session"
              >
                <Mic className="h-5 w-5 mr-3" />
                Start New Documentation Session
              </Button>
            ) : !isRecording ? (
              <Button
                onClick={handleStartRecording}
                size="lg"
                className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white px-8 py-4 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                data-testid="button-start-recording"
              >
                <Mic className="h-5 w-5 mr-3" />
                Start Recording
              </Button>
            ) : (
              <>
                {isRecordingPaused ? (
                  <Button
                    onClick={handleResumeRecording}
                    size="lg"
                    className="bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white px-8 py-4 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                    data-testid="button-resume-recording"
                  >
                    <Play className="h-5 w-5 mr-3" />
                    Resume Recording
                  </Button>
                ) : (
                  <Button
                    onClick={handlePauseRecording}
                    size="lg"
                    className="bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-700 hover:to-orange-700 text-white px-8 py-4 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                    data-testid="button-pause-recording"
                  >
                    <Pause className="h-5 w-5 mr-3" />
                    Pause Recording
                  </Button>
                )}
                <Button
                  onClick={handleStopRecording}
                  size="lg"
                  variant="destructive"
                  className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 px-8 py-4 rounded-xl shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                  data-testid="button-stop-recording"
                >
                  <MicOff className="h-5 w-5 mr-3" />
                  Stop Recording
                </Button>
              </>
            )}
          </div>

          {/* Transcription Area */}
          <div className="relative">
            <Textarea
              ref={textareaRef}
              value={transcriptionContent}
              onChange={(e) => {
                setTranscriptionContent(e.target.value);
                onTranscriptionUpdate(e.target.value);
              }}
              placeholder="Your transcription will appear here as you speak, or you can type directly..."
              className="min-h-[300px] text-base font-mono bg-white border-2 border-blue-200 focus:border-blue-400 rounded-xl p-4"
            />
            {isRecording && (
              <div className="absolute top-4 right-4">
                <div className="flex items-center space-x-2 bg-red-500 text-white px-3 py-1 rounded-full text-sm">
                  <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                  <span>Live</span>
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          {transcriptionContent.trim() && (
            <div className="flex flex-wrap gap-3 justify-center">
              <Button
                onClick={handleGenerateSOAP}
                disabled={generateSOAPMutation.isPending || transcriptionContent.trim().length < 20}
                className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-6 py-2 rounded-lg shadow-md hover:shadow-lg transition-all duration-200"
              >
                {generateSOAPMutation.isPending ? (
                  <>
                    <Wand2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating SOAP Note...
                  </>
                ) : (
                  <>
                    <Brain className="h-4 w-4 mr-2" />
                    Generate SOAP Note
                  </>
                )}
              </Button>
              
              <Button
                onClick={handleSaveTranscription}
                disabled={saveTranscriptionMutation.isPending}
                variant="outline"
                className="border-blue-300 text-blue-700 hover:bg-blue-50 px-6 py-2 rounded-lg shadow-md hover:shadow-lg transition-all duration-200"
              >
                {saveTranscriptionMutation.isPending ? (
                  <>
                    <FileText className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <FileText className="h-4 w-4 mr-2" />
                    Save Transcription
                  </>
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Success Message */}
      {(generateSOAPMutation.isSuccess || showSuccessPanel) && (
        <Card className="border-2 border-green-200 bg-gradient-to-br from-green-50 to-emerald-50">
          <CardContent className="pt-6">
            <div className="flex items-center justify-center space-x-3 text-green-700">
              <div className="p-2 bg-green-500 rounded-full">
                <FileText className="h-5 w-5 text-white" />
              </div>
              <div className="text-center">
                <h3 className="font-semibold text-green-900">SOAP Note Generated Successfully!</h3>
                <p className="text-green-700 text-sm">Check the Patient Notes tab to view and manage your structured medical note.</p>
                
                {/* Quick Actions */}
                <div className="mt-4 flex gap-2 justify-center">
                  <Link href="/patients">
                    <Button 
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white text-xs"
                      data-testid="link-patient-notes"
                    >
                      <FileText className="h-3 w-3 mr-1" />
                      View in Patient Notes
                    </Button>
                  </Link>
                  <Link href={patient?.id ? `/billing?patientId=${patient.id}` : "/billing"}>
                    <Button 
                      size="sm"
                      className="bg-purple-600 hover:bg-purple-700 text-white text-xs"
                      data-testid="link-billing-analysis"
                    >
                      <i className="fas fa-chart-line text-xs mr-1"></i>
                      View Billing Analysis
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}