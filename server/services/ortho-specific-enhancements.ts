import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ""
});

export interface ProcedureMacro {
  trigger: string;
  procedureName: string;
  template: string;
  requiredFields: string[];
  cptCodes: string[];
}

export interface InjuryMechanism {
  mechanism: string;
  likelyInjuries: string[];
  suggestedWorkflow: string;
  diagnosticTests: string[];
  treatmentPathway: string[];
}

export interface WorkCompData {
  froiRequired: boolean;
  pr2Status: string;
  mmiStatus: string;
  impairmentRating?: number;
  additionalDocumentation: string[];
}

export class OrthoSpecificEnhancements {
  private procedureMacros: ProcedureMacro[] = [
    {
      trigger: "knee injection",
      procedureName: "Intra-articular Knee Injection",
      template: `PROCEDURE: Intra-articular knee injection

INDICATION: [Insert indication]

CONSENT: Informed consent obtained after discussion of risks, benefits, and alternatives.

TECHNIQUE: 
- Patient positioned supine with knee in slight flexion
- Anatomical landmarks identified and marked
- Skin prepped with alcohol and/or betadine solution
- Sterile technique maintained throughout procedure
- [Injection site] approach utilized
- 22-gauge needle inserted into joint space
- Confirmation of intra-articular placement by easy injection and aspiration if indicated
- [Medication and volume] injected slowly
- Needle withdrawn and pressure applied
- Sterile bandage applied

SPECIMENS: [None/Synovial fluid sent for analysis]

COMPLICATIONS: None

POST-PROCEDURE INSTRUCTIONS:
- Ice application for 15-20 minutes several times daily for first 48 hours
- Avoid strenuous activity for 24-48 hours
- May resume normal activities as tolerated
- Call if signs of infection (increased pain, redness, warmth, fever)
- Follow-up as scheduled`,
      requiredFields: ["indication", "injection_site", "medication", "volume"],
      cptCodes: ["20610", "J1040", "J7321"]
    },
    {
      trigger: "shoulder injection",
      procedureName: "Shoulder Injection",
      template: `PROCEDURE: [Specify: Subacromial/Glenohumeral/AC joint] injection

INDICATION: [Insert indication]

CONSENT: Informed consent obtained.

TECHNIQUE:
- Patient positioned [sitting/supine] with arm in [position]
- Anatomical landmarks palpated and marked
- Sterile prep and drape
- [Approach] approach utilized
- Easy injection confirms proper placement
- [Medication and volume] injected
- No immediate complications

POST-PROCEDURE: Standard injection aftercare instructions provided.`,
      requiredFields: ["injection_type", "indication", "approach", "medication"],
      cptCodes: ["20610", "20611"]
    },
    {
      trigger: "arthroscopy",
      procedureName: "Arthroscopic Procedure",
      template: `PREOPERATIVE DIAGNOSIS: [Diagnosis]
POSTOPERATIVE DIAGNOSIS: [Same/Updated diagnosis]
PROCEDURE: Arthroscopy, [joint], with [specific procedures]

ANESTHESIA: [Type]
TOURNIQUET TIME: [If applicable]

DESCRIPTION OF PROCEDURE:
The patient was brought to the operating room, and after adequate anesthesia, the [affected limb] was prepped and draped in standard sterile fashion. A tourniquet was applied [if used].

Standard portals were established:
- [Portal locations]

Diagnostic arthroscopy revealed:
- [Findings]

Therapeutic procedures performed:
- [Procedures]

The joint was thoroughly irrigated. Portals were closed with [suture type]. A sterile dressing was applied.

The patient tolerated the procedure well with no immediate complications.

DISPOSITION: To recovery room in stable condition.`,
      requiredFields: ["joint", "diagnosis", "findings", "procedures"],
      cptCodes: ["29881", "29882", "29883"]
    }
  ];

  private injuryMechanisms: InjuryMechanism[] = [
    {
      mechanism: "twisted ankle playing soccer",
      likelyInjuries: ["ATFL sprain", "lateral ankle sprain", "high ankle sprain"],
      suggestedWorkflow: "Ankle Sprain Protocol",
      diagnosticTests: ["X-ray ankle 3 views", "Consider MRI if high suspicion for high ankle sprain"],
      treatmentPathway: ["RICE protocol", "Functional bracing", "Physical therapy", "Gradual return to sport"]
    },
    {
      mechanism: "fall on outstretched hand",
      likelyInjuries: ["Scaphoid fracture", "Distal radius fracture", "TFCC tear"],
      suggestedWorkflow: "FOOSH Injury Protocol",
      diagnosticTests: ["X-ray wrist PA/lateral", "Scaphoid views", "Consider MRI if clinical suspicion high"],
      treatmentPathway: ["Immobilization", "Orthopedic referral", "Serial imaging", "Possible surgical intervention"]
    },
    {
      mechanism: "knee hyperextension during basketball",
      likelyInjuries: ["ACL tear", "PCL strain", "Hyperextension injury"],
      suggestedWorkflow: "Knee Injury Protocol",
      diagnosticTests: ["X-ray knee 3 views", "MRI knee", "Lachman test", "Anterior drawer test"],
      treatmentPathway: ["Immobilization", "MRI evaluation", "Orthopedic surgery consultation", "ACL reconstruction consideration"]
    },
    {
      mechanism: "overhead throwing motion",
      likelyInjuries: ["Rotator cuff tear", "SLAP tear", "Impingement syndrome"],
      suggestedWorkflow: "Throwing Athlete Protocol",
      diagnosticTests: ["X-ray shoulder", "MRI shoulder", "Special tests (Hawkins, Neer, O'Brien)"],
      treatmentPathway: ["Rest from throwing", "Physical therapy", "Possible arthroscopic evaluation"]
    }
  ];

  async generateProcedureDocumentation(trigger: string, additionalInfo: any = {}): Promise<{
    documentation: string;
    cptCodes: string[];
    requiredFields: string[];
  }> {
    const macro = this.procedureMacros.find(m => 
      trigger.toLowerCase().includes(m.trigger.toLowerCase())
    );

    if (!macro) {
      return {
        documentation: "No procedure macro found for this trigger",
        cptCodes: [],
        requiredFields: []
      };
    }

    let documentation = macro.template;
    
    // Replace placeholders with additional info if provided
    Object.entries(additionalInfo).forEach(([key, value]) => {
      const placeholder = `[${key}]`;
      documentation = documentation.replace(new RegExp(placeholder, 'g'), value as string);
    });

    return {
      documentation,
      cptCodes: macro.cptCodes,
      requiredFields: macro.requiredFields
    };
  }

  async interpretInjuryMechanism(mechanism: string, symptoms: string[]): Promise<{
    interpretation: InjuryMechanism;
    aiRecommendations: string[];
    urgencyLevel: 'routine' | 'urgent' | 'emergent';
  }> {
    try {
      // Find matching injury mechanism
      const matchedMechanism = this.injuryMechanisms.find(im =>
        mechanism.toLowerCase().includes(im.mechanism.toLowerCase()) ||
        im.mechanism.toLowerCase().includes(mechanism.toLowerCase())
      );

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an expert orthopedic physician assistant AI with deep knowledge of injury mechanisms and clinical decision-making. 

Analyze the injury mechanism and symptoms to provide:
1. Most likely injuries based on mechanism
2. Urgency level assessment
3. Recommended diagnostic workup
4. Initial treatment recommendations
5. Red flags to watch for

Consider biomechanics, force vectors, and common injury patterns in your analysis.`
          },
          {
            role: "user",
            content: `Injury mechanism: ${mechanism}
Reported symptoms: ${symptoms.join(', ')}
${matchedMechanism ? `Known pattern: ${JSON.stringify(matchedMechanism)}` : 'No established pattern found'}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const aiAnalysis = JSON.parse(response.choices[0].message.content || '{}');

      return {
        interpretation: matchedMechanism || {
          mechanism,
          likelyInjuries: aiAnalysis.likelyInjuries || [],
          suggestedWorkflow: aiAnalysis.suggestedWorkflow || "Standard evaluation",
          diagnosticTests: aiAnalysis.diagnosticTests || [],
          treatmentPathway: aiAnalysis.treatmentPathway || []
        },
        aiRecommendations: aiAnalysis.recommendations || [],
        urgencyLevel: aiAnalysis.urgencyLevel || 'routine'
      };

    } catch (error) {
      console.error('Injury mechanism interpretation error:', error);
      return {
        interpretation: {
          mechanism,
          likelyInjuries: [],
          suggestedWorkflow: "Manual evaluation required",
          diagnosticTests: [],
          treatmentPathway: []
        },
        aiRecommendations: ["Manual clinical assessment recommended"],
        urgencyLevel: 'routine'
      };
    }
  }

  async generateWorkCompDocumentation(caseInfo: any): Promise<WorkCompData> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a workers' compensation documentation specialist with expertise in orthopedic cases.

Generate appropriate workers' compensation documentation including:
1. FROI (First Report of Injury) requirements
2. PR2 status updates
3. MMI (Maximum Medical Improvement) assessment
4. Impairment rating considerations
5. Required documentation elements

Ensure compliance with workers' compensation regulations and medical necessity requirements.`
          },
          {
            role: "user",
            content: `Workers' compensation case information: ${JSON.stringify(caseInfo)}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Work comp documentation error:', error);
      return {
        froiRequired: true,
        pr2Status: "Initial evaluation",
        mmiStatus: "Not yet determined",
        additionalDocumentation: ["Manual work comp evaluation required"]
      };
    }
  }

  async generateSurgicalDecisionSupport(clinicalInfo: {
    diagnosis: string;
    conservativeCare: string[];
    duration: number;
    functionalLimitations: string[];
    imagingFindings: string[];
  }): Promise<{
    surgicalCandidate: boolean;
    justification: string;
    recommendedProcedure?: string;
    preAuthRequirements: string[];
    documentation: string;
  }> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an expert orthopedic surgeon AI providing surgical decision support.

Analyze clinical information to determine:
1. Whether patient is a surgical candidate
2. Evidence of failed conservative care
3. Functional limitations supporting surgical intervention
4. Appropriate surgical procedure recommendations
5. Insurance pre-authorization requirements
6. Documentation needed for surgical clearance

Base recommendations on current orthopedic guidelines and evidence-based medicine.`
          },
          {
            role: "user",
            content: `Clinical information for surgical decision support:
Diagnosis: ${clinicalInfo.diagnosis}
Conservative care attempted: ${clinicalInfo.conservativeCare.join(', ')}
Duration of conservative care: ${clinicalInfo.duration} weeks
Functional limitations: ${clinicalInfo.functionalLimitations.join(', ')}
Imaging findings: ${clinicalInfo.imagingFindings.join(', ')}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Surgical decision support error:', error);
      return {
        surgicalCandidate: false,
        justification: "Unable to assess surgical candidacy",
        preAuthRequirements: ["Manual surgical evaluation required"],
        documentation: "Clinical assessment needed"
      };
    }
  }
}

export const orthoEnhancements = new OrthoSpecificEnhancements();