import { useState, useEffect, useRef, useCallback } from "react";
import { medicalTranscriptionEnhancer } from "@/lib/medical-transcription-enhancer";

interface SpeechRecognitionOptions {
  onResult: (transcript: string) => void;
  continuous?: boolean;
  interimResults?: boolean;
  language?: string;
}

interface SpeechRecognitionHook {
  transcript: string;
  isListening: boolean;
  startListening: () => void;
  stopListening: () => void;
  resumeListening: () => void;
  resetTranscript: () => void;
  isSupported: boolean;
}

export function useSpeechRecognition({
  onResult,
  continuous = true,
  interimResults = true,
  language = "en-US"
}: SpeechRecognitionOptions): SpeechRecognitionHook {
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);
  const finalTranscriptRef = useRef("");
  const isListeningRef = useRef(false); // Track listening state for event handlers
  const stopTimestampRef = useRef<number>(0); // Track when stop was called to reject late results

  // Check if speech recognition is supported
  const isSupported = typeof window !== 'undefined' && 
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  useEffect(() => {
    if (!isSupported) return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognitionRef.current = new SpeechRecognition();

    const recognition = recognitionRef.current;
    recognition.continuous = continuous;
    recognition.interimResults = interimResults;
    recognition.lang = language;
    
    // Enhanced settings for medical transcription accuracy
    recognition.maxAlternatives = 5; // Get more transcription alternatives
    recognition.serviceURI = undefined; // Use default service for best accuracy
    
    // Settings for long-duration clinic sessions
    if ('webkitSpeechRecognition' in window) {
      // Chrome-specific settings for longer sessions
      (recognition as any).continuous = true;
      (recognition as any).interimResults = true;
      // Prevent automatic stopping during pauses
      (recognition as any).maxTimeout = 0; // Disable timeout
      (recognition as any).noSpeechTimeout = 30000; // 30 seconds before no-speech timeout
    }
    
    // Optimize for medical speech patterns
    if (recognition.grammars && recognition.grammars.addFromString) {
      // Add medical terminology grammar hints
      const medicalGrammar = `
        #JSGF V1.0;
        grammar medical;
        public <medical> = anterior | posterior | lateral | medial | proximal | distal |
                          flexion | extension | abduction | adduction | rotation |
                          pain | tenderness | swelling | bruising | deformity |
                          range of motion | strength | sensation | reflexes |
                          orthopedic | arthroscopy | physical therapy | injection |
                          medication | prescription | follow up | return visit |
                          MRI | X-ray | CT scan | ultrasound | diagnosis | treatment;
      `;
      try {
        recognition.grammars.addFromString(medicalGrammar, 1);
      } catch (e) {
        console.log('Grammar hints not supported, using standard recognition');
      }
    }

    // Enhanced medical terminology recognition
    recognition.addEventListener('start', () => {
      console.log('🎤 Browser speech recognition started');
      isListeningRef.current = true;
      setIsListening(true);
    });

    recognition.addEventListener('end', () => {
      console.log('🛑 Browser speech recognition ended');
      isListeningRef.current = false;
      setIsListening(false);
      // Don't auto-restart here - let the continuous speech hook handle restarts
    });

    recognition.addEventListener('result', (event: any) => {
      // CRITICAL: Ignore results if we're not supposed to be listening
      // This prevents late-arriving results from overwriting preserved transcripts
      const resultTimestamp = Date.now();
      
      if (!isListeningRef.current || (stopTimestampRef.current > 0 && resultTimestamp > stopTimestampRef.current)) {
        console.log('⛔ Ignoring result - not listening (late event after stop)', {
          isListening: isListeningRef.current,
          stopTimestamp: stopTimestampRef.current,
          resultTimestamp,
          isAfterStop: stopTimestampRef.current > 0 && resultTimestamp > stopTimestampRef.current
        });
        return;
      }
      
      let interimTranscript = '';
      let finalTranscript = finalTranscriptRef.current;

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        
        // Get the best alternative result based on confidence
        let bestTranscript = result[0].transcript;
        let bestConfidence = result[0].confidence || 0.5;
        
        // Check alternative results for better medical terms
        for (let j = 1; j < result.length && j < 3; j++) {
          const alternative = result[j];
          const altConfidence = alternative.confidence || 0.3;
          
          // Prefer alternatives with medical terms even if slightly lower confidence
          if (containsMedicalTerms(alternative.transcript) && altConfidence > 0.3) {
            bestTranscript = alternative.transcript;
            bestConfidence = altConfidence;
            break;
          }
        }
        
        if (result.isFinal) {
          // Enhance final transcription with medical terminology correction
          const enhancedText = medicalTranscriptionEnhancer.enhanceStreamingText(bestTranscript, false);
          finalTranscript += enhancedText + ' ';
          console.log('Final transcript enhanced:', bestTranscript, '->', enhancedText);
        } else {
          // Apply basic corrections to interim results
          const basicEnhanced = medicalTranscriptionEnhancer.enhanceStreamingText(bestTranscript, true);
          interimTranscript += basicEnhanced;
        }
      }

      finalTranscriptRef.current = finalTranscript;
      const fullTranscript = finalTranscript + interimTranscript;
      
      setTranscript(fullTranscript);
      onResult(fullTranscript);
    });

    recognition.addEventListener('error', (event: any) => {
      console.error('Speech recognition error:', event.error);
      setIsListening(false);
      
      // Handle specific errors gracefully without auto-restart
      if (event.error === 'no-speech') {
        console.log('Attempting to restart recognition due to:', event.error);
        // Let the continuous speech hook handle restarts
      } else if (event.error === 'aborted') {
        // Recognition was manually stopped, don't restart
        console.log('Speech recognition was stopped manually');
      } else if (event.error === 'network') {
        console.error('Network error in speech recognition');
      } else if (event.error === 'audio-capture') {
        console.error('Audio capture error - check microphone permissions');
      }
    });

    return () => {
      if (recognition) {
        recognition.removeEventListener('start', () => {});
        recognition.removeEventListener('end', () => {});
        recognition.removeEventListener('result', () => {});
        recognition.removeEventListener('error', () => {});
      }
    };
  }, [continuous, interimResults, language, onResult, isSupported]);

  const startListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) return;
    
    try {
      // CRITICAL: Reset stop timestamp to allow new results
      stopTimestampRef.current = 0;
      
      // CRITICAL: Only clear transcript state when EXPLICITLY starting a new session
      // This ensures we don't accidentally clear transcript during auto-restarts
      console.log('🎙️ Starting new speech recognition session - clearing buffers');
      finalTranscriptRef.current = "";
      setTranscript("");
      isListeningRef.current = true;
      
      // Start continuous recognition for long clinic sessions
      recognitionRef.current.start();
      setIsListening(true);
      
      console.log('✅ Started continuous speech recognition for long clinic session');
    } catch (error) {
      console.error('Error starting speech recognition:', error);
      
      // Retry after short delay if start fails
      setTimeout(() => {
        try {
          recognitionRef.current.start();
          isListeningRef.current = true;
          setIsListening(true);
        } catch (retryError) {
          console.error('Retry failed:', retryError);
        }
      }, 500);
    }
  }, [isSupported]);

  const stopListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) return;
    
    try {
      // CRITICAL: Record stop timestamp FIRST to reject any late results
      stopTimestampRef.current = Date.now();
      console.log('🛑 Stopping speech recognition - timestamp:', stopTimestampRef.current);
      
      // CRITICAL: Set listening flag to false IMMEDIATELY to prevent late results
      isListeningRef.current = false;
      setIsListening(false);
      
      // CRITICAL: Use abort() instead of stop() to halt immediately without trailing results
      // stop() allows Chrome to send one last onresult with post-stop audio
      // abort() halts immediately and prevents those late results
      recognitionRef.current.abort();
      
      // CRITICAL: Do NOT clear finalTranscriptRef here
      // We need to preserve it so the transcript isn't lost
      // It will only be cleared when explicitly starting a new session
      
      const preservedLength = finalTranscriptRef.current.length;
      console.log(`✅ Stopped - transcript preserved (${preservedLength} chars)`);
    } catch (error) {
      console.error('Error stopping speech recognition:', error);
      // Even on error, ensure we mark as not listening
      isListeningRef.current = false;
      setIsListening(false);
    }
  }, [isSupported]);

  const resumeListening = useCallback(() => {
    if (!isSupported || !recognitionRef.current) return;
    
    try {
      // CRITICAL: Reset stop timestamp to allow new results
      stopTimestampRef.current = 0;
      
      // CRITICAL: Resume WITHOUT clearing transcript buffers
      console.log('▶️ RESUMING speech recognition - preserving existing transcript');
      console.log(`📝 Current buffer: ${finalTranscriptRef.current.length} chars`);
      
      // DO NOT clear finalTranscriptRef or transcript state
      // Just restart the recognition to continue from where we left off
      isListeningRef.current = true;
      
      // Start continuous recognition without clearing buffers
      recognitionRef.current.start();
      setIsListening(true);
      
      console.log('✅ Resumed speech recognition - continuing from previous transcript');
    } catch (error) {
      console.error('Error resuming speech recognition:', error);
      
      // Retry after short delay if start fails
      setTimeout(() => {
        try {
          recognitionRef.current.start();
          isListeningRef.current = true;
          setIsListening(true);
        } catch (retryError) {
          console.error('Resume retry failed:', retryError);
        }
      }, 500);
    }
  }, [isSupported]);

  const resetTranscript = useCallback(() => {
    setTranscript("");
    finalTranscriptRef.current = "";
  }, []);

  return {
    transcript,
    isListening,
    startListening,
    stopListening,
    resumeListening,
    resetTranscript,
    isSupported
  };
}

// Helper function to detect medical terminology
function containsMedicalTerms(text: string): boolean {
  const medicalTerms = [
    'anterior', 'posterior', 'lateral', 'medial', 'proximal', 'distal',
    'flexion', 'extension', 'abduction', 'adduction', 'rotation',
    'pain', 'tenderness', 'swelling', 'bruising', 'deformity',
    'range of motion', 'strength', 'sensation', 'reflexes',
    'orthopedic', 'arthroscopy', 'physical therapy', 'injection',
    'medication', 'prescription', 'follow up', 'return visit',
    'MRI', 'X-ray', 'CT scan', 'ultrasound', 'diagnosis', 'treatment',
    'knee', 'shoulder', 'hip', 'ankle', 'wrist', 'spine', 'back',
    'arthritis', 'fracture', 'sprain', 'strain', 'tear'
  ];
  
  const lowerText = text.toLowerCase();
  return medicalTerms.some(term => lowerText.includes(term.toLowerCase()));
}

// Extend Window interface for TypeScript
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}
