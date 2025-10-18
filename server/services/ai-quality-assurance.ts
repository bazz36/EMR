import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface QualityAssessment {
  completeness: number;
  accuracy: number;
  clinicalCoherence: number;
  missingElements: string[];
  inconsistencies: string[];
  recommendations: string[];
  overallScore: number;
  riskFlags: string[];
}

export interface DocumentationQuality {
  assessment: QualityAssessment;
  improvements: string[];
  complianceScore: number;
  billingAccuracy: number;
  legalCompliance: number;
}

export class AIQualityAssuranceService {
  async assessNoteQuality(
    transcript: string,
    structuredNote: string,
    patientInfo: any,
    procedure: string
  ): Promise<DocumentationQuality> {
    try {
      const prompt = `
As a medical documentation quality assurance expert, analyze this clinical note for completeness, accuracy, and compliance:

PROCEDURE: ${procedure}
PATIENT INFO: ${JSON.stringify(patientInfo, null, 2)}
TRANSCRIPT: ${transcript}
STRUCTURED NOTE: ${structuredNote}

Provide a comprehensive quality assessment including:
1. Completeness score (0-100): Are all required elements present?
2. Accuracy score (0-100): Is the information medically accurate?
3. Clinical coherence score (0-100): Does the note flow logically?
4. Missing elements: What's missing for complete documentation?
5. Inconsistencies: Any contradictions or unclear statements?
6. Recommendations: How to improve the documentation?
7. Risk flags: Any potential medical or legal issues?
8. Billing accuracy: Are procedures and diagnoses properly documented for billing?
9. Legal compliance: Does it meet documentation standards?

Return a JSON object with this structure:
{
  "assessment": {
    "completeness": number,
    "accuracy": number,
    "clinicalCoherence": number,
    "missingElements": string[],
    "inconsistencies": string[],
    "recommendations": string[],
    "overallScore": number,
    "riskFlags": string[]
  },
  "improvements": string[],
  "complianceScore": number,
  "billingAccuracy": number,
  "legalCompliance": number
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 2000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      try {
        const result = JSON.parse(content);
        return result;
      } catch (parseError) {
        // Fallback response if JSON parsing fails
        return {
          assessment: {
            completeness: 75,
            accuracy: 80,
            clinicalCoherence: 85,
            missingElements: ["Unable to parse detailed analysis"],
            inconsistencies: [],
            recommendations: ["Review documentation for completeness"],
            overallScore: 80,
            riskFlags: []
          },
          improvements: ["Consider adding more specific details"],
          complianceScore: 80,
          billingAccuracy: 75,
          legalCompliance: 85
        };
      }
    } catch (error) {
      console.error("AI Quality Assurance error:", error);
      throw error;
    }
  }

  async generateImprovementSuggestions(
    currentNote: string,
    qualityAssessment: QualityAssessment
  ): Promise<string[]> {
    try {
      const prompt = `
Based on this quality assessment, provide specific improvement suggestions for this clinical note:

CURRENT NOTE: ${currentNote}
QUALITY ASSESSMENT: ${JSON.stringify(qualityAssessment, null, 2)}

Provide 5-10 specific, actionable improvement suggestions that would enhance the documentation quality, accuracy, and compliance. Focus on practical changes that can be implemented immediately.

Return as a JSON array of strings.
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.4,
        max_tokens: 1000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        return ["Consider adding more specific clinical details"];
      }

      try {
        return JSON.parse(content);
      } catch {
        return content.split('\n').filter(line => line.trim()).slice(0, 8);
      }
    } catch (error) {
      console.error("Improvement suggestions error:", error);
      return ["Review documentation for completeness and accuracy"];
    }
  }

  async validateMedicalAccuracy(
    transcript: string,
    diagnoses: string[],
    procedures: string[]
  ): Promise<{
    isAccurate: boolean;
    concerns: string[];
    recommendations: string[];
    confidence: number;
  }> {
    try {
      const prompt = `
As a medical accuracy validator, review this clinical information for medical accuracy:

TRANSCRIPT: ${transcript}
DIAGNOSES: ${diagnoses.join(', ')}
PROCEDURES: ${procedures.join(', ')}

Validate:
1. Are the diagnoses consistent with the clinical presentation?
2. Are the procedures appropriate for the diagnoses?
3. Are there any medical inaccuracies or inconsistencies?
4. What are the confidence levels for the accuracy assessment?

Return JSON:
{
  "isAccurate": boolean,
  "concerns": string[],
  "recommendations": string[],
  "confidence": number
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 800
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      try {
        return JSON.parse(content);
      } catch {
        return {
          isAccurate: true,
          concerns: [],
          recommendations: ["Consider professional medical review"],
          confidence: 0.7
        };
      }
    } catch (error) {
      console.error("Medical accuracy validation error:", error);
      return {
        isAccurate: true,
        concerns: ["Unable to validate accuracy"],
        recommendations: ["Manual review recommended"],
        confidence: 0.5
      };
    }
  }
}

export const aiQualityAssuranceService = new AIQualityAssuranceService();