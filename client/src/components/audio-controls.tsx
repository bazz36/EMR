import { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useContinuousSpeech } from "@/hooks/use-continuous-speech";
import { useAudioRecorder } from "@/hooks/use-audio-recorder";

interface AudioControlsProps {
  isRecording: boolean;
  duration: number;
  onRecordingChange: (recording: boolean) => void;
  onDurationChange: React.Dispatch<React.SetStateAction<number>>;
  onTranscriptionUpdate: (text: string) => void;
  onAudioBlobUpdate?: (blob: Blob | null) => void;
  onAudioLevelChange?: (level: number) => void;
}

export default function AudioControls({
  isRecording,
  duration,
  onRecordingChange,
  onDurationChange,
  onTranscriptionUpdate,
  onAudioBlobUpdate,
  onAudioLevelChange
}: AudioControlsProps) {
  const [isPaused, setIsPaused] = useState(false);
  const durationIntervalRef = useRef<NodeJS.Timeout>();

  const continuousSpeech = useContinuousSpeech({
    onTranscriptUpdate: onTranscriptionUpdate,
    maxSessionDuration: 120, // 2 hours for long clinic sessions
    autoRestartDelay: 500
  });

  const {
    audioLevel,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    getAudioBlob
  } = useAudioRecorder();

  // Update audio level in dashboard
  useEffect(() => {
    if (onAudioLevelChange) {
      onAudioLevelChange(audioLevel);
    }
  }, [audioLevel, onAudioLevelChange]);

  // Update duration from continuous speech session
  useEffect(() => {
    onDurationChange(continuousSpeech.sessionDuration);
  }, [continuousSpeech.sessionDuration, onDurationChange]);

  const handleStartRecording = async () => {
    try {
      await startRecording();
      continuousSpeech.startSession();
      onRecordingChange(true);
      setIsPaused(false);
      console.log('Started long clinic session with continuous speech recognition');
    } catch (error) {
      console.error("Failed to start recording:", error);
      // Provide user feedback for microphone permission issues
      const errorMessage = error instanceof Error ? error.name : 'Unknown';
      if (errorMessage === 'NotAllowedError') {
        alert("Microphone access denied. Please allow microphone permissions and try again.");
      } else if (errorMessage === 'NotFoundError') {
        alert("No microphone found. Please connect a microphone and try again.");
      } else {
        alert("Failed to start recording. Please check your microphone and try again.");
      }
    }
  };

  const handleStopRecording = () => {
    stopRecording();
    continuousSpeech.stopSession();
    onRecordingChange(false);
    setIsPaused(false);
    onDurationChange(0);
    
    // Get audio blob for speaker diarization
    const audioBlob = getAudioBlob();
    if (audioBlob && onAudioBlobUpdate) {
      onAudioBlobUpdate(audioBlob);
    }
    
    console.log('Stopped long clinic session', {
      wordCount: continuousSpeech.wordCount,
      duration: continuousSpeech.sessionDuration
    });
  };

  const handlePauseResume = () => {
    if (isPaused) {
      resumeRecording();
      continuousSpeech.resumeSession();
      setIsPaused(false);
      console.log('Resumed long clinic session');
    } else {
      pauseRecording();
      continuousSpeech.pauseSession();
      setIsPaused(true);
      console.log('Paused long clinic session');
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Audio visualization component
  const AudioWaveform = () => {
    const waveformBars = Array.from({ length: 8 }, (_, i) => (
      <div
        key={i}
        className={`w-1 bg-blue-600 rounded-full transition-all duration-150 ${
          isRecording && !isPaused ? 'animate-pulse' : ''
        }`}
        style={{
          height: isRecording ? `${Math.max(4, audioLevel * 40 + Math.random() * 20)}px` : '8px',
          animationDelay: `${i * 0.1}s`
        }}
      />
    ));

    return (
      <div className="flex items-end space-x-1 justify-center">
        {waveformBars}
      </div>
    );
  };

  return (
    <Card className="card-hover transition-enhanced relative">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900 gradient-text">Audio Control</h3>
          <div className="flex items-center space-x-2 text-sm">
            <div className={`w-2 h-2 rounded-full pulse-enhanced ${
              continuousSpeech.isActive ? 'bg-green-500' : 'bg-gray-400'
            }`}></div>
            <span className="text-slate-600">
              Audio Quality: {continuousSpeech.isActive ? 'Excellent' : 'Standby'}
            </span>
          </div>
        </div>
        
        {/* Waveform Visualization */}
        <div className="mb-6">
          <div className="bg-slate-100 rounded-lg p-4 h-20 flex items-center justify-center">
            <AudioWaveform />
          </div>
        </div>

        {/* Control Buttons */}
        <div className="flex items-center justify-center space-x-4">
          <Button
            onClick={isRecording ? handleStopRecording : handleStartRecording}
            className={`w-16 h-16 rounded-full shadow-lg transition-colors animate-button pulse-enhanced ${
              isRecording
                ? 'bg-red-500 hover:bg-red-600 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            <i className={`text-xl ${
              isRecording ? 'fas fa-stop' : 'fas fa-microphone'
            }`}></i>
          </Button>
          
          {isRecording && (
            <Button
              onClick={handlePauseResume}
              className="w-12 h-12 bg-slate-300 text-slate-600 rounded-full hover:bg-slate-400 transition-colors"
            >
              <i className={`fas ${isPaused ? 'fa-play' : 'fa-pause'}`}></i>
            </Button>
          )}
        </div>

        {/* Recording Status */}
        <div className="mt-4 text-center">
          <p className="text-sm text-slate-600">
            Session Duration: 
            <span className="font-mono ml-1">{formatDuration(duration)}</span>
          </p>
          {isRecording && (
            <p className="text-sm text-red-500 mt-1">
              <span className="animate-pulse">●</span> Recording in progress
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
