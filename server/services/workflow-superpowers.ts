import OpenAI from "openai";
import { storage } from "../storage";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ""
});

export interface CrossVisitMemory {
  patientId: string;
  priorImaging: Array<{
    type: string;
    date: string;
    findings: string;
    followUp: string;
  }>;
  pastNotes: Array<{
    date: string;
    procedure: string;
    assessment: string;
    plan: string;
  }>;
  ongoingTreatments: Array<{
    treatment: string;
    startDate: string;
    status: string;
    response: string;
  }>;
  chronicConditions: string[];
  medicationHistory: string[];
  previousDiagnoses: Array<{
    diagnosis: string;
    icdCode: string;
    date: string;
  }>;
  lastVisitSummary: {
    date: string;
    hpi: string;
    imaging: string;
    assessment: string;
    plan: string;
  } | null;
}

export interface PatientEducationNote {
  condition: string;
  explanation: string;
  treatmentOptions: string[];
  expectations: string;
  warningSigns: string[];
  followUpInstructions: string;
}

export interface SmartShortcut {
  trigger: string;
  template: string;
  autoFillPercentage: number;
  expectedFindings: string[];
  standardPlan: string[];
}

export class WorkflowSuperpowers {
  private smartShortcuts: SmartShortcut[] = [
    {
      trigger: "Post-op day 1 knee scope",
      template: `CHIEF COMPLAINT: Post-operative day 1 status post knee arthroscopy

HISTORY OF PRESENT ILLNESS: 
Patient returns for post-operative day 1 visit following knee arthroscopy performed yesterday. 

PHYSICAL EXAMINATION:
- Surgical site: [Auto-fill based on standard post-op findings]
- Dressing: Clean, dry, and intact
- Neurovascular exam: Intact distally
- Range of motion: [Auto-assessed based on procedure]

ASSESSMENT: 
Post-operative day 1 status post knee arthroscopy

PLAN:
- Continue current pain regimen
- Dressing change in 48 hours
- Physical therapy to begin [standard timeline]
- Return to office in 1-2 weeks
- May shower in 48 hours, keep incisions dry`,
      autoFillPercentage: 80,
      expectedFindings: [
        "Minimal swelling",
        "Incisions healing appropriately",
        "No signs of infection",
        "Neurovascularly intact"
      ],
      standardPlan: [
        "Pain management as prescribed",
        "Progressive weight bearing",
        "Physical therapy initiation",
        "Follow-up in 1-2 weeks"
      ]
    },
    {
      trigger: "6 week post-op total knee",
      template: `CHIEF COMPLAINT: 6-week post-operative visit status post total knee arthroplasty

HISTORY OF PRESENT ILLNESS:
Patient presents for routine 6-week follow-up following total knee arthroplasty. 

PHYSICAL EXAMINATION:
- Surgical incision: [Auto-assess healing status]
- Range of motion: [Auto-measure expected ROM]
- Stability: [Standard stability assessment]
- Gait: [Expected gait pattern]

IMAGING: X-ray knee (if obtained)
- Component position: [Auto-assess if stable]
- No evidence of loosening or subsidence

ASSESSMENT:
6-week status post total knee arthroplasty, progressing as expected

PLAN:
- Continue physical therapy
- Progressive activity advancement
- Return to work discussion
- Next follow-up in 6 weeks`,
      autoFillPercentage: 75,
      expectedFindings: [
        "Incision well-healed",
        "ROM improving",
        "Stable components on imaging",
        "Progressive functional improvement"
      ],
      standardPlan: [
        "Continue PT",
        "Activity progression",
        "Return to work clearance consideration",
        "6-week follow-up"
      ]
    }
  ];

  async getCrossVisitMemory(patientId: string): Promise<CrossVisitMemory> {
    try {
      if (!patientId) {
        console.log('getCrossVisitMemory called with undefined patientId');
        return {
          patientId: patientId || 'unknown',
          priorImaging: [],
          pastNotes: [],
          ongoingTreatments: [],
          chronicConditions: [],
          medicationHistory: [],
          previousDiagnoses: [],
          lastVisitSummary: null
        };
      }
      
      const memory: CrossVisitMemory = {
        patientId,
        priorImaging: [],
        pastNotes: [],
        ongoingTreatments: [],
        chronicConditions: [],
        medicationHistory: [],
        previousDiagnoses: [],
        lastVisitSummary: null
      };

      const soapNotes = await storage.getSoapNotesByPatient(patientId);
      const sortedNotes = (soapNotes || [])
        .filter((n: any) => n.structuredNote || n.originalTranscript)
        .sort((a: any, b: any) => {
          const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return dateA - dateB;
        });

      for (const note of sortedNotes) {
        const noteContent = note.structuredNote || note.originalTranscript || '';
        const noteDate = note.createdAt ? new Date(note.createdAt).toLocaleDateString() : 'Unknown date';

        const imagingMatches = noteContent.match(/(MRI|CT|X-ray|X-Ray|Ultrasound|radiograph).*?(?:\n|$)/gi);
        if (imagingMatches) {
          imagingMatches.forEach((match: string) => {
            memory.priorImaging.push({
              type: match.split(/\s/)[0],
              date: noteDate,
              findings: match.trim(),
              followUp: "Referenced in current visit"
            });
          });
        }

        const assessmentMatch = noteContent.match(/(?:#{1,6}\s*)?(?:Assessment(?:\s+and\s+Plan)?|Assessment\/Plan)[:\s*]*([\s\S]*?)(?=#{1,6}\s+(?!Assessment)|$)/i);
        const planMatch = noteContent.match(/(?:#{1,6}\s*)?(?:- Plan:|Plan:|\*\*Plan:\*\*)\s*([\s\S]*?)(?=#{1,6}\s+|(?:- (?:Ordered diagnostic|Medications|Lifestyle|Referrals|Follow up|Work Status))|CPT|ICD|Patient Instructions|AI Clinical|$)/i);
        const hpiMatch = noteContent.match(/(?:#{1,6}\s*)?(?:History of Present Illness|HPI)[:\s]*([\s\S]*?)(?=#{1,6}\s+|$)/i);
        const imagingSectionMatch = noteContent.match(/(?:#{1,6}\s*)?(?:Imaging|Diagnostic Studies|\*\*Imaging:\*\*)[:\s]*([\s\S]*?)(?=#{1,6}\s+|\*\*Laboratory|\*\*Other Diagnostic|$)/i);

        const assessmentText = assessmentMatch?.[1]?.trim().substring(0, 2000) || '';
        const planText = planMatch?.[1]?.trim().substring(0, 2000) || '';

        if (assessmentText || planText) {
          memory.pastNotes.push({
            date: noteDate,
            procedure: (note as any).visitType || (note as any).procedureType || 'N/A',
            assessment: assessmentText,
            plan: planText
          });
        }

        if ((note as any).icdCodes && Array.isArray((note as any).icdCodes)) {
          for (const code of (note as any).icdCodes) {
            const codeStr = typeof code === 'string' ? code : '';
            const codeMatch = codeStr.match(/([A-Z]\d{2,3}(?:\.\d{1,4})?)/);
            const icdCode = codeMatch?.[1] || '';
            const diagnosis = codeStr.replace(/^[A-Z]\d{2,3}(?:\.\d{1,4})?\s*[-–:.]?\s*/, '').trim() || codeStr;
            if (icdCode && !memory.previousDiagnoses.find(d => d.icdCode === icdCode)) {
              memory.previousDiagnoses.push({ diagnosis, icdCode, date: noteDate });
            }
          }
        }

        if ((note as any).secondaryDiagnoses && Array.isArray((note as any).secondaryDiagnoses)) {
          for (const code of (note as any).secondaryDiagnoses) {
            const codeStr = typeof code === 'string' ? code : '';
            const codeMatch = codeStr.match(/([A-Z]\d{2,3}(?:\.\d{1,4})?)/);
            const icdCode = codeMatch?.[1] || '';
            const diagnosis = codeStr.replace(/^[A-Z]\d{2,3}(?:\.\d{1,4})?\s*[-–:.]?\s*/, '').trim() || codeStr;
            if (icdCode && !memory.previousDiagnoses.find(d => d.icdCode === icdCode)) {
              memory.previousDiagnoses.push({ diagnosis, icdCode, date: noteDate });
            }
          }
        }

        const icdPatterns = [
          /([A-Z]\d{2,3}(?:\.\d{1,4})?)\s*[-–:]\s*(.+?)(?:\n|$)/g,
          /(?:^|\n)\s*\d+\.\s*([A-Z]\d{2,3}(?:\.\d{1,4})?)\s*[-–:.]?\s*(.+?)(?:\n|$)/g,
          /(?:^|\n)\s*[-•]\s*([A-Z]\d{2,3}(?:\.\d{1,4})?)\s*[-–:.]?\s*(.+?)(?:\n|$)/g
        ];
        for (const pattern of icdPatterns) {
          let icdMatch;
          while ((icdMatch = pattern.exec(noteContent)) !== null) {
            const icdCode = icdMatch[1];
            const diagnosis = icdMatch[2].trim();
            if (icdCode && !memory.previousDiagnoses.find(d => d.icdCode === icdCode)) {
              memory.previousDiagnoses.push({ diagnosis, icdCode, date: noteDate });
            }
          }
        }

        if (note.primaryDiagnosis) {
          const diagText = note.primaryDiagnosis;
          const existingIcdMatch = diagText.match(/([A-Z]\d{2,3}(?:\.\d{1,4})?)/);
          if (!memory.previousDiagnoses.find(d => d.diagnosis === diagText)) {
            memory.previousDiagnoses.push({
              diagnosis: diagText,
              icdCode: existingIcdMatch?.[1] || '',
              date: noteDate
            });
          }
        }
      }

      if (sortedNotes.length > 0) {
        const lastNote = sortedNotes[sortedNotes.length - 1];
        const lastContent = lastNote.structuredNote || lastNote.originalTranscript || '';
        const lastDate = lastNote.createdAt ? new Date(lastNote.createdAt).toLocaleDateString() : 'Unknown date';

        const hpiMatch = lastContent.match(/(?:#{1,6}\s*)?(?:History of Present Illness|HPI)[:\s]*([\s\S]*?)(?=#{1,6}\s+|$)/i);
        const imagingMatch = lastContent.match(/(?:#{1,6}\s*)?(?:Imaging|Diagnostic Studies|\*\*Imaging:\*\*)[:\s]*([\s\S]*?)(?=#{1,6}\s+|\*\*Laboratory|\*\*Other Diagnostic|$)/i);
        const assessmentMatch = lastContent.match(/(?:#{1,6}\s*)?(?:Assessment(?:\s+and\s+Plan)?|Assessment\/Plan)[:\s*]*([\s\S]*?)(?=#{1,6}\s+(?!Assessment)|$)/i);
        const planMatch = lastContent.match(/(?:#{1,6}\s*)?(?:- Plan:|Plan:|\*\*Plan:\*\*)\s*([\s\S]*?)(?=#{1,6}\s+|(?:- (?:Ordered diagnostic|Medications|Lifestyle|Referrals|Follow up|Work Status))|CPT|ICD|Patient Instructions|AI Clinical|$)/i);

        memory.lastVisitSummary = {
          date: lastDate,
          hpi: hpiMatch?.[1]?.trim().substring(0, 3000) || 'No HPI documented in previous visit.',
          imaging: imagingMatch?.[1]?.trim().substring(0, 2000) || 'No imaging studies discussed during the last visit.',
          assessment: assessmentMatch?.[1]?.trim().substring(0, 2000) || 'No assessment documented in previous visit.',
          plan: planMatch?.[1]?.trim().substring(0, 2000) || 'No plan documented in previous visit.'
        };
      }

      const allSessions = await (storage.getSessions as any)();
      const sessions = allSessions.filter((s: any) => s.patientId === patientId);

      for (const session of sessions) {
        if ((session as any).transcription) {
          const transcript = (session as any).transcription.content;
          
          if (memory.priorImaging.length === 0) {
            const imagingMatches = transcript.match(/(MRI|CT|X-ray|Ultrasound).*?(?:\n|$)/g);
            if (imagingMatches) {
              imagingMatches.forEach((match: string) => {
                memory.priorImaging.push({
                  type: match.split(' ')[0],
                  date: session.createdAt ? session.createdAt.toISOString() : new Date().toISOString(),
                  findings: match,
                  followUp: "Referenced in current visit"
                });
              });
            }
          }
        }
      }

      return memory;
      
    } catch (error) {
      console.error('Cross-visit memory error:', error);
      return {
        patientId,
        priorImaging: [],
        pastNotes: [],
        ongoingTreatments: [],
        chronicConditions: [],
        medicationHistory: [],
        previousDiagnoses: [],
        lastVisitSummary: null
      };
    }
  }

  async generatePatientEducationNote(condition: string, patientLevel: 'basic' | 'intermediate' | 'advanced' = 'basic'): Promise<PatientEducationNote> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a patient education specialist creating clear, understandable explanations for orthopedic conditions.

Generate patient education content that:
1. Explains the condition in simple terms
2. Describes treatment options clearly
3. Sets realistic expectations
4. Identifies important warning signs
5. Provides clear follow-up instructions

Adjust language complexity based on patient education level: ${patientLevel}

Focus on empowering patients with knowledge while avoiding medical jargon. Respond in JSON format.`
          },
          {
            role: "user",
            content: `Create patient education content for: ${condition}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Patient education generation error:', error);
      return {
        condition,
        explanation: "Please discuss your condition with your healthcare provider.",
        treatmentOptions: [],
        expectations: "Treatment timeline varies by individual.",
        warningSigns: ["Increased pain", "Signs of infection", "Loss of function"],
        followUpInstructions: "Follow up as scheduled with your provider."
      };
    }
  }

  async processSmartShortcut(trigger: string, additionalContext: any = {}): Promise<{
    generatedNote: string;
    confidence: number;
    fieldsToComplete: string[];
    suggestedFindings: string[];
  }> {
    try {
      const shortcut = this.smartShortcuts.find(s => 
        trigger.toLowerCase().includes(s.trigger.toLowerCase())
      );

      if (!shortcut) {
        return {
          generatedNote: "No smart shortcut found for this trigger",
          confidence: 0,
          fieldsToComplete: [],
          suggestedFindings: []
        };
      }

      // Use AI to intelligently fill in the template based on context
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an AI medical scribe with smart shortcut capabilities. 

Using the provided template and additional context, generate a comprehensive note that:
1. Auto-fills expected findings based on the procedure/timeline
2. Includes standard post-operative expectations
3. Identifies any fields that need manual completion
4. Suggests likely physical findings

Template: ${shortcut.template}
Expected findings: ${shortcut.expectedFindings.join(', ')}
Standard plan: ${shortcut.standardPlan.join(', ')}`
          },
          {
            role: "user",
            content: `Smart shortcut trigger: ${trigger}
Additional context: ${JSON.stringify(additionalContext)}

Generate the auto-filled note with realistic medical findings.`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');

      return {
        generatedNote: result.generatedNote || shortcut.template,
        confidence: shortcut.autoFillPercentage / 100,
        fieldsToComplete: result.fieldsToComplete || [],
        suggestedFindings: result.suggestedFindings || shortcut.expectedFindings
      };

    } catch (error) {
      console.error('Smart shortcut processing error:', error);
      return {
        generatedNote: "Error processing smart shortcut",
        confidence: 0,
        fieldsToComplete: ["Manual note completion required"],
        suggestedFindings: []
      };
    }
  }

  async generateDynamicSOAPPreview(partialTranscript: string, patientMemory: CrossVisitMemory): Promise<{
    previewSOAP: string;
    completeness: number;
    suggestedQuestions: string[];
    missingElements: string[];
  }> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a real-time SOAP note generator providing dynamic previews while dictation is in progress.

Using the partial transcript and patient's historical context, generate:
1. A preview SOAP note showing current progress
2. Completeness percentage (0-100%)
3. Suggested questions to complete the encounter
4. Missing elements that should be addressed

Historical context: ${JSON.stringify(patientMemory)}

Provide real-time feedback to help physician complete a comprehensive encounter.`
          },
          {
            role: "user",
            content: `Current partial transcript: ${partialTranscript}

Generate dynamic SOAP preview and suggestions.`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Dynamic SOAP preview error:', error);
      return {
        previewSOAP: "Preview unavailable",
        completeness: 0,
        suggestedQuestions: ["Continue with standard examination"],
        missingElements: ["Unable to assess"]
      };
    }
  }

  async generateAmbientListeningAnalysis(conversationTranscript: string): Promise<{
    extractedSOAP: string;
    patientConcerns: string[];
    doctorAssessments: string[];
    missedOpportunities: string[];
    communicationQuality: number;
  }> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an ambient listening AI that captures natural doctor-patient conversations and distills them into structured medical documentation.

Analyze the natural conversation to extract:
1. SOAP note elements from unstructured dialogue
2. Patient's main concerns and questions
3. Doctor's clinical assessments and plans
4. Missed opportunities for patient education or care
5. Overall communication quality assessment

Convert conversational content into professional medical documentation while preserving clinical accuracy.`
          },
          {
            role: "user",
            content: `Natural doctor-patient conversation:
${conversationTranscript}

Extract SOAP elements and analyze communication quality.`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Ambient listening analysis error:', error);
      return {
        extractedSOAP: "Analysis unavailable",
        patientConcerns: [],
        doctorAssessments: [],
        missedOpportunities: [],
        communicationQuality: 0.7
      };
    }
  }
}

export const workflowSuperpowers = new WorkflowSuperpowers();