import { openai } from "./openai-client";

export interface ProofreadingIssue {
  type: 'body_part_inconsistency' | 'missing_section' | 'medical_accuracy' | 'clarity' | 'completeness';
  severity: 'critical' | 'warning' | 'suggestion';
  section: string;
  description: string;
  suggestion?: string;
  bodyPart?: string;
  requiresConfirmation: boolean;
}

export interface ProofreadingResult {
  isAppropriate: boolean;
  overallQuality: 'excellent' | 'good' | 'needs_improvement' | 'poor';
  issues: ProofreadingIssue[];
  bodyPartsFound: {
    subjective: string[];
    objective: string[];
    assessment: string[];
    plan: string[];
  };
  recommendations: string[];
}

export async function proofreadSOAPNote(soapNote: {
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  imaging?: string;
}): Promise<ProofreadingResult> {
  const prompt = `You are a medical documentation quality assurance expert. Analyze this SOAP note for consistency, completeness, and accuracy.

SOAP Note to Review:
${soapNote.subjective ? `**SUBJECTIVE:**\n${soapNote.subjective}\n\n` : ''}
${soapNote.objective ? `**OBJECTIVE:**\n${soapNote.objective}\n\n` : ''}
${soapNote.assessment ? `**ASSESSMENT:**\n${soapNote.assessment}\n\n` : ''}
${soapNote.plan ? `**PLAN:**\n${soapNote.plan}\n\n` : ''}
${soapNote.imaging ? `**IMAGING:**\n${soapNote.imaging}\n\n` : ''}

Please analyze this note and provide:

1. **Body Part Consistency**: List all anatomical locations/body parts mentioned in each section. Check if body parts mentioned in one section are appropriately addressed in other sections.

2. **Completeness**: Verify that all sections are present and adequately detailed.

3. **Medical Accuracy**: Check for common transcription errors (e.g., "medium" instead of "medial", "lateral" vs "lateral", confusing left/right).

4. **Clarity**: Identify any ambiguous or unclear statements.

5. **Inconsistencies**: Flag any contradictions between sections.

Return your analysis as a JSON object with this structure:
{
  "isAppropriate": boolean,
  "overallQuality": "excellent" | "good" | "needs_improvement" | "poor",
  "issues": [
    {
      "type": "body_part_inconsistency" | "missing_section" | "medical_accuracy" | "clarity" | "completeness",
      "severity": "critical" | "warning" | "suggestion",
      "section": "section name",
      "description": "detailed description",
      "suggestion": "how to fix (optional)",
      "bodyPart": "affected body part (optional)",
      "requiresConfirmation": boolean
    }
  ],
  "bodyPartsFound": {
    "subjective": ["list of body parts"],
    "objective": ["list of body parts"],
    "assessment": ["list of body parts"],
    "plan": ["list of body parts"]
  },
  "recommendations": ["list of general recommendations"]
}

Focus especially on:
- Body parts mentioned in Subjective but not examined in Objective
- Body parts examined in Objective but not discussed in Assessment
- Treatments in Plan that don't match Assessment diagnoses
- Common medical transcription errors (medial/medium, lateral/latter, etc.)
- Left/right inconsistencies
- Missing pertinent negatives for the body part being discussed`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a medical documentation QA expert specializing in orthopedic SOAP notes. Analyze notes for consistency, accuracy, and completeness. Always return valid JSON."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.3,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    return result as ProofreadingResult;
  } catch (error) {
    console.error("Error proofreading SOAP note:", error);
    throw new Error("Failed to proofread SOAP note");
  }
}

export async function verifyBodyPartConsistency(
  bodyPart: string,
  sections: {
    subjective?: string;
    objective?: string;
    assessment?: string;
    plan?: string;
  }
): Promise<{
  isPresentInSubjective: boolean;
  isPresentInObjective: boolean;
  isPresentInAssessment: boolean;
  isPresentInPlan: boolean;
  recommendation: string;
}> {
  const sectionsText = Object.entries(sections)
    .map(([name, content]) => `${name}: ${content || 'N/A'}`)
    .join('\n\n');

  const prompt = `Check if "${bodyPart}" is appropriately mentioned across all SOAP note sections:

${sectionsText}

Return JSON:
{
  "isPresentInSubjective": boolean,
  "isPresentInObjective": boolean,
  "isPresentInAssessment": boolean,
  "isPresentInPlan": boolean,
  "recommendation": "specific recommendation"
}`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.2,
    });

    return JSON.parse(response.choices[0].message.content || "{}");
  } catch (error) {
    console.error("Error verifying body part consistency:", error);
    throw new Error("Failed to verify body part consistency");
  }
}
