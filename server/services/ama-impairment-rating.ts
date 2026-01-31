// AMA Guides 5th Edition Impairment Rating Calculator
// Based on American Medical Association Guides to the Evaluation of Permanent Impairment, 5th Edition

import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface ImpairmentRatingInput {
  patientId: number;
  patientName: string;
  dateOfInjury: string;
  bodyPart: string;
  soapNotes: string[];
  imagingResults: string[];
  medicalRecords: string[];
  physicalExamFindings: string;
  diagnosisCodes: string[];
  proceduresPerformed: string[];
}

export interface ROMImpairment {
  movement: string;
  measured: number;
  normal: number;
  impairmentPercent: number;
}

export interface BodyPartImpairment {
  bodyPart: string;
  chapter: string;
  table: string;
  diagnosisBasedImpairment: number;
  romImpairment: number;
  strengthDeficit: number;
  sensoryDeficit: number;
  combinedImpairment: number;
  details: string[];
  romDetails?: ROMImpairment[];
}

export interface ImpairmentRatingResult {
  id: string;
  patientId: number;
  patientName: string;
  dateOfInjury: string;
  evaluationDate: string;
  bodyPartsEvaluated: BodyPartImpairment[];
  wholePersonImpairment: number;
  combinedValues: string;
  maxMedicalImprovement: boolean;
  mmiDate?: string;
  apportionmentRequired: boolean;
  apportionmentPercent?: number;
  finalWholePersonImpairment: number;
  methodology: string;
  clinicalFindings: string[];
  imagingSummary: string[];
  proceduresSummary: string[];
  limitations: string[];
  recommendations: string[];
  amaReferences: string[];
  generatedAt: Date;
}

// AMA 5th Edition Tables Reference
const AMA_SPINE_TABLES = {
  cervical: {
    dre: {
      I: { description: "No significant clinical findings", wpi: 0 },
      II: { description: "Minor impairment - muscle guarding, nonverifiable radicular complaints", wpi: 8 },
      III: { description: "Radiculopathy - significant signs of radiculopathy", wpi: 15 },
      IV: { description: "Loss of motion segment integrity or bilateral radiculopathy", wpi: 25 },
      V: { description: "Radiculopathy and loss of motion segment integrity", wpi: 35 }
    },
    rom: {
      flexion: { normal: 50, mild: 3, moderate: 6, severe: 10 },
      extension: { normal: 60, mild: 2, moderate: 4, severe: 6 },
      lateralFlexion: { normal: 45, mild: 2, moderate: 4, severe: 6 },
      rotation: { normal: 80, mild: 2, moderate: 4, severe: 6 }
    }
  },
  thoracic: {
    dre: {
      I: { description: "No significant clinical findings", wpi: 0 },
      II: { description: "Minor impairment", wpi: 5 },
      III: { description: "Radiculopathy", wpi: 10 },
      IV: { description: "Loss of motion segment integrity", wpi: 18 },
      V: { description: "Severe impairment", wpi: 25 }
    }
  },
  lumbar: {
    dre: {
      I: { description: "No significant clinical findings, resolved symptoms", wpi: 0 },
      II: { description: "Minor impairment - muscle guarding, nonverifiable radicular complaints, loss of ROM", wpi: 8 },
      III: { description: "Radiculopathy - significant signs of radiculopathy without loss of structural integrity", wpi: 13 },
      IV: { description: "Loss of motion segment integrity or bilateral/multilevel radiculopathy", wpi: 20 },
      V: { description: "Radiculopathy and loss of motion segment integrity", wpi: 28 }
    },
    rom: {
      flexion: { normal: 60, mild: 5, moderate: 10, severe: 15 },
      extension: { normal: 25, mild: 2, moderate: 4, severe: 6 },
      lateralFlexion: { normal: 25, mild: 2, moderate: 4, severe: 6 }
    }
  }
};

const AMA_UPPER_EXTREMITY_TABLES = {
  shoulder: {
    rom: {
      flexion: { normal: 180, impairmentPerDegree: 0.06 },
      extension: { normal: 50, impairmentPerDegree: 0.03 },
      abduction: { normal: 180, impairmentPerDegree: 0.06 },
      adduction: { normal: 50, impairmentPerDegree: 0.02 },
      internalRotation: { normal: 90, impairmentPerDegree: 0.03 },
      externalRotation: { normal: 90, impairmentPerDegree: 0.03 }
    },
    diagnoses: {
      rotatorCuffTearPartial: { ue: 5, wpi: 3 },
      rotatorCuffTearComplete: { ue: 10, wpi: 6 },
      rotatorCuffRepair: { ue: 10, wpi: 6 },
      shoulderInstability: { ue: 8, wpi: 5 },
      acSeparation: { ue: 5, wpi: 3 },
      totalShoulderReplacement: { ue: 24, wpi: 14 }
    }
  },
  elbow: {
    rom: {
      flexion: { normal: 140, impairmentPerDegree: 0.07 },
      pronation: { normal: 80, impairmentPerDegree: 0.03 },
      supination: { normal: 80, impairmentPerDegree: 0.03 }
    }
  },
  wrist: {
    rom: {
      flexion: { normal: 60, impairmentPerDegree: 0.1 },
      extension: { normal: 60, impairmentPerDegree: 0.1 },
      radialDeviation: { normal: 20, impairmentPerDegree: 0.1 },
      ulnarDeviation: { normal: 30, impairmentPerDegree: 0.1 }
    },
    diagnoses: {
      carpalTunnelSyndrome: { ue: 5, wpi: 3 },
      carpalTunnelRelease: { ue: 5, wpi: 3 },
      wristFusion: { ue: 20, wpi: 12 }
    }
  }
};

const AMA_LOWER_EXTREMITY_TABLES = {
  hip: {
    rom: {
      flexion: { normal: 100, impairmentPerDegree: 0.07 },
      extension: { normal: 30, impairmentPerDegree: 0.05 },
      abduction: { normal: 40, impairmentPerDegree: 0.07 },
      adduction: { normal: 20, impairmentPerDegree: 0.05 },
      internalRotation: { normal: 40, impairmentPerDegree: 0.05 },
      externalRotation: { normal: 50, impairmentPerDegree: 0.05 }
    },
    diagnoses: {
      totalHipReplacement: { le: 37, wpi: 15 },
      hipFracture: { le: 20, wpi: 8 }
    }
  },
  knee: {
    rom: {
      flexion: { normal: 150, impairmentPerDegree: 0.07 }
    },
    diagnoses: {
      meniscectomyPartial: { le: 2, wpi: 1 },
      meniscectomyTotal: { le: 5, wpi: 2 },
      aclReconstruction: { le: 7, wpi: 3 },
      totalKneeReplacement: { le: 37, wpi: 15 },
      kneeInstability: { le: 10, wpi: 4 }
    }
  },
  ankle: {
    rom: {
      dorsiflexion: { normal: 20, impairmentPerDegree: 0.15 },
      plantarflexion: { normal: 40, impairmentPerDegree: 0.1 }
    },
    diagnoses: {
      ankleFracture: { le: 5, wpi: 2 },
      ankleFusion: { le: 15, wpi: 6 }
    }
  }
};

// Combined Values Chart (simplified)
function combineImpairments(values: number[]): number {
  if (values.length === 0) return 0;
  if (values.length === 1) return values[0];
  
  // Sort values in descending order
  const sorted = [...values].sort((a, b) => b - a);
  
  // Apply combined values formula: A + B(1-A)
  let combined = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    combined = combined + sorted[i] * (100 - combined) / 100;
  }
  
  return Math.round(combined);
}

// Convert upper extremity to whole person
function ueToWpi(ue: number): number {
  return Math.round(ue * 0.6);
}

// Convert lower extremity to whole person
function leToWpi(le: number): number {
  return Math.round(le * 0.4);
}

export async function calculateImpairmentRating(input: ImpairmentRatingInput): Promise<ImpairmentRatingResult> {
  const ratingId = `ir_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  // Combine all clinical data for AI analysis
  const clinicalData = `
PATIENT: ${input.patientName}
DATE OF INJURY: ${input.dateOfInjury}
BODY PART(S): ${input.bodyPart}

SOAP NOTES:
${input.soapNotes.join('\n\n---\n\n')}

IMAGING RESULTS:
${input.imagingResults.join('\n\n')}

MEDICAL RECORDS:
${input.medicalRecords.join('\n\n')}

PHYSICAL EXAM FINDINGS:
${input.physicalExamFindings}

DIAGNOSIS CODES:
${input.diagnosisCodes.join(', ')}

PROCEDURES PERFORMED:
${input.proceduresPerformed.join(', ')}
`;

  // Use AI to extract clinical findings and calculate impairment
  const prompt = `You are an expert Qualified Medical Evaluator (QME) calculating permanent impairment ratings using the AMA Guides to the Evaluation of Permanent Impairment, 5th Edition.

Analyze the following clinical data and calculate the impairment rating:

${clinicalData}

Based on this clinical information, provide a detailed impairment rating analysis. For spine conditions, use the DRE (Diagnosis-Related Estimates) method as the primary method. For extremity conditions, use the diagnosis-based method combined with ROM impairment where applicable.

Return your analysis as JSON with this exact structure:
{
  "bodyPartsEvaluated": [
    {
      "bodyPart": "string (e.g., 'Lumbar Spine', 'Right Shoulder')",
      "chapter": "string (AMA Guides chapter reference)",
      "table": "string (specific table reference)",
      "dreCategory": "string (for spine: I, II, III, IV, or V)",
      "diagnosisBasedImpairment": number (0-100),
      "romImpairment": number (0-100),
      "strengthDeficit": number (0-100),
      "sensoryDeficit": number (0-100),
      "combinedImpairment": number (for this body part as WPI),
      "details": ["array of specific findings supporting the rating"],
      "romDetails": [
        {
          "movement": "string",
          "measured": number,
          "normal": number,
          "impairmentPercent": number
        }
      ]
    }
  ],
  "wholePersonImpairment": number (combined WPI from all body parts),
  "combinedValuesCalculation": "string (show the combined values calculation)",
  "maxMedicalImprovement": boolean,
  "mmiDate": "string or null",
  "apportionmentRequired": boolean,
  "apportionmentPercent": number or null,
  "finalWholePersonImpairment": number,
  "clinicalFindings": ["array of key clinical findings"],
  "imagingSummary": ["array of imaging findings"],
  "proceduresSummary": ["array of procedures and outcomes"],
  "limitations": ["array of functional limitations"],
  "recommendations": ["array of recommendations"],
  "amaReferences": ["array of specific AMA Guides references used"]
}

Be thorough and cite specific AMA Guides tables and sections. If there's insufficient data for a complete rating, note what additional information is needed.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2,
      max_tokens: 4000
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from AI");
    }

    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Could not parse AI response");
    }

    const aiAnalysis = JSON.parse(jsonMatch[0]);

    const result: ImpairmentRatingResult = {
      id: ratingId,
      patientId: input.patientId,
      patientName: input.patientName,
      dateOfInjury: input.dateOfInjury,
      evaluationDate: new Date().toISOString().split('T')[0],
      bodyPartsEvaluated: aiAnalysis.bodyPartsEvaluated || [],
      wholePersonImpairment: aiAnalysis.wholePersonImpairment || 0,
      combinedValues: aiAnalysis.combinedValuesCalculation || '',
      maxMedicalImprovement: aiAnalysis.maxMedicalImprovement || false,
      mmiDate: aiAnalysis.mmiDate || undefined,
      apportionmentRequired: aiAnalysis.apportionmentRequired || false,
      apportionmentPercent: aiAnalysis.apportionmentPercent || undefined,
      finalWholePersonImpairment: aiAnalysis.finalWholePersonImpairment || aiAnalysis.wholePersonImpairment || 0,
      methodology: "AMA Guides to the Evaluation of Permanent Impairment, 5th Edition",
      clinicalFindings: aiAnalysis.clinicalFindings || [],
      imagingSummary: aiAnalysis.imagingSummary || [],
      proceduresSummary: aiAnalysis.proceduresSummary || [],
      limitations: aiAnalysis.limitations || [],
      recommendations: aiAnalysis.recommendations || [],
      amaReferences: aiAnalysis.amaReferences || [],
      generatedAt: new Date()
    };

    return result;

  } catch (error) {
    console.error("Impairment rating calculation error:", error);
    
    // Return a basic result with error indication
    return {
      id: ratingId,
      patientId: input.patientId,
      patientName: input.patientName,
      dateOfInjury: input.dateOfInjury,
      evaluationDate: new Date().toISOString().split('T')[0],
      bodyPartsEvaluated: [],
      wholePersonImpairment: 0,
      combinedValues: '',
      maxMedicalImprovement: false,
      apportionmentRequired: false,
      finalWholePersonImpairment: 0,
      methodology: "AMA Guides to the Evaluation of Permanent Impairment, 5th Edition",
      clinicalFindings: ["Unable to calculate - insufficient clinical data or system error"],
      imagingSummary: [],
      proceduresSummary: [],
      limitations: [],
      recommendations: ["Please ensure complete clinical documentation is available for accurate impairment rating"],
      amaReferences: [],
      generatedAt: new Date()
    };
  }
}

// Quick reference tables for manual calculations
export const AMA_QUICK_REFERENCE = {
  spine: AMA_SPINE_TABLES,
  upperExtremity: AMA_UPPER_EXTREMITY_TABLES,
  lowerExtremity: AMA_LOWER_EXTREMITY_TABLES,
  combinedValues: combineImpairments,
  ueToWpi,
  leToWpi
};

export const amaImpairmentRatingService = {
  calculateRating: calculateImpairmentRating,
  quickReference: AMA_QUICK_REFERENCE,
  combineImpairments,
  ueToWpi,
  leToWpi
};
