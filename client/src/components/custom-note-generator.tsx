import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Brain, FileText, Lightbulb, CheckCircle, Upload, Download, RefreshCw } from "lucide-react";

interface CustomNoteGeneratorProps {
  transcript: string;
  currentPatient?: any;
  currentSession?: any;
  isVisible: boolean;
}

export default function CustomNoteGenerator({
  transcript,
  currentPatient,
  currentSession,
  isVisible
}: CustomNoteGeneratorProps) {
  const [activeTab, setActiveTab] = useState("generate");
  const [doctorId] = useState(1); // Would get from authentication
  const [sampleNotes, setSampleNotes] = useState<Array<{
    transcript: string;
    doctorNote: string;
    procedureType: string;
  }>>([]);
  const [newSampleNote, setNewSampleNote] = useState({
    transcript: "",
    doctorNote: "",
    procedureType: ""
  });
  const [generatedNote, setGeneratedNote] = useState<{
    generatedNote: string;
    confidence: number;
    styleMatch: number;
    sections: Record<string, string>;
  } | null>(null);

  const { toast } = useToast();

interface WritingStyle {
  confidence: number;
  styleCharacteristics: {
    formality: string;
    verbosity: string;
    terminology: string;
    structure: string;
    commonPhrases: string[];
  };
}

interface Template {
  id: string;
  name: string;
}

  // Get doctor's writing style
  const { data: writingStyle, isLoading: styleLoading } = useQuery<WritingStyle>({
    queryKey: ['/api/notes/doctor-style', doctorId],
    enabled: isVisible
  });

  // Get doctor's templates
  const { data: templates = [], isLoading: templatesLoading } = useQuery<Template[]>({
    queryKey: ['/api/notes/templates', doctorId],
    enabled: isVisible
  });

  // Learn writing style mutation
  const learnStyleMutation = useMutation({
    mutationFn: async () => {
      if (sampleNotes.length === 0) {
        throw new Error("At least one sample note is required");
      }

      const response = await apiRequest("POST", "/api/notes/learn-style", {
        doctorId,
        doctorName: "Dr. Provider", // Would get from user profile
        sampleNotes
      });
      return response.json();
    },
    onSuccess: (style) => {
      toast({
        title: "Writing Style Learned",
        description: `Style analysis complete with ${Math.round(style.confidence * 100)}% confidence`,
      });
      setActiveTab("generate");
    },
    onError: (error: any) => {
      toast({
        title: "Style Learning Failed",
        description: error.message || "Failed to learn writing style",
        variant: "destructive"
      });
    }
  });

  // Generate custom note mutation
  const generateNoteMutation = useMutation({
    mutationFn: async (templateId?: string) => {
      if (!transcript) {
        throw new Error("Transcript is required");
      }

      const response = await apiRequest("POST", "/api/notes/generate-custom", {
        transcript,
        doctorId,
        procedureType: currentSession?.procedure || 'General Consultation',
        patientInfo: currentPatient,
        sessionData: currentSession,
        useCustomStyle: true,
        templateId
      });
      return response.json();
    },
    onSuccess: (result) => {
      setGeneratedNote(result);
      toast({
        title: "Custom Note Generated",
        description: `Generated with ${Math.round(result.styleMatch * 100)}% style match`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Note Generation Failed",
        description: error.message || "Failed to generate custom note",
        variant: "destructive"
      });
    }
  });

  const addSampleNote = () => {
    if (newSampleNote.transcript && newSampleNote.doctorNote && newSampleNote.procedureType) {
      setSampleNotes([...sampleNotes, { ...newSampleNote }]);
      setNewSampleNote({ transcript: "", doctorNote: "", procedureType: "" });
      toast({
        title: "Sample Note Added",
        description: "Sample note added to training data",
      });
    } else {
      toast({
        title: "Incomplete Information",
        description: "Please fill in all fields for the sample note",
        variant: "destructive"
      });
    }
  };

  const removeSampleNote = (index: number) => {
    setSampleNotes(sampleNotes.filter((_, i) => i !== index));
  };

  if (!isVisible) return null;

  return (
    <Card className="w-full bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-green-500 rounded-lg">
              <Brain className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-xl font-bold text-green-900 dark:text-green-100">
                Custom Note Generator
              </CardTitle>
              <CardDescription className="text-green-700 dark:text-green-300">
                AI learns your writing style and generates notes in your voice
              </CardDescription>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {writingStyle && (
              <Badge variant="outline" className="border-green-500 text-green-600">
                Style Learned: {Math.round(writingStyle.confidence * 100)}%
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.location.reload()}
              className="bg-white dark:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 bg-white dark:bg-slate-800">
            <TabsTrigger value="learn" className="text-xs">
              <Upload className="h-3 w-3 mr-1" />
              Learn Style
              {sampleNotes.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                  {sampleNotes.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="generate" className="text-xs">
              <Brain className="h-3 w-3 mr-1" />
              Generate
              {writingStyle && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                  Ready
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="review" className="text-xs">
              <FileText className="h-3 w-3 mr-1" />
              Review
              {generatedNote && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                  Generated
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="learn" className="mt-4">
            <div className="space-y-4">
              <div className="p-4 bg-green-50 dark:bg-green-900/30 rounded-lg border border-green-200 dark:border-green-700">
                <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2 flex items-center">
                  <Lightbulb className="h-4 w-4 mr-2" />
                  Upload Your Sample Notes
                </h4>
                <p className="text-green-700 dark:text-green-300 text-sm mb-3">
                  Provide examples of notes you've written to train the AI to match your unique writing style, 
                  terminology preferences, and documentation format.
                </p>
                
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="procedure-type" className="text-green-800 dark:text-green-200">
                      Procedure Type
                    </Label>
                    <Input
                      id="procedure-type"
                      value={newSampleNote.procedureType}
                      onChange={(e) => setNewSampleNote({...newSampleNote, procedureType: e.target.value})}
                      placeholder="e.g., Knee Arthroscopy, Hip Replacement"
                      className="bg-white dark:bg-slate-800"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="sample-transcript" className="text-green-800 dark:text-green-200">
                      Original Transcript/Audio Content
                    </Label>
                    <Textarea
                      id="sample-transcript"
                      value={newSampleNote.transcript}
                      onChange={(e) => setNewSampleNote({...newSampleNote, transcript: e.target.value})}
                      placeholder="Paste the original conversation or session content..."
                      className="bg-white dark:bg-slate-800 h-20"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="doctor-note" className="text-green-800 dark:text-green-200">
                      Your Final Note
                    </Label>
                    <Textarea
                      id="doctor-note"
                      value={newSampleNote.doctorNote}
                      onChange={(e) => setNewSampleNote({...newSampleNote, doctorNote: e.target.value})}
                      placeholder="Paste your final note as you wrote it..."
                      className="bg-white dark:bg-slate-800 h-32"
                    />
                  </div>
                  
                  <Button
                    onClick={addSampleNote}
                    className="w-full bg-green-600 hover:bg-green-700"
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    Add Sample Note
                  </Button>
                </div>
              </div>

              {sampleNotes.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-semibold text-green-900 dark:text-green-100">
                    Training Data ({sampleNotes.length} samples)
                  </h4>
                  <ScrollArea className="h-40">
                    {sampleNotes.map((note, index) => (
                      <div key={index} className="p-3 bg-white dark:bg-slate-800 rounded-lg border mb-2">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-sm">{note.procedureType}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeSampleNote(index)}
                            className="text-red-600 hover:text-red-800"
                          >
                            Remove
                          </Button>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                          Note: {note.doctorNote.substring(0, 100)}...
                        </p>
                      </div>
                    ))}
                  </ScrollArea>
                  
                  <Button
                    onClick={() => learnStyleMutation.mutate()}
                    disabled={learnStyleMutation.isPending}
                    className="w-full bg-green-600 hover:bg-green-700"
                  >
                    {learnStyleMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                        Learning Your Style...
                      </>
                    ) : (
                      <>
                        <Brain className="h-4 w-4 mr-2" />
                        Learn Writing Style
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="generate" className="mt-4">
            <div className="space-y-4">
              {writingStyle ? (
                <div className="p-4 bg-green-50 dark:bg-green-900/30 rounded-lg border border-green-200 dark:border-green-700">
                  <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2 flex items-center">
                    <CheckCircle className="h-4 w-4 mr-2 text-green-600" />
                    Your Writing Style Profile
                  </h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium">Formality:</span> {writingStyle.styleCharacteristics.formality}
                    </div>
                    <div>
                      <span className="font-medium">Detail Level:</span> {writingStyle.styleCharacteristics.verbosity}
                    </div>
                    <div>
                      <span className="font-medium">Terminology:</span> {writingStyle.styleCharacteristics.terminology}
                    </div>
                    <div>
                      <span className="font-medium">Structure:</span> {writingStyle.styleCharacteristics.structure}
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className="font-medium text-sm">Common Phrases:</span>
                    <p className="text-xs text-green-700 dark:text-green-300">
                      {writingStyle.styleCharacteristics.commonPhrases.slice(0, 3).join(', ')}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-yellow-50 dark:bg-yellow-900/30 rounded-lg border border-yellow-200 dark:border-yellow-700">
                  <h4 className="font-semibold text-yellow-900 dark:text-yellow-100 mb-2">
                    No Writing Style Learned Yet
                  </h4>
                  <p className="text-yellow-700 dark:text-yellow-300 text-sm">
                    Upload sample notes in the "Learn Style" tab to train the AI to write in your unique style.
                  </p>
                </div>
              )}

              {templates && templates.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold text-green-900 dark:text-green-100">Your Custom Templates</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {templates.map((template: any) => (
                      <Button
                        key={template.id}
                        variant="outline"
                        size="sm"
                        onClick={() => generateNoteMutation.mutate(template.id)}
                        disabled={generateNoteMutation.isPending || !transcript}
                        className="text-xs"
                      >
                        {template.name}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              <Button
                onClick={() => generateNoteMutation.mutate(undefined)}
                disabled={generateNoteMutation.isPending || !transcript || !writingStyle}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                {generateNoteMutation.isPending ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Generating Custom Note...
                  </>
                ) : (
                  <>
                    <Brain className="h-4 w-4 mr-2" />
                    Generate Note in My Style
                  </>
                )}
              </Button>

              {!transcript && (
                <p className="text-center text-green-600 dark:text-green-400 text-sm">
                  Start recording or provide a transcript to generate a custom note.
                </p>
              )}
            </div>
          </TabsContent>

          <TabsContent value="review" className="mt-4">
            {generatedNote ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-green-900 dark:text-green-100">Generated Note</h4>
                  <div className="flex space-x-2">
                    <Badge variant="outline" className="border-green-500 text-green-600">
                      Style Match: {Math.round(generatedNote.styleMatch * 100)}%
                    </Badge>
                    <Badge variant="outline" className="border-green-500 text-green-600">
                      Confidence: {Math.round(generatedNote.confidence * 100)}%
                    </Badge>
                  </div>
                </div>

                <ScrollArea className="h-64">
                  <div className="p-4 bg-white dark:bg-slate-800 rounded-lg border whitespace-pre-wrap">
                    {generatedNote.generatedNote}
                  </div>
                </ScrollArea>

                {Object.keys(generatedNote.sections).length > 0 && (
                  <div className="space-y-2">
                    <h5 className="font-medium text-green-900 dark:text-green-100">Note Sections</h5>
                    <div className="grid grid-cols-1 gap-2">
                      {Object.entries(generatedNote.sections).map(([section, content]) => (
                        <div key={section} className="p-2 bg-green-50 dark:bg-green-900/30 rounded border">
                          <h6 className="font-semibold text-xs text-green-800 dark:text-green-200 mb-1">
                            {section.replace('_', ' ').toUpperCase()}
                          </h6>
                          <p className="text-xs text-green-700 dark:text-green-300">{content}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex space-x-2">
                  <Button className="flex-1 bg-green-600 hover:bg-green-700">
                    <CheckCircle className="h-4 w-4 mr-2" />
                    Accept Note
                  </Button>
                  <Button variant="outline" className="flex-1">
                    <Download className="h-4 w-4 mr-2" />
                    Export
                  </Button>
                  <Button variant="outline" className="flex-1">
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Regenerate
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-green-300 mx-auto mb-4" />
                <p className="text-green-600 dark:text-green-400">
                  No note generated yet. Go to the Generate tab to create a custom note.
                </p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}