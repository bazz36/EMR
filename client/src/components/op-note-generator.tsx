import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Mic, MicOff, Loader2, Sparkles, FileText, CheckCircle, BrainCircuit } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface OperativeNoteResponse {
  sideOfSurgery: string;
  preoperativeDiagnosis: string;
  postoperativeDiagnosis: string;
  procedurePerformed: string;
  fullNote: string;
  cptCodes: string[];
  icd10Codes: string[];
  billingAnalysis: string;
}

// Types for Web Speech API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface OpNoteGeneratorProps {
  patientId: string;
  onSave?: () => void;
}

export function OpNoteGenerator({ patientId, onSave }: OpNoteGeneratorProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isAcademic, setIsAcademic] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [generatedData, setGeneratedData] = useState<OperativeNoteResponse | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const { toast } = useToast();

  useEffect(() => {
    // Initialize speech recognition
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        let currentTranscript = "";
        for (let i = 0; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setTranscript(currentTranscript);
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        if (event.error !== 'no-speech') {
          setIsRecording(false);
          toast({
            title: "Microphone Error",
            description: `Could not access microphone: ${event.error}`,
            variant: "destructive"
          });
        }
      };

      recognitionRef.current = recognition;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [toast]);

  const toggleRecording = () => {
    if (!recognitionRef.current) {
      toast({
        title: "Browser Unsupported",
        description: "Your browser does not support the Web Speech API. Please use Chrome or Edge.",
        variant: "destructive"
      });
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else {
      setTranscript(""); // Clear previous transcript
      setGeneratedData(null); // Clear previous generation
      try {
        recognitionRef.current.start();
        setIsRecording(true);
      } catch (error) {
        console.error("Error starting recognition:", error);
      }
    }
  };

  const handleGenerate = async () => {
    if (!transcript.trim()) {
      toast({
        title: "No Dictation",
        description: "Please record or type a brief dictation first.",
        variant: "destructive"
      });
      return;
    }

    // Stop recording if still going
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
    }

    setIsGenerating(true);
    try {
      const response = await apiRequest("POST", "/api/operative-notes/generate", {
        transcript,
        noteStyle: isAcademic ? "academic" : "short"
      });
      
      const data = await response.json();
      setGeneratedData(data);
      
      toast({
        title: "Note Generated",
        description: "AI has successfully expanded your dictation.",
      });
    } catch (error) {
      console.error("Generation error:", error);
      toast({
        title: "Generation Failed",
        description: "Failed to generate the operative note. Ensure OpenAI API key is set.",
        variant: "destructive"
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generatedData) return;

    setIsSaving(true);
    try {
      await apiRequest("POST", "/api/operative-notes", {
        patientId,
        preoperativeDiagnosis: generatedData.preoperativeDiagnosis,
        postoperativeDiagnosis: generatedData.postoperativeDiagnosis,
        procedurePerformed: generatedData.procedurePerformed,
        sideOfSurgery: generatedData.sideOfSurgery,
        noteStyle: isAcademic ? "academic" : "short",
        fullNote: generatedData.fullNote,
        cptCodes: generatedData.cptCodes,
        icd10Codes: generatedData.icd10Codes,
        billingAnalysis: generatedData.billingAnalysis,
        rawTranscript: transcript,
        status: "finalized"
      });

      toast({
        title: "Note Saved",
        description: "The operative note has been saved to the patient chart.",
      });

      if (onSave) onSave();
      
      // Reset state for next use
      setTranscript("");
      setGeneratedData(null);
    } catch (error) {
      console.error("Save error:", error);
      toast({
        title: "Save Failed",
        description: "Failed to save the operative note.",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[calc(100vh-14rem)]">
      {/* Left Column: Dictation & Controls */}
      <Card className="col-span-1 border-primary/10 shadow-md flex flex-col h-full overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-slate-50 to-white pb-4 border-b">
          <CardTitle className="flex items-center gap-2 text-primary">
            <Mic className="h-5 w-5 text-blue-500" />
            Dictation Studio
          </CardTitle>
          <CardDescription>
            State the side, diagnosis, and procedure.
          </CardDescription>
        </CardHeader>
        
        <CardContent className="flex-1 flex flex-col gap-4 pt-4 p-4 overflow-y-auto">
          <div className="flex items-center justify-between bg-slate-50 p-3 rounded-lg border">
            <Label htmlFor="note-style" className="cursor-pointer font-medium text-slate-700">
              {isAcademic ? "Academic (Detailed)" : "Short (Concise)"} Style
            </Label>
            <Switch 
              id="note-style" 
              checked={isAcademic} 
              onCheckedChange={setIsAcademic} 
            />
          </div>

          <div className="relative flex-1 min-h-[200px]">
            <Textarea
              placeholder="E.g., 'Right knee, medial meniscus tear, arthroscopic partial meniscectomy...'"
              className="min-h-full resize-none p-4 text-base focus-visible:ring-1 bg-slate-50/50"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
            />
            {isRecording && (
              <div className="absolute top-4 right-4 flex items-center gap-2 text-red-500 animate-pulse bg-red-50 px-2 py-1 rounded-md border border-red-100 shadow-sm">
                <div className="h-2 w-2 rounded-full bg-red-500"></div>
                <span className="text-xs font-semibold">Recording</span>
              </div>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-3 pt-2 pb-4 px-4 bg-slate-50/50 border-t">
          <Button 
            onClick={toggleRecording} 
            variant={isRecording ? "destructive" : "default"}
            className="w-full transition-all"
            size="lg"
          >
            {isRecording ? (
              <>
                <MicOff className="mr-2 h-4 w-4" /> Stop Recording
              </>
            ) : (
              <>
                <Mic className="mr-2 h-4 w-4" /> Start Dictation
              </>
            )}
          </Button>

          <Button 
            onClick={handleGenerate} 
            variant="secondary"
            className="w-full bg-blue-50 text-blue-700 hover:bg-blue-100 hover:text-blue-800 border border-blue-200"
            disabled={!transcript || isRecording || isGenerating}
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" /> Generate Operative Note
              </>
            )}
          </Button>
        </CardFooter>
      </Card>

      {/* Right Column: Generated Note & Billing */}
      <Card className="col-span-1 md:col-span-2 border-primary/10 shadow-md flex flex-col h-full overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-slate-50 to-white pb-4 border-b flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-primary">
              <FileText className="h-5 w-5 text-indigo-500" />
              Generated Document
            </CardTitle>
            <CardDescription>
              Review, edit, and finalize your operative note
            </CardDescription>
          </div>
          
          {generatedData && (
            <Button onClick={handleSave} disabled={isSaving} className="bg-green-600 hover:bg-green-700">
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
              Save Note
            </Button>
          )}
        </CardHeader>
        
        <CardContent className="flex-1 p-0 overflow-hidden flex flex-col">
          {!generatedData ? (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8 text-center bg-slate-50/30">
              <BrainCircuit className="h-16 w-16 mb-4 text-slate-200" />
              <p className="text-lg font-medium text-slate-400">No Document Generated Yet</p>
              <p className="text-sm mt-1 max-w-sm">Dictate your surgical findings and click "Generate" to see the AI-expanded operative note here.</p>
            </div>
          ) : (
            <div className="flex-1 overflow-hidden flex flex-col">
              <ScrollArea className="flex-1 p-6">
                <div className="space-y-6">
                  {/* Header Info */}
                  <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-lg border">
                    <div>
                      <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Side of Surgery</p>
                      <p className="font-medium text-slate-900">{generatedData.sideOfSurgery}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Procedure</p>
                      <p className="font-medium text-slate-900">{generatedData.procedurePerformed}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Preoperative Diagnosis</p>
                      <p className="font-medium text-slate-900">{generatedData.preoperativeDiagnosis}</p>
                    </div>
                  </div>

                  {/* Editable Note */}
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-700">Operative Narrative</Label>
                    <Textarea 
                      className="min-h-[400px] text-sm leading-relaxed font-serif resize-none border-slate-200 focus-visible:ring-indigo-500"
                      value={generatedData.fullNote}
                      onChange={(e) => setGeneratedData({...generatedData, fullNote: e.target.value})}
                    />
                    <p className="text-xs text-muted-foreground text-right">You can freely edit this text before saving.</p>
                  </div>
                  
                  {/* Billing Optimization Section */}
                  <div className="mt-8 border-t pt-6">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700 mb-4 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-500" />
                      Billing & Coding Analysis
                    </h3>
                    
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className="bg-blue-50/50 p-3 rounded border border-blue-100">
                        <p className="text-xs font-semibold text-blue-800 mb-2">Suggested CPT Codes</p>
                        <div className="flex flex-wrap gap-2">
                          {generatedData.cptCodes.map((code, i) => (
                            <Badge key={i} variant="outline" className="bg-white border-blue-200 text-blue-700">{code}</Badge>
                          ))}
                          {generatedData.cptCodes.length === 0 && <span className="text-sm text-slate-500">None detected</span>}
                        </div>
                      </div>
                      <div className="bg-emerald-50/50 p-3 rounded border border-emerald-100">
                        <p className="text-xs font-semibold text-emerald-800 mb-2">Suggested ICD-10 Codes</p>
                        <div className="flex flex-wrap gap-2">
                          {generatedData.icd10Codes.map((code, i) => (
                            <Badge key={i} variant="outline" className="bg-white border-emerald-200 text-emerald-700">{code}</Badge>
                          ))}
                          {generatedData.icd10Codes.length === 0 && <span className="text-sm text-slate-500">None detected</span>}
                        </div>
                      </div>
                    </div>
                    
                    <div className="bg-amber-50/50 p-4 rounded-lg border border-amber-100 text-sm text-amber-900 leading-relaxed">
                      <strong>Billing Optimization:</strong> {generatedData.billingAnalysis}
                    </div>
                  </div>
                </div>
              </ScrollArea>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
