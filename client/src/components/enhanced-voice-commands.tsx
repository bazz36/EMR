import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Mic, MicOff, Brain, Command, Zap, HelpCircle, CheckCircle, AlertCircle } from "lucide-react";

interface VoiceCommand {
  command: string;
  aliases: string[];
  category: 'navigation' | 'documentation' | 'patient' | 'clinical' | 'workflow' | 'automation';
  description: string;
  parameters?: string[];
  examples: string[];
  action: string;
}

interface VoiceCommandResult {
  recognized: boolean;
  command?: VoiceCommand;
  action: string;
  parameters?: Record<string, any>;
  confidence: number;
  response: string;
}

interface EnhancedVoiceCommandsProps {
  isEnabled: boolean;
  onToggle: () => void;
  context: {
    currentPatient?: any;
    currentSession?: any;
    isRecording?: boolean;
    transcriptionContent?: string;
  };
}

export default function EnhancedVoiceCommands({
  isEnabled,
  onToggle,
  context
}: EnhancedVoiceCommandsProps) {
  const [isListening, setIsListening] = useState(false);
  const [lastCommand, setLastCommand] = useState<string>("");
  const [commandHistory, setCommandHistory] = useState<Array<{
    command: string;
    result: VoiceCommandResult;
    timestamp: Date;
  }>>([]);
  const [availableCommands, setAvailableCommands] = useState<Record<string, VoiceCommand[]>>({});
  const [recognition, setRecognition] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("commands");
  const { toast } = useToast();

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      
      recognitionInstance.continuous = true;
      recognitionInstance.interimResults = false;
      recognitionInstance.lang = 'en-US';
      
      recognitionInstance.onresult = (event: any) => {
        const lastResult = event.results[event.results.length - 1];
        if (lastResult.isFinal) {
          const transcript = lastResult[0].transcript.toLowerCase().trim();
          
          // Check for wake word "computer" or "orthopal"
          if (transcript.includes('computer') || transcript.includes('orthopal')) {
            handleVoiceCommand(transcript);
          }
        }
      };
      
      recognitionInstance.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };
      
      recognitionInstance.onend = () => {
        if (isEnabled && isListening) {
          // Restart recognition if it was supposed to be active
          recognitionInstance.start();
        }
      };
      
      setRecognition(recognitionInstance);
    }
  }, []);

  // Load available commands
  const { mutate: loadCommands } = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("GET", "/api/voice/commands");
      return response.json();
    },
    onSuccess: (data) => {
      setAvailableCommands(data);
    }
  });

  // Process voice command
  const { mutate: processCommand } = useMutation({
    mutationFn: async (spokenText: string) => {
      const response = await apiRequest("POST", "/api/voice/process-command", {
        spokenText,
        context
      });
      return response.json();
    },
    onSuccess: (result: VoiceCommandResult, spokenText: string) => {
      setLastCommand(spokenText);
      setCommandHistory(prev => [{
        command: spokenText,
        result,
        timestamp: new Date()
      }, ...prev.slice(0, 9)]); // Keep last 10 commands

      if (result.recognized) {
        toast({
          title: "Voice Command Executed",
          description: result.response,
          duration: 3000
        });
        
        // Execute the actual action based on the command
        executeAction(result.action, result.parameters);
      } else {
        toast({
          title: "Command Not Recognized",
          description: result.response,
          variant: "destructive",
          duration: 3000
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Voice Command Error",
        description: "Failed to process voice command",
        variant: "destructive"
      });
    }
  });

  useEffect(() => {
    if (isEnabled && !isListening && recognition) {
      setIsListening(true);
      recognition.start();
      loadCommands();
    } else if (!isEnabled && isListening && recognition) {
      setIsListening(false);
      recognition.stop();
    }
  }, [isEnabled, recognition]);

  const handleVoiceCommand = (transcript: string) => {
    processCommand(transcript);
  };

  const executeAction = (action: string, parameters?: Record<string, any>) => {
    // Execute the actual functionality based on the voice command
    switch (action) {
      case 'NAVIGATE_DASHBOARD':
        window.location.href = '/dashboard';
        break;
      case 'NAVIGATE_PATIENTS':
        window.location.href = '/patients';
        break;
      case 'NAVIGATE_TEMPLATES':
        window.location.href = '/templates';
        break;
      case 'START_RECORDING':
        // Trigger recording start event
        window.dispatchEvent(new CustomEvent('voiceStartRecording'));
        break;
      case 'STOP_RECORDING':
        // Trigger recording stop event
        window.dispatchEvent(new CustomEvent('voiceStopRecording'));
        break;
      case 'SAVE_NOTE':
        // Trigger save note event
        window.dispatchEvent(new CustomEvent('saveTranscription'));
        break;
      case 'GENERATE_STRUCTURED_NOTE':
        // Trigger generate note event
        window.dispatchEvent(new CustomEvent('generateNote'));
        break;
      default:
        console.log('Executing action:', action, parameters);
    }
  };

  const getCommandsByCategory = () => {
    return availableCommands;
  };

  const getStatusColor = () => {
    if (!isEnabled) return 'bg-gray-500';
    if (isListening) return 'bg-green-500 animate-pulse';
    return 'bg-yellow-500';
  };

  const getStatusText = () => {
    if (!isEnabled) return 'Disabled';
    if (isListening) return 'Listening';
    return 'Ready';
  };

  if (!isEnabled) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <Button
          onClick={onToggle}
          variant="outline"
          size="lg"
          className="bg-white dark:bg-slate-800 shadow-lg hover:shadow-xl transition-all duration-200"
        >
          <Mic className="h-5 w-5 mr-2" />
          Enable Voice Commands
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Card className="w-96 bg-white dark:bg-slate-800 shadow-2xl border-2 border-purple-200 dark:border-purple-700">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full ${getStatusColor()}`}></div>
              <CardTitle className="text-lg font-bold text-purple-900 dark:text-purple-100">
                Voice Commands
              </CardTitle>
            </div>
            <div className="flex items-center space-x-2">
              <Badge variant="outline" className="border-purple-500 text-purple-600">
                {getStatusText()}
              </Badge>
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggle}
                className="text-purple-600 hover:text-purple-800"
              >
                <MicOff className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <CardDescription className="text-purple-700 dark:text-purple-300">
            Say "Computer" or "OrthoPal" followed by a command
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-3 bg-purple-50 dark:bg-purple-900/20">
              <TabsTrigger value="commands" className="text-xs">
                <Command className="h-3 w-3 mr-1" />
                Commands
              </TabsTrigger>
              <TabsTrigger value="history" className="text-xs">
                <Brain className="h-3 w-3 mr-1" />
                History
                {commandHistory.length > 0 && (
                  <Badge variant="secondary" className="ml-1 h-4 px-1 text-xs">
                    {commandHistory.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="help" className="text-xs">
                <HelpCircle className="h-3 w-3 mr-1" />
                Help
              </TabsTrigger>
            </TabsList>

            <TabsContent value="commands" className="mt-4">
              <ScrollArea className="h-64">
                <div className="space-y-4">
                  {Object.entries(getCommandsByCategory()).map(([category, commands]) => (
                    <div key={category}>
                      <h4 className="font-semibold text-purple-900 dark:text-purple-100 mb-2 capitalize flex items-center">
                        <Zap className="h-4 w-4 mr-2" />
                        {category.replace('_', ' ')}
                      </h4>
                      <div className="space-y-2">
                        {commands.slice(0, 3).map((command, index) => (
                          <div key={index} className="p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                            <div className="font-medium text-sm text-purple-800 dark:text-purple-200">
                              "{command.command}"
                            </div>
                            <div className="text-xs text-purple-600 dark:text-purple-400">
                              {command.description}
                            </div>
                            {command.examples.length > 0 && (
                              <div className="text-xs text-purple-500 mt-1">
                                Example: {command.examples[0]}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="history" className="mt-4">
              <ScrollArea className="h-64">
                <div className="space-y-3">
                  {commandHistory.length > 0 ? (
                    commandHistory.map((entry, index) => (
                      <div key={index} className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                            "{entry.command}"
                          </span>
                          <div className="flex items-center space-x-1">
                            {entry.result.recognized ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-red-500" />
                            )}
                            <span className="text-xs text-slate-500">
                              {entry.timestamp.toLocaleTimeString()}
                            </span>
                          </div>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {entry.result.response}
                        </div>
                        {entry.result.confidence && (
                          <div className="text-xs text-slate-500 mt-1">
                            Confidence: {Math.round(entry.result.confidence * 100)}%
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8">
                      <Brain className="h-8 w-8 text-purple-300 mx-auto mb-2" />
                      <p className="text-purple-600 dark:text-purple-400 text-sm">
                        No commands executed yet. Try saying "Computer, help" to get started.
                      </p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="help" className="mt-4">
              <ScrollArea className="h-64">
                <div className="space-y-3">
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">
                      Getting Started
                    </h4>
                    <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                      <li>• Say "Computer" or "OrthoPal" to activate</li>
                      <li>• Follow with your command</li>
                      <li>• Speak clearly and at normal pace</li>
                      <li>• Commands work in any order</li>
                    </ul>
                  </div>
                  
                  <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                    <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2">
                      Popular Commands
                    </h4>
                    <ul className="text-sm text-green-800 dark:text-green-200 space-y-1">
                      <li>• "Computer, start recording"</li>
                      <li>• "Computer, save note"</li>
                      <li>• "Computer, navigate to patients"</li>
                      <li>• "Computer, generate insights"</li>
                    </ul>
                  </div>
                  
                  <div className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                    <h4 className="font-semibold text-orange-900 dark:text-orange-100 mb-2">
                      Tips for Best Results
                    </h4>
                    <ul className="text-sm text-orange-800 dark:text-orange-200 space-y-1">
                      <li>• Use a quiet environment</li>
                      <li>• Speak directly toward microphone</li>
                      <li>• Wait for command confirmation</li>
                      <li>• Be specific with patient names</li>
                    </ul>
                  </div>
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}