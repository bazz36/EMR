import { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { type TranscriptionSession } from "@shared/schema";
import { User, UserCheck, Clock } from "lucide-react";

interface TranscriptionAreaProps {
  content: string;
  isRecording: boolean;
  session: TranscriptionSession | null;
  onContentChange: (content: string) => void;
}

interface LiveSpeakerSegment {
  text: string;
  speaker: 'Doctor' | 'Patient' | 'Unknown';
  timestamp: string;
  confidence: number;
}

export default function TranscriptionArea({
  content,
  isRecording,
  session,
  onContentChange
}: TranscriptionAreaProps) {
  const [autoCorrect, setAutoCorrect] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [confidence, setConfidence] = useState(94);
  const [liveSpeakerAnalysis, setLiveSpeakerAnalysis] = useState<LiveSpeakerSegment[]>([]);
  const [showSpeakerAnalysis, setShowSpeakerAnalysis] = useState(true);
  const [lastProcessedLength, setLastProcessedLength] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { toast } = useToast();

  // Live speaker detection mutation
  const speakerDetectionMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await apiRequest("POST", "/api/transcriptions/quick-speaker", { text });
      return response.json();
    },
    onSuccess: (data) => {
      const newText = content.slice(lastProcessedLength).trim();
      if (newText) {
        const newSegment: LiveSpeakerSegment = {
          text: newText,
          speaker: data.speaker,
          timestamp: data.timestamp,
          confidence: 0.8
        };
        setLiveSpeakerAnalysis(prev => [...prev.slice(-9), newSegment]);
      }
      setLastProcessedLength(content.length);
    }
  });

  // Update word count when content changes
  useEffect(() => {
    const words = content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
  }, [content]);

  // Auto-detect speakers during live transcription with better timing
  useEffect(() => {
    if (isRecording && showSpeakerAnalysis && content.length > lastProcessedLength + 15) {
      const newText = content.slice(lastProcessedLength).trim();
      if (newText.trim()) {
        speakerDetectionMutation.mutate(newText);
      }
    }
  }, [content, isRecording, showSpeakerAnalysis, lastProcessedLength]);

  const generateNoteMutation = useMutation({
    mutationFn: async (transcript: string) => {
      if (!transcript || transcript.trim().length < 20) {
        throw new Error("Please provide more content before generating a medical note");
      }
      
      const response = await apiRequest("POST", "/api/transcriptions/advanced", { 
        rawTranscript: transcript,
        patientId: session?.patientId,
        sessionId: session?.id,
        procedureType: session?.procedure || "General Orthopedic",
        isAmbientMode: false
      });
      return response.json();
    },
    onSuccess: (data) => {
      console.log('Advanced AI SOAP note generated:', data);
      
      // Update content with the advanced AI generated SOAP note
      if (data.soapNote) {
        onContentChange(data.soapNote);
      }
      
      setConfidence(Math.round((data.confidence || 0.95) * 100));
      
      // Save the generated SOAP note to the session
      if (session?.id && data.soapNote) {
        apiRequest("POST", "/api/soap-notes", {
          sessionId: session.id,
          content: data.soapNote,
          structuredData: data,
          userId: session.userId || 'current-user'
        }).then(() => {
          console.log('SOAP note saved to session');
        }).catch(console.error);
      }
      
      // Dispatch custom event for RFA data
      const rfaEvent = new CustomEvent('rfaGenerated', {
        detail: {
          detectedProcedures: data.detectedProcedures || [],
          rfaSection: data.rfaRecommendations
        }
      });
      window.dispatchEvent(rfaEvent);
      
      window.dispatchEvent(new CustomEvent("soapNoteCreated", {
        detail: { soapNote: data, patient: undefined }
      }));

      toast({
        title: "Advanced AI SOAP Note Generated",
        description: `Created comprehensive medical note with AI-powered clinical intelligence and billing optimization`
      });
    },
    onError: (error) => {
      console.error('Advanced AI scribe error:', error);
      const errorMessage = error instanceof Error ? error.message : "Unable to generate AI medical note. Please try again.";
      toast({
        title: "AI Note Generation Failed",
        description: errorMessage,
        variant: "destructive"
      });
    }
  });

  const enhanceMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await apiRequest("POST", "/api/transcriptions/enhance", { text });
      return response.json();
    },
    onSuccess: (data) => {
      onContentChange(data.enhancedText);
      setConfidence(Math.round(data.confidence * 100));
      if (data.corrections?.length > 0) {
        toast({
          title: "Transcription Enhanced",
          description: `Applied ${data.corrections.length} medical terminology corrections.`
        });
      }
    },
    onError: () => {
      toast({
        title: "Enhancement Failed",
        description: "Unable to enhance transcription. Please try again.",
        variant: "destructive"
      });
    }
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!session || !content.trim()) {
        throw new Error("No content to save or no active session");
      }
      
      // First create/update transcription
      const transcriptionData = {
        sessionId: session.id,
        content: content,
        rawTranscript: content,
        medicallyEnhanced: null,
        isFinalized: false
      };
      
      const transcriptionResponse = await apiRequest("POST", "/api/transcriptions", transcriptionData);
      
      // Then update session with final details
      const sessionUpdate = {
        status: "completed" as const,
        wordCount,
        confidence
      };
      
      const sessionResponse = await apiRequest("PATCH", `/api/sessions/${session.id}`, sessionUpdate);
      
      return { transcription: await transcriptionResponse.json(), session: await sessionResponse.json() };
    },
    onSuccess: () => {
      toast({
        title: "Transcription Saved",
        description: "Your transcription has been saved successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Save Failed",
        description: error.message || "Unable to save transcription. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleGenerateNote = () => {
    if (content.trim()) {
      generateNoteMutation.mutate(content);
    }
  };

  const handleEnhance = () => {
    if (content.trim()) {
      enhanceMutation.mutate(content);
    }
  };

  const handleSave = () => {
    if (session && content.trim()) {
      saveMutation.mutate();
    } else if (!session) {
      toast({
        title: "No Active Session",
        description: "Please create a note first by clicking 'Create Note' button.",
        variant: "destructive"
      });
    }
  };

  const handleExport = () => {
    // Create and download a text file
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transcription-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    toast({
      title: "Export Complete",
      description: "Transcription has been downloaded as a text file."
    });
  };

  const toggleFullscreen = () => {
    setIsFullscreen(!isFullscreen);
  };

  return (
    <Card className={isFullscreen ? "fixed inset-4 z-50" : ""}>
      <CardContent className="p-6 flex flex-col h-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900">New Clinic Note</h3>
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-2">
              <Switch
                id="auto-correct"
                checked={autoCorrect}
                onCheckedChange={setAutoCorrect}
              />
              <Label htmlFor="auto-correct" className="text-sm">Auto-correct</Label>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSave}
              disabled={saveMutation.isPending || !content.trim()}
              className="bg-green-50 hover:bg-green-100 text-green-700"
            >
              <i className="fas fa-save mr-1"></i>
              {saveMutation.isPending ? "Saving..." : "Save Transcription"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleEnhance}
              disabled={enhanceMutation.isPending || !content.trim()}
            >
              <i className="fas fa-spell-check mr-1"></i>
              {enhanceMutation.isPending ? "Enhancing..." : "Enhance"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleFullscreen}
            >
              <i className={`fas ${isFullscreen ? 'fa-compress' : 'fa-expand-arrows-alt'} mr-1`}></i>
              {isFullscreen ? 'Exit' : 'Fullscreen'}
            </Button>
          </div>
        </div>
        
        {/* Live Speaker Analysis Display */}
        {showSpeakerAnalysis && liveSpeakerAnalysis.length > 0 && (
          <div className="mb-4 p-3 bg-slate-50 rounded-lg border">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4" />
                <span className="text-sm font-medium">Live Speaker Detection</span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowSpeakerAnalysis(!showSpeakerAnalysis)}
              >
                Hide
              </Button>
            </div>
            <ScrollArea className="h-32">
              <div className="space-y-1">
                {liveSpeakerAnalysis.map((segment, index) => (
                  <div key={index} className="flex items-start gap-2 text-xs">
                    <Badge 
                      variant={segment.speaker === 'Doctor' ? 'default' : segment.speaker === 'Patient' ? 'secondary' : 'outline'}
                      className="min-w-fit"
                    >
                      {segment.speaker === 'Doctor' && <UserCheck className="h-3 w-3 mr-1" />}
                      {segment.speaker === 'Patient' && <User className="h-3 w-3 mr-1" />}
                      {segment.speaker}
                    </Badge>
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {segment.timestamp}
                    </span>
                    <span className="flex-1">{segment.text}</span>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* Speaker Analysis Toggle */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <Switch
              id="speaker-analysis"
              checked={showSpeakerAnalysis}
              onCheckedChange={setShowSpeakerAnalysis}
            />
            <Label htmlFor="speaker-analysis" className="text-sm">Live Speaker Detection</Label>
          </div>
          {isRecording && (
            <Badge variant="destructive" className="animate-pulse">
              Recording
            </Badge>
          )}
        </div>
        
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => onContentChange(e.target.value)}
            placeholder={isRecording ? "Transcription will appear here as you speak..." : "Start recording to begin transcription or type notes manually..."}
            className={`w-full border-2 border-dashed border-slate-200 focus:border-blue-500 resize-none ${
              isFullscreen ? 'h-[calc(100vh-200px)]' : 'min-h-96'
            }`}
          />
          
          {isRecording && (
            <div className="absolute bottom-4 left-4 flex items-center space-x-2 text-sm text-green-600">
              <span className="animate-pulse">●</span>
              <span>Currently transcribing...</span>
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm text-slate-500">
            <span>Words: <span className="font-medium">{wordCount}</span></span>
            <span className="text-slate-300">|</span>
            <span>Confidence: <span className={`font-medium ${
              confidence >= 90 ? 'text-green-600' : confidence >= 70 ? 'text-yellow-600' : 'text-red-600'
            }`}>{confidence}%</span></span>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              onClick={handleSave}
              disabled={saveMutation.isPending || !content.trim()}
            >
              <i className="fas fa-save mr-2"></i>
              {saveMutation.isPending ? "Saving..." : "Save"}
            </Button>
            <Button
              onClick={handleExport}
              disabled={!content.trim()}
            >
              <i className="fas fa-download mr-2"></i>
              Export
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
