import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { FileText, RefreshCw, Copy, Download, Phone, Clock, User, Clipboard, Save } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";

interface VoiceCallLog {
  id: string;
  callerNumber: string;
  patientName?: string;
  transcript?: string;
  callStatus: string;
  callDuration?: number;
  createdAt: string;
}

interface PatientHistoryViewerProps {
  patientId?: string;
  patientName?: string;
  patientGender?: "male" | "female";
  onHistoryGenerated?: (history: string) => void;
  onSaveToPatient?: (historyData: any) => void;
}

export function PatientHistoryViewer({ 
  patientId, 
  patientName = "",
  patientGender = "male",
  onHistoryGenerated,
  onSaveToPatient
}: PatientHistoryViewerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedCallId, setSelectedCallId] = useState<string | null>(null);
  const [manualTranscript, setManualTranscript] = useState("");
  const [inputPatientName, setInputPatientName] = useState(patientName);
  const [inputGender, setInputGender] = useState<"male" | "female">(patientGender);
  const [generatedHistory, setGeneratedHistory] = useState<string | null>(null);
  const [historyData, setHistoryData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("voice-calls");

  const { data: voiceCalls = [], isLoading: loadingCalls } = useQuery<VoiceCallLog[]>({
    queryKey: ["/api/voice-calls", { limit: 20 }],
  });

  const generateFromCallMutation = useMutation({
    mutationFn: async ({ callId, gender }: { callId: string; gender: string }) => {
      const response = await apiRequest("POST", `/api/patient-history/from-call/${callId}`, {
        patientGender: gender
      });
      return response.json();
    },
    onSuccess: (data) => {
      setGeneratedHistory(data.formattedHistory);
      setHistoryData(data.historyData);
      toast({
        title: "History Generated",
        description: "Patient history has been extracted from the voice call."
      });
      if (onHistoryGenerated) {
        onHistoryGenerated(data.formattedHistory);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate history from call",
        variant: "destructive"
      });
    }
  });

  const generateFromTranscriptMutation = useMutation({
    mutationFn: async ({ transcript, name, gender }: { transcript: string; name: string; gender: string }) => {
      const response = await apiRequest("POST", "/api/patient-history/generate", {
        transcript,
        patientName: name,
        patientGender: gender,
        patientId
      });
      return response.json();
    },
    onSuccess: (data) => {
      setGeneratedHistory(data.formattedHistory);
      setHistoryData(data.historyData);
      toast({
        title: "History Generated",
        description: "Patient history has been extracted from the transcript."
      });
      if (onHistoryGenerated) {
        onHistoryGenerated(data.formattedHistory);
      }
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate history",
        variant: "destructive"
      });
    }
  });

  const handleGenerateFromCall = () => {
    if (!selectedCallId) {
      toast({
        title: "Select a Call",
        description: "Please select a voice call to generate history from.",
        variant: "destructive"
      });
      return;
    }
    generateFromCallMutation.mutate({ callId: selectedCallId, gender: inputGender });
  };

  const handleGenerateFromTranscript = () => {
    if (!manualTranscript.trim()) {
      toast({
        title: "Enter Transcript",
        description: "Please enter a transcript to generate history from.",
        variant: "destructive"
      });
      return;
    }
    if (!inputPatientName.trim()) {
      toast({
        title: "Enter Patient Name",
        description: "Please enter the patient's name.",
        variant: "destructive"
      });
      return;
    }
    generateFromTranscriptMutation.mutate({
      transcript: manualTranscript,
      name: inputPatientName,
      gender: inputGender
    });
  };

  const copyToClipboard = () => {
    if (generatedHistory) {
      navigator.clipboard.writeText(generatedHistory);
      toast({
        title: "Copied",
        description: "History copied to clipboard."
      });
    }
  };

  const downloadHistory = () => {
    if (generatedHistory) {
      const blob = new Blob([generatedHistory], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `patient-history-${inputPatientName.replace(/\s+/g, "-")}-${new Date().toISOString().split("T")[0]}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return "N/A";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600" />
            CONEXEM Patient History Generator
          </CardTitle>
          <CardDescription>
            Generate structured patient history from voice agent calls or manual transcripts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="voice-calls" className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                From Voice Calls
              </TabsTrigger>
              <TabsTrigger value="manual" className="flex items-center gap-2">
                <Clipboard className="h-4 w-4" />
                Manual Entry
              </TabsTrigger>
            </TabsList>

            <TabsContent value="voice-calls" className="space-y-4 mt-4">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Patient Gender</Label>
                    <Select value={inputGender} onValueChange={(v) => setInputGender(v as "male" | "female")}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Select Voice Call</Label>
                  {loadingCalls ? (
                    <div className="flex items-center justify-center py-8">
                      <RefreshCw className="h-6 w-6 animate-spin text-slate-400" />
                    </div>
                  ) : voiceCalls.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      No voice calls found. Voice calls with transcripts will appear here.
                    </div>
                  ) : (
                    <ScrollArea className="h-[200px] border rounded-md">
                      <div className="space-y-2 p-2">
                        {voiceCalls.map((call) => (
                          <div
                            key={call.id}
                            className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                              selectedCallId === call.id
                                ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950"
                                : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                            }`}
                            onClick={() => setSelectedCallId(call.id)}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Phone className="h-4 w-4 text-slate-500" />
                                <span className="font-medium">
                                  {call.patientName || call.callerNumber}
                                </span>
                              </div>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                call.callStatus === "completed" 
                                  ? "bg-green-100 text-green-700"
                                  : "bg-yellow-100 text-yellow-700"
                              }`}>
                                {call.callStatus}
                              </span>
                            </div>
                            <div className="flex items-center gap-4 mt-2 text-sm text-slate-500">
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatDuration(call.callDuration)}
                              </span>
                              <span>
                                {new Date(call.createdAt).toLocaleDateString()}
                              </span>
                              {call.transcript ? (
                                <span className="text-green-600">Has transcript</span>
                              ) : (
                                <span className="text-red-500">No transcript</span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  )}
                </div>

                <Button 
                  onClick={handleGenerateFromCall}
                  disabled={!selectedCallId || generateFromCallMutation.isPending}
                  className="w-full bg-indigo-600 hover:bg-indigo-700"
                >
                  {generateFromCallMutation.isPending ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <FileText className="h-4 w-4 mr-2" />
                      Generate History from Call
                    </>
                  )}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="manual" className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Patient Name</Label>
                  <input
                    type="text"
                    value={inputPatientName}
                    onChange={(e) => setInputPatientName(e.target.value)}
                    placeholder="John Smith"
                    className="w-full px-3 py-2 border rounded-md"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Patient Gender</Label>
                  <Select value={inputGender} onValueChange={(v) => setInputGender(v as "male" | "female")}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Voice Call Transcript</Label>
                <Textarea
                  value={manualTranscript}
                  onChange={(e) => setManualTranscript(e.target.value)}
                  placeholder="Paste the voice call transcript here..."
                  className="min-h-[200px]"
                />
              </div>

              <Button 
                onClick={handleGenerateFromTranscript}
                disabled={generateFromTranscriptMutation.isPending}
                className="w-full bg-indigo-600 hover:bg-indigo-700"
              >
                {generateFromTranscriptMutation.isPending ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <FileText className="h-4 w-4 mr-2" />
                    Generate History from Transcript
                  </>
                )}
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {generatedHistory && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-green-600" />
                Generated Patient History
              </CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={copyToClipboard}>
                  <Copy className="h-4 w-4 mr-1" />
                  Copy
                </Button>
                <Button variant="outline" size="sm" onClick={downloadHistory}>
                  <Download className="h-4 w-4 mr-1" />
                  Download
                </Button>
                {onSaveToPatient && patientId && (
                  <Button 
                    size="sm" 
                    className="bg-green-600 hover:bg-green-700"
                    onClick={() => onSaveToPatient(historyData)}
                  >
                    <Save className="h-4 w-4 mr-1" />
                    Save to Patient
                  </Button>
                )}
              </div>
            </div>
            <CardDescription>
              CONEXEM-formatted patient history ready for documentation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[500px] border rounded-lg p-4 bg-slate-50 dark:bg-slate-900">
              <pre className="whitespace-pre-wrap font-mono text-sm">
                {generatedHistory}
              </pre>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default PatientHistoryViewer;
