import { deIdentificationService } from './de-identification';
import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "" 
});

export interface EnhancedTranscription {
  originalText: string;
  enhancedText: string;
  medicalTermsIdentified: string[];
  confidence: number;
  corrections: Array<{
    original: string;
    corrected: string;
    reason: string;
  }>;
}

export interface StructuredMedicalNote {
  originalTranscript: string;
  structuredNote: string;
  sections: {
    chiefComplaint?: string;
    historyOfPresentIllness?: string;
    pastMedicalHistory?: string;
    physicalExamination?: string;
    imaging?: string;
    assessment?: string;
    plan?: string;
    rfa?: string;
    summary?: string;
  };
  pertinentNegatives: string[];
  medicalTermsUsed: string[];
  detectedProcedures: Array<{
    procedure: string;
    cptCode: string;
    justification: string;
    condition: string;
  }>;
  rfaGenerated: boolean;
  confidence: number;
}

interface CPTCodeMap {
  [key: string]: {
    code: string;
    description: string;
    commonJustifications: string[];
  };
}

export class TranscriptionService {
  
  // Comprehensive pertinent negatives by anatomy/examination type
  private pertinentNegativesByRegion = {
    knee: {
      inspection: ["No swelling", "No deformity", "No erythema", "No ecchymosis", "No atrophy"],
      palpation: ["No joint line tenderness", "No patellar tenderness", "No effusion", "No warmth"],
      rangeOfMotion: ["No mechanical block", "No pain with flexion", "No crepitus"],
      stability: ["Negative Lachman test", "Negative anterior drawer", "Negative posterior drawer", "Negative valgus stress", "Negative varus stress"],
      specialTests: ["Negative McMurray test", "Negative Apley test", "Negative patellar grind test"]
    },
    shoulder: {
      inspection: ["No atrophy", "No deformity", "No swelling", "Symmetric muscle bulk"],
      palpation: ["No AC joint tenderness", "No bicipital groove tenderness", "No subacromial tenderness"],
      rangeOfMotion: ["Full active ROM", "Full passive ROM", "No pain with overhead motion"],
      strength: ["5/5 external rotation", "5/5 internal rotation", "5/5 abduction", "5/5 forward flexion"],
      specialTests: ["Negative Hawkins test", "Negative Neer test", "Negative empty can test", "Negative lift-off test", "Negative apprehension test"]
    },
    spine: {
      inspection: ["Normal spinal alignment", "No scoliosis", "No kyphosis", "No muscle spasm"],
      palpation: ["No spinous process tenderness", "No paraspinal tenderness", "No sacroiliac joint tenderness"],
      rangeOfMotion: ["Normal flexion", "Normal extension", "Normal lateral bending", "Normal rotation"],
      neurological: ["Negative straight leg raise", "Normal reflexes", "No sensory deficit", "5/5 strength throughout", "Negative Babinski"],
      specialTests: ["Negative FABER test", "Negative Spurling test", "Normal gait"]
    },
    hip: {
      inspection: ["No swelling", "No deformity", "Normal gait", "No limping"],
      palpation: ["No greater trochanter tenderness", "No groin tenderness", "No ASIS tenderness"],
      rangeOfMotion: ["Full flexion", "Full extension", "Full internal rotation", "Full external rotation"],
      specialTests: ["Negative FABER test", "Negative impingement test", "Negative Trendelenburg test"],
      strength: ["5/5 hip flexion", "5/5 hip extension", "5/5 hip abduction"]
    },
    ankle: {
      inspection: ["No swelling", "No deformity", "No ecchymosis"],
      palpation: ["No lateral malleolar tenderness", "No medial malleolar tenderness", "No Achilles tenderness"],
      rangeOfMotion: ["Full dorsiflexion", "Full plantarflexion", "Full inversion", "Full eversion"],
      specialTests: ["Negative anterior drawer", "Negative talar tilt", "Negative squeeze test"],
      strength: ["5/5 dorsiflexion", "5/5 plantarflexion", "5/5 inversion", "5/5 eversion"]
    }
  };

  // Common examination categories that should have pertinent negatives
  private examinationCategories = {
    general: ["No acute distress", "Alert and oriented", "Cooperative with exam"],
    constitutional: ["Afebrile", "Vital signs stable", "No weight loss"],
    musculoskeletal: ["Normal gait", "No muscle atrophy", "No joint deformity"],
    neurological: ["Grossly intact sensation", "Normal reflexes", "No focal neurological deficit"],
    vascular: ["Distal pulses intact", "Normal capillary refill", "No edema"]
  };
  
  private cptCodes: CPTCodeMap = {
    "MRI": {
      code: "73721",
      description: "MRI knee without contrast",
      commonJustifications: [
        "Persistent knee pain with mechanical symptoms",
        "Joint line tenderness and positive McMurray test",
        "Failed conservative treatment for 6+ weeks"
      ]
    },
    "Physical Therapy": {
      code: "97110",
      description: "Therapeutic exercise",
      commonJustifications: [
        "To improve range of motion and strength",
        "Conservative treatment for musculoskeletal condition",
        "Post-operative rehabilitation"
      ]
    },
    "Arthroscopy": {
      code: "29881",
      description: "Arthroscopy, knee, surgical; with meniscectomy",
      commonJustifications: [
        "Positive McMurray test with joint line tenderness",
        "Mechanical symptoms despite conservative care",
        "MRI confirmation of meniscal tear"
      ]
    },
    "RFA": {
      code: "64635",
      description: "Radiofrequency ablation, lumbar facet",
      commonJustifications: [
        ">80% relief after diagnostic medial branch blocks",
        "Chronic axial low back pain refractory to conservative treatment",
        "Failed multiple conservative interventions"
      ]
    },
    "Injection": {
      code: "20610",
      description: "Arthrocentesis, aspiration and/or injection",
      commonJustifications: [
        "Therapeutic intervention for joint pain",
        "Diagnostic aspiration for effusion",
        "Conservative treatment option"
      ]
    },
    "X-ray": {
      code: "73560",
      description: "Radiologic examination, knee",
      commonJustifications: [
        "Initial imaging for acute injury",
        "Rule out fracture or gross pathology",
        "Baseline imaging for chronic condition"
      ]
    }
  };
  
  private detectAnatomicalRegions(transcript: string): string[] {
    const regions: string[] = [];
    const content = transcript.toLowerCase();
    
    if (content.includes('knee') || content.includes('patella') || content.includes('meniscus') || content.includes('mcmurray') || content.includes('lachman')) {
      regions.push('knee');
    }
    if (content.includes('shoulder') || content.includes('rotator cuff') || content.includes('impingement') || content.includes('hawkins') || content.includes('neer')) {
      regions.push('shoulder');
    }
    if (content.includes('spine') || content.includes('back') || content.includes('vertebra') || content.includes('disc') || content.includes('radiculopathy')) {
      regions.push('spine');
    }
    if (content.includes('hip') || content.includes('groin') || content.includes('trochanter') || content.includes('faber')) {
      regions.push('hip');
    }
    if (content.includes('ankle') || content.includes('foot') || content.includes('achilles') || content.includes('malleolar')) {
      regions.push('ankle');
    }
    
    return regions;
  }

  private generatePertinentNegatives(transcript: string, detectedRegions: string[]): string[] {
    const negatives: string[] = [];
    const content = transcript.toLowerCase();
    
    // Only add negatives if there are positive findings mentioned for the same region
    detectedRegions.forEach(region => {
      const regionNegatives = this.pertinentNegativesByRegion[region as keyof typeof this.pertinentNegativesByRegion];
      if (regionNegatives) {
        // Check if any positive findings are mentioned for this region
        const hasPositiveFindings = this.hasPositiveFindingsForRegion(content, region);
        
        if (hasPositiveFindings) {
          Object.values(regionNegatives).forEach(categoryNegatives => {
            categoryNegatives.forEach(negative => {
              // Only add if the positive version isn't mentioned in the transcript
              const positiveIndicators = this.getPositiveIndicators(negative);
              const isPositiveMentioned = positiveIndicators.some(indicator => 
                content.includes(indicator.toLowerCase())
              );
              
              if (!isPositiveMentioned) {
                negatives.push(negative);
              }
            });
          });
        }
      }
    });
    
    // Remove duplicates and limit to most relevant
    return Array.from(new Set(negatives)).slice(0, 8);
  }

  private hasPositiveFindingsForRegion(content: string, region: string): boolean {
    const positiveIndicators: Record<string, string[]> = {
      knee: ['swelling', 'tender', 'positive mcmurray', 'positive lachman', 'effusion', 'pain', 'limited range'],
      shoulder: ['impingement', 'positive hawkins', 'positive neer', 'tender', 'weakness', 'limited motion'],
      spine: ['tender', 'spasm', 'positive straight leg', 'radiculopathy', 'weakness', 'numbness'],
      hip: ['tender', 'limited range', 'positive faber', 'weakness', 'pain']
    };
    
    const indicators = positiveIndicators[region] || [];
    return indicators.some(indicator => content.includes(indicator));
  }

  private getPositiveIndicators(negative: string): string[] {
    const mappings: Record<string, string[]> = {
      "No swelling": ["swelling", "swollen", "edema"],
      "No tenderness": ["tender", "tenderness", "pain on palpation"],
      "Negative McMurray test": ["positive mcmurray", "mcmurray positive"],
      "Negative Lachman test": ["positive lachman", "lachman positive"],
      "No joint line tenderness": ["joint line tender", "joint line pain"],
      "No effusion": ["effusion", "fluid", "swollen knee"],
      "Negative Hawkins test": ["positive hawkins", "hawkins positive"],
      "Negative Neer test": ["positive neer", "neer positive"],
      "No AC joint tenderness": ["ac joint tender", "acromioclavicular pain"],
      "Negative straight leg raise": ["positive slr", "straight leg raise positive"],
      "Normal reflexes": ["hyperreflexia", "areflexia", "diminished reflexes"],
      "No deformity": ["deformity", "deformed", "malalignment"]
    };
    
    return mappings[negative] || [negative.replace("No ", "").replace("Negative ", "").toLowerCase()];
  }

  async generateStructuredMedicalNote(rawTranscript: string, procedureType?: string): Promise<StructuredMedicalNote> {
    try {
      if (!rawTranscript || rawTranscript.trim().length < 10) {
        throw new Error("Transcript is too short to generate a medical note");
      }

      const deIdentifiedTranscript = deIdentificationService.deIdentifyTranscript(rawTranscript);

      // Detect anatomical regions and generate intelligent pertinent negatives
      const detectedRegions = this.detectAnatomicalRegions(deIdentifiedTranscript);
      const intelligentNegatives = this.generatePertinentNegatives(deIdentifiedTranscript, detectedRegions);
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an expert orthopedic medical scribe AI that converts raw voice transcriptions into accurate structured medical notes. YOU MUST NEVER FABRICATE OR MAKE UP INFORMATION THAT WAS NOT ACTUALLY SAID.

CRITICAL ACCURACY REQUIREMENTS:
1. ONLY include information that was actually spoken in the transcript
2. DO NOT make up physical examination findings that weren't mentioned
3. If no physical examination was performed, state "Physical examination was not performed"
4. DO NOT add examination findings, vital signs, or clinical details that weren't spoken

PERTINENT NEGATIVES - ONLY when pertinent positives are mentioned:
- If doctor mentions positive findings (e.g., "positive McMurray test"), then add relevant negative findings for that same anatomical region
- For example: If "knee swelling" is mentioned, you may add "no erythema, no warmth" as standard associated negatives
- DO NOT add pertinent negatives for body parts or systems that weren't examined or mentioned

AUTOFILL RULES - Only for these specific items if not mentioned:
- Medications: "No current medications" (if not specified)
- Allergies: "No known drug allergies" (if not specified)  
- Past surgeries: "No prior surgeries" (if not specified)

WHAT TO NEVER FABRICATE:
- Physical examination findings
- Patient complaints not mentioned
- Vital signs
- Diagnostic test results
- Clinical observations not stated

DETECTED ANATOMICAL REGIONS: ${detectedRegions.join(', ')}
SUGGESTED PERTINENT NEGATIVES (only if positives mentioned): ${intelligentNegatives.join('; ')}

FOR PHYSICAL EXAMINATION SECTION:
- If physical exam was performed and findings mentioned: Document exactly what was said + relevant pertinent negatives
- If no physical exam mentioned: State "Physical examination was not performed"
- Never invent examination findings

EXAMINATION DETECTION:
- Look for keywords like "examination", "exam", "inspect", "palpate", "range of motion", "test"
- If none found, assume no physical examination was performed

Respond with JSON in this exact format:
{
  "originalTranscript": "raw input text",
  "structuredNote": "complete formatted medical note with all sections",
  "sections": {
    "chiefComplaint": "extracted chief complaint",
    "historyOfPresentIllness": "detailed HPI with timeline",
    "pastMedicalHistory": "relevant PMH/PSH",
    "physicalExamination": "examination findings with negatives",
    "imaging": "imaging findings and interpretation",
    "assessment": "diagnoses with ICD-10 codes",
    "plan": "detailed treatment plan",
    "rfa": "RFA section with CPT codes and justifications",
    "summary": "plain language summary"
  },
  "pertinentNegatives": ["negative finding 1", "negative finding 2"],
  "medicalTermsUsed": ["term1", "term2"],
  "detectedProcedures": [
    {
      "procedure": "procedure name",
      "cptCode": "CPT code",
      "justification": "medical necessity justification",
      "condition": "associated condition"
    }
  ],
  "rfaGenerated": true/false,
  "confidence": 0.95
}`
          },
          {
            role: "user",
            content: `Convert this raw transcript into a structured medical note. Procedure type: ${procedureType || 'General Orthopedic'}. Raw transcript: ${deIdentifiedTranscript}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      // Merge AI-generated negatives with our intelligent negatives
      const combinedNegatives = Array.from(new Set([
        ...(result.pertinentNegatives || []),
        ...intelligentNegatives
      ]));
      
      return {
        ...result,
        pertinentNegatives: combinedNegatives
      } as StructuredMedicalNote;
    } catch (error) {
      console.error('Error generating structured medical note:', error);
      throw new Error('Failed to generate structured medical note');
    }
  }
  
  async enhanceOrthopedicTranscription(rawText: string): Promise<EnhancedTranscription> {
    try {
      const deIdentifiedText = deIdentificationService.deIdentifyTranscript(rawText);

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a specialized medical transcription AI optimized for orthopedic surgery documentation. Your task is to:

1. Correct any speech-to-text errors in medical terminology
2. Standardize medical abbreviations and terms
3. Improve sentence structure while maintaining medical accuracy
4. Identify and properly format orthopedic-specific terms
5. Ensure proper medical documentation format

Focus on orthopedic terminology including:
- Anatomical structures (meniscus, ligaments, cartilage, bones)
- Surgical procedures (arthroscopy, arthroplasty, fusion, repair)
- Medical devices and implants
- Diagnostic findings and measurements
- Post-operative care instructions

Respond with JSON in this format:
{
  "enhancedText": "corrected and improved text",
  "medicalTermsIdentified": ["term1", "term2"],
  "confidence": 0.95,
  "corrections": [
    {
      "original": "original phrase",
      "corrected": "corrected phrase", 
      "reason": "explanation"
    }
  ]
}`
          },
          {
            role: "user",
            content: `Please enhance this orthopedic transcription:\n\n${deIdentifiedText}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.1 // Low temperature for consistency in medical context
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      return {
        originalText: rawText,
        enhancedText: result.enhancedText || rawText,
        medicalTermsIdentified: result.medicalTermsIdentified || [],
        confidence: Math.max(0, Math.min(1, result.confidence || 0.8)),
        corrections: result.corrections || []
      };
      
    } catch (error) {
      console.error("Error enhancing transcription:", error);
      // Return original text if enhancement fails
      return {
        originalText: rawText,
        enhancedText: rawText,
        medicalTermsIdentified: [],
        confidence: 0.7,
        corrections: []
      };
    }
  }

  async transcribeAudio(audioBlob: Buffer): Promise<string> {
    try {
      // Use AssemblyAI for better medical transcription accuracy
      const response = await fetch('https://api.assemblyai.com/v2/upload', {
        method: 'POST',
        headers: {
          'authorization': process.env.ASSEMBLYAI_API_KEY!,
          'content-type': 'audio/wav'
        },
        body: audioBlob
      });
      
      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }
      
      const { upload_url } = await response.json();
      
      // Create transcription with medical model and enhanced features
      const transcriptResponse = await fetch('https://api.assemblyai.com/v2/transcript', {
        method: 'POST',
        headers: {
          'authorization': process.env.ASSEMBLYAI_API_KEY!,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          audio_url: upload_url,
          speech_model: 'best', // Use the most accurate model with your paid plan
          language_code: 'en_us',
          punctuate: true,
          format_text: true,
          disfluencies: false, // Remove filler words for cleaner medical transcription
          speaker_labels: false, // We handle speaker detection separately
          custom_spelling: [
            // Medical terminology that might be misheard
            {"from": ["arth scope", "arthro scope"], "to": "arthroscope"},
            {"from": ["meniskus", "meniscous"], "to": "meniscus"},
            {"from": ["patela", "patella"], "to": "patella"},
            {"from": ["femeral", "femoral"], "to": "femoral"},
            {"from": ["tibeal", "tibial"], "to": "tibial"},
            {"from": ["arthro plasty"], "to": "arthroplasty"},
            {"from": ["debride ment"], "to": "debridement"},
            {"from": ["osteotomy", "osteo tomy"], "to": "osteotomy"}
          ],
          boost_param: 'high', // Boost accuracy for medical terms
          redact_pii: false, // Keep patient information for medical context
          filter_profanity: false
        })
      });
      
      if (!transcriptResponse.ok) {
        throw new Error(`Transcription request failed: ${transcriptResponse.statusText}`);
      }
      
      const { id } = await transcriptResponse.json();
      
      // Poll for completion
      let transcript;
      let attempts = 0;
      const maxAttempts = 60; // 5 minutes max wait
      
      do {
        await new Promise(resolve => setTimeout(resolve, 5000)); // Wait 5 seconds
        
        const statusResponse = await fetch(`https://api.assemblyai.com/v2/transcript/${id}`, {
          headers: {
            'authorization': process.env.ASSEMBLYAI_API_KEY!
          }
        });
        
        transcript = await statusResponse.json();
        attempts++;
        
        if (transcript.status === 'error') {
          throw new Error(`AssemblyAI transcription failed: ${transcript.error}`);
        }
        
      } while (transcript.status !== 'completed' && attempts < maxAttempts);
      
      if (transcript.status !== 'completed') {
        throw new Error('Transcription timeout - please try with a shorter audio file');
      }
      
      return deIdentificationService.deIdentifyTranscript(transcript.text || '');
      
    } catch (error) {
      console.error("Error transcribing audio with AssemblyAI:", error);
      // Fallback to OpenAI Whisper if AssemblyAI fails
      try {
        const audioFile = new File([audioBlob], "audio.wav", { type: "audio/wav" });
        
        const transcription = await openai.audio.transcriptions.create({
          file: audioFile,
          model: "whisper-1",
          language: "en",
          prompt: "This is a medical transcription for orthopedic surgery. Include medical terminology related to bones, joints, surgical procedures, and anatomical structures."
        });

        return deIdentificationService.deIdentifyTranscript(transcription.text);
      } catch (fallbackError) {
        console.error("Fallback transcription also failed:", fallbackError);
        throw new Error("Failed to transcribe audio with both AssemblyAI and OpenAI");
      }
    }
  }

  extractOrthopedicKeywords(text: string): string[] {
    const orthopedicTerms = [
      // Anatomy
      'meniscus', 'ligament', 'cartilage', 'bone', 'joint', 'tendon',
      'patella', 'femur', 'tibia', 'fibula', 'humerus', 'radius', 'ulna',
      'acetabulum', 'vertebrae', 'disc', 'facet', 'rotator cuff',
      
      // Procedures
      'arthroscopy', 'arthroplasty', 'fusion', 'repair', 'reconstruction',
      'debridement', 'osteotomy', 'reduction', 'fixation', 'replacement',
      
      // Conditions
      'fracture', 'dislocation', 'sprain', 'strain', 'tear', 'impingement',
      'arthritis', 'osteoporosis', 'stenosis', 'spondylosis',
      
      // Tools/Implants
      'screw', 'plate', 'rod', 'pin', 'wire', 'graft', 'prosthesis',
      'arthroscope', 'probe', 'shaver'
    ];

    const foundTerms: string[] = [];
    const lowerText = text.toLowerCase();
    
    orthopedicTerms.forEach(term => {
      if (lowerText.includes(term.toLowerCase())) {
        foundTerms.push(term);
      }
    });
    
    return Array.from(new Set(foundTerms)); // Remove duplicates
  }
}

export const transcriptionService = new TranscriptionService();
