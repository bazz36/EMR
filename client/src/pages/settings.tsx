import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/hooks/useAuth";
import { Copy, Check, ArrowLeft } from "lucide-react";
import Sidebar from "@/components/sidebar";

export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [copiedUserId, setCopiedUserId] = useState(false);
  const [settings, setSettings] = useState({
    // Audio Settings
    audioQuality: "high",
    noiseReduction: false, // Disabled for distant voice pickup
    autoGainControl: true,
    echoCancellation: true,
    microphoneSensitivity: [75],
    
    // Audio Enhancement Settings
    speakerphoneMode: true,
    gainBoost: 3.5,
    sensitivity: 0.2,
    autoLeveling: true,
    
    // Transcription Settings
    autoCorrect: true,
    medicalTermsOnly: false,
    confidenceThreshold: [80],
    languageModel: "en-US",
    autoSave: true,
    autoSaveInterval: [30],
    
    // Interface Settings
    fontSize: "medium",
    showWaveform: true,
    showConfidence: true,
    enableKeyboardShortcuts: true,
    
    // Privacy Settings
    retainAudioRecordings: false,
    shareAnonymousData: false,
    encryptTranscriptions: true,
    
    // Integration Settings
    firebaseEnabled: false,
    exportFormat: "pdf",
    defaultTemplate: "knee-arthroscopy",
    
    // AI Learning Settings
    enableAIStyleLearning: false
  });

  const { toast } = useToast();

  // Sync theme state with theme context
  useEffect(() => {
    const savedSettings = localStorage.getItem('orthomate-ai-settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        delete parsed.theme;
        setSettings(prev => ({ ...prev, ...parsed }));
      } catch (error) {
        console.error('Failed to parse saved settings:', error);
      }
    }
    const u = user as any;
    if (u?.enableAIStyleLearning !== undefined) {
      setSettings(prev => ({ ...prev, enableAIStyleLearning: !!u.enableAIStyleLearning }));
    }
  }, [user]);

  const handleSettingChange = async (key: string, value: any) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
    
    // If AI learning setting changes, save to backend immediately
    if (key === 'enableAIStyleLearning') {
      try {
        const response = await fetch('/api/auth/settings', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({ enableAIStyleLearning: value })
        });
        
        if (response.ok) {
          toast({
            title: "AI Learning " + (value ? "Enabled" : "Disabled"),
            description: value 
              ? "Your writing style will be learned after 10+ quality notes." 
              : "AI style learning has been turned off.",
          });
        } else {
          throw new Error('Failed to update setting');
        }
      } catch (error) {
        console.error('Failed to save AI learning setting:', error);
        toast({
          title: "Error",
          description: "Failed to save AI learning preference. Please try again.",
          variant: "destructive",
        });
        // Revert the setting
        setSettings(prev => ({
          ...prev,
          [key]: !value
        }));
      }
    }
  };

  const handleSaveSettings = () => {
    // Save settings to local storage (theme is handled separately by theme provider)
    localStorage.setItem('orthomate-ai-settings', JSON.stringify(settings));
    
    toast({
      title: "Settings Saved",
      description: "Your preferences have been updated successfully."
    });
  };

  const handleResetSettings = () => {
    localStorage.removeItem('orthomate-ai-settings');
    
    // Reset to defaults (excluding theme)
    setSettings({
      audioQuality: "high",
      noiseReduction: false,
      autoGainControl: true,
      echoCancellation: true,
      microphoneSensitivity: [75],
      speakerphoneMode: true,
      gainBoost: 3.5,
      sensitivity: 0.2,
      autoLeveling: true,
      autoCorrect: true,
      medicalTermsOnly: false,
      confidenceThreshold: [80],
      languageModel: "en-US",
      autoSave: true,
      autoSaveInterval: [30],
      fontSize: "medium",
      showWaveform: true,
      showConfidence: true,
      enableKeyboardShortcuts: true,
      retainAudioRecordings: false,
      shareAnonymousData: false,
      encryptTranscriptions: true,
      firebaseEnabled: false,
      exportFormat: "pdf",
      defaultTemplate: "knee-arthroscopy",
      enableAIStyleLearning: false
    });

    // Reset theme to system
    setTheme("system");

    toast({
      title: "Settings Reset",
      description: "All settings have been restored to defaults."
    });
  };

  const audioQualityOptions = [
    { value: "low", label: "Low (16kHz)" },
    { value: "medium", label: "Medium (44kHz)" },
    { value: "high", label: "High (48kHz)" }
  ];

  const languageOptions = [
    { value: "en-US", label: "English (US)" },
    { value: "en-GB", label: "English (UK)" },
    { value: "en-AU", label: "English (Australia)" },
    { value: "en-CA", label: "English (Canada)" }
  ];

  const themeOptions = [
    { value: "light", label: "Light" },
    { value: "dark", label: "Dark" },
    { value: "system", label: "System" }
  ];

  const fontSizeOptions = [
    { value: "small", label: "Small" },
    { value: "medium", label: "Medium" },
    { value: "large", label: "Large" }
  ];

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="backdrop-blur-xl dark:bg-slate-900/80 shadow-sm border-b border-slate-200/50 dark:border-slate-700/50 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLocation("/dashboard")}
                className="hover:bg-indigo-100 dark:hover:bg-slate-800"
                data-testid="button-back"
              >
                <ArrowLeft className="h-5 w-5 text-indigo-600" />
              </Button>
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Settings</h2>
                <p className="text-slate-600 dark:text-slate-400">Configure your transcription preferences</p>
              </div>
            </div>
            <div className="flex space-x-2">
              <Button variant="outline" onClick={handleResetSettings}>
                Reset to Defaults
              </Button>
              <Button onClick={handleSaveSettings}>
                <i className="fas fa-save mr-2"></i>
                Save Settings
              </Button>
            </div>
          </div>
        </header>

        <div className="flex-1 p-6 overflow-auto">
          <div className="max-w-4xl mx-auto space-y-8">
            
            {/* Audio Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <i className="fas fa-microphone mr-2 text-blue-600"></i>
                  Audio Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="audio-quality">Audio Quality</Label>
                    <Select 
                      value={settings.audioQuality} 
                      onValueChange={(value) => handleSettingChange('audioQuality', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {audioQualityOptions.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label>Microphone Sensitivity</Label>
                    <div className="mt-2">
                      <Slider
                        value={settings.microphoneSensitivity}
                        onValueChange={(value) => handleSettingChange('microphoneSensitivity', value)}
                        max={100}
                        step={1}
                        className="w-full"
                      />
                      <div className="flex justify-between text-xs text-slate-500 mt-1">
                        <span>Low</span>
                        <span>{settings.microphoneSensitivity[0]}%</span>
                        <span>High</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="noise-reduction">Noise Reduction</Label>
                    <Switch
                      id="noise-reduction"
                      checked={settings.noiseReduction}
                      onCheckedChange={(checked) => handleSettingChange('noiseReduction', checked)}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <Label htmlFor="auto-gain">Auto Gain Control</Label>
                    <Switch
                      id="auto-gain"
                      checked={settings.autoGainControl}
                      onCheckedChange={(checked) => handleSettingChange('autoGainControl', checked)}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <Label htmlFor="echo-cancel">Echo Cancellation</Label>
                    <Switch
                      id="echo-cancel"
                      checked={settings.echoCancellation}
                      onCheckedChange={(checked) => handleSettingChange('echoCancellation', checked)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Transcription Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <i className="fas fa-file-alt mr-2 text-green-600"></i>
                  Transcription Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="language">Language Model</Label>
                    <Select 
                      value={settings.languageModel} 
                      onValueChange={(value) => handleSettingChange('languageModel', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {languageOptions.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label>Confidence Threshold</Label>
                    <div className="mt-2">
                      <Slider
                        value={settings.confidenceThreshold}
                        onValueChange={(value) => handleSettingChange('confidenceThreshold', value)}
                        max={100}
                        step={5}
                        className="w-full"
                      />
                      <div className="flex justify-between text-xs text-slate-500 mt-1">
                        <span>50%</span>
                        <span>{settings.confidenceThreshold[0]}%</span>
                        <span>100%</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="auto-correct">Auto-Correct Medical Terms</Label>
                      <p className="text-sm text-slate-500">Automatically correct orthopedic terminology</p>
                    </div>
                    <Switch
                      id="auto-correct"
                      checked={settings.autoCorrect}
                      onCheckedChange={(checked) => handleSettingChange('autoCorrect', checked)}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="medical-only">Medical Terms Only</Label>
                      <p className="text-sm text-slate-500">Prioritize medical vocabulary</p>
                    </div>
                    <Switch
                      id="medical-only"
                      checked={settings.medicalTermsOnly}
                      onCheckedChange={(checked) => handleSettingChange('medicalTermsOnly', checked)}
                    />
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="auto-save">Auto Save</Label>
                    <Switch
                      id="auto-save"
                      checked={settings.autoSave}
                      onCheckedChange={(checked) => handleSettingChange('autoSave', checked)}
                    />
                  </div>
                  
                  {settings.autoSave && (
                    <div>
                      <Label>Auto Save Interval (seconds)</Label>
                      <div className="mt-2">
                        <Slider
                          value={settings.autoSaveInterval}
                          onValueChange={(value) => handleSettingChange('autoSaveInterval', value)}
                          min={10}
                          max={300}
                          step={10}
                          className="w-full"
                        />
                        <div className="flex justify-between text-xs text-slate-500 mt-1">
                          <span>10s</span>
                          <span>{settings.autoSaveInterval[0]}s</span>
                          <span>5m</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                
                <Separator />
                
                {/* AI Style Learning */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label htmlFor="ai-learning" className="text-base font-semibold">
                        🎓 AI Style Learning (Beta)
                      </Label>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Personalize SOAP notes to match your writing style. Requires 10+ quality notes to activate.
                      </p>
                    </div>
                    <Switch
                      id="ai-learning"
                      data-testid="switch-ai-learning"
                      checked={settings.enableAIStyleLearning}
                      onCheckedChange={(checked) => handleSettingChange('enableAIStyleLearning', checked)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Interface Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <i className="fas fa-desktop mr-2 text-purple-600"></i>
                  Interface Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="theme">Theme</Label>
                    <Select 
                      value={theme} 
                      onValueChange={(value) => setTheme(value as "light" | "dark" | "system")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {themeOptions.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label htmlFor="font-size">Font Size</Label>
                    <Select 
                      value={settings.fontSize} 
                      onValueChange={(value) => handleSettingChange('fontSize', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {fontSizeOptions.map(option => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="show-waveform">Show Waveform</Label>
                    <Switch
                      id="show-waveform"
                      checked={settings.showWaveform}
                      onCheckedChange={(checked) => handleSettingChange('showWaveform', checked)}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <Label htmlFor="show-confidence">Show Confidence</Label>
                    <Switch
                      id="show-confidence"
                      checked={settings.showConfidence}
                      onCheckedChange={(checked) => handleSettingChange('showConfidence', checked)}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <Label htmlFor="keyboard-shortcuts">Keyboard Shortcuts</Label>
                    <Switch
                      id="keyboard-shortcuts"
                      checked={settings.enableKeyboardShortcuts}
                      onCheckedChange={(checked) => handleSettingChange('enableKeyboardShortcuts', checked)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Privacy & Security Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <i className="fas fa-shield-alt mr-2 text-red-600"></i>
                  Privacy & Security
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="retain-audio">Retain Audio Recordings</Label>
                      <p className="text-sm text-slate-500">Keep original audio files after transcription</p>
                    </div>
                    <Switch
                      id="retain-audio"
                      checked={settings.retainAudioRecordings}
                      onCheckedChange={(checked) => handleSettingChange('retainAudioRecordings', checked)}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="encrypt-transcriptions">Encrypt Transcriptions</Label>
                      <p className="text-sm text-slate-500">Encrypt stored transcription data</p>
                    </div>
                    <Switch
                      id="encrypt-transcriptions"
                      checked={settings.encryptTranscriptions}
                      onCheckedChange={(checked) => handleSettingChange('encryptTranscriptions', checked)}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label htmlFor="share-data">Share Anonymous Usage Data</Label>
                      <p className="text-sm text-slate-500">Help improve the application</p>
                    </div>
                    <Switch
                      id="share-data"
                      checked={settings.shareAnonymousData}
                      onCheckedChange={(checked) => handleSettingChange('shareAnonymousData', checked)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Integration Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <i className="fas fa-plug mr-2 text-orange-600"></i>
                  Integrations
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <Label htmlFor="export-format">Default Export Format</Label>
                    <Select 
                      value={settings.exportFormat} 
                      onValueChange={(value) => handleSettingChange('exportFormat', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pdf">PDF</SelectItem>
                        <SelectItem value="txt">Text</SelectItem>
                        <SelectItem value="csv">CSV</SelectItem>
                        <SelectItem value="json">JSON</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label htmlFor="default-template">Default Template</Label>
                    <Select 
                      value={settings.defaultTemplate} 
                      onValueChange={(value) => handleSettingChange('defaultTemplate', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="knee-arthroscopy">Knee Arthroscopy</SelectItem>
                        <SelectItem value="hip-replacement">Hip Replacement</SelectItem>
                        <SelectItem value="shoulder-repair">Shoulder Repair</SelectItem>
                        <SelectItem value="spine-fusion">Spine Fusion</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="firebase-enabled">Firebase Integration</Label>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Enable cloud storage and sync</p>
                  </div>
                  <Switch
                    id="firebase-enabled"
                    checked={settings.firebaseEnabled}
                    onCheckedChange={(checked) => handleSettingChange('firebaseEnabled', checked)}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Audio Enhancement Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <i className="fas fa-volume-up mr-2 text-purple-600"></i>
                  Audio Enhancement
                </CardTitle>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Optimize audio processing for better transcription quality
                </p>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="speakerphone-mode">Speakerphone Mode</Label>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Automatically optimizes for distant voices and phone calls
                    </p>
                  </div>
                  <Switch
                    id="speakerphone-mode"
                    checked={settings.speakerphoneMode || true}
                    onCheckedChange={(checked) => handleSettingChange('speakerphoneMode', checked)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gain-boost">
                    Voice Amplification: {(settings.gainBoost || 3.5).toFixed(1)}x
                  </Label>
                  <input
                    type="range"
                    id="gain-boost"
                    min="1"
                    max="5"
                    step="0.1"
                    value={settings.gainBoost || 3.5}
                    onChange={(e) => handleSettingChange('gainBoost', parseFloat(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Higher values boost quiet voices (recommended: 3.5x for speakerphone)
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="sensitivity">
                    Detection Sensitivity: {Math.round((settings.sensitivity || 0.2) * 100)}%
                  </Label>
                  <input
                    type="range"
                    id="sensitivity"
                    min="0.1"
                    max="0.8"
                    step="0.05"
                    value={settings.sensitivity || 0.2}
                    onChange={(e) => handleSettingChange('sensitivity', parseFloat(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Lower values catch quieter speech (recommended: 20% for speakerphone)
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="auto-leveling">Auto-Leveling</Label>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Automatically adjusts volume levels for consistent audio
                    </p>
                  </div>
                  <Switch
                    id="auto-leveling"
                    checked={settings.autoLeveling || true}
                    onCheckedChange={(checked) => handleSettingChange('autoLeveling', checked)}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="noise-reduction">Noise Reduction</Label>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Reduce background noise (may affect distant voice pickup)
                    </p>
                  </div>
                  <Switch
                    id="noise-reduction"
                    checked={settings.noiseReduction || false}
                    onCheckedChange={(checked) => handleSettingChange('noiseReduction', checked)}
                  />
                </div>

                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <div className="flex items-start gap-2">
                    <i className="fas fa-phone text-blue-600 mt-0.5"></i>
                    <div className="text-sm">
                      <p className="font-medium text-blue-700 dark:text-blue-300">
                        Optimized for Phone Consultations
                      </p>
                      <p className="text-blue-600 dark:text-blue-400 mt-1">
                        Settings are automatically configured for best performance with speakerphone calls and distant voices.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Keyboard Shortcuts */}
            {settings.enableKeyboardShortcuts && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <i className="fas fa-keyboard mr-2 text-indigo-600"></i>
                    Keyboard Shortcuts
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm">Start/Stop Recording</span>
                        <kbd className="px-2 py-1 bg-slate-200 dark:bg-slate-700 dark:text-slate-200 rounded text-xs">Space</kbd>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Pause/Resume</span>
                        <kbd className="px-2 py-1 bg-slate-200 dark:bg-slate-700 dark:text-slate-200 rounded text-xs">Ctrl + P</kbd>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Save Transcription</span>
                        <kbd className="px-2 py-1 bg-slate-200 dark:bg-slate-700 dark:text-slate-200 rounded text-xs">Ctrl + S</kbd>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-sm">Enhance Text</span>
                        <kbd className="px-2 py-1 bg-slate-200 dark:bg-slate-700 dark:text-slate-200 rounded text-xs">Ctrl + E</kbd>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">Export</span>
                        <kbd className="px-2 py-1 bg-slate-200 dark:bg-slate-700 dark:text-slate-200 rounded text-xs">Ctrl + X</kbd>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm">New Session</span>
                        <kbd className="px-2 py-1 bg-slate-200 dark:bg-slate-700 dark:text-slate-200 rounded text-xs">Ctrl + N</kbd>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Developer / API Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <i className="fas fa-code mr-2 text-indigo-600"></i>
                  Developer & API
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-sm font-medium">Your User ID</Label>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                    Use this ID for external integrations like voice agents or n8n workflows
                  </p>
                  <div className="flex items-center gap-2">
                    <Input
                      value={user?.id?.toString() || "Not logged in"}
                      readOnly
                      className="font-mono text-sm bg-slate-50 dark:bg-slate-800"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => {
                        if (user?.id) {
                          navigator.clipboard.writeText(user.id.toString());
                          setCopiedUserId(true);
                          setTimeout(() => setCopiedUserId(false), 2000);
                          toast({
                            title: "Copied!",
                            description: "User ID copied to clipboard",
                          });
                        }
                      }}
                      disabled={!user?.id}
                    >
                      {copiedUserId ? (
                        <Check className="h-4 w-4 text-green-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}