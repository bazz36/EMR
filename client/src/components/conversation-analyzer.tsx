import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SpeakerSegment {
  speaker_id: string;
  role: string;
  text: string;
  start_time: number;
  end_time: number;
  confidence: number;
}

interface ConversationAnalysis {
  conversation_summary: string;
  patient_concerns: string[];
  doctor_assessments: string[];
  doctor_recommendations: string[];
  conversation_insights: string;
  role_based_transcript: Array<{
    speaker: string;
    text: string;
    timestamp: string;
  }>;
  soap_note: string;
}

interface ConversationAnalyzerProps {
  audioBlob: Blob | null;
  isVisible: boolean;
  onAnalysisComplete: (analysis: ConversationAnalysis) => void;
}

export default function ConversationAnalyzer({ 
  audioBlob, 
  isVisible, 
  onAnalysisComplete 
}: ConversationAnalyzerProps) {
  const [analysis, setAnalysis] = useState<ConversationAnalysis | null>(null);
  const [speakerSegments, setSpeakerSegments] = useState<SpeakerSegment[]>([]);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const { toast } = useToast();

  const diarizationMutation = useMutation({
    mutationFn: async (audioFile: Blob) => {
      // Convert blob to base64 for upload
      const arrayBuffer = await audioFile.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Audio = btoa(binary);
      
      const response = await apiRequest("POST", "/api/transcriptions/diarization", {
        audioData: base64Audio,
        audioFormat: "wav"
      });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        setSpeakerSegments(data.speaker_segments);
        setAnalysis(data.conversation_analysis);
        setAudioDuration(data.audio_duration);
        onAnalysisComplete(data.conversation_analysis);
        
        toast({
          title: "Conversation Analyzed",
          description: `Identified ${data.speaker_segments.filter((s: SpeakerSegment) => s.role === 'Doctor').length} doctor segments and ${data.speaker_segments.filter((s: SpeakerSegment) => s.role === 'Patient').length} patient segments`
        });
      } else {
        throw new Error(data.error || "Analysis failed");
      }
    },
    onError: (error) => {
      toast({
        title: "Analysis Failed",
        description: error instanceof Error ? error.message : "Failed to analyze conversation",
        variant: "destructive"
      });
    }
  });

  const handleAnalyzeConversation = () => {
    if (!audioBlob) {
      toast({
        title: "No Audio",
        description: "Please record audio before analyzing the conversation",
        variant: "destructive"
      });
      return;
    }
    
    diarizationMutation.mutate(audioBlob);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getSpeakerColor = (role: string) => {
    switch (role) {
      case 'Doctor': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Patient': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  if (!isVisible) return null;

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center">
            <i className="fas fa-users mr-2"></i>
            Conversation Analysis
          </CardTitle>
          <Button 
            onClick={handleAnalyzeConversation}
            disabled={!audioBlob || diarizationMutation.isPending}
            className="bg-purple-600 hover:bg-purple-700"
          >
            {diarizationMutation.isPending ? (
              <><i className="fas fa-spinner fa-spin mr-2"></i>Analyzing...</>
            ) : (
              <><i className="fas fa-brain mr-2"></i>Analyze Speakers</>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!analysis && !diarizationMutation.isPending && (
          <div className="text-center p-6 bg-gray-50 rounded-lg">
            <i className="fas fa-microphone-alt text-3xl text-gray-400 mb-3"></i>
            <p className="text-gray-600">
              Record a conversation and click "Analyze Speakers" to identify doctor and patient voices with intelligent conversation insights.
            </p>
          </div>
        )}

        {diarizationMutation.isPending && (
          <div className="text-center p-6 bg-blue-50 rounded-lg">
            <i className="fas fa-spinner fa-spin text-3xl text-blue-500 mb-3"></i>
            <p className="text-blue-700">
              Processing audio with speaker diarization and conversation analysis...
            </p>
          </div>
        )}

        {analysis && (
          <Tabs defaultValue="summary" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="summary">Summary</TabsTrigger>
              <TabsTrigger value="transcript">Transcript</TabsTrigger>
              <TabsTrigger value="insights">Insights</TabsTrigger>
              <TabsTrigger value="soap">SOAP Note</TabsTrigger>
            </TabsList>

            <TabsContent value="summary" className="space-y-4">
              <div className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-semibold text-blue-900 mb-2">Conversation Summary</h4>
                <p className="text-blue-800">{analysis.conversation_summary}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-green-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-green-900 mb-2 flex items-center">
                    <i className="fas fa-user-injured mr-2"></i>
                    Patient Concerns
                  </h4>
                  <ul className="space-y-1">
                    {analysis.patient_concerns.map((concern, index) => (
                      <li key={index} className="text-green-800 text-sm">
                        • {concern}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-purple-50 p-4 rounded-lg">
                  <h4 className="font-semibold text-purple-900 mb-2 flex items-center">
                    <i className="fas fa-user-md mr-2"></i>
                    Doctor Assessments
                  </h4>
                  <ul className="space-y-1">
                    {analysis.doctor_assessments.map((assessment, index) => (
                      <li key={index} className="text-purple-800 text-sm">
                        • {assessment}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="bg-orange-50 p-4 rounded-lg">
                <h4 className="font-semibold text-orange-900 mb-2 flex items-center">
                  <i className="fas fa-clipboard-list mr-2"></i>
                  Treatment Recommendations
                </h4>
                <ul className="space-y-1">
                  {analysis.doctor_recommendations.map((recommendation, index) => (
                    <li key={index} className="text-orange-800 text-sm">
                      • {recommendation}
                    </li>
                  ))}
                </ul>
              </div>
            </TabsContent>

            <TabsContent value="transcript" className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">Role-Based Transcript</h4>
                <Badge variant="outline">
                  Duration: {formatTime(audioDuration)}
                </Badge>
              </div>
              
              <ScrollArea className="h-96 w-full border rounded-lg p-4">
                <div className="space-y-3">
                  {analysis.role_based_transcript.map((entry, index) => (
                    <div key={index} className="flex flex-col space-y-1">
                      <div className="flex items-center space-x-2">
                        <Badge className={getSpeakerColor(entry.speaker)}>
                          {entry.speaker}
                        </Badge>
                        <span className="text-xs text-gray-500">{entry.timestamp}</span>
                      </div>
                      <p className="text-sm ml-4 text-gray-700">{entry.text}</p>
                      {index < analysis.role_based_transcript.length - 1 && (
                        <Separator className="my-2" />
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="insights" className="space-y-4">
              <div className="bg-yellow-50 p-4 rounded-lg">
                <h4 className="font-semibold text-yellow-900 mb-2 flex items-center">
                  <i className="fas fa-lightbulb mr-2"></i>
                  Conversation Insights
                </h4>
                <p className="text-yellow-800">{analysis.conversation_insights}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 p-3 rounded-lg text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {speakerSegments.filter(s => s.role === 'Doctor').length}
                  </div>
                  <div className="text-sm text-blue-800">Doctor Segments</div>
                </div>
                
                <div className="bg-green-50 p-3 rounded-lg text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {speakerSegments.filter(s => s.role === 'Patient').length}
                  </div>
                  <div className="text-sm text-green-800">Patient Segments</div>
                </div>
                
                <div className="bg-purple-50 p-3 rounded-lg text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {Math.round(speakerSegments.reduce((sum, s) => sum + s.confidence, 0) / speakerSegments.length * 100) || 0}%
                  </div>
                  <div className="text-sm text-purple-800">Avg Confidence</div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="soap" className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="font-semibold text-gray-900 mb-2 flex items-center">
                  <i className="fas fa-file-medical mr-2"></i>
                  Generated SOAP Note
                </h4>
                <pre className="text-sm text-gray-700 whitespace-pre-wrap font-mono">
                  {analysis.soap_note}
                </pre>
              </div>
            </TabsContent>
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}