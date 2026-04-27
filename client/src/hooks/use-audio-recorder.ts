import { useState, useRef, useCallback, useEffect } from "react";

interface AudioRecorderHook {
  isRecording: boolean;
  isPaused: boolean;
  audioLevel: number;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  pauseRecording: () => void;
  resumeRecording: () => void;
  getAudioBlob: () => Blob | null;
}

export function useAudioRecorder(): AudioRecorderHook {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const animationFrameRef = useRef<number>();

  const updateAudioLevel = useCallback(() => {
    if (!analyserRef.current) return;

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(dataArray);
    
    // Calculate RMS level
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
      sum += dataArray[i] * dataArray[i];
    }
    const rms = Math.sqrt(sum / dataArray.length);
    const level = rms / 255; // Normalize to 0-1
    
    setAudioLevel(level);
    
    if (isRecording && !isPaused) {
      animationFrameRef.current = requestAnimationFrame(updateAudioLevel);
    }
  }, [isRecording, isPaused]);

  const startRecording = useCallback(async () => {
    try {
      // Request optimal audio settings for medical transcription
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: false, // Disable to preserve distant voices
          autoGainControl: true,
          sampleRate: 48000, // Higher sample rate for better quality
          channelCount: 1, // Mono for better processing
          // Browser-specific optimizations for long clinic sessions
          googEchoCancellation: true,
          googNoiseSuppression: false,
          googAutoGainControl: true,
          googHighpassFilter: false, // Keep low frequencies for distant voices
          googAudioMirroring: false,
          // Extended session settings
          googTypingNoiseDetection: false,
          googBeamforming: true, // Better directional audio pickup
          googArrayGeometry: true // Enhanced microphone array processing
        } as any
      });
      
      streamRef.current = stream;
      
      // Set up audio analysis with enhanced processing
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
      analyserRef.current = audioContextRef.current.createAnalyser();
      
      // Create audio processing chain for better speakerphone detection
      const source = audioContextRef.current.createMediaStreamSource(stream);
      const gainNode = audioContextRef.current.createGain();
      const compressor = audioContextRef.current.createDynamicsCompressor();
      
      // Enhanced compressor settings for medical office environment
      compressor.threshold.setValueAtTime(-24, audioContextRef.current.currentTime); // Lower threshold
      compressor.knee.setValueAtTime(30, audioContextRef.current.currentTime);
      compressor.ratio.setValueAtTime(12, audioContextRef.current.currentTime); // Strong compression
      compressor.attack.setValueAtTime(0.003, audioContextRef.current.currentTime); // Slightly slower attack
      compressor.release.setValueAtTime(0.25, audioContextRef.current.currentTime); // Longer release for speech
      
      // More aggressive gain boost for medical consultations
      gainNode.gain.setValueAtTime(4.0, audioContextRef.current.currentTime);
      
      // Connect processing chain
      source.connect(gainNode);
      gainNode.connect(compressor);
      compressor.connect(analyserRef.current);
      
      analyserRef.current.fftSize = 512; // Higher resolution for better analysis
      analyserRef.current.smoothingTimeConstant = 0.3;
      
      // Set up MediaRecorder with settings optimized for long sessions
      const mediaRecorderOptions: MediaRecorderOptions = {
        mimeType: 'audio/webm;codecs=opus',
        audioBitsPerSecond: 128000, // Higher quality for better transcription
      };
      
      // Fallback for browsers that don't support webm
      if (!MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mediaRecorderOptions.mimeType = 'audio/mp4';
        } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
          mediaRecorderOptions.mimeType = 'audio/ogg;codecs=opus';
        }
      }
      
      mediaRecorderRef.current = new MediaRecorder(stream, mediaRecorderOptions);
      
      audioChunksRef.current = [];
      
      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorderRef.current.start(250); // Collect data every 250ms for stability during long sessions
      setIsRecording(true);
      setIsPaused(false);
      
      // Start audio level monitoring
      updateAudioLevel();
      
    } catch (error) {
      console.error('Error starting recording:', error);
      throw error;
    }
  }, [updateAudioLevel]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsPaused(false);
    }
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    
    setAudioLevel(0);
  }, [isRecording]);

  const pauseRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording && !isPaused) {
      mediaRecorderRef.current.pause();
      setIsPaused(true);
      
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    }
  }, [isRecording, isPaused]);

  const resumeRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording && isPaused) {
      mediaRecorderRef.current.resume();
      setIsPaused(false);
      updateAudioLevel();
    }
  }, [isRecording, isPaused, updateAudioLevel]);

  const getAudioBlob = useCallback(() => {
    if (audioChunksRef.current.length === 0) return null;
    return new Blob(audioChunksRef.current, { type: 'audio/webm' });
  }, []);

  // Cleanup effect to prevent memory leaks
  useEffect(() => {
    return () => {
      // Stop recording and cleanup resources
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      
      // Close audio stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      
      // Close audio context
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close();
      }
      
      // Cancel animation frame
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return {
    isRecording,
    isPaused,
    audioLevel,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    getAudioBlob
  };
}

// Extend Window interface for cross-browser compatibility
declare global {
  interface Window {
    webkitAudioContext: typeof AudioContext;
  }
}
