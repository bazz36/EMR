import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Mic, MicOff, AlertTriangle, Info, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

interface ScribeFlag {
  id: string;
  type: 'warning' | 'info' | 'error';
  message: string;
}

interface ScribeState {
  hpi: string;
  ros: string;
  physicalExam: string;
  assessment: string;
  plan: string;
  flags: ScribeFlag[];
}

const INITIAL_STATE: ScribeState = {
  hpi: "",
  ros: "",
  physicalExam: "",
  assessment: "",
  plan: "",
  flags: []
};

// Types for Web Speech API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export function RealtimeScribePanel({ onSave }: { onSave?: (state: ScribeState) => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [structuredData, setStructuredData] = useState<ScribeState>(INITIAL_STATE);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const recognitionRef = useRef<any>(null);
  const { toast } = useToast();
  const lastProcessedTranscriptLength = useRef(0);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = 0; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript + " ";
        }
        setTranscript(currentTranscript);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        if (event.error === 'not-allowed') {
          setIsRecording(false);
          toast({
            title: "Microphone Access Denied",
            description: "Please allow microphone access to use the live scribe.",
            variant: "destructive"
          });
        }
      };
      
      recognitionRef.current.onend = () => {
        // Automatically restart if we're supposed to be recording
        if (isRecording) {
          recognitionRef.current.start();
        }
      };
    } else {
      toast({
        title: "Browser Not Supported",
        description: "Your browser does not support speech recognition. Please use Chrome or Edge.",
        variant: "destructive"
      });
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    };
  }, [toast]);

  // Handle the polling mechanism to sync with backend
  useEffect(() => {
    if (isRecording) {
      pollIntervalRef.current = setInterval(async () => {
        if (transcript.length > lastProcessedTranscriptLength.current + 20) {
          setIsProcessing(true);
          try {
            const response = await apiRequest("POST", "/api/scribe/process", {
              transcript: transcript,
              previousState: structuredData
            });
            const newState = await response.json();
            setStructuredData(newState);
            lastProcessedTranscriptLength.current = transcript.length;
          } catch (error) {
            console.error("Failed to process scribe segment:", error);
          } finally {
            setIsProcessing(false);
          }
        }
      }, 4000); // Poll every 4 seconds if transcript has grown
    } else {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
    }

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [isRecording, transcript, structuredData]);

  const toggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
      recognitionRef.current?.stop();
      toast({
        title: "Scribe Paused",
        description: "Live transcription has been paused."
      });
    } else {
      if (!recognitionRef.current) {
        toast({
          title: "Speech Recognition Unavailable",
          description: "Cannot start recording. Please check microphone permissions.",
          variant: "destructive"
        });
        return;
      }
      setTranscript("");
      setStructuredData(INITIAL_STATE);
      lastProcessedTranscriptLength.current = 0;
      setIsRecording(true);
      try {
        recognitionRef.current.start();
      } catch (e) {
        // Ignore if already started
      }
      toast({
        title: "Scribe Active",
        description: "Listening to conversation. Fields will auto-populate."
      });
    }
  };

  const handleFieldChange = (field: keyof ScribeState, value: string) => {
    if (field !== 'flags') {
      setStructuredData(prev => ({ ...prev, [field]: value }));
    }
  };

  const dismissFlag = (id: string) => {
    setStructuredData(prev => ({
      ...prev,
      flags: prev.flags.filter(f => f.id !== id)
    }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
      {/* Left Column: Live Transcript & Flags */}
      <div className="lg:col-span-4 flex flex-col gap-4">
        <Card className="border-indigo-100 shadow-md flex-1 flex flex-col">
          <CardHeader className="bg-indigo-50/50 pb-4 border-b">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg flex items-center gap-2 text-indigo-900">
                  <Mic className={isRecording ? "animate-pulse text-red-500" : "text-slate-400"} />
                  Live Transcript
                </CardTitle>
                <CardDescription>
                  {isRecording ? "Listening to encounter..." : "Paused"}
                </CardDescription>
              </div>
              <Button
                variant={isRecording ? "destructive" : "default"}
                size="icon"
                onClick={toggleRecording}
                className={isRecording ? "animate-pulse" : "bg-indigo-600 hover:bg-indigo-700"}
              >
                {isRecording ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0 flex-1 relative bg-slate-50">
            <ScrollArea className="h-[300px] lg:h-[400px] p-4">
              {transcript ? (
                <p className="text-sm leading-relaxed text-slate-700 font-medium">
                  {transcript}
                  {isRecording && <span className="animate-pulse text-indigo-500 ml-1">▋</span>}
                </p>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-2">
                  <Mic className="h-8 w-8 opacity-20" />
                  <p className="text-sm">Click the microphone to start.</p>
                </div>
              )}
            </ScrollArea>
            {isProcessing && (
              <div className="absolute bottom-2 right-2 bg-indigo-100 text-indigo-700 text-xs px-2 py-1 rounded-full flex items-center gap-1 shadow-sm">
                <Loader2 className="h-3 w-3 animate-spin" />
                Processing...
              </div>
            )}
          </CardContent>
        </Card>

        {/* AI Flags Section */}
        <Card className="border-amber-200 shadow-md bg-amber-50/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-md flex items-center gap-2 text-amber-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Proactive AI Insights
              <Badge variant="secondary" className="ml-auto bg-amber-100 text-amber-700">
                {structuredData.flags.length}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-[250px] overflow-y-auto pr-2">
            {structuredData.flags.length > 0 ? (
              <div className="space-y-3">
                {structuredData.flags.map(flag => (
                  <Alert 
                    key={flag.id} 
                    variant={flag.type === 'error' ? 'destructive' : 'default'}
                    className={`relative ${flag.type === 'warning' ? 'border-amber-300 bg-amber-50' : 'border-blue-300 bg-blue-50'}`}
                  >
                    {flag.type === 'warning' ? <AlertTriangle className="h-4 w-4 text-amber-600" /> : <Info className="h-4 w-4 text-blue-600" />}
                    <AlertTitle className="text-sm mb-1">
                      {flag.type === 'warning' ? 'Contradiction Detected' : 'Missing Info'}
                    </AlertTitle>
                    <AlertDescription className="text-xs">
                      {flag.message}
                    </AlertDescription>
                    <button 
                      onClick={() => dismissFlag(flag.id)}
                      className="absolute top-2 right-2 text-slate-400 hover:text-slate-600"
                    >
                      &times;
                    </button>
                  </Alert>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-slate-400">
                <Sparkles className="h-6 w-6 mx-auto mb-2 opacity-30" />
                <p className="text-xs">No inconsistencies detected yet.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right Column: Structured Note */}
      <div className="lg:col-span-8">
        <Card className="border-slate-200 shadow-lg h-full flex flex-col">
          <CardHeader className="bg-slate-50 border-b flex flex-row items-center justify-between py-4">
            <div>
              <CardTitle className="text-xl text-slate-800">Structured Clinical Note</CardTitle>
              <CardDescription>Fields auto-populate in real-time as you speak</CardDescription>
            </div>
            {onSave && (
              <Button onClick={() => onSave(structuredData)} className="bg-green-600 hover:bg-green-700">
                Finalize Note
              </Button>
            )}
          </CardHeader>
          <CardContent className="p-6 flex-1 overflow-y-auto space-y-6 bg-white">
            
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 flex items-center justify-between">
                History of Present Illness (HPI)
                {structuredData.hpi && <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">Auto-filled</Badge>}
              </label>
              <Textarea 
                value={structuredData.hpi}
                onChange={(e) => handleFieldChange('hpi', e.target.value)}
                placeholder="AI will populate HPI here..."
                className="min-h-[100px] resize-y transition-all focus:border-indigo-400 bg-slate-50/50"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 flex items-center justify-between">
                Review of Systems (ROS)
                {structuredData.ros && <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">Auto-filled</Badge>}
              </label>
              <Textarea 
                value={structuredData.ros}
                onChange={(e) => handleFieldChange('ros', e.target.value)}
                placeholder="AI will populate ROS here..."
                className="min-h-[80px] resize-y transition-all focus:border-indigo-400 bg-slate-50/50"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 flex items-center justify-between">
                Physical Exam
                {structuredData.physicalExam && <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">Auto-filled</Badge>}
              </label>
              <Textarea 
                value={structuredData.physicalExam}
                onChange={(e) => handleFieldChange('physicalExam', e.target.value)}
                placeholder="AI will populate Physical Exam here..."
                className="min-h-[120px] resize-y transition-all focus:border-indigo-400 bg-slate-50/50"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 flex items-center justify-between">
                Assessment
                {structuredData.assessment && <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">Auto-filled</Badge>}
              </label>
              <Textarea 
                value={structuredData.assessment}
                onChange={(e) => handleFieldChange('assessment', e.target.value)}
                placeholder="AI will populate Assessment here..."
                className="min-h-[80px] resize-y transition-all focus:border-indigo-400 bg-slate-50/50"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700 flex items-center justify-between">
                Plan
                {structuredData.plan && <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">Auto-filled</Badge>}
              </label>
              <Textarea 
                value={structuredData.plan}
                onChange={(e) => handleFieldChange('plan', e.target.value)}
                placeholder="AI will populate Plan here..."
                className="min-h-[100px] resize-y transition-all focus:border-indigo-400 bg-slate-50/50"
              />
            </div>

          </CardContent>
        </Card>
      </div>
    </div>
  );
}
