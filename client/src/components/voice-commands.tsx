import { useEffect, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";

interface VoiceCommandsProps {
  onNewPatient: () => void;
  onSaveNote: () => void;
  onGenerateNote: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  isEnabled: boolean;
}

interface VoiceCommand {
  phrase: string;
  action: () => void;
  description: string;
}

export default function VoiceCommands({
  onNewPatient,
  onSaveNote,
  onGenerateNote,
  onStartRecording,
  onStopRecording,
  isEnabled
}: VoiceCommandsProps) {
  const [isListening, setIsListening] = useState(false);
  const [lastCommand, setLastCommand] = useState<string>("");
  const { toast } = useToast();

  const commands: VoiceCommand[] = [
    { phrase: "create new patient", action: onNewPatient, description: "Create new patient" },
    { phrase: "save note", action: onSaveNote, description: "Save current note" },
    { phrase: "generate medical note", action: onGenerateNote, description: "Generate structured note" },
    { phrase: "start recording", action: onStartRecording, description: "Begin transcription" },
    { phrase: "stop recording", action: onStopRecording, description: "End transcription" },
    { phrase: "finalize note", action: onSaveNote, description: "Finalize and save" }
  ];

  useEffect(() => {
    if (!isEnabled || !('webkitSpeechRecognition' in window)) return;

    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onend = () => {
      setIsListening(false);
      if (isEnabled) {
        // Restart recognition to keep listening for commands
        setTimeout(() => recognition.start(), 1000);
      }
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase().trim();
      
      const matchedCommand = commands.find(cmd => 
        transcript.includes(cmd.phrase.toLowerCase())
      );

      if (matchedCommand) {
        setLastCommand(matchedCommand.phrase);
        matchedCommand.action();
        toast({
          title: "Voice Command Executed",
          description: `Executed: ${matchedCommand.description}`
        });
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Voice command error:', event.error);
    };

    if (isEnabled) {
      recognition.start();
    }

    return () => {
      recognition.stop();
    };
  }, [isEnabled, commands]);

  if (!isEnabled) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-white border border-gray-300 rounded-lg p-3 shadow-lg max-w-xs">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-sm font-semibold text-gray-800">Voice Commands</h4>
        <Badge variant={isListening ? "default" : "secondary"} className="text-xs">
          {isListening ? "Listening" : "Inactive"}
        </Badge>
      </div>
      
      {lastCommand && (
        <div className="text-xs text-green-600 mb-2">
          Last: "{lastCommand}"
        </div>
      )}
      
      <div className="space-y-1 text-xs text-gray-600">
        {commands.slice(0, 3).map((cmd, idx) => (
          <div key={idx} className="flex justify-between">
            <span>"{cmd.phrase}"</span>
          </div>
        ))}
        <div className="text-xs text-gray-400 pt-1 border-t">
          Say commands clearly for hands-free operation
        </div>
      </div>
    </div>
  );
}