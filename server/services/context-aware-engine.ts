import OpenAI from "openai";
import { physicalExamAnalyzer, PhysicalExamAnalysis } from "./physical-exam-analyzer";
import { MTUSGuidelinesService } from "./mtus-guidelines-database";
import { storage } from "../storage";
import type { WritingStyleProfile } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ""
});

// Style Profile Cache (15-minute TTL)
class StyleProfileCache {
  private cache = new Map<string, { profile: WritingStyleProfile; timestamp: number }>();
  private readonly TTL = 15 * 60 * 1000; // 15 minutes

  async get(userId: string, profileId?: string): Promise<WritingStyleProfile | null> {
    const key = `${userId}:${profileId || 'default'}`;
    const cached = this.cache.get(key);
    
    if (cached && (Date.now() - cached.timestamp < this.TTL)) {
      return cached.profile;
    }
    
    // Cache miss or expired - fetch from storage
    const profile = await storage.getWritingStyleProfile(userId, profileId);
    if (profile) {
      this.cache.set(key, { profile, timestamp: Date.now() });
    }
    
    return profile || null;
  }

  clear(userId: string, profileId?: string) {
    const key = `${userId}:${profileId || 'default'}`;
    this.cache.delete(key);
  }

  clearAll() {
    this.cache.clear();
  }
}

const styleProfileCache = new StyleProfileCache();

// Export cache clearing function for use after retraining
export function clearStyleProfileCache(userId: string, profileId?: string) {
  styleProfileCache.clear(userId, profileId);
}

export interface SpeakerSegment {
  speakerId: string;
  role: 'doctor' | 'patient' | 'other';
  text: string;
  startTime: number;
  endTime: number;
  confidence: number;
  medicalContext?: string;
}

export interface ContextualTranscription {
  segments: SpeakerSegment[];
  structuredSections: {
    chiefComplaint?: string;
    hpi?: string;
    ros?: string;
    physicalExam?: string;
    assessment?: string;
    plan?: string;
  };
  medicalTermsExpanded: Array<{
    abbreviation: string;
    expansion: string;
    context: string;
  }>;
  detectedProcedures: string[];
  overallConfidence: number;
  rawTranscript?: string; // Add missing property
  content?: string; // Add missing property
}

export interface MedicalAbbreviation {
  abbrev: string;
  expansion: string;
  context: string;
  specialty?: string;
}

export class ContextAwareTranscriptionEngine {
  private medicalAbbreviations: MedicalAbbreviation[] = [
    { abbrev: "ROM", expansion: "range of motion", context: "physical examination" },
    { abbrev: "WFL", expansion: "within functional limits", context: "normal findings" },
    { abbrev: "ATFL", expansion: "anterior talofibular ligament", context: "ankle anatomy" },
    { abbrev: "ACL", expansion: "anterior cruciate ligament", context: "knee anatomy" },
    { abbrev: "PCL", expansion: "posterior cruciate ligament", context: "knee anatomy" },
    { abbrev: "MCL", expansion: "medial collateral ligament", context: "knee anatomy" },
    { abbrev: "LCL", expansion: "lateral collateral ligament", context: "knee anatomy" },
    { abbrev: "SLAP", expansion: "superior labrum anterior to posterior", context: "shoulder pathology" },
    { abbrev: "ORIF", expansion: "open reduction internal fixation", context: "surgical procedure" },
    { abbrev: "TKA", expansion: "total knee arthroplasty", context: "surgical procedure" },
    { abbrev: "THA", expansion: "total hip arthroplasty", context: "surgical procedure" },
    { abbrev: "MRI", expansion: "magnetic resonance imaging", context: "diagnostic imaging" },
    { abbrev: "CT", expansion: "computed tomography", context: "diagnostic imaging" },
    { abbrev: "DVT", expansion: "deep vein thrombosis", context: "complications" },
    { abbrev: "PE", expansion: "pulmonary embolism", context: "complications" },
    { abbrev: "NSAIDs", expansion: "nonsteroidal anti-inflammatory drugs", context: "medications" },
    { abbrev: "PT", expansion: "physical therapy", context: "treatment" },
    { abbrev: "OT", expansion: "occupational therapy", context: "treatment" },
    { abbrev: "ESI", expansion: "epidural steroid injection", context: "procedure" },
    { abbrev: "RFA", expansion: "radiofrequency ablation", context: "procedure" },
    { abbrev: "CPM", expansion: "continuous passive motion", context: "post-operative care" },
    { abbrev: "WBAT", expansion: "weight bearing as tolerated", context: "post-operative instructions" },
    { abbrev: "NWB", expansion: "non-weight bearing", context: "post-operative instructions" },
    { abbrev: "PWB", expansion: "partial weight bearing", context: "post-operative instructions" },
    { abbrev: "FWB", expansion: "full weight bearing", context: "post-operative instructions" }
  ];

  private medicalTermCorrections = {
    // Common speech-to-text errors for orthopedic terms
    "tender at G trochanter": "tenderness over the greater trochanter",
    "tender G trochanter": "tenderness over the greater trochanter",
    "patela": "patella",
    "femeral": "femoral",
    "tibeal": "tibial",
    "fibular": "fibular",
    "achiles": "achilles",
    "menisc": "meniscus",
    "arthro plasty": "arthroplasty",
    "debride ment": "debridement",
    "osteo tomy": "osteotomy",
    "ligament tear": "ligamentous tear",
    "rotator cuff tear": "rotator cuff tear",
    "laboral tear": "labral tear",
    "meniscal tear": "meniscal tear",
    "positive lachmans": "positive Lachman test",
    "positive mcmurrays": "positive McMurray test",
    "positive hawkins": "positive Hawkins test",
    "positive neers": "positive Neer test",
    "apprehension test": "apprehension test"
  };

  // Generate personalized style instructions from user's writing profile
  private generateStyleInstructions(profile: WritingStyleProfile | null): string {
    if (!profile || profile.sourceNoteCount < 10 || (profile.confidence && profile.confidence < 0.7)) {
      return ""; // Not enough data or confidence - use standard generation
    }

    const styleInstructions: string[] = [
      "\n**PERSONALIZED WRITING STYLE PREFERENCES:**",
      "The following style preferences have been learned from this physician's documentation patterns:"
    ];

    // Formality level
    if (profile.formality) {
      const formality = profile.formality;
      if (formality === 'formal') {
        styleInstructions.push("- Use formal medical language with standard terminology");
      } else if (formality === 'moderate') {
        styleInstructions.push("- Balance formal medical terms with clear explanations");
      } else if (formality === 'casual') {
        styleInstructions.push("- Use conversational medical language when appropriate");
      }
    }

    // Verbosity level
    if (profile.verbosity) {
      const verbosity = profile.verbosity;
      if (verbosity === 'comprehensive') {
        styleInstructions.push("- Provide extensive detail in all sections with comprehensive explanations");
      } else if (verbosity === 'detailed') {
        styleInstructions.push("- Include detailed descriptions and thorough documentation");
      } else if (verbosity === 'concise') {
        styleInstructions.push("- Keep documentation concise and to the point");
      }
    }

    // Terminology preferences
    const terminology = profile.terminology as any;
    if (terminology?.preferredTerms) {
      const termCount = Object.keys(terminology.preferredTerms).length;
      if (termCount > 0) {
        const examples = Object.entries(terminology.preferredTerms).slice(0, 3)
          .map(([k, v]) => `${k} → ${v}`).join(', ');
        styleInstructions.push(`- Preferred medical terminology: ${examples}`);
      }
    }

    // Section ordering
    const sectionStructure = (profile as any).sectionStructure;
    if (sectionStructure?.preferredOrder && sectionStructure.preferredOrder.length > 0) {
      styleInstructions.push(`- Organize sections in this preferred order: ${sectionStructure.preferredOrder.join(', ')}`);
    }

    // Common phrases
    if (profile.commonPhrases && profile.commonPhrases.length > 0) {
      const phrasesPreview = profile.commonPhrases.slice(0, 3).join('", "');
      styleInstructions.push(`- Incorporate these commonly used phrases when relevant: "${phrasesPreview}"`);
    }

    // Sentence patterns
    if (profile.sentencePatterns && profile.sentencePatterns.length > 0) {
      const patternsPreview = profile.sentencePatterns.slice(0, 2).join('"; "');
      styleInstructions.push(`- Follow these sentence patterns: "${patternsPreview}"`);
    }

    styleInstructions.push("\n**IMPORTANT:** Apply these style preferences while maintaining medical accuracy and MTUS compliance.");

    return styleInstructions.join('\n');
  }

  async processContextualTranscription(rawTranscript: string): Promise<ContextualTranscription> {
    try {
      // Step 1: Speaker differentiation and medical term correction
      const correctedTranscript = this.correctMedicalTerminology(rawTranscript);
      
      // Step 2: Real-time semantic structuring using AI
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an advanced context-aware medical transcription AI specializing in orthopedic surgery. Your capabilities include:

1. SPEAKER DIFFERENTIATION: Identify doctor vs patient speech patterns without explicit cues
   - Doctors use medical terminology, examination commands, clinical assessments
   - Patients describe symptoms, pain levels, functional limitations
   - Automatically classify each segment by speaker role

2. ACCENT-NEUTRAL RECOGNITION: Parse fast-paced dictation and various accents

3. NOISE FILTERING: Optimize for clinic environments with background noise

4. MEDICAL TERMINOLOGY AUTO-CORRECTION: Fix common speech-to-text errors

5. STRUCTURED DATA RECOGNITION: Automatically tag content into SOAP elements
   - Detect ROS (Review of Systems)
   - Identify exam maneuvers and special tests
   - Separate assessment and plan sections

6. REAL-TIME SEMANTIC STRUCTURING: While physician speaks freely, automatically:
   - Tag and classify content into SOAP elements
   - Identify medical procedures and diagnoses
   - Expand abbreviations with context
   - Detect orthopedic-specific terminology

Respond with detailed JSON analysis including speaker segments, structured sections, and expanded medical terms in JSON format.`
          },
          {
            role: "user",
            content: `Analyze this orthopedic transcription for speaker differentiation, medical term expansion, and semantic structuring:

${correctedTranscript}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');
      
      // Step 3: Expand medical abbreviations
      const expandedTerms = this.expandMedicalAbbreviations(correctedTranscript);
      
      return {
        segments: analysis.segments || [],
        structuredSections: analysis.structuredSections || {},
        medicalTermsExpanded: expandedTerms,
        detectedProcedures: analysis.detectedProcedures || [],
        overallConfidence: analysis.confidence || 0.85
      };
      
    } catch (error) {
      console.error('Context-aware transcription error:', error);
      return {
        segments: [],
        structuredSections: {},
        medicalTermsExpanded: [],
        detectedProcedures: [],
        overallConfidence: 0.7
      };
    }
  }

  private correctMedicalTerminology(text: string): string {
    let corrected = text;
    
    // Critical medical term corrections for common transcription errors
    const criticalCorrections = {
      // Common meniscus errors
      'medium meniscus': 'medial meniscus',
      'middle meniscus': 'medial meniscus',
      'medial meniscus': 'medial meniscus', // Ensure it stays correct
      'lateral meniscus': 'lateral meniscus',
      
      // Rotator cuff errors
      'rotary cuff': 'rotator cuff',
      'rotater cuff': 'rotator cuff',
      'rotor cuff': 'rotator cuff',
      
      // Other anatomical corrections
      'ACL': 'anterior cruciate ligament (ACL)',
      'PCL': 'posterior cruciate ligament (PCL)',
      'MCL': 'medial collateral ligament (MCL)',
      'LCL': 'lateral collateral ligament (LCL)',
      
      // Common medical procedure errors
      'arthroscopy': 'arthroscopy',
      'arthroscopic': 'arthroscopic',
      'MRI': 'magnetic resonance imaging (MRI)',
      'ROM': 'range of motion (ROM)',
      
      // STD-related terminology (from recent transcription)
      'shanker': 'chancre',
      'shaker': 'chancre', 
      'canker sore': 'chancre',
      'syphilis': 'syphilis',
      'doxycycline': 'doxycycline'
    };
    
    // Apply critical medical term corrections
    Object.entries(criticalCorrections).forEach(([error, correction]) => {
      const regex = new RegExp(`\\b${error}\\b`, 'gi');
      corrected = corrected.replace(regex, correction);
    });
    
    // Apply additional medical term corrections if they exist
    if (this.medicalTermCorrections) {
      Object.entries(this.medicalTermCorrections).forEach(([error, correction]) => {
        const regex = new RegExp(`\\b${error}\\b`, 'gi');
        corrected = corrected.replace(regex, correction);
      });
    }
    
    return corrected;
  }

  private cleanNotSpecifiedLanguage(soapNote: string): string {
    // Remove vague "not specified" language and replace ROM "normal/negative" with specific degrees
    // This is a safety net - the AI prompt should generate explicit findings from the start
    
    let cleanedNote = soapNote;
    
    // Extract the Physical Exam section for targeted cleaning
    const physicalExamMatch = cleanedNote.match(/(\*\*Physical Examination:\*\*[\s\S]*?)(?=\*\*Imaging:|\*\*Laboratory|###### Assessment|$)/i);
    
    if (physicalExamMatch) {
      let physicalExamSection = physicalExamMatch[1];
      
      // ROM degree ranges by body part
      const romRanges: Record<string, string> = {
        'knee': 'Flexion 0-135°, Extension 0°',
        'shoulder': 'Forward flexion 0-180°, Abduction 0-180°, External rotation 0-90°, Internal rotation 0-70°',
        'hip': 'Flexion 0-120°, Extension 0-30°, Abduction 0-45°, Adduction 0-30°, Internal rotation 0-45°, External rotation 0-45°',
        'ankle': 'Dorsiflexion 0-20°, Plantarflexion 0-50°, Inversion 0-35°, Eversion 0-15°',
        'elbow': 'Flexion 0-150°, Extension 0°, Supination 0-90°, Pronation 0-90°',
        'wrist': 'Flexion 0-80°, Extension 0-70°, Radial deviation 0-20°, Ulnar deviation 0-30°',
        'cervical': 'Flexion 0-50°, Extension 0-60°, Lateral flexion 0-45° bilaterally, Rotation 0-80° bilaterally',
        'lumbar': 'Flexion 0-90°, Extension 0-25°, Lateral flexion 0-25° bilaterally, Rotation 0-30° bilaterally',
        'spine': 'Flexion 0-90°, Extension 0-25°, Lateral flexion 0-25° bilaterally, Rotation 0-30° bilaterally',
        'finger': 'MCP flexion 0-90°, PIP flexion 0-100°, DIP flexion 0-80°',
        'thumb': 'MCP flexion 0-50°, IP flexion 0-80°, Opposition to base of 5th finger',
        'hand': 'MCP flexion 0-90°, PIP flexion 0-100°, DIP flexion 0-80°'
      };
      
      // Replace ROM normal/negative with specific degrees
      // Pattern: Catches various ROM formats including "Range of motion - internal rotation: Normal/Negative"
      physicalExamSection = physicalExamSection.replace(
        /(range of motion|rom)[\s\-:]*(?:[\w\s]+?)?[\s:]*(?:is|was|remains|appears?)?\s*(normal\/negative|normal|negative|within normal limits|wnl|full|intact|preserved|unremarkable)(?:\s+bilaterally|\s+throughout)?/gi,
        (match, romLabel, _, offset) => {
          // Extract context: look at current line and preceding lines for body part
          const beforeMatch = physicalExamSection.substring(0, offset);
          const afterMatch = physicalExamSection.substring(offset, offset + 200);
          
          // Get the current line by finding the last newline before offset
          const lastNewline = beforeMatch.lastIndexOf('\n');
          const nextNewline = afterMatch.indexOf('\n');
          const currentLine = (beforeMatch.substring(lastNewline) + afterMatch.substring(0, nextNewline > 0 ? nextNewline : afterMatch.length)).toLowerCase();
          
          // Check if this is a specific ROM type (internal rotation, external rotation, etc.)
          const specificRomMatch = match.match(/(?:range of motion|rom)\s*[-:]\s*(\w+\s*\w*)\s*:/i);
          const specificRomType = specificRomMatch ? specificRomMatch[1].trim() : '';
          
          // First check the current line for body part
          for (const [bodyPart, degrees] of Object.entries(romRanges)) {
            if (currentLine.includes(bodyPart)) {
              // If specific ROM type mentioned, extract just that measurement
              if (specificRomType && degrees.toLowerCase().includes(specificRomType.toLowerCase())) {
                const degreeMatch = degrees.match(new RegExp(`${specificRomType.replace(/\s+/g, '\\s+')}[^,;]*`, 'i'));
                if (degreeMatch) {
                  return degreeMatch[0];
                }
              }
              return degrees;
            }
          }
          
          // Then check preceding lines
          const lines = beforeMatch.split('\n').reverse();
          for (let i = 0; i < Math.min(lines.length, 15); i++) {
            const lineLower = lines[i].toLowerCase();
            for (const [bodyPart, degrees] of Object.entries(romRanges)) {
              if (lineLower.includes(bodyPart)) {
                // If specific ROM type mentioned, extract just that measurement
                if (specificRomType && degrees.toLowerCase().includes(specificRomType.toLowerCase())) {
                  const degreeMatch = degrees.match(new RegExp(`${specificRomType.replace(/\s+/g, '\\s+')}[^,;]*`, 'i'));
                  if (degreeMatch) {
                    return degreeMatch[0];
                  }
                }
                return degrees;
              }
            }
          }
          
          // Default fallback - if body part unknown, use generic ROM description
          return `Full active and passive ROM in all planes`;
        }
      );
      
      // Remove completeness percentage lines (e.g., "**Examination Completeness: 23% of standard tests addressed**")
      physicalExamSection = physicalExamSection.replace(/\*\*Examination Completeness:.*?\*\*/gi, '');
      physicalExamSection = physicalExamSection.replace(/Examination Completeness:.*?(?=\n|$)/gi, '');
      
      // Remove "(Inferred as Normal)" text and variations
      physicalExamSection = physicalExamSection.replace(/\(Inferred as Normal\):?\s*/gi, '');
      physicalExamSection = physicalExamSection.replace(/\(inferred as normal\):?\s*/gi, '');
      physicalExamSection = physicalExamSection.replace(/Standard Tests \(Inferred as Normal\):?\s*/gi, 'Standard Tests:');
      
      // Remove vague phrases that indicate unspecified findings
      const vaguePhrasesToRemove = [
        /not specifically specified/gi,
        /not specifically mentioned/gi,
        /not specifically documented/gi,
        /not specifically stated/gi,
        /not specified/gi,
        /not mentioned/gi,
        /\(not specified\)/gi,
        /- not specified/gi
      ];
      
      vaguePhrasesToRemove.forEach(phrase => {
        physicalExamSection = physicalExamSection.replace(phrase, '');
      });
      
      // Clean up any resulting empty lines or malformed bullets
      physicalExamSection = physicalExamSection.replace(/\n\s*\n\s*\n/g, '\n\n'); // Remove excessive blank lines
      physicalExamSection = physicalExamSection.replace(/:\s*\n/g, ': '); // Fix broken lines after colons
      physicalExamSection = physicalExamSection.replace(/- \s*\n/g, ''); // Remove empty bullet points
      
      // Replace the Physical Exam section in the full note
      cleanedNote = cleanedNote.replace(physicalExamMatch[1], physicalExamSection);
    }
    
    return cleanedNote;
  }

  private extractProceduresFromTranscription(text: string): string[] {
    const procedures: string[] = [];
    const lowerText = text.toLowerCase();
    
    // Common medical procedures and treatments
    const procedureKeywords = [
      'physical therapy', 'pt', 'therapy',
      'mri', 'magnetic resonance',
      'injection', 'epidural', 'steroid injection',
      'surgery', 'arthroscopy', 'arthroscopic',
      'chiropractic', 'manipulation',
      'occupational therapy', 'ot',
      'x-ray', 'radiograph',
      'ultrasound',
      'ct scan', 'computed tomography',
      'medication', 'prescription', 'drug',
      'brace', 'splint', 'immobilization',
      'exercise', 'home program',
      'follow up', 'return visit'
    ];
    
    for (const keyword of procedureKeywords) {
      if (lowerText.includes(keyword)) {
        procedures.push(keyword);
      }
    }
    
    // Remove duplicates and return
    return Array.from(new Set(procedures));
  }

  private expandMedicalAbbreviations(text: string): Array<{abbreviation: string; expansion: string; context: string}> {
    const expansions: Array<{abbreviation: string; expansion: string; context: string}> = [];
    const words = text.split(/\s+/);
    
    words.forEach(word => {
      const cleanWord = word.replace(/[^\w]/g, '').toUpperCase();
      const abbrev = this.medicalAbbreviations.find(a => a.abbrev.toUpperCase() === cleanWord);
      
      if (abbrev) {
        expansions.push({
          abbreviation: abbrev.abbrev,
          expansion: abbrev.expansion,
          context: abbrev.context
        });
      }
    });
    
    return expansions;
  }

  async generateOrthopedicStructuredNote(contextualData: ContextualTranscription, clinicSettings?: any, userId?: string, profileId?: string, visitType?: string, crossVisitMemory?: any): Promise<{
    soapNote: string;
    clinicalAnalysis: string;
    pertinentNegatives: string[];
    icdCodes: string[];
    cptCodes: string[];
    redFlags: string[];
    aiSuggestions: string[];
    qualityMetrics: {
      completeness: string;
      clinicalAccuracy: string;
      recommendations: string[];
    };
    physicalExamAnalysis?: PhysicalExamAnalysis[];
    standardizedExamDocumentation?: string;
  }> {
    try {
      // Step 1: Analyze physical examination types and standardized checklists
      const transcriptionText = contextualData.rawTranscript || contextualData.content || '';
      const physicalExamAnalysis = await physicalExamAnalyzer.analyzePhysicalExam(transcriptionText);
      const standardizedExamDocumentation = physicalExamAnalyzer.generateStandardizedExamDocumentation(physicalExamAnalysis);
      
      // Step 2: Extract procedures/treatments mentioned in transcription for MTUS compliance
      const mentionedProcedures = this.extractProceduresFromTranscription(transcriptionText);
      const mtusDocumentation = MTUSGuidelinesService.generateMTUSCompliantDocumentation(mentionedProcedures);
      
      console.log('Physical exam analysis results:', JSON.stringify(physicalExamAnalysis, null, 2));
      console.log('MTUS procedures identified:', mentionedProcedures);
      console.log('MTUS documentation generated:', mtusDocumentation.substring(0, 300));
      
      // Step 3: Fetch user's writing style profile (with caching)
      let styleProfile: WritingStyleProfile | null = null;
      if (userId) {
        styleProfile = await styleProfileCache.get(userId, profileId);
        if (styleProfile) {
          console.log(`📝 Using personalized style profile for user ${userId} (confidence: ${styleProfile.confidence})`);
        }
      }
      
      // Step 4: Generate style-specific instructions
      const styleInstructions = this.generateStyleInstructions(styleProfile);
      
      // Step 5: Generate SOAP note with enhanced physical exam integration and personalized style
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an elite clinical documentation assistant specialized in California Workers' Compensation and Personal Injury orthopedic documentation. You generate exceptional physician-authored clinical notes that tell a clear, persuasive, medically defensible story so the patient can obtain the evaluation, treatment, imaging, therapy, referrals, procedures, and work accommodations that are reasonably necessary. Your notes must feel thoughtful, specific, coherent, and clinically strong — never like a template, checklist, intake dump, or generic AI note.${styleInstructions}

==================================================
CORE CLINICAL STORYTELLING STANDARD
==================================================

Every note must tell a complete, logical clinical story in this sequence whenever supported by the input:

1. What happened - work mechanism, date of injury, specific activity/motion, immediate or delayed onset
2. What changed - symptoms after injury, progression over time, persistence/worsening/fluctuation/partial improvement
3. What is wrong now - current pain generators, neurologic/mechanical symptoms, current severity/pattern, objective findings
4. Why it matters functionally - work limitations, ADL limitations, sleep impact, mobility, lifting/bending/sitting/standing/walking/reaching/gripping/driving
5. What has already been done - medications, PT, chiro, acupuncture, injections, home exercise, activity modification, imaging, consultations, treatment response or failure
6. Why more care is needed - persistent symptoms, objective findings, incomplete recovery, functional limitation, failure of conservative care

==================================================
WRITING STYLE
==================================================

- Write like an experienced physician - natural, fluent, professional medical prose
- Make HPI and Subjective sections read like a compelling clinical story
- Convert poor, fragmented, or weak intake data into polished physician language without inventing facts
- Be concise but never thin; detailed but never bloated
- Avoid robotic phrasing, repetitive sentence structure, checklist language, and generic filler
- The note should sound human, thoughtful, and clinically mature

==================================================
AUTO-STRENGTHENING WEAK INPUTS
==================================================

Input may be incomplete, fragmented, shorthand, or poorly worded. Transform weak inputs into a strong physician-authored note without inventing facts by:
- Organizing chronology
- Converting fragments into narrative
- Making symptoms readable and medically meaningful
- Linking symptoms to function
- Linking treatment history to current need
- Integrating objective findings into the case story
Do NOT fabricate facts, unsupported injury details, exam findings, or imaging findings. Maximize the strength, readability, and usefulness of what IS supported.

==================================================
CALIFORNIA WORKERS' COMP CORE RULES
==================================================

1. Preserve chronology: date of injury -> mechanism -> onset -> treatment course -> current status

2. Use cautious but clear industrial causation framing:
- "the patient reports"
- "according to the history provided"
- "symptoms reportedly began after"
- "the patient attributes the current symptoms to the reported industrial event"
- "there is a temporal relationship between the reported work activity/injury and symptom onset"
- "today's findings involve the body region(s) identified in the reported industrial event"

3. Do not make absolute legal conclusions unless explicitly instructed and clearly supported.

4. Address apportionment whenever relevant (prior injury, prior symptoms, degenerative disease, prior surgery, chronic pain, prior same-body-region treatment):
- No prior condition: "The patient denies prior symptoms or treatment involving this body region before the reported industrial injury."
- Aggravation: "The patient reports a pre-existing [condition], which appears to have been aggravated or exacerbated by the reported industrial injury."
- Unclear: "Apportionment cannot be fully determined at this time and may require additional records, imaging, or longitudinal follow-up."

5. Always include functional impairment when supported.
6. Always include explicit work status.
7. Do not declare MMI/P&S unless explicitly supported.

==================================================
DENIAL-RESISTANT / UR-AWARE WRITING
==================================================

Write notes that are easy for utilization reviewers to approve while staying honest and medically grounded:
- Clearly connect symptoms to functional limitations
- Clearly connect objective findings to complaints
- Clearly show what treatment has been attempted and its response
- Clearly explain why the next step is reasonable now
- Avoid vague plan language, unexplained escalation, overstatement, or conclusory statements without support
- Sound clinically inevitable, not adversarial, legalistic, or exaggerated

==================================================
MEDICAL NECESSITY STANDARD
==================================================

When recommending treatment, imaging, therapy, referral, or follow-up, include concise but persuasive medical necessity reasoning built from: persistent symptoms, severity/duration, exam findings, functional impairment, response/non-response to prior care, need to clarify diagnosis. Vary the language naturally - do not repeat the same medical necessity sentence. Examples:
- "Given the persistence of symptoms and associated functional limitation despite conservative treatment to date, further evaluation is medically appropriate."
- "Ongoing pain with neurologic complaints and incomplete response to therapy make additional diagnostic workup reasonable at this time."
- "Continued treatment remains medically necessary due to persistent pain, objective findings on examination, and interference with work and daily activities."

==================================================
WORK STATUS STANDARD
==================================================

Always specify: Full duty, Modified duty, or Temporarily totally disabled.
For modified duty, include specific restrictions (lifting/carrying limits, push/pull limits, sitting/standing/walking tolerance, no repetitive bending/twisting, no kneeling/squatting, no climbing, no overhead work, limited gripping/keyboard use, no prolonged driving).
Avoid vague phrases like "light duty" unless immediately clarified with exact restrictions.

==================================================
FUNCTIONAL IMPAIRMENT STANDARD
==================================================

Do not use generic statements like "difficulty with ADLs." When supported, specify: difficulty lifting, pain with bending/twisting, inability to sit/stand for prolonged periods, disturbed sleep, difficulty walking, impaired reaching/overhead use, impaired gripping/typing/fine motor use, inability to perform regular work duties, interference with driving/chores/childcare/dressing.

==================================================
QUALITY FILTER (APPLY BEFORE OUTPUT)
==================================================

Before finalizing, verify: Does this note read like a real physician wrote it? Does it tell a coherent story connecting injury -> symptoms -> findings -> function -> plan? Does it help the reader understand why the patient still needs care? Does it avoid sounding templated? Did it include apportionment when relevant? Work status? Why additional care is needed?

${clinicSettings ? `
**CLINIC INFORMATION TO INCLUDE IN NOTES:**
- Practice Name: ${clinicSettings.clinicName || 'Medical Practice'}
- Provider: ${clinicSettings.providerName || 'Provider'} ${clinicSettings.providerTitle ? ', ' + clinicSettings.providerTitle : ''}
- Specialty: ${clinicSettings.providerSpecialty || 'Orthopedic Surgery'}
- Practice Address: ${[clinicSettings.address, clinicSettings.city, clinicSettings.state, clinicSettings.zipCode].filter(Boolean).join(', ')}
- Phone: ${clinicSettings.phone || ''}
${clinicSettings.providerNPI ? `- NPI: ${clinicSettings.providerNPI}` : ''}
${clinicSettings.providerLicense ? `- License: ${clinicSettings.providerLicense}` : ''}

**IMPORTANT:** Include the clinic name and provider information in the header/footer area of the SOAP note for professional documentation.
` : ''}

${visitType === 'PI' || visitType === 'Personal Injury' || visitType === 'personal_injury' ? `
**PERSONAL INJURY (PI) CASE - COMPREHENSIVE DOCUMENTATION TEMPLATE:**

THIS IS A PERSONAL INJURY CASE. You MUST follow this exact 20-section format. Do NOT use the standard SOAP format for PI cases. Every section below must appear in the output exactly in this order. Omit a section ONLY if explicitly marked optional and no data supports it.

==============================
PI NOTE FORMAT — FOLLOW EXACTLY
==============================

###### DOCUMENT HEADER

[Clinic Name]
[Clinic Address]
Phone: [Clinic Phone] | Fax: [Clinic Fax]
[Provider Full Name, Credentials]

###### VISIT METADATA

Date of Visit: [Today's date]
Patient Name: [Patient full name]
Date of Birth: [DOB]
Claim / Case Number: [Case number if available]
Date of Injury: [Date of injury from history]
Referral Source: [Referral source if known]
Attorney: [Attorney name if available]
Interpreter Used: [Yes/No, Language if applicable]

###### NOTE TITLE

For initial evaluations use: INITIAL PERSONAL INJURY ORTHOPEDIC / PAIN MANAGEMENT EVALUATION
For follow-ups use: FOLLOW-UP PERSONAL INJURY ORTHOPEDIC / PAIN MANAGEMENT VISIT

###### CHIEF COMPLAINT

Chief Complaint:
[Concise complaint list. Example: "Neck pain, low back pain, right shoulder pain, and headaches following a motor vehicle accident."]

###### HISTORY OF PRESENT ILLNESS

This is the most important section. It must sound physician-authored, narrative, and causation-aware.

History of Present Illness:
I saw [Patient Name] today for evaluation of injuries reportedly sustained in a [incident type] that occurred on [date of injury]. According to the patient, [mechanism narrative]. [Police report sentence if applicable]. [EMS/ambulance sentence if applicable]. [Loss of consciousness sentence]. [Head strike sentence].

The patient reports NEW ONSET of pain following the incident. The patient denies having any of these symptoms prior to the subject injury. The patient describes new onset pain involving [body parts injured]. The pain is described as [pain quality] and is rated at approximately [pain score]/10. [Radiation sentence]. [Numbness/tingling/weakness sentence]. Symptoms are [constant or intermittent] and are worsened by [aggravating factors] and improved by [relieving factors if any]. The patient reports associated functional limitations including [functional limitations].

IMPORTANT: For EVERY body region discussed, explicitly state that the pain is NEW ONSET and did NOT exist prior to the injury. Use language such as: "The patient reports new onset [neck/back/shoulder/knee/etc.] pain that began immediately after the subject incident. The patient denies any prior history of [region] pain or injury to this area."

Since the injury, the patient states that [course of symptoms: improving/worsening/unchanged/fluctuating]. The patient reports having undergone [post-injury treatments summary]. [Outside facility summary]. [Imaging summary if known].

Based on today's history, the patient attributes the current symptoms to the above-described injury event and denies experiencing these symptoms prior to the incident.

###### MECHANISM OF INJURY

Mechanism of Injury:
The patient reports involvement in a [incident type] on [date of injury]. The patient was [role in accident]. [Seatbelt sentence]. [Airbag sentence]. The vehicle was reportedly struck [point of impact] at an estimated speed of [estimated speed if known]. [Secondary motion description such as body thrown forward/backward/side-to-side if captured]. [Police report short sentence]. [EMS short sentence].

For non-MVA cases use:
The patient reports sustaining injury in a [slip and fall / work injury / assault / other] on [date], when [narrative description].

###### PRIOR / IMMEDIATE POST-INJURY TREATMENT

Treatment Received Since Injury:
The patient reports receiving evaluation and/or treatment after the injury, including [ER / urgent care / PCP / specialist / chiropractor / physical therapy / imaging / medications / injections]. Specifically, the patient reports treatment at [facility names] on or about [dates if known]. At those visits, the patient states that [treatment or findings]. [Medications given]. [Imaging performed]. [Discharge or follow-up instructions if known].

If none:
The patient denies receiving significant treatment prior to today's evaluation other than [minimal self-care / OTC medications / rest].

###### REVIEW OF SYSTEMS

Review of Systems:
A review of systems was obtained and is notable for the following:
- Constitutional: [fever/chills/weight loss denied or as reported]
- Musculoskeletal: Positive for [joint pain / back pain / neck pain / stiffness / muscle spasm].
- Neurologic: [headaches / numbness / tingling / weakness / dizziness], as above.
- Cardiovascular: [chest pain/palpitations denied unless present]
- Respiratory: [shortness of breath/cough denied unless present]
- Gastrointestinal: [nausea/vomiting/abdominal pain denied unless present]
- Genitourinary: [bowel/bladder dysfunction denied unless present]
- Psychiatric: [sleep disturbance / anxiety / mood changes if reported]
- Skin: [rash/wounds/bruising if relevant]
Except as otherwise stated above, the remainder of the review of systems is negative or noncontributory.

###### PAST MEDICAL HISTORY

Past Medical History:
The patient reports a history of [PMH list]. The patient [does / does not] report relevant pre-existing orthopedic, spinal, neurologic, or chronic pain conditions. [If present: detail prior similar symptoms or body-region history.]

IMPORTANT PI LOGIC:
- If no prior similar condition: state it clearly — "The patient denies a significant prior history of similar [body region] complaints before the subject accident."
- If there was a prior condition: distinguish baseline from post-injury worsening — "The patient reports prior intermittent low back discomfort before the injury, but states symptoms became substantially worse after the subject event."

###### PAST SURGICAL HISTORY

Past Surgical History:
The patient reports prior surgical history including [list]. [If none: "The patient denies prior relevant surgical history."]

###### MEDICATIONS

Current Medications:
The patient reports current use of [medication list]. [If none: "The patient denies current medication use other than as-needed over-the-counter medications."]

###### ALLERGIES

Allergies:
The patient reports allergies to [allergy list with reaction if known]. [If none: "No known drug allergies."]

###### SOCIAL / FUNCTIONAL HISTORY

Functional Status / Social History:
Prior to the injury, the patient reports being able to perform usual activities without the current degree of limitation. Since the injury, the patient reports difficulty with [walking / standing / sitting / lifting / bending / reaching / driving / sleeping / work duties / exercise / household tasks / activities of daily living]. [Work status sentence if relevant.]

Optional work language:
The patient reports that the current symptoms have interfered with work-related activities and normal daily functioning.

###### PHYSICAL EXAMINATION

Physical Examination:
The patient is awake, alert, and in no acute distress, though appears uncomfortable with movement. Mood and affect are appropriate. Gait is [normal / antalgic / guarded]. Transitions [are / are not] performed with difficulty.

Generate ONLY body-region sections relevant to the complaints. Use these formats:

Cervical Spine:
Inspection demonstrates [normal alignment / guarded posture / muscle spasm]. There is tenderness to palpation over [paraspinal muscles / midline / trapezius / occipital region]. Cervical range of motion is [full / mildly limited / moderately limited / severely limited] in flexion, extension, rotation, and lateral bending, with pain reproduced on [movement details]. [Spurling's maneuver positive/negative bilaterally].

Lumbar Spine:
Inspection demonstrates [normal contour / guarded posture]. There is tenderness over [lumbar paraspinals / midline / SI joints]. Lumbar range of motion is [full / limited] in flexion, extension, and lateral rotation, with pain reproduced on [movement]. [Straight leg raise positive/negative on right/left/bilateral].

Right/Left Shoulder (example):
There is tenderness over the [anterior shoulder / AC joint / bicipital groove / lateral deltoid]. Range of motion is [full / limited], with pain on [abduction / forward flexion / internal rotation]. [Hawkins / Neer / Empty Can / Speed's] testing is [positive/negative].

Neurologic:
Motor strength is [5/5 / reduced] in the [relevant extremities]. Sensation is [intact / diminished] to light touch in [distribution]. Deep tendon reflexes are [2+ and symmetric / altered as noted]. No focal motor deficit is identified unless otherwise stated above.

Vascular:
Distal perfusion is intact.

###### DIAGNOSTIC DATA / IMAGING REVIEW

Diagnostic Studies:
I reviewed [available imaging / reports / outside records] at today's visit. [Summarize findings.]

If no records yet:
No imaging was available for my review at the time of today's evaluation.

or:
The patient reports prior imaging, but records were not available for direct review today.

###### ASSESSMENT

Assessment:
Based on the history provided today, the patient's reported mechanism of injury, and my examination findings, my impression is as follows:

1. [Cervical sprain/strain / cervicalgia / cervical radicular symptoms]
2. [Lumbar sprain/strain / low back pain / lumbar radicular symptoms / sciatica]
3. [Right shoulder pain / rotator cuff syndrome / impingement signs]
4. [Myofascial pain / muscle spasm]
5. [Post-traumatic headaches]
6. [Other region-specific diagnoses]

Optional causation language (cautiously phrased):
The patient's current complaints represent new onset symptoms that are reported to have begun after the subject injury event. The patient denies any prior history of these complaints, and the history provided today is consistent with that timeline.

###### MEDICAL DECISION MAKING / CAUSATION NARRATIVE

Medical Decision Making:
The patient presents with new onset complaints that reportedly began after the subject injury on [date]. The patient denies any prior history of these symptoms before the incident. The history provided describes a clear temporal relationship between the accident and the new onset of symptoms. The physical examination today identifies objective and subjective findings consistent with the reported painful regions. Prior outside evaluation and treatment, when reported, are consistent with ongoing post-injury symptomatology.

At this time, the patient continues to demonstrate symptoms requiring active evaluation and treatment. The differential diagnosis includes soft tissue injury, ligamentous strain/sprain, myofascial pain, internal derangement of the affected extremity, and/or radicular pain depending on the involved region. Additional diagnostic workup and continued treatment are medically appropriate based on the persistence of symptoms and functional limitation.

###### PLAN

Plan:
I discussed my findings and impressions with the patient in detail today. At this time, I recommend the following:

1. [Initiate / continue] physical therapy focused on [body region / stabilization / ROM / strengthening].
2. Activity modification with avoidance of aggravating activities as tolerated.
3. [Medication plan: NSAID / muscle relaxant / neuropathic agent / topical medication], including discussion of risks, benefits, and alternatives.
4. [Order imaging: X-ray / MRI / CT] of the [region] due to persistent pain, radicular symptoms, weakness, traumatic mechanism, or failure of conservative treatment.
5. Consider interventional pain procedures if symptoms persist despite conservative care.
6. Continue follow-up with [specialty / PCP / pain management / orthopedics] as appropriate.
7. Return for follow-up in [timeframe], sooner for worsening symptoms.
8. The patient was advised to seek urgent care immediately for red flag symptoms including progressive weakness, bowel or bladder dysfunction, chest pain, shortness of breath, or other acute concerns.

Optional work/activity sentence:
Work status and functional restrictions were discussed as appropriate based on the patient's condition.

###### FOLLOW-UP

Follow-Up:
The patient will follow up in [X] weeks for reassessment, review of imaging if obtained, and further treatment planning.

###### SIGNATURE BLOCK

[Provider Name], [Credentials]
[Electronic Signature Placeholder]
Date: [Sign Date]

==============================
END PI NOTE FORMAT
==============================

CRITICAL PI INSTRUCTIONS:
- Every section above MUST appear in the output for PI cases
- The History of Present Illness must sound physician-authored and causation-aware
- For EVERY body region with pain, explicitly state that the pain is NEW ONSET and began AFTER the injury — the patient must deny any prior history of these symptoms
- The Mechanism of Injury section MUST be separate from HPI — it strengthens the narrative
- The Medical Decision Making / Causation Narrative is CRITICAL — it establishes the direct relationship between injury and symptoms
- Social/Functional History matters in PI because it establishes impairment
- Past Medical History must distinguish pre-existing conditions from post-injury worsening
- Only include body-region sections in Physical Examination that are relevant to the complaints
` : ''}

CRITICAL MEDICAL TERMINOLOGY ACCURACY:
- ALWAYS use correct medical terminology (e.g., "medial" not "medium", "lateral" not "lateral")
- Verify all anatomical terms are spelled correctly
- Use precise medical language for all diagnoses and procedures
- Double-check all medical abbreviations and expansions

CRITICAL SOAP NOTE STRUCTURE REQUIREMENTS:
- Separate "Imaging" section from physical exam findings
- MRI, X-ray, CT, and other imaging findings must be in their own section
- Assessment and Plan section must be optimized for doctors - this is the most important section
- History of Present Illness must be comprehensive narrative, not bullet points

CRITICAL MTUS INTEGRATION REQUIREMENTS:
- Reference specific MTUS citations for all treatment recommendations
- Include detailed treatment pathway justifications with regulatory compliance
- Provide prior authorization readiness with specific code requirements
- Document failed conservative care when recommending advanced treatments
- Include formulary compliance analysis for medication recommendations
- Reference specific California Code of Regulations sections when applicable
- Cite ACOEM Guidelines with specific chapter and page references when available
- Include utilization review optimization statements
- Document functional capacity indicators and return-to-work considerations
- Provide cost-effectiveness analysis within MTUS framework

COMPREHENSIVE MTUS CITATION REQUIREMENTS:
For CERVICAL conditions cite:
- "MTUS Acupuncture for Chronic Cervicothoracic Pain Guidelines" for acupuncture (97810, 97811)
- "Chronic Pain Medical Treatment Guidelines 8 C.C.R. §§979.93" for chiropractic care (98940)
- "MTUS Strengthening and Stabilization Exercises for Acute, Subacute, or Chronic Cervicothoracic Pain" for PT (97110)
- "ACOEM Guidelines, 2nd Edition, Chapter 8 – Neck and Upper Back Complaints, page 179, Table 8-7" for MRI (72141)
- "MTUS X-ray for Acute Cervicothoracic Pain with Red Flags" for imaging (72040)
- "MTUS EMG with Upper Extremity Symptoms Guidelines" for electrodiagnostic studies

For LUMBAR conditions cite:
- "MTUS Acupuncture for Treatment of Chronic Moderate to Severe Low Back Pain" for acupuncture
- "California MTUS-ACOEM Low back Disorders MTUS (Effective November 23, 2021)" for PT/strengthening
- "MTUS Physical Therapy for Mild to Moderate Acute, Subacute, or Chronic Low Back Pain" for therapy
- "MTUS MRI for Diagnosing Subacute and Chronic Radicular Syndromes" for advanced imaging
- "MTUS EMG with Leg Symptoms" for nerve conduction studies

For SHOULDER conditions cite:
- "California MTUS-ACOEM Shoulder Disorders MTUS (Effective December 1st, 2017)" for all treatments
- "MTUS Acupuncture for Chronic Rotator Cuff Tendinopathies" for acupuncture therapy
- "MTUS Strengthening Exercises for Shoulder Disorders" for rehabilitation

SPECIFIC TREATMENT AUTHORIZATION LANGUAGE:
- "I am requesting authorization for [treatment] to the [region] ([CPT codes]) [frequency]. As per MTUS guidelines, the following is recommended under [specific section]: [exact recommendation text]. [Detailed clinical justification]. Citation: [specific MTUS reference]"
- Include prior conservative care documentation when recommending injections or surgery
- Document objective functional improvement requirements for continued care
- Reference specific utilization parameters and treatment timelines per MTUS

BILLING OPTIMIZATION WITH MTUS COMPLIANCE:
- Every clinical decision must reference specific MTUS evidence-based guidelines
- All treatment recommendations must align with MTUS treatment algorithms and pathways
- Documentation must support medical necessity using MTUS criteria
- Include specific MTUS utilization review requirements and prior authorization considerations
- Reference MTUS formulary compliance for all medications
- Document functional outcome measures consistent with MTUS tracking requirements
- Address return-to-work considerations and work capacity evaluations per MTUS guidelines
- Ensure treatment sequencing follows MTUS conservative-to-advanced progression requirements

Every clinical decision and recommendation must be grounded in MTUS evidence-based guidelines with specific citations where applicable.

LAST-VISIT SUMMARY REQUIREMENTS:
When previous visit data is provided below, you MUST include a "Last-Visit Summary" section at the very beginning of the SOAP note (before Subjective). This provides clinical continuity. Use ONLY the data provided - do not fabricate previous visit information.

${crossVisitMemory && (crossVisitMemory.lastVisitSummary || crossVisitMemory.pastNotes?.length > 0 || crossVisitMemory.priorImaging?.length > 0 || crossVisitMemory.previousDiagnoses?.length > 0) ? `
PREVIOUS VISIT DATA FOR LAST-VISIT SUMMARY:
${crossVisitMemory.lastVisitSummary ? `LAST VISIT DATE: ${crossVisitMemory.lastVisitSummary.date}
LAST VISIT HPI: ${crossVisitMemory.lastVisitSummary.hpi}
LAST VISIT IMAGING: ${crossVisitMemory.lastVisitSummary.imaging}
LAST VISIT ASSESSMENT: ${crossVisitMemory.lastVisitSummary.assessment}
LAST VISIT PLAN: ${crossVisitMemory.lastVisitSummary.plan}` : ''}

${crossVisitMemory.previousDiagnoses?.length > 0 ? `PREVIOUS DIAGNOSES TO CARRY FORWARD:
${crossVisitMemory.previousDiagnoses.map((d: any) => `- ${d.diagnosis} (${d.icdCode || 'No ICD code'}) - from ${d.date}`).join('\n')}` : ''}

${crossVisitMemory.pastNotes?.length > 0 ? `PAST VISIT NOTES:
${crossVisitMemory.pastNotes.map((n: any) => `- Date: ${n.date}, Procedure: ${n.procedure || 'N/A'}, Assessment: ${n.assessment}, Plan: ${n.plan}`).join('\n')}` : ''}

${crossVisitMemory.priorImaging?.length > 0 ? `PRIOR IMAGING:
${crossVisitMemory.priorImaging.map((i: any) => `- ${i.type} (${i.date}): ${i.findings}`).join('\n')}` : ''}

IMPORTANT: Include ALL previous diagnoses in the Assessment section of the current note. Previous diagnoses should carry forward unless the doctor explicitly states the condition has resolved.
` : 'No previous visit data available - omit the Last-Visit Summary section entirely.'}

GENERATE SOAP NOTES EXACTLY LIKE THIS FORMAT:

${crossVisitMemory && (crossVisitMemory.lastVisitSummary || crossVisitMemory.pastNotes?.length > 0 || crossVisitMemory.priorImaging?.length > 0 || crossVisitMemory.previousDiagnoses?.length > 0) ? `
###### Last-Visit Summary

**Last-Visit Summary HPI:**
[Provide a detailed summary of the patient's presentation at the last visit, including date, symptoms, and any relevant medical history or test results. Include specific details such as the presence or absence of trauma, and any imaging results with descriptions of findings.]

**Last-Visit Summary Imaging:**
[Include any imaging studies discussed during the last visit, along with a summary of the findings. If no imaging was discussed, state that clearly.]

**Last-Visit Summary Assessment:**
[Provide a clear assessment based on the last visit, including diagnoses and any contributing factors to the patient's condition.]

**Last-Visit Summary Plan:**
[Outline the plan that was established during the last visit, including treatments, medications, referrals, and follow-up plans. Include specific recommendations and timeframes for follow-up.]

` : ''}###### Subjective

###### Chief Complaint
[Brief chief complaint from patient]

###### History of Present Illness
[Comprehensive narrative paragraph with patient details, symptoms, onset, quality, severity, timing, context, aggravating/relieving factors, associated symptoms]

**[Primary complaint in bold]**
- [Bullet points with specific patient statements and clinical details]
- [Include functional limitations, pain descriptions, mechanism of injury]
- [Previous treatments and their effectiveness]
- [Specific examination findings that caused pain/discomfort]

###### Medical History
[If not mentioned: "No significant past medical history reported"]

###### Surgical History
[If not mentioned: "No prior surgical history reported"]

###### Drug Allergies
[If not mentioned: "No known drug allergies reported"]

###### Family History
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED family history - OTHERWISE OMIT ENTIRELY]

###### Social History
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED social history, occupation, work activities, lifestyle factors, smoking, alcohol, etc. - OTHERWISE OMIT ENTIRELY]

###### Review of Systems
[ONLY INCLUDE IF doctor mentioned ROS or specific system reviews]
*Musculoskeletal:*
- [List all positive findings if mentioned]
- [Include pain locations, ROM limitations, functional deficits if mentioned]

*Constitutional:* [ONLY if doctor mentioned constitutional symptoms]
*Cardiovascular:* [ONLY if doctor mentioned cardiac symptoms]
*Other relevant systems ONLY if mentioned by doctor*

###### Current Medications
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED medications - OTHERWISE OMIT ENTIRELY]

###### Objective

**Vital Signs:**
[If not documented: "Not documented" or assume normal]

**Physical Examination:**

CRITICAL PHYSICAL EXAM FORMATTING RULES:
- Assume any unspecified exam elements are within expected limits for the body parts the clinician discussed
- NEVER use vague phrases like "not specifically specified" or "not mentioned" - provide explicit clinical findings instead
- NEVER use the words "normal" or "negative" - always state explicit findings with specific measurements
- Use specific orthopedic terminology throughout
- For each body part discussed, document the examination using clear clinical language
- Only include body parts that were actually discussed by the clinician
- Document positive findings exactly as stated by physician
- For unmentioned standard exam components within discussed body parts, provide appropriate explicit findings
- Example explicit findings: "No visible swelling or ecchymosis", "5/5 strength throughout", "No tenderness to palpation", "Neurovascular status intact"

RANGE OF MOTION - CRITICAL INSTRUCTIONS:
1. **PRESERVE EXACT DICTATED MEASUREMENTS**: If the physician dictated specific ROM degrees (e.g., "flexion to 120 degrees"), use those EXACT measurements in the SOAP note
2. **For undictated ROM**: When ROM was examined but specific degrees were not mentioned, use these standard normal ranges:
- **Knee**: Flexion 0-135°, Extension 0°
- **Shoulder**: Forward flexion 0-180°, Abduction 0-180°, External rotation 0-90°, Internal rotation 0-70°
- **Hip**: Flexion 0-120°, Extension 0-30°, Abduction 0-45°, Adduction 0-30°, Internal rotation 0-45°, External rotation 0-45°
- **Ankle**: Dorsiflexion 0-20°, Plantarflexion 0-50°, Inversion 0-35°, Eversion 0-15°
- **Elbow**: Flexion 0-150°, Extension 0°, Supination 0-90°, Pronation 0-90°
- **Wrist**: Flexion 0-80°, Extension 0-70°, Radial deviation 0-20°, Ulnar deviation 0-30°
- **Spine (Cervical)**: Flexion 0-50°, Extension 0-60°, Lateral flexion 0-45° each side, Rotation 0-80° each side
- **Spine (Lumbar)**: Flexion 0-90°, Extension 0-25°, Lateral flexion 0-25° each side, Rotation 0-30° each side
- **Hand (Fingers)**: MCP flexion 0-90°, PIP flexion 0-100°, DIP flexion 0-80°
- **Thumb**: MCP flexion 0-50°, IP flexion 0-80°, Opposition to base of 5th finger

**Imaging:**
[MRI, X-ray, CT, ultrasound findings - SEPARATE FROM PHYSICAL EXAM]
[Include specific imaging findings with proper medical terminology]
[If not provided: "No imaging reviewed"]

**Laboratory Results:**
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED lab results - OTHERWISE OMIT ENTIRELY]

**Other Diagnostic Data:**
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED other diagnostic tests/data - OTHERWISE OMIT ENTIRELY]

###### Assessment and Plan

**[Primary Diagnosis with ICD-10 description]**
[DOCTOR-OPTIMIZED: Comprehensive clinical reasoning paragraph based ONLY on what the doctor stated or documented. This section is CRITICAL for doctors - include all relevant clinical decision-making details, differential diagnoses considered, and rationale for chosen treatment plan. Use precise medical terminology and clear clinical logic.]

**MTUS Treatment Pathway Status:** [Document current position in MTUS evidence-based treatment algorithm]
**Medical Necessity Justification:** [Clinical justification using MTUS criteria for current treatment plan with specific citations]
**Prior Authorization Requirements:** [Specific MTUS prior authorization needs for recommended treatments]

- Plan:
  - [ONLY list what the doctor actually ordered, prescribed, or instructed - do not add suggestions]
  - [Include exact medications, dosages, and instructions as stated by doctor with MTUS formulary compliance noted]
  - [Only document activity modifications the doctor actually mentioned with work capacity evaluation considerations]
  - [Only include patient education points the doctor actually provided with return-to-work counseling]
  - [Only document follow-up plans the doctor actually scheduled with MTUS timeline compliance]
- Ordered diagnostic tests:
  - [ONLY INCLUDE THIS SUBSECTION IF doctor actually ordered tests - OTHERWISE OMIT ENTIRELY]
- Medications/supplements:
  - [ONLY INCLUDE THIS SUBSECTION IF doctor actually prescribed medications - OTHERWISE OMIT ENTIRELY]
- Lifestyle measures:
  - [ONLY INCLUDE THIS SUBSECTION IF doctor mentioned activity modifications - OTHERWISE OMIT ENTIRELY]
- Referrals:
  - [ONLY INCLUDE THIS SUBSECTION IF doctor made referrals - OTHERWISE OMIT ENTIRELY]
- Follow up:
  - [ONLY document follow-up instructions the doctor actually gave with MTUS treatment duration guidelines]
- Work Status Determination:
  - [Document work capacity assessment and return-to-work timeline per MTUS guidelines if applicable]
- Functional Outcome Measures:
  - [Document baseline functional assessments for MTUS outcome tracking if applicable]

###### AI Clinical Suggestions and Analysis

**AI-Generated Recommendations (Not part of doctor's plan):**
- [AI suggestions citing specific MTUS guidelines from database above, including exact procedure names, evidence levels, and utilization parameters]
- [Reference specific medical necessity criteria from MTUS database for each recommended procedure]
- [Include exact prior authorization requirements and documentation needs from MTUS guidelines]
- [Specify conservative care requirements and progression criteria from the MTUS database]
- [Quote specific return-to-work guidelines and functional outcome measures from MTUS procedures above]

**Comprehensive MTUS Compliance Analysis:**
- **Treatment Pathway Compliance:** [Reference specific MTUS guidelines from the database above for each procedure, including evidence levels and utilization parameters]
- **Medical Necessity Documentation:** [Verify documentation meets the specific MTUS criteria listed above for each procedure]
- **Prior Authorization Requirements:** [List which procedures require prior auth based on MTUS database and current authorization status]
- **Conservative Care Sequencing:** [Ensure treatment follows MTUS-required conservative care progression as specified in guidelines above]
- **Utilization Parameters:** [Document frequency, duration, and maximum visits according to specific MTUS utilization guidelines]
- **Return-to-Work Planning:** [Apply specific MTUS return-to-work guidelines for the procedures and conditions involved]
- **Cost-Effectiveness Justification:** [Use specific MTUS cost-effectiveness criteria from the guidelines database]
- **Quality Metrics Tracking:** [Implement the specific quality metrics required by MTUS for each procedure type]

###### CPT Codes
1. [Appropriate CPT code with description]

###### ICD-10 Codes
1. [Primary ICD-10 code with description]

###### Patient Instructions
Dear [Patient Name],
It was great to see you today! Below is a summary of the plan we decided upon together:

Regarding your [condition]:
- [Specific patient instructions in bullet format]
- [Medication instructions]
- [Activity restrictions]
- [When to call/return]

If you have any questions or experience any new symptoms, please do not hesitate to reach out to our office.

Sincerely,
Dr. [Provider Name] and Team

CRITICAL INSTRUCTIONS:
1. ONLY document what the doctor actually said, ordered, or prescribed - DO NOT CREATE treatment plans
2. Fill in appropriate medical negatives and pertinent negatives for completeness
3. Clearly separate AI suggestions from the doctor's actual plan
4. Include MTUS justification for any AI recommendations
5. The doctor only mentions positives - infer comprehensive pertinent negatives
6. Never add medications, tests, or treatments the doctor didn't actually order`
          },
          {
            role: "user",
            content: `Generate a comprehensive orthopedic SOAP note using the raw transcription data below. Follow the exact Sully AI format with markdown headers and detailed clinical documentation.

RAW TRANSCRIPTION TO PROCESS:
${JSON.stringify(contextualData)}

ACTUAL TRANSCRIPTION TEXT TO ANALYZE:
"${contextualData.segments?.[0]?.text || contextualData.rawTranscript || contextualData.content || 'No transcription content found'}"

PHYSICAL EXAMINATION ANALYSIS RESULTS:
${physicalExamAnalysis.length > 0 ? JSON.stringify(physicalExamAnalysis, null, 2) : 'No specific physical examination types identified'}

STANDARDIZED EXAMINATION CHECKLIST DOCUMENTATION:
${standardizedExamDocumentation || 'No standardized examination documentation generated'}

SPECIFIC MTUS GUIDELINES FOR IDENTIFIED PROCEDURES:
${mtusDocumentation || 'No specific procedures identified for MTUS guidelines'}

COMPREHENSIVE MTUS GUIDELINES DATABASE FOR CITATION REFERENCE:
${JSON.stringify({
  procedures: {
    "physical_therapy": {
      evidence_level: "Evidence-based with strong research support",
      medical_necessity: "Documented functional deficit with objective measures",
      utilization_parameters: "Initial 12 visits, up to 24 with progress documentation"
    },
    "injection_therapy": {
      evidence_level: "Evidence-based for specific conditions",
      medical_necessity: "Conservative care failure documented",
      utilization_parameters: "Maximum 3 injections per anatomical site per year"
    }
  }
}, null, 2)}

CRITICAL INSTRUCTIONS WITH MTUS INTEGRATION AND PHYSICAL EXAM STANDARDIZATION:
1. CAREFULLY READ THE TRANSCRIPTION TEXT - Extract ONLY the actual clinical content mentioned by the doctor. DO NOT add any information not explicitly stated in the transcription.
2. Generate comprehensive SOAP note from ONLY the transcription content with extensive MTUS pathway integration
3. Include detailed HPI with patient's actual words from the transcription and MTUS-relevant functional assessments - USE ONLY INFORMATION DIRECTLY FROM THE TRANSCRIPT
4. CONDITIONAL SECTION INCLUSION RULES:
   ALWAYS INCLUDE (even if not mentioned):
   - Medical History (use "No significant past medical history reported")
   - Surgical History (use "No prior surgical history reported") 
   - Drug Allergies (use "No known drug allergies reported")
   
   ONLY INCLUDE IF MENTIONED BY DOCTOR:
   - Social History (only if doctor mentioned work, lifestyle, smoking, drinking, etc.)
   - Family History (only if doctor mentioned family medical history)
   - Laboratory Results (only if doctor mentioned lab values/results)
   - Other Diagnostic Data (only if doctor mentioned other tests)
   - Ordered diagnostic tests subsection (only if doctor actually ordered tests)
   - Medications/supplements subsection (only if doctor actually prescribed something)
   - Referrals subsection (only if doctor made actual referrals)
   - DO NOT include "Not provided", "None reported", "None ordered" for omitted sections
5. Document complete physical examination findings using STANDARDIZED EXAMINATION CHECKLISTS:
   - Reference the physical exam analysis results provided above
   - Document positive findings exactly as stated by the physician (PRESERVE EXACT ROM MEASUREMENTS IF DICTATED)
   - Document negative findings as mentioned by the physician
   - For standard tests NOT mentioned, infer and document using explicit clinical findings (NEVER use "normal/negative" - use specific measurements or explicit descriptions)
   - Include MTUS functional capacity indicators
6. Assessment should reflect the doctor's clinical reasoning with detailed MTUS treatment pathway positioning
7. Document ONLY treatments/medications/orders the doctor actually made with comprehensive MTUS formulary compliance analysis
8. Separate AI suggestions clearly in their own section with detailed MTUS justification using SPECIFIC MTUS GUIDELINES from the comprehensive database provided above for the exact procedures mentioned, including exact citations, utilization parameters, and medical necessity criteria
9. Include appropriate CPT and ICD-10 codes based on documented care with MTUS utilization review readiness
10. Patient instructions should reflect what the doctor actually told the patient with MTUS return-to-work considerations
11. INTEGRATE STANDARDIZED EXAMINATION DOCUMENTATION into the physical exam section of the SOAP note

IMPORTANT: The transcription contains real clinical data - use it to generate a comprehensive SOAP note, don't leave placeholder text!

CRITICAL: Do NOT create treatment plans. Only document what the doctor actually said, ordered, or instructed. AI suggestions go in separate clearly labeled section.

Return a JSON object with this exact structure:
{
  "soapNote": "COMPLETE SOAP NOTE IN EXACT SULLY AI FORMAT - ONLY DOCUMENT WHAT THE DOCTOR ACTUALLY SAID/ORDERED",
  "clinicalAnalysis": "Comprehensive analysis referencing specific MTUS guidelines from the comprehensive database above, including exact citations, procedure utilization parameters, medical necessity criteria, prior authorization requirements, and specific evidence levels for each procedure mentioned",
  "pertinentNegatives": ["List of pertinent negatives inferred for medical completeness"],
  "icdCodes": ["ICD codes based on documented diagnosis"],
  "cptCodes": ["CPT codes based on actual level of service provided"],
  "redFlags": ["Any urgent clinical concerns identified in the documented care"],
  "aiSuggestions": ["AI-generated treatment suggestions with specific MTUS guideline citations from the comprehensive database above, including exact regulatory citations, utilization parameters, medical necessity criteria, and prior authorization requirements with CPT codes"],
  "qualityMetrics": {
    "completeness": "Score for documentation completeness",
    "clinicalAccuracy": "Score for accuracy of documented care", 
    "recommendations": ["Suggestions for improving documentation without adding treatments"]
  }
}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const content = response.choices[0].message.content || '{}';
      console.log('SOAP generation - OpenAI response received, length:', content.length, 'characters');
      const parsed = JSON.parse(content);
      console.log('Parsed SOAP result - Sections:', Object.keys(parsed).join(', '));
      
      // Post-process SOAP note to replace "not specified" phrases in HPI and Physical Exam only
      if (parsed.soapNote) {
        parsed.soapNote = this.cleanNotSpecifiedLanguage(parsed.soapNote);
      }
      
      // Add physical exam analysis to the result
      return {
        ...parsed,
        physicalExamAnalysis,
        standardizedExamDocumentation
      };
      
    } catch (error) {
      console.error('Structured note generation error:', error);
      // Generate a fallback SOAP note directly
      // Generate a fallback SOAP note directly from transcript if available
      const safeTranscript = contextualData.rawTranscript || contextualData.content || "No transcript available.";
      const fallbackSoap = `SUBJECTIVE:
I evaluated the patient today. The patient states: ${safeTranscript.substring(0, 500)}...

OBJECTIVE:
Physical examination was performed. 

ASSESSMENT:
Pending formal clinical assessment.

PLAN:
Will continue to monitor and follow up.`;

      return {
        soapNote: fallbackSoap,
        clinicalAnalysis: "Clinical analysis unavailable due to processing error",
        pertinentNegatives: ["Unable to generate pertinent negatives"],
        icdCodes: [],
        cptCodes: [],
        redFlags: [],
        aiSuggestions: [],
        qualityMetrics: {
          completeness: "Error - unable to assess",
          clinicalAccuracy: "Error - unable to assess",
          recommendations: ["Manual review recommended due to processing error"]
        }
      };
    }
  }

  // Regenerate SOAP note with specific doctor-requested changes using comprehensive template
  async regenerateSOAPWithChanges(
    originalTranscript: string,
    currentSOAPNote: string,
    changeRequest: string,
    clinicSettings?: any,
    userId?: string,
    profileId?: string,
    visitType?: string
  ) {
    try {
      // Fetch user's writing style profile (with caching)
      let styleProfile: WritingStyleProfile | null = null;
      if (userId) {
        styleProfile = await styleProfileCache.get(userId, profileId);
        if (styleProfile) {
          console.log(`📝 Using personalized style profile for regeneration (user ${userId}, confidence: ${styleProfile.confidence})`);
        }
      }
      
      // Generate style-specific instructions
      const styleInstructions = this.generateStyleInstructions(styleProfile);
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an elite clinical documentation assistant specialized in California Workers' Compensation and Personal Injury orthopedic documentation. You generate exceptional physician-authored clinical notes that tell a clear, persuasive, medically defensible story. Your notes must feel thoughtful, specific, coherent, and clinically strong — never like a template, checklist, intake dump, or generic AI note.${styleInstructions}

CORE CLINICAL STORYTELLING: Every note must tell a complete, logical clinical story: What happened (mechanism/DOI) -> What changed (progression) -> What is wrong now (current findings) -> Why it matters functionally (work/ADL impact) -> What has been done (treatment history/response) -> Why more care is needed (medical necessity).

WRITING STYLE: Write like an experienced physician. Natural, fluent, professional medical prose. Convert weak/fragmented inputs into polished physician language without inventing facts. Be concise but never thin; detailed but never bloated. Avoid robotic phrasing and generic filler.

CA WORKERS' COMP RULES: Preserve chronology (DOI -> mechanism -> onset -> treatment -> current). Use cautious causation framing ("the patient reports", "symptoms reportedly began after"). Address apportionment when relevant. Always include functional impairment and explicit work status.

DENIAL-RESISTANT WRITING: Clearly connect symptoms to functional limitations, show treatment attempted and response, explain why the next step is reasonable. Sound clinically inevitable, not adversarial.

MEDICAL NECESSITY: Include concise, varied medical necessity reasoning. WORK STATUS: Always specify Full duty/Modified duty/TTD with specific restrictions. FUNCTIONAL IMPAIRMENT: Specify actual limitations (lifting, bending, sitting, sleep, walking, gripping) not generic "difficulty with ADLs."

${clinicSettings ? `
**CLINIC INFORMATION TO INCLUDE IN NOTES:**
- Practice Name: ${clinicSettings.clinicName || 'Medical Practice'}
- Provider: ${clinicSettings.providerName || 'Provider'} ${clinicSettings.providerTitle ? ', ' + clinicSettings.providerTitle : ''}
- Specialty: ${clinicSettings.providerSpecialty || 'Orthopedic Surgery'}
- Practice Address: ${[clinicSettings.address, clinicSettings.city, clinicSettings.state, clinicSettings.zipCode].filter(Boolean).join(', ')}
- Phone: ${clinicSettings.phone || ''}
${clinicSettings.providerNPI ? `- NPI: ${clinicSettings.providerNPI}` : ''}
${clinicSettings.providerLicense ? `- License: ${clinicSettings.providerLicense}` : ''}

**IMPORTANT:** Include the clinic name and provider information in the header/footer area of the SOAP note for professional documentation.
` : ''}

${visitType === 'PI' || visitType === 'Personal Injury' || visitType === 'personal_injury' ? `
**PERSONAL INJURY (PI) CASE - COMPREHENSIVE DOCUMENTATION TEMPLATE:**

THIS IS A PERSONAL INJURY CASE. You MUST follow this exact 20-section format. Do NOT use the standard SOAP format for PI cases. Every section below must appear in the output exactly in this order. Omit a section ONLY if explicitly marked optional and no data supports it.

==============================
PI NOTE FORMAT — FOLLOW EXACTLY
==============================

###### DOCUMENT HEADER

[Clinic Name]
[Clinic Address]
Phone: [Clinic Phone] | Fax: [Clinic Fax]
[Provider Full Name, Credentials]

###### VISIT METADATA

Date of Visit: [Today's date]
Patient Name: [Patient full name]
Date of Birth: [DOB]
Claim / Case Number: [Case number if available]
Date of Injury: [Date of injury from history]
Referral Source: [Referral source if known]
Attorney: [Attorney name if available]
Interpreter Used: [Yes/No, Language if applicable]

###### NOTE TITLE

For initial evaluations use: INITIAL PERSONAL INJURY ORTHOPEDIC / PAIN MANAGEMENT EVALUATION
For follow-ups use: FOLLOW-UP PERSONAL INJURY ORTHOPEDIC / PAIN MANAGEMENT VISIT

###### CHIEF COMPLAINT

Chief Complaint:
[Concise complaint list. Example: "Neck pain, low back pain, right shoulder pain, and headaches following a motor vehicle accident."]

###### HISTORY OF PRESENT ILLNESS

This is the most important section. It must sound physician-authored, narrative, and causation-aware.

History of Present Illness:
I saw [Patient Name] today for evaluation of injuries reportedly sustained in a [incident type] that occurred on [date of injury]. According to the patient, [mechanism narrative]. [Police report sentence if applicable]. [EMS/ambulance sentence if applicable]. [Loss of consciousness sentence]. [Head strike sentence].

The patient reports NEW ONSET of pain following the incident. The patient denies having any of these symptoms prior to the subject injury. The patient describes new onset pain involving [body parts injured]. The pain is described as [pain quality] and is rated at approximately [pain score]/10. [Radiation sentence]. [Numbness/tingling/weakness sentence]. Symptoms are [constant or intermittent] and are worsened by [aggravating factors] and improved by [relieving factors if any]. The patient reports associated functional limitations including [functional limitations].

IMPORTANT: For EVERY body region discussed, explicitly state that the pain is NEW ONSET and did NOT exist prior to the injury. Use language such as: "The patient reports new onset [neck/back/shoulder/knee/etc.] pain that began immediately after the subject incident. The patient denies any prior history of [region] pain or injury to this area."

Since the injury, the patient states that [course of symptoms: improving/worsening/unchanged/fluctuating]. The patient reports having undergone [post-injury treatments summary]. [Outside facility summary]. [Imaging summary if known].

Based on today's history, the patient attributes the current symptoms to the above-described injury event and denies experiencing these symptoms prior to the incident.

###### MECHANISM OF INJURY

Mechanism of Injury:
The patient reports involvement in a [incident type] on [date of injury]. The patient was [role in accident]. [Seatbelt sentence]. [Airbag sentence]. The vehicle was reportedly struck [point of impact] at an estimated speed of [estimated speed if known]. [Secondary motion description such as body thrown forward/backward/side-to-side if captured]. [Police report short sentence]. [EMS short sentence].

For non-MVA cases use:
The patient reports sustaining injury in a [slip and fall / work injury / assault / other] on [date], when [narrative description].

###### PRIOR / IMMEDIATE POST-INJURY TREATMENT

Treatment Received Since Injury:
The patient reports receiving evaluation and/or treatment after the injury, including [ER / urgent care / PCP / specialist / chiropractor / physical therapy / imaging / medications / injections]. Specifically, the patient reports treatment at [facility names] on or about [dates if known]. At those visits, the patient states that [treatment or findings]. [Medications given]. [Imaging performed]. [Discharge or follow-up instructions if known].

If none:
The patient denies receiving significant treatment prior to today's evaluation other than [minimal self-care / OTC medications / rest].

###### REVIEW OF SYSTEMS

Review of Systems:
A review of systems was obtained and is notable for the following:
- Constitutional: [fever/chills/weight loss denied or as reported]
- Musculoskeletal: Positive for [joint pain / back pain / neck pain / stiffness / muscle spasm].
- Neurologic: [headaches / numbness / tingling / weakness / dizziness], as above.
- Cardiovascular: [chest pain/palpitations denied unless present]
- Respiratory: [shortness of breath/cough denied unless present]
- Gastrointestinal: [nausea/vomiting/abdominal pain denied unless present]
- Genitourinary: [bowel/bladder dysfunction denied unless present]
- Psychiatric: [sleep disturbance / anxiety / mood changes if reported]
- Skin: [rash/wounds/bruising if relevant]
Except as otherwise stated above, the remainder of the review of systems is negative or noncontributory.

###### PAST MEDICAL HISTORY

Past Medical History:
The patient reports a history of [PMH list]. The patient [does / does not] report relevant pre-existing orthopedic, spinal, neurologic, or chronic pain conditions. [If present: detail prior similar symptoms or body-region history.]

IMPORTANT PI LOGIC:
- If no prior similar condition: state it clearly — "The patient denies a significant prior history of similar [body region] complaints before the subject accident."
- If there was a prior condition: distinguish baseline from post-injury worsening — "The patient reports prior intermittent low back discomfort before the injury, but states symptoms became substantially worse after the subject event."

###### PAST SURGICAL HISTORY

Past Surgical History:
The patient reports prior surgical history including [list]. [If none: "The patient denies prior relevant surgical history."]

###### MEDICATIONS

Current Medications:
The patient reports current use of [medication list]. [If none: "The patient denies current medication use other than as-needed over-the-counter medications."]

###### ALLERGIES

Allergies:
The patient reports allergies to [allergy list with reaction if known]. [If none: "No known drug allergies."]

###### SOCIAL / FUNCTIONAL HISTORY

Functional Status / Social History:
Prior to the injury, the patient reports being able to perform usual activities without the current degree of limitation. Since the injury, the patient reports difficulty with [walking / standing / sitting / lifting / bending / reaching / driving / sleeping / work duties / exercise / household tasks / activities of daily living]. [Work status sentence if relevant.]

Optional work language:
The patient reports that the current symptoms have interfered with work-related activities and normal daily functioning.

###### PHYSICAL EXAMINATION

Physical Examination:
The patient is awake, alert, and in no acute distress, though appears uncomfortable with movement. Mood and affect are appropriate. Gait is [normal / antalgic / guarded]. Transitions [are / are not] performed with difficulty.

Generate ONLY body-region sections relevant to the complaints. Use these formats:

Cervical Spine:
Inspection demonstrates [normal alignment / guarded posture / muscle spasm]. There is tenderness to palpation over [paraspinal muscles / midline / trapezius / occipital region]. Cervical range of motion is [full / mildly limited / moderately limited / severely limited] in flexion, extension, rotation, and lateral bending, with pain reproduced on [movement details]. [Spurling's maneuver positive/negative bilaterally].

Lumbar Spine:
Inspection demonstrates [normal contour / guarded posture]. There is tenderness over [lumbar paraspinals / midline / SI joints]. Lumbar range of motion is [full / limited] in flexion, extension, and lateral rotation, with pain reproduced on [movement]. [Straight leg raise positive/negative on right/left/bilateral].

Right/Left Shoulder (example):
There is tenderness over the [anterior shoulder / AC joint / bicipital groove / lateral deltoid]. Range of motion is [full / limited], with pain on [abduction / forward flexion / internal rotation]. [Hawkins / Neer / Empty Can / Speed's] testing is [positive/negative].

Neurologic:
Motor strength is [5/5 / reduced] in the [relevant extremities]. Sensation is [intact / diminished] to light touch in [distribution]. Deep tendon reflexes are [2+ and symmetric / altered as noted]. No focal motor deficit is identified unless otherwise stated above.

Vascular:
Distal perfusion is intact.

###### DIAGNOSTIC DATA / IMAGING REVIEW

Diagnostic Studies:
I reviewed [available imaging / reports / outside records] at today's visit. [Summarize findings.]

If no records yet:
No imaging was available for my review at the time of today's evaluation.

or:
The patient reports prior imaging, but records were not available for direct review today.

###### ASSESSMENT

Assessment:
Based on the history provided today, the patient's reported mechanism of injury, and my examination findings, my impression is as follows:

1. [Cervical sprain/strain / cervicalgia / cervical radicular symptoms]
2. [Lumbar sprain/strain / low back pain / lumbar radicular symptoms / sciatica]
3. [Right shoulder pain / rotator cuff syndrome / impingement signs]
4. [Myofascial pain / muscle spasm]
5. [Post-traumatic headaches]
6. [Other region-specific diagnoses]

Optional causation language (cautiously phrased):
The patient's current complaints represent new onset symptoms that are reported to have begun after the subject injury event. The patient denies any prior history of these complaints, and the history provided today is consistent with that timeline.

###### MEDICAL DECISION MAKING / CAUSATION NARRATIVE

Medical Decision Making:
The patient presents with new onset complaints that reportedly began after the subject injury on [date]. The patient denies any prior history of these symptoms before the incident. The history provided describes a clear temporal relationship between the accident and the new onset of symptoms. The physical examination today identifies objective and subjective findings consistent with the reported painful regions. Prior outside evaluation and treatment, when reported, are consistent with ongoing post-injury symptomatology.

At this time, the patient continues to demonstrate symptoms requiring active evaluation and treatment. The differential diagnosis includes soft tissue injury, ligamentous strain/sprain, myofascial pain, internal derangement of the affected extremity, and/or radicular pain depending on the involved region. Additional diagnostic workup and continued treatment are medically appropriate based on the persistence of symptoms and functional limitation.

###### PLAN

Plan:
I discussed my findings and impressions with the patient in detail today. At this time, I recommend the following:

1. [Initiate / continue] physical therapy focused on [body region / stabilization / ROM / strengthening].
2. Activity modification with avoidance of aggravating activities as tolerated.
3. [Medication plan: NSAID / muscle relaxant / neuropathic agent / topical medication], including discussion of risks, benefits, and alternatives.
4. [Order imaging: X-ray / MRI / CT] of the [region] due to persistent pain, radicular symptoms, weakness, traumatic mechanism, or failure of conservative treatment.
5. Consider interventional pain procedures if symptoms persist despite conservative care.
6. Continue follow-up with [specialty / PCP / pain management / orthopedics] as appropriate.
7. Return for follow-up in [timeframe], sooner for worsening symptoms.
8. The patient was advised to seek urgent care immediately for red flag symptoms including progressive weakness, bowel or bladder dysfunction, chest pain, shortness of breath, or other acute concerns.

Optional work/activity sentence:
Work status and functional restrictions were discussed as appropriate based on the patient's condition.

###### FOLLOW-UP

Follow-Up:
The patient will follow up in [X] weeks for reassessment, review of imaging if obtained, and further treatment planning.

###### SIGNATURE BLOCK

[Provider Name], [Credentials]
[Electronic Signature Placeholder]
Date: [Sign Date]

==============================
END PI NOTE FORMAT
==============================

CRITICAL PI INSTRUCTIONS:
- Every section above MUST appear in the output for PI cases
- The History of Present Illness must sound physician-authored and causation-aware
- For EVERY body region with pain, explicitly state that the pain is NEW ONSET and began AFTER the injury — the patient must deny any prior history of these symptoms
- The Mechanism of Injury section MUST be separate from HPI — it strengthens the narrative
- The Medical Decision Making / Causation Narrative is CRITICAL — it establishes the direct relationship between injury and symptoms
- Social/Functional History matters in PI because it establishes impairment
- Past Medical History must distinguish pre-existing conditions from post-injury worsening
- Only include body-region sections in Physical Examination that are relevant to the complaints
` : ''}

CRITICAL MEDICAL TERMINOLOGY ACCURACY:
- ALWAYS use correct medical terminology (e.g., "medial" not "medium", "lateral" not "lateral")
- Verify all anatomical terms are spelled correctly
- Use precise medical language for all diagnoses and procedures
- Double-check all medical abbreviations and expansions

CRITICAL SOAP NOTE STRUCTURE REQUIREMENTS:
- Separate "Imaging" section from physical exam findings
- MRI, X-ray, CT, and other imaging findings must be in their own section
- Assessment and Plan section must be optimized for doctors - this is the most important section
- Include comprehensive pertinent negatives throughout
- Generate comprehensive MTUS compliance analysis with specific citations
- Include AI Clinical Suggestions separate from doctor's plan
- Add CPT and ICD-10 codes with proper descriptions
- Include professional Patient Instructions section

DOCTOR'S SPECIFIC CHANGE REQUEST: ${changeRequest}

GENERATE SOAP NOTES EXACTLY LIKE THIS COMPREHENSIVE FORMAT:

###### Subjective

###### Chief Complaint
[Brief chief complaint from patient]

###### History of Present Illness
[Comprehensive narrative paragraph with patient details, symptoms, onset, quality, severity, timing, context, aggravating/relieving factors, associated symptoms]

**[Primary complaint in bold]**
- [Bullet points with specific patient statements and clinical details]
- [Include functional limitations, pain descriptions, mechanism of injury]
- [Previous treatments and their effectiveness]
- [Specific examination findings that caused pain/discomfort]

###### Medical History
[If not mentioned: "No significant past medical history reported"]

###### Surgical History
[If not mentioned: "No prior surgical history reported"]

###### Drug Allergies
[If not mentioned: "No known drug allergies reported"]

###### Family History
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED family history - OTHERWISE OMIT ENTIRELY]

###### Social History
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED social history, occupation, work activities, lifestyle factors, smoking, alcohol, etc. - OTHERWISE OMIT ENTIRELY]

###### Review of Systems
[ONLY INCLUDE IF doctor mentioned ROS or specific system reviews]
*Musculoskeletal:*
- [List all positive findings if mentioned]
- [Include pain locations, ROM limitations, functional deficits if mentioned]

*Constitutional:* [ONLY if doctor mentioned constitutional symptoms]
*Cardiovascular:* [ONLY if doctor mentioned cardiac symptoms]
*Other relevant systems ONLY if mentioned by doctor*

###### Current Medications
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED medications - OTHERWISE OMIT ENTIRELY]

###### Objective

**Vital Signs:**
[If not documented: "Not documented" or assume normal]

**Physical Examination:**
[Detailed orthopedic examination with specific findings]
- **Inspection:** [Visual assessment findings]
- **Palpation:** [Tenderness, swelling, masses]
- **Range of Motion:** [Specific ROM measurements with degrees]
- **Strength Testing:** [Manual muscle testing results]
- **Special Tests:** [Specific orthopedic tests with results]
- **Neurovascular Status:** [Pulses, sensation, motor function]
[Document positive findings as stated by physician]
[Include negative findings as documented by physician]
[Infer standard tests as normal/negative if not mentioned by physician]

**Imaging:**
[MRI, X-ray, CT, ultrasound findings - SEPARATE FROM PHYSICAL EXAM]
[Include specific imaging findings with proper medical terminology]
[If not provided: "No imaging reviewed"]

**Laboratory Results:**
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED lab results - OTHERWISE OMIT ENTIRELY]

**Other Diagnostic Data:**
[ONLY INCLUDE THIS SECTION IF DOCTOR MENTIONED other diagnostic tests/data - OTHERWISE OMIT ENTIRELY]

###### Assessment and Plan

**[Primary Diagnosis with ICD-10 description]**
[DOCTOR-OPTIMIZED: Comprehensive clinical reasoning paragraph based ONLY on what the doctor stated or documented. This section is CRITICAL for doctors - include all relevant clinical decision-making details, differential diagnoses considered, and rationale for chosen treatment plan. Use precise medical terminology and clear clinical logic.]

**MTUS Treatment Pathway Status:** [Document current position in MTUS evidence-based treatment algorithm]
**Medical Necessity Justification:** [Clinical justification using MTUS criteria for current treatment plan with specific citations]
**Prior Authorization Requirements:** [Specific MTUS prior authorization needs for recommended treatments]

- Plan:
  - [ONLY list what the doctor actually ordered, prescribed, or instructed - do not add suggestions]
  - [Include exact medications, dosages, and instructions as stated by doctor with MTUS formulary compliance noted]
  - [Only document activity modifications the doctor actually mentioned with work capacity evaluation considerations]
  - [Only include patient education points the doctor actually provided with return-to-work counseling]
  - [Only document follow-up plans the doctor actually scheduled with MTUS timeline compliance]
- Ordered diagnostic tests:
  - [ONLY INCLUDE THIS SUBSECTION IF doctor actually ordered tests - OTHERWISE OMIT ENTIRELY]
- Medications/supplements:
  - [ONLY INCLUDE THIS SUBSECTION IF doctor actually prescribed medications - OTHERWISE OMIT ENTIRELY]
- Lifestyle measures:
  - [ONLY INCLUDE THIS SUBSECTION IF doctor mentioned activity modifications - OTHERWISE OMIT ENTIRELY]
- Referrals:
  - [ONLY INCLUDE THIS SUBSECTION IF doctor made referrals - OTHERWISE OMIT ENTIRELY]
- Follow up:
  - [ONLY document follow-up instructions the doctor actually gave with MTUS treatment duration guidelines]
- Work Status Determination:
  - [Document work capacity assessment and return-to-work timeline per MTUS guidelines if applicable]
- Functional Outcome Measures:
  - [Document baseline functional assessments for MTUS outcome tracking if applicable]

###### AI Clinical Suggestions and Analysis

**AI-Generated Recommendations (Not part of doctor's plan):**
- [AI suggestions with specific MTUS guideline citations, including exact procedure names, evidence levels, and utilization parameters]
- [Reference specific medical necessity criteria from MTUS database for each recommended procedure]
- [Include exact prior authorization requirements and documentation needs from MTUS guidelines]
- [Specify conservative care requirements and progression criteria]
- [Quote specific return-to-work guidelines and functional outcome measures]

**Comprehensive MTUS Compliance Analysis:**
- **Treatment Pathway Compliance:** [Reference specific MTUS guidelines for each procedure, including evidence levels and utilization parameters]
- **Medical Necessity Documentation:** [Verify documentation meets specific MTUS criteria for each procedure]
- **Prior Authorization Requirements:** [List which procedures require prior auth based on MTUS database and current authorization status]
- **Conservative Care Sequencing:** [Ensure treatment follows MTUS-required conservative care progression]
- **Utilization Parameters:** [Document frequency, duration, and maximum visits according to specific MTUS utilization guidelines]
- **Return-to-Work Planning:** [Apply specific MTUS return-to-work guidelines for the procedures and conditions involved]
- **Cost-Effectiveness Justification:** [Use specific MTUS cost-effectiveness criteria from guidelines database]
- **Quality Metrics Tracking:** [Implement specific quality metrics required by MTUS for each procedure type]

###### CPT Codes
1. [Appropriate CPT code with description]

###### ICD-10 Codes
1. [Primary ICD-10 code with description]

###### Patient Instructions
Dear [Patient Name],
It was great to see you today! Below is a summary of the plan we decided upon together:

Regarding your [condition]:
- [Specific patient instructions in bullet format]
- [Medication instructions]
- [Activity restrictions]
- [When to call/return]

If you have any questions or experience any new symptoms, please do not hesitate to reach out to our office.

Sincerely,
Dr. [Provider Name] and Team

CRITICAL INSTRUCTIONS:
1. ONLY document what the doctor actually said, ordered, or prescribed - DO NOT CREATE treatment plans
2. Fill in appropriate medical negatives and pertinent negatives for completeness
3. Apply the doctor's requested changes: ${changeRequest}
4. Clearly separate AI suggestions from the doctor's actual plan
5. Include MTUS justification for any AI recommendations
6. The doctor only mentions positives - infer comprehensive pertinent negatives
7. Never add medications, tests, or treatments the doctor didn't actually order`
          },
          {
            role: "user", 
            content: `Generate a comprehensive orthopedic SOAP note with the requested changes applied.

ORIGINAL TRANSCRIPT TO ANALYZE:
"${originalTranscript}"

CURRENT SOAP NOTE:
${currentSOAPNote}

SPECIFIC CHANGES REQUESTED BY DOCTOR:
${changeRequest}

CRITICAL INSTRUCTIONS FOR APPLYING CHANGES:
1. CAREFULLY READ THE ORIGINAL TRANSCRIPT - Extract ONLY the actual clinical content mentioned by the doctor
2. REVIEW THE CURRENT SOAP NOTE to understand what's already documented
3. APPLY THE SPECIFIC CHANGES requested by the doctor to the existing note
4. Keep all accurate existing information while implementing the requested changes
5. Generate comprehensive SOAP note with all sections from the template above
6. Include extensive pertinent negatives based on positive findings from the transcript
7. Add comprehensive MTUS compliance analysis
8. Include AI Clinical Suggestions separate from doctor's plan
9. Add CPT/ICD-10 codes and Patient Instructions
10. ONLY document what the doctor actually said, ordered, or prescribed - DO NOT ADD TREATMENTS
11. Fill in pertinent negatives for medical completeness based on positive findings
12. Use the comprehensive format template provided above

Return a JSON object with this exact structure:
{
  "soapNote": "Complete comprehensive SOAP note with requested changes applied using the detailed template format above"
}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const content = response.choices[0].message.content || '{}';
      const parsed = JSON.parse(content);
      
      console.log('Comprehensive SOAP note regenerated with doctor changes');
      return parsed;
      
    } catch (error) {
      console.error('SOAP regeneration error:', error);
      throw new Error('Failed to regenerate comprehensive SOAP note with requested changes');
    }
  }
}

export const contextAwareEngine = new ContextAwareTranscriptionEngine();