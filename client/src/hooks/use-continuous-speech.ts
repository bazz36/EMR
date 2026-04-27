import { useState, useRef, useCallback, useEffect } from "react";
import { useSpeechRecognition } from "./use-speech-recognition";

interface ContinuousSpeechOptions {
  onTranscriptUpdate: (transcript: string) => void;
  maxSessionDuration?: number; // in minutes, default 60
  autoRestartDelay?: number; // in milliseconds, default 1000
}

interface ContinuousSpeechHook {
  transcript: string;
  isActive: boolean;
  sessionDuration: number; // in seconds
  wordCount: number;
  startSession: () => void;
  stopSession: () => void;
  pauseSession: () => void;
  resumeSession: () => void;
  resetSession: () => void;
  isSupported: boolean;
  isPaused: boolean;
}

export function useContinuousSpeech({
  onTranscriptUpdate,
  maxSessionDuration = 60, // 60 minutes default
  autoRestartDelay = 1000
}: ContinuousSpeechOptions): ContinuousSpeechHook {
  const [isActive, setIsActive] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [sessionDuration, setSessionDuration] = useState(0);
  
  // Refs to track current state for timeout callbacks (avoid stale closures)
  const isActiveRef = useRef<boolean>(false);
  const sessionStartTime = useRef<number | null>(null);
  const durationInterval = useRef<NodeJS.Timeout | null>(null);
  const restartTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const nestedRestartTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastRestartTime = useRef<number>(0);
  const restartCount = useRef<number>(0);
  const isStopping = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);
  
  // Keep refs in sync with state
  useEffect(() => {
    isActiveRef.current = isActive;
  }, [isActive]);
  
  const speechRecognition = useSpeechRecognition({
    onResult: (transcript) => {
      onTranscriptUpdate(transcript);
    },
    continuous: true,
    interimResults: true,
    language: "en-US"
  });

  // Calculate word count from transcript
  const wordCount = speechRecognition.transcript.trim() 
    ? speechRecognition.transcript.trim().split(/\s+/).length 
    : 0;

  // Update session duration
  useEffect(() => {
    if (isActive && sessionStartTime.current) {
      durationInterval.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - sessionStartTime.current!) / 1000);
        setSessionDuration(elapsed);
        
        // Auto-stop after max duration
        if (elapsed >= maxSessionDuration * 60) {
          console.log('Max session duration reached, stopping...');
          stopSession();
        }
      }, 1000);
    } else {
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
        durationInterval.current = null;
      }
    }

    return () => {
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
      }
    };
  }, [isActive, maxSessionDuration]);

  // Monitor speech recognition state and restart if needed (but not when manually stopped)
  useEffect(() => {
    // CRITICAL: Check stopping flag FIRST before any logic
    if (isStopping.current || isPausedRef.current) {
      console.log('⛔ Stopping or paused - skipping auto-restart logic');
      return;
    }
    
    if (isActive && !speechRecognition.isListening) {
      const now = Date.now();
      
      // Only restart if we haven't been manually stopped and enough time has passed
      if (now - lastRestartTime.current > 3000 && restartCount.current < 5) {
        console.log('🔄 Speech recognition ended, restarting for continuous session...');
        
        lastRestartTime.current = now;
        restartCount.current++;
        
        // CRITICAL: Clear any existing timeout BEFORE scheduling a new one
        // This prevents orphaned timeouts that can't be cancelled
        if (restartTimeoutRef.current) {
          clearTimeout(restartTimeoutRef.current);
          restartTimeoutRef.current = null;
        }
        if (nestedRestartTimeoutRef.current) {
          clearTimeout(nestedRestartTimeoutRef.current);
          nestedRestartTimeoutRef.current = null;
        }
        
        // Longer delay for restarts to prevent rapid failures
        const delay = Math.min(autoRestartDelay * 2, 3000);
        
        restartTimeoutRef.current = setTimeout(() => {
          // CRITICAL: Check refs for current state, not stale closure values
          if (isStopping.current) {
            console.log('⛔ Stop detected - cancelling scheduled restart');
            return;
          }
          
          // CRITICAL: Use refs to check ACTUAL current state, not closure values
          if (!isActiveRef.current) {
            console.log('⛔ Session no longer active - restart cancelled');
            return;
          }
          
          if (restartCount.current <= 5) {
            try {
              // Clear any existing recognition state before restarting
              if (speechRecognition.isListening) {
                speechRecognition.stopListening();
              }
              
              // Store nested timeout so we can cancel it if needed
              nestedRestartTimeoutRef.current = setTimeout(() => {
                // CRITICAL: Final check using refs before actually restarting
                if (isStopping.current) {
                  console.log('⛔ Stop detected in nested timeout - restart cancelled');
                  return;
                }
                
                if (!isActiveRef.current) {
                  console.log('⛔ Session no longer active in nested timeout - restart cancelled');
                  return;
                }
                
                console.log('✅ Auto-restarting speech recognition');
                speechRecognition.startListening();
                nestedRestartTimeoutRef.current = null; // Clear ref after execution
              }, 500);
              
            } catch (error) {
              console.error('Failed to restart recognition:', error);
              
              // If we've failed too many times, stop gracefully
              if (restartCount.current >= 5) {
                console.log('Maximum restart attempts reached, stopping session');
                stopSession();
              }
            }
          }
        }, delay);
      } else if (restartCount.current >= 5) {
        console.log('Speech recognition restart limit reached, stopping session');
        stopSession();
      }
    }

    return () => {
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current);
        restartTimeoutRef.current = null;
      }
      if (nestedRestartTimeoutRef.current) {
        clearTimeout(nestedRestartTimeoutRef.current);
        nestedRestartTimeoutRef.current = null;
      }
    };
  }, [isActive, speechRecognition.isListening, autoRestartDelay]);

  const startSession = useCallback(() => {
    console.log('▶️ Starting NEW continuous speech session for long clinic visit...');
    
    // CRITICAL: Clear stopping flag and reset everything
    isStopping.current = false;
    
    // Clear any pending timers from previous sessions
    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
    }
    
    setIsActive(true);
    sessionStartTime.current = Date.now();
    setSessionDuration(0);
    restartCount.current = 0;
    lastRestartTime.current = 0;
    
    // Reset and start speech recognition
    speechRecognition.resetTranscript();
    speechRecognition.startListening();
    console.log('✅ New session started - ready to record');
  }, [speechRecognition]);

  const pauseSession = useCallback(() => {
    setIsPaused(true);
    isPausedRef.current = true;
    speechRecognition.stopListening();
  }, [speechRecognition]);

  const resumeSession = useCallback(() => {
    setIsPaused(false);
    isPausedRef.current = false;
    speechRecognition.startListening();
  }, [speechRecognition]);

  const stopSession = useCallback(() => {
    console.log('🛑 STOP BUTTON CLICKED - Stopping continuous speech session', {
      duration: sessionDuration,
      wordCount,
      restartCount: restartCount.current
    });
    
    // CRITICAL ORDER: Stop flag → Update state → Clear timers → Get transcript → Stop listening
    
    // 1. Set stopping flag FIRST to prevent any auto-restart logic from executing
    isStopping.current = true;
    console.log('✅ Stopping flag set to TRUE');
    
    // 2. Update React state IMMEDIATELY to prevent useEffect from scheduling new timeouts
    setIsActive(false);
    setIsPaused(false);
    isPausedRef.current = false;
    console.log('✅ State updated - isActive=false');
    
    // 3. Update refs immediately so timeout callbacks see the change
    isActiveRef.current = false;
    console.log('✅ Refs updated - isActiveRef=false');
    
    // 4. Clear ALL timers IMMEDIATELY
    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current);
      restartTimeoutRef.current = null;
      console.log('✅ Cleared restart timeout');
    }
    
    // CRITICAL: Clear nested restart timeout too
    if (nestedRestartTimeoutRef.current) {
      clearTimeout(nestedRestartTimeoutRef.current);
      nestedRestartTimeoutRef.current = null;
      console.log('✅ Cleared nested restart timeout');
    }
    
    if (durationInterval.current) {
      clearInterval(durationInterval.current);
      durationInterval.current = null;
      console.log('✅ Cleared duration interval');
    }
    
    // 5. Get final transcript BEFORE stopping recognition
    const finalTranscript = speechRecognition.transcript;
    console.log('📝 Final transcript length:', finalTranscript.length);
    console.log('📝 Final transcript preview:', finalTranscript.substring(0, 100) + '...');
    
    // 6. Stop speech recognition
    speechRecognition.stopListening();
    console.log('✅ Speech recognition stopped');
    
    // 7. Pass final transcript to parent component to preserve it
    onTranscriptUpdate?.(finalTranscript);
    console.log('✅ Stop completed - transcript preserved and sent to parent');
    console.log('⚠️ isStopping flag will remain TRUE until next startSession');
  }, [speechRecognition, sessionDuration, wordCount, onTranscriptUpdate]);

  const resetSession = useCallback(() => {
    console.log('Resetting continuous speech session');
    stopSession();
    speechRecognition.resetTranscript();
    setSessionDuration(0);
    sessionStartTime.current = null;
    restartCount.current = 0;
  }, [stopSession, speechRecognition]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (durationInterval.current) {
        clearInterval(durationInterval.current);
      }
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current);
      }
      if (nestedRestartTimeoutRef.current) {
        clearTimeout(nestedRestartTimeoutRef.current);
      }
    };
  }, []);

  return {
    transcript: speechRecognition.transcript,
    isActive,
    sessionDuration,
    wordCount,
    startSession,
    stopSession,
    pauseSession,
    resumeSession,
    resetSession,
    isSupported: speechRecognition.isSupported,
    isPaused
  };
}