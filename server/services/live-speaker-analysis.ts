import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface LiveSpeakerSegment {
  text: string;
  speaker: 'Doctor' | 'Patient' | 'Unknown';
  timestamp: string;
  confidence: number;
}

export interface LiveConversationAnalysis {
  segments: LiveSpeakerSegment[];
  patientConcerns: string[];
  doctorAssessments: string[];
  communicationQuality: number;
  suggestions: string[];
}

export class LiveSpeakerAnalysisService {
  private conversationBuffer: string[] = [];
  private lastAnalysis: LiveConversationAnalysis | null = null;

  async analyzeIncomingText(
    newText: string,
    isLiveTranscription: boolean = true
  ): Promise<LiveConversationAnalysis> {
    try {
      // Add new text to conversation buffer
      this.conversationBuffer.push(newText);
      
      // Keep only last 10 segments for real-time analysis
      if (this.conversationBuffer.length > 10) {
        this.conversationBuffer = this.conversationBuffer.slice(-10);
      }

      const fullConversation = this.conversationBuffer.join(' ');
      
      const prompt = `
Analyze this medical conversation with advanced speaker identification using comprehensive linguistic and contextual analysis:

CONVERSATION HISTORY: "${this.conversationBuffer.slice(-8).join(' | ')}"
NEW TEXT TO ANALYZE: "${newText}"

ADVANCED SPEAKER DETECTION CRITERIA:

DOCTOR SPEECH PATTERNS (High Confidence):
- Medical terminology: "diagnosis", "etiology", "prognosis", "differential", "pathology", "therapeutic"
- Clinical directives: "I need you to", "You should", "I'm prescribing", "Let's schedule"
- Examination language: "I'm going to examine", "Can you bend your", "Does this hurt", "Rate your pain"
- Professional explanations: "What we're seeing is", "The results indicate", "Your condition"
- Treatment discussions: "We'll start with", "The treatment plan", "Follow up in"

PATIENT SPEECH PATTERNS (High Confidence):
- Symptom descriptions: "I feel", "It hurts when", "I've been experiencing", "The pain is"
- Personal timeline: "Yesterday", "This morning", "For the past week", "Since last month"
- Concern expressions: "I'm worried", "Should I be concerned", "Is this normal"
- Questions about condition: "What does this mean", "How long will", "Can I still"
- Activity limitations: "I can't", "It's difficult to", "I have trouble"

CONTEXTUAL ANALYSIS:
- Who initiated the conversation topic?
- Who asks questions vs. who provides answers?
- Level of medical knowledge displayed
- Authority vs. vulnerability in tone
- Professional vs. personal language use

LINGUISTIC PATTERNS:
- Sentence structure (authoritative vs. seeking)
- Vocabulary complexity (medical vs. layperson)
- Question types (diagnostic vs. clarifying)
- Emotional expressions (professional vs. personal)

Analyze each sentence/phrase separately and provide detailed reasoning. Return JSON:
{
  "segments": [
    {
      "text": "exact text analyzed",
      "speaker": "Doctor|Patient|Unknown",
      "confidence": 0.0-1.0,
      "reasoning": "detailed explanation for speaker identification",
      "keyIndicators": ["specific words/phrases that led to identification"]
    }
  ],
  "conversationAnalysis": {
    "dominantSpeaker": "Doctor|Patient|Balanced",
    "medicalTerminologyUsed": ["term1", "term2"],
    "conversationFlow": "who's leading the discussion",
    "speakerTransitions": "number of speaker changes detected"
  },
  "patientConcerns": ["specific concerns mentioned"],
  "doctorAssessments": ["clinical observations made"],
  "communicationQuality": 0-100,
  "suggestions": ["actionable improvements for better conversation"]
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert medical conversation analyst with advanced speaker identification capabilities. You have extensive training in medical linguistics, conversational dynamics, and clinical communication patterns. Your primary expertise is accurately distinguishing between healthcare providers and patients in real-time medical encounters using comprehensive linguistic analysis, medical terminology patterns, conversational authority cues, and contextual understanding. You provide highly accurate speaker identification with detailed reasoning."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.05, // Very low for consistent speaker identification
        max_tokens: 2000 // Increased for detailed analysis
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      // Add timestamps to segments
      const timestamp = new Date().toLocaleTimeString();
      result.segments = result.segments?.map((seg: any) => ({
        ...seg,
        timestamp: timestamp
      })) || [];

      this.lastAnalysis = result;
      return result;

    } catch (error) {
      console.error("Live speaker analysis error:", error);
      
      // Return basic fallback analysis
      return {
        segments: [{
          text: newText,
          speaker: 'Unknown' as const,
          timestamp: new Date().toLocaleTimeString(),
          confidence: 0.5
        }],
        patientConcerns: [],
        doctorAssessments: [],
        communicationQuality: 0,
        suggestions: []
      };
    }
  }

  getLastAnalysis(): LiveConversationAnalysis | null {
    return this.lastAnalysis;
  }

  clearBuffer(): void {
    this.conversationBuffer = [];
    this.lastAnalysis = null;
  }

  // Enhanced speaker detection for immediate feedback
  quickSpeakerDetection(text: string): 'Doctor' | 'Patient' | 'Unknown' {
    const lowerText = text.toLowerCase();
    
    // High-confidence doctor indicators - Clinical authority and professional language
    const strongDoctorIndicators = [
      // Clinical directives
      'i need you to', 'you should', 'you need to', 'i recommend', 'my recommendation is',
      'let me examine', 'i\'m going to examine', 'let\'s take a look at', 'let me check',
      
      // Medical assessments and procedures
      'based on my examination', 'physical examination shows', 'on examination',
      'clinical assessment', 'my assessment is', 'diagnosis is', 'i believe this is',
      'treatment plan', 'course of treatment', 'therapeutic approach',
      'prescribe', 'start you on', 'increase the dose', 'medication for',
      
      // Scheduling and follow-up
      'follow up in', 'schedule a follow up', 'see you back in', 'return in',
      'order some tests', 'we need to order', 'schedule an', 'book you for',
      
      // Results and imaging
      'imaging shows', 'results indicate', 'x-ray shows', 'mri reveals',
      'blood work shows', 'lab results show', 'scan indicates',
      
      // Surgical and procedural
      'procedure will involve', 'during the surgery', 'surgical approach',
      'post-operative', 'after the procedure', 'recovery period'
    ];
    
    // Medium-confidence doctor indicators
    const mediumDoctorIndicators = [
      'examine', 'assess', 'evaluate', 'check', 'palpate', 'inspect', 'observe',
      'procedure', 'treatment', 'medication', 'therapy', 'surgery', 'operation',
      'injection', 'test', 'x-ray', 'mri', 'ct scan', 'ultrasound', 'imaging',
      'blood work', 'lab results', 'we need to', 'i want you to', 'you\'ll need',
      'diagnosis', 'prognosis', 'healing', 'recovery', 'rehabilitation',
      'typically', 'usually', 'generally', 'often see', 'common', 'normal',
      'range of motion', 'flexibility', 'strength', 'stability'
    ];
    
    // High-confidence patient indicators - Personal experiences and concerns
    const strongPatientIndicators = [
      // Personal sensations and experiences
      'i feel like', 'i\'ve been having', 'i\'ve been experiencing', 'i\'ve noticed',
      'it hurts when i', 'the pain is', 'pain gets worse when', 'hurts most when',
      
      // Concerns and questions
      'i\'m worried about', 'i\'m concerned that', 'is this normal', 'should i be worried',
      'what does this mean', 'how long will it take', 'how long before',
      'can i still', 'should i be concerned', 'am i going to be okay',
      'will i be able to', 'when can i go back to', 'how soon can i',
      
      // Temporal descriptions
      'yesterday i', 'this morning i', 'last night i', 'for the past',
      'since last', 'ever since', 'started', 'began', 'first noticed',
      
      // Limitations and difficulties
      'i can\'t seem to', 'i have trouble', 'difficult for me to', 'i\'m unable to',
      'hard for me to', 'can\'t do', 'stopped being able to'
    ];
    
    // Medium-confidence patient indicators
    const mediumPatientIndicators = [
      // Pain and discomfort descriptors
      'pain', 'hurt', 'hurts', 'sore', 'ache', 'aching', 'uncomfortable',
      'stiff', 'tight', 'swollen', 'tender', 'throbbing', 'burning',
      'sharp', 'dull', 'constant', 'comes and goes', 'off and on',
      
      // Personal context and emotions
      'difficult', 'hard to', 'problem with', 'trouble with', 'issue with',
      'worried', 'concerned', 'scared', 'nervous', 'anxious', 'frustrated',
      'getting worse', 'better than', 'worse than', 'not as bad',
      'bothering me', 'affecting me', 'interfering with',
      
      // Personal pronouns and activities
      'my', 'when i', 'i try to', 'i used to', 'i normally', 'i usually',
      'at work', 'at home', 'sleeping', 'walking', 'sitting', 'standing'
    ];

    if (!text || text.trim().length < 5) return 'Unknown';
    
    let doctorScore = 0;
    let patientScore = 0;
    
    // Enhanced scoring with higher weights for strong indicators
    strongDoctorIndicators.forEach(indicator => {
      if (lowerText.includes(indicator)) {
        doctorScore += 5; // Increased weight for strong doctor indicators
      }
    });
    
    mediumDoctorIndicators.forEach(indicator => {
      if (lowerText.includes(indicator)) {
        doctorScore += 2;
      }
    });
    
    strongPatientIndicators.forEach(indicator => {
      if (lowerText.includes(indicator)) {
        patientScore += 5; // Increased weight for strong patient indicators
      }
    });
    
    mediumPatientIndicators.forEach(indicator => {
      if (lowerText.includes(indicator)) {
        patientScore += 2;
      }
    });
    
    // Advanced contextual analysis with improved patterns
    const words = lowerText.split(/\s+/);
    const wordCount = words.length;
    
    // Question detection - patients ask more questions
    const questionPatterns = [
      /\?/,
      /\b(what|when|where|why|how|is this|are these|will i|can i|should i|do i|does this|could this|would this)\b/,
      /\b(is it normal|is that normal|should i be|am i going to|will this|how long)\b/
    ];
    
    if (questionPatterns.some(pattern => pattern.test(lowerText))) {
      patientScore += 3;
    }
    
    // Authority and directive language (doctors give instructions)
    const authorityPatterns = [
      /\b(you need to|you should|you must|you have to|i need you to|i want you to)\b/,
      /\b(let me|let's|we need to|we should|i recommend|my recommendation)\b/,
      /\b(i'm going to|we're going to|this will|that will)\b/
    ];
    
    if (authorityPatterns.some(pattern => pattern.test(lowerText))) {
      doctorScore += 4;
    }
    
    // Personal experience language (patients describe their experiences)
    const personalExperiencePatterns = [
      /\b(i feel|i felt|i'm feeling|i have been|i've been|i was|i am)\b/,
      /\b(my|mine|myself|i can't|i couldn't|i won't|i don't)\b/,
      /\b(it hurts|it hurt|it's hurting|it was hurting|hurts when|hurt when)\b/
    ];
    
    if (personalExperiencePatterns.some(pattern => pattern.test(lowerText))) {
      patientScore += 3;
    }
    
    // Medical terminology sophistication
    const complexMedicalTerms = [
      'etiology', 'pathology', 'differential', 'therapeutic', 'contraindication',
      'pathophysiology', 'radiographic', 'arthroscopic', 'biomechanical',
      'degenerative', 'inflammatory', 'anatomical', 'physiological'
    ];
    
    const medicalTermCount = complexMedicalTerms.filter(term => lowerText.includes(term)).length;
    if (medicalTermCount > 0) {
      doctorScore += medicalTermCount * 3;
    }
    
    // Temporal symptom descriptions (patients describe symptoms over time)
    const temporalPatterns = [
      /\b(yesterday|today|this morning|last night|for weeks|for days|since|started|began)\b/,
      /\b(getting worse|getting better|been happening|has been|keeps happening)\b/,
      /\b(first time|never had|always had|used to|normally)\b/
    ];
    
    if (temporalPatterns.some(pattern => pattern.test(lowerText))) {
      patientScore += 2;
    }
    
    // Clinical assessment language
    const clinicalPatterns = [
      /\b(examination|assessment|diagnosis|prognosis|treatment|therapy)\b/,
      /\b(procedure|surgical|operation|intervention|management)\b/,
      /\b(indicates|suggests|shows|reveals|demonstrates)\b/
    ];
    
    if (clinicalPatterns.some(pattern => pattern.test(lowerText))) {
      doctorScore += 2;
    }
    
    // Sentence structure analysis
    if (lowerText.startsWith('you should') || lowerText.startsWith('i recommend') || 
        lowerText.startsWith('let me') || lowerText.startsWith('we need to') ||
        lowerText.startsWith('i need you to') || lowerText.startsWith('you need to')) {
      doctorScore += 4;
    }
    
    if (lowerText.startsWith('i feel') || lowerText.startsWith('i have') || 
        lowerText.startsWith('it hurts') || lowerText.startsWith('can i') ||
        lowerText.startsWith('should i') || lowerText.startsWith('is it normal')) {
      patientScore += 4;
    }
    
    // Length and complexity analysis
    if (wordCount > 15) {
      // Longer statements with medical terminology likely from doctor
      if (medicalTermCount >= 1 && doctorScore > 2) {
        doctorScore += 2;
      }
      // Longer personal narratives likely from patient
      if (personalExperiencePatterns.some(pattern => pattern.test(lowerText)) && patientScore > 2) {
        patientScore += 2;
      }
    }
    
    // Decision logic with improved thresholds
    const scoreDifference = Math.abs(doctorScore - patientScore);
    const highestScore = Math.max(doctorScore, patientScore);
    const minConfidenceThreshold = 4; // Increased threshold for better accuracy
    const minScoreDifference = 2; // Require meaningful difference
    
    // Enhanced decision matrix
    if (highestScore >= minConfidenceThreshold && scoreDifference >= minScoreDifference) {
      if (doctorScore > patientScore) {
        return 'Doctor';
      } else if (patientScore > doctorScore) {
        return 'Patient';
      }
    }
    
    // Fallback analysis for edge cases with lower confidence
    if (doctorScore >= 3 && doctorScore > patientScore * 1.5) {
      return 'Doctor';
    }
    if (patientScore >= 3 && patientScore > doctorScore * 1.5) {
      return 'Patient';
    }
    
    return 'Unknown';
  }
}

export const liveSpeakerAnalysisService = new LiveSpeakerAnalysisService();