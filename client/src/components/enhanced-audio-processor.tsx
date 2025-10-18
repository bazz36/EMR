import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Volume2, VolumeX, Mic, MicOff, Phone, PhoneCall } from "lucide-react";

interface EnhancedAudioProcessorProps {
  isRecording: boolean;
  audioLevel: number;
  onAudioSettingsChange: (settings: AudioSettings) => void;
}

interface AudioSettings {
  speakerphoneMode: boolean;
  gainBoost: number;
  noiseReduction: boolean;
  autoLeveling: boolean;
  sensitivity: number;
}

export default function EnhancedAudioProcessor({
  isRecording,
  audioLevel,
  onAudioSettingsChange
}: EnhancedAudioProcessorProps) {
  const [settings, setSettings] = useState<AudioSettings>({
    speakerphoneMode: false,
    gainBoost: 2.5,
    noiseReduction: false,
    autoLeveling: true,
    sensitivity: 0.3
  });

  const [detectedSpeaker, setDetectedSpeaker] = useState<"Near" | "Far" | "None">("None");
  const [audioQuality, setAudioQuality] = useState<"Excellent" | "Good" | "Fair" | "Poor">("Good");
  const previousLevelRef = useRef<number>(0);
  const stabilityCounterRef = useRef<number>(0);

  // Analyze audio characteristics to detect speakerphone scenarios
  useEffect(() => {
    if (!isRecording) {
      setDetectedSpeaker("None");
      return;
    }

    const levelDifference = Math.abs(audioLevel - previousLevelRef.current);
    
    // Detect if audio is coming from far away (speakerphone)
    if (audioLevel > 0.1 && audioLevel < 0.4 && levelDifference < 0.1) {
      stabilityCounterRef.current++;
      if (stabilityCounterRef.current > 10) {
        setDetectedSpeaker("Far");
        setAudioQuality(audioLevel > 0.25 ? "Good" : "Fair");
      }
    } else if (audioLevel > 0.4) {
      setDetectedSpeaker("Near");
      setAudioQuality("Excellent");
      stabilityCounterRef.current = 0;
    } else if (audioLevel < 0.05) {
      setDetectedSpeaker("None");
      setAudioQuality("Poor");
      stabilityCounterRef.current = 0;
    }

    previousLevelRef.current = audioLevel;
  }, [audioLevel, isRecording]);

  // Auto-adjust settings based on detected speaker distance
  useEffect(() => {
    if (detectedSpeaker === "Far" && !settings.speakerphoneMode) {
      const newSettings = {
        ...settings,
        speakerphoneMode: true,
        gainBoost: 3.5,
        sensitivity: 0.2,
        autoLeveling: true
      };
      setSettings(newSettings);
      onAudioSettingsChange(newSettings);
    } else if (detectedSpeaker === "Near" && settings.speakerphoneMode) {
      const newSettings = {
        ...settings,
        speakerphoneMode: false,
        gainBoost: 2.0,
        sensitivity: 0.3
      };
      setSettings(newSettings);
      onAudioSettingsChange(newSettings);
    }
  }, [detectedSpeaker, settings.speakerphoneMode, onAudioSettingsChange]);

  const handleSettingChange = (key: keyof AudioSettings, value: any) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    onAudioSettingsChange(newSettings);
  };

  const getSpeakerIcon = () => {
    switch (detectedSpeaker) {
      case "Near": return <Mic className="h-4 w-4" />;
      case "Far": return <Phone className="h-4 w-4" />;
      default: return <MicOff className="h-4 w-4" />;
    }
  };

  const getSpeakerColor = () => {
    switch (detectedSpeaker) {
      case "Near": return "bg-green-500";
      case "Far": return "bg-blue-500";
      default: return "bg-gray-400";
    }
  };

  const getQualityColor = () => {
    switch (audioQuality) {
      case "Excellent": return "text-green-600";
      case "Good": return "text-blue-600";
      case "Fair": return "text-yellow-600";
      case "Poor": return "text-red-600";
    }
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="h-5 w-5" />
            Audio Enhancement
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="flex items-center gap-1">
              {getSpeakerIcon()}
              {detectedSpeaker === "None" ? "Listening..." : `${detectedSpeaker} Speaker`}
            </Badge>
            <Badge variant="outline" className={getQualityColor()}>
              {audioQuality}
            </Badge>
          </div>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Audio Level Indicator */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Audio Level</Label>
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div 
                className={`h-2 rounded-full transition-all duration-150 ${getSpeakerColor()}`}
                style={{ width: `${Math.min(audioLevel * 100, 100)}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground min-w-[3rem]">
              {Math.round(audioLevel * 100)}%
            </span>
          </div>
        </div>

        {/* Speakerphone Mode Toggle */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="speakerphone-mode">Speakerphone Mode</Label>
            <p className="text-xs text-muted-foreground">
              Optimizes for distant voices and phone calls
            </p>
          </div>
          <Switch
            id="speakerphone-mode"
            checked={settings.speakerphoneMode}
            onCheckedChange={(checked) => handleSettingChange('speakerphoneMode', checked)}
          />
        </div>

        {/* Gain Boost */}
        <div className="space-y-2">
          <Label htmlFor="gain-boost">
            Voice Amplification: {settings.gainBoost.toFixed(1)}x
          </Label>
          <Slider
            id="gain-boost"
            min={1}
            max={5}
            step={0.1}
            value={[settings.gainBoost]}
            onValueChange={(value) => handleSettingChange('gainBoost', value[0])}
            className="w-full"
          />
          <p className="text-xs text-muted-foreground">
            Higher values boost quiet voices (recommended: 3.5x for speakerphone)
          </p>
        </div>

        {/* Sensitivity */}
        <div className="space-y-2">
          <Label htmlFor="sensitivity">
            Detection Sensitivity: {Math.round(settings.sensitivity * 100)}%
          </Label>
          <Slider
            id="sensitivity"
            min={0.1}
            max={0.8}
            step={0.05}
            value={[settings.sensitivity]}
            onValueChange={(value) => handleSettingChange('sensitivity', value[0])}
            className="w-full"
          />
          <p className="text-xs text-muted-foreground">
            Lower values catch quieter speech (recommended: 20% for speakerphone)
          </p>
        </div>

        {/* Additional Settings */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="auto-leveling">Auto-Leveling</Label>
            <p className="text-xs text-muted-foreground">
              Automatically adjusts volume levels
            </p>
          </div>
          <Switch
            id="auto-leveling"
            checked={settings.autoLeveling}
            onCheckedChange={(checked) => handleSettingChange('autoLeveling', checked)}
          />
        </div>

        {/* Status and Tips */}
        {detectedSpeaker === "Far" && (
          <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
            <div className="flex items-start gap-2">
              <PhoneCall className="h-4 w-4 text-blue-600 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-blue-700 dark:text-blue-300">
                  Speakerphone Detected
                </p>
                <p className="text-blue-600 dark:text-blue-400 mt-1">
                  Audio settings automatically optimized for distant voices. 
                  For best results, ask speakers to speak clearly and avoid background noise.
                </p>
              </div>
            </div>
          </div>
        )}

        {audioQuality === "Poor" && isRecording && (
          <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
            <div className="flex items-start gap-2">
              <MicOff className="h-4 w-4 text-red-600 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-red-700 dark:text-red-300">
                  Low Audio Quality
                </p>
                <p className="text-red-600 dark:text-red-400 mt-1">
                  Increase microphone volume or move closer to the microphone for better transcription accuracy.
                </p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}