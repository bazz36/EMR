import OpenAI from "openai";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface ClinicalInsight {
  type: 'diagnosis_suggestion' | 'drug_interaction' | 'billing_optimization' | 'clinical_pathway' | 'risk_assessment';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  action: string;
  confidence: number;
  sources?: string[];
}

export interface PatientRiskProfile {
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  riskFactors: Array<{
    factor: string;
    severity: 'mild' | 'moderate' | 'severe';
    impact: string;
  }>;
  readmissionRisk: number;
  complianceRisk: number;
  complicationRisk: number;
  recommendations: string[];
}

export interface CommunicationAnalysis {
  patientEngagement: number;
  comprehensionLevel: number;
  emotionalState: 'calm' | 'anxious' | 'confused' | 'upset' | 'cooperative';
  communicationQuality: number;
  missedOpportunities: string[];
  educationGaps: string[];
}

export interface BillingOptimization {
  currentLevel: string;
  suggestedLevel: string;
  justification: string;
  additionalDocumentation: string[];
  potentialRevenue: number;
  confidence: number;
}

export class ClinicalIntelligenceService {
  async generateClinicalInsights(
    transcript: string,
    patientHistory?: string,
    currentMedications?: string[]
  ): Promise<ClinicalInsight[]> {
    try {
      // Validate input data quality
      if (!transcript || transcript.trim().length < 50) {
        console.log("Clinical insights: Insufficient transcript data");
        return [];
      }

      // Check for meaningful medical content
      const medicalKeywords = [
        'pain', 'symptoms', 'diagnosis', 'treatment', 'medication', 'examination',
        'procedure', 'assessment', 'history', 'complaint', 'findings', 'plan'
      ];
      
      const hasmedicalContent = medicalKeywords.some(keyword => 
        transcript.toLowerCase().includes(keyword)
      );

      if (!hasmedicalContent) {
        console.log("Clinical insights: No meaningful medical content detected");
        return [];
      }

      const prompt = `
You are a clinical decision support system. Analyze this medical conversation ONLY if it contains sufficient clinical information to generate evidence-based insights.

TRANSCRIPT: ${transcript}
PATIENT_HISTORY: ${patientHistory || 'Not provided'}
CURRENT_MEDICATIONS: ${currentMedications?.join(', ') || 'Not provided'}

STRICT REQUIREMENTS:
1. ONLY generate insights if there are specific clinical findings, symptoms, or medical data in the transcript
2. DO NOT generate generic or speculative suggestions
3. Each insight must be based on actual content from the conversation
4. If insufficient clinical data exists, return empty insights array
5. Confidence must be based on actual evidence present in the transcript

Analyze for:
- DIAGNOSIS SUGGESTIONS: Only if specific symptoms/findings are documented
- DRUG INTERACTIONS: Only if medications are mentioned with potential conflicts
- CLINICAL PATHWAYS: Only if clear next steps are indicated by findings
- RISK ASSESSMENT: Only if specific risk factors are identified

Return JSON format:
{
  "hassufficientData": boolean,
  "insights": [
    {
      "type": "diagnosis_suggestion|drug_interaction|clinical_pathway|risk_assessment",
      "priority": "low|medium|high|critical",
      "title": "Brief title based on actual findings",
      "description": "Specific explanation referencing transcript content",
      "action": "Evidence-based recommendation",
      "confidence": 0.0-1.0,
      "evidenceFromTranscript": "Direct quote or reference from conversation",
      "sources": ["Specific clinical guidelines if applicable"]
    }
  ]
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a conservative clinical decision support system. Only provide insights when there is clear, documented clinical evidence. Never speculate or provide generic suggestions. If insufficient data exists, return empty results."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.1 // Very low temperature for conservative, factual responses
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      // Additional validation - only return insights if AI confirms sufficient data
      if (!result.hassufficientData || !result.insights || result.insights.length === 0) {
        console.log("Clinical insights: AI determined insufficient clinical data for insights");
        return [];
      }

      // Filter out low-confidence insights
      const validInsights = result.insights.filter((insight: any) => 
        insight.confidence >= 0.7 && 
        insight.evidenceFromTranscript && 
        insight.evidenceFromTranscript.length > 10
      );

      console.log(`Clinical insights: Generated ${validInsights.length} evidence-based insights`);
      return validInsights;
      
    } catch (error) {
      console.error("Clinical insights error:", error);
      return [];
    }
  }

  async assessPatientRisk(
    transcript: string,
    patientAge: number,
    comorbidities: string[],
    socialHistory: string
  ): Promise<PatientRiskProfile> {
    try {
      // Validate input data
      if (!transcript || transcript.trim().length < 30) {
        console.log("Risk assessment: Insufficient transcript data");
        return this.getDefaultLowRiskProfile();
      }

      if (!patientAge || patientAge < 1 || patientAge > 120) {
        console.log("Risk assessment: Invalid patient age");
        return this.getDefaultLowRiskProfile();
      }

      // Check for meaningful clinical risk indicators
      const riskKeywords = [
        'diabetes', 'hypertension', 'cardiac', 'surgery', 'medication', 'allergy',
        'smoking', 'obesity', 'chronic', 'previous', 'history', 'complication'
      ];
      
      const hasRiskContent = riskKeywords.some(keyword => 
        transcript.toLowerCase().includes(keyword) ||
        comorbidities.some(condition => condition.toLowerCase().includes(keyword)) ||
        socialHistory.toLowerCase().includes(keyword)
      );

      if (!hasRiskContent) {
        console.log("Risk assessment: No significant risk factors identified");
        return this.getDefaultLowRiskProfile();
      }

      const prompt = `
Analyze patient risk factors based ONLY on documented clinical information. Do not speculate.

CONVERSATION: ${transcript}
AGE: ${patientAge}
DOCUMENTED_COMORBIDITIES: ${comorbidities.join(', ') || 'None documented'}
SOCIAL_HISTORY: ${socialHistory || 'Not provided'}

STRICT REQUIREMENTS:
1. Base risk assessment ONLY on documented findings and known conditions
2. Do not infer risks not explicitly mentioned
3. Age alone should not drive high risk unless combined with documented conditions
4. Risk percentages must reflect actual documented risk factors

Assess only documented risk factors:
- Overall risk based on actual documented conditions
- Specific risk factors with evidence from conversation
- Risk percentages based on documented clinical evidence

Return JSON format:
{
  "hasDocumentedRiskFactors": boolean,
  "overallRisk": "low|medium|high|critical",
  "riskFactors": [{"factor": "documented condition", "severity": "mild|moderate|severe", "impact": "evidence-based impact"}],
  "readmissionRisk": 0-100,
  "complianceRisk": 0-100,
  "complicationRisk": 0-100,
  "recommendations": ["specific evidence-based recommendations"],
  "evidenceBasis": "Summary of documented findings that support this assessment"
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a conservative clinical risk assessment system. Only assess risks based on documented clinical findings. Never speculate about conditions not explicitly mentioned. If insufficient documented risk factors exist, indicate low risk."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.1
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      // Return low risk if AI determines insufficient documented risk factors
      if (!result.hasDocumentedRiskFactors) {
        console.log("Risk assessment: AI determined insufficient documented risk factors");
        return this.getDefaultLowRiskProfile();
      }

      return {
        overallRisk: result.overallRisk || 'low',
        riskFactors: result.riskFactors || [],
        readmissionRisk: result.readmissionRisk || 5,
        complianceRisk: result.complianceRisk || 10,
        complicationRisk: result.complicationRisk || 5,
        recommendations: result.recommendations || []
      };
    } catch (error) {
      console.error("Risk assessment error:", error);
      return this.getDefaultLowRiskProfile();
    }
  }

  private getDefaultLowRiskProfile(): PatientRiskProfile {
    return {
      overallRisk: 'low',
      riskFactors: [],
      readmissionRisk: 5,
      complianceRisk: 10,
      complicationRisk: 5,
      recommendations: ['Continue routine follow-up care']
    };
  }

  async analyzeCommunication(
    doctorSegments: string[],
    patientSegments: string[]
  ): Promise<CommunicationAnalysis> {
    try {
      const prompt = `
Analyze doctor-patient communication quality:

DOCTOR STATEMENTS: ${doctorSegments.join(' | ')}
PATIENT STATEMENTS: ${patientSegments.join(' | ')}

Evaluate:
1. Patient engagement level (0-100)
2. Patient comprehension level (0-100)
3. Patient emotional state
4. Communication quality score (0-100)
5. Missed opportunities in conversation
6. Patient education gaps

Return JSON:
{
  "patientEngagement": 0-100,
  "comprehensionLevel": 0-100,
  "emotionalState": "calm|anxious|confused|upset|cooperative",
  "communicationQuality": 0-100,
  "missedOpportunities": ["opportunity1", "opportunity2"],
  "educationGaps": ["gap1", "gap2"]
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a medical communication expert. Analyze conversation dynamics to improve patient care quality."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      return result;
    } catch (error) {
      console.error("Communication analysis error:", error);
      return {
        patientEngagement: 0,
        comprehensionLevel: 0,
        emotionalState: 'calm',
        communicationQuality: 0,
        missedOpportunities: [],
        educationGaps: []
      };
    }
  }

  async optimizeBilling(
    transcript: string,
    procedureType: string,
    visitDuration: number
  ): Promise<BillingOptimization> {
    try {
      // Validate input data quality
      if (!transcript || transcript.trim().length < 100) {
        console.log("Billing optimization: Insufficient documentation for analysis");
        return this.getDefaultBillingResponse();
      }

      if (!visitDuration || visitDuration < 5) {
        console.log("Billing optimization: Invalid visit duration");
        return this.getDefaultBillingResponse();
      }

      // Check for meaningful clinical documentation elements required for E&M coding
      const billingKeywords = [
        'history', 'examination', 'assessment', 'plan', 'review', 'systems',
        'physical exam', 'vital signs', 'diagnosis', 'treatment', 'management'
      ];
      
      const hasDocumentationElements = billingKeywords.some(keyword => 
        transcript.toLowerCase().includes(keyword)
      );

      if (!hasDocumentationElements) {
        console.log("Billing optimization: Insufficient clinical documentation elements");
        return this.getDefaultBillingResponse();
      }

      const prompt = `
Analyze this medical documentation for E&M billing optimization based ONLY on documented elements.

TRANSCRIPT: ${transcript}
PROCEDURE: ${procedureType}
VISIT_DURATION: ${visitDuration} minutes

STRICT REQUIREMENTS:
1. Base coding recommendations ONLY on documented clinical elements
2. Do not suggest higher levels without clear documentation support
3. Only recommend coding changes if documentation clearly supports it
4. Must identify specific phrases/elements from transcript that justify coding level

Analyze documented elements:
- History: What history elements are actually documented?
- Examination: What examination components are documented?
- Medical Decision Making: What complexity is demonstrated by documentation?
- Time: Is counseling/coordination time documented to support time-based coding?

Return JSON format:
{
  "hasDocumentedElements": boolean,
  "currentLevel": "Based on documented elements",
  "suggestedLevel": "Only if clearly supported by documentation",
  "justification": "Specific documentation elements that support this level",
  "additionalDocumentation": ["Only suggest if missing elements are identified"],
  "potentialRevenue": 0,
  "confidence": 0.0-1.0,
  "documentedElements": {
    "history": "What history is actually documented",
    "examination": "What examination is actually documented", 
    "mdm": "What decision making complexity is documented"
  }
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a conservative medical billing expert. Only suggest billing changes when documentation clearly supports higher levels. Never recommend upcoding without specific documented justification."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.1
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      // Return default if insufficient documentation
      if (!result.hasDocumentedElements) {
        console.log("Billing optimization: AI determined insufficient documentation for optimization");
        return this.getDefaultBillingResponse();
      }

      // Only return optimization if confidence is high and justification is solid
      if (result.confidence < 0.8 || !result.justification || result.justification.length < 20) {
        console.log("Billing optimization: Low confidence or insufficient justification");
        return this.getDefaultBillingResponse();
      }

      return {
        currentLevel: result.currentLevel || '99213',
        suggestedLevel: result.suggestedLevel || result.currentLevel || '99213',
        justification: result.justification || 'Current coding appropriate based on documentation',
        additionalDocumentation: result.additionalDocumentation || [],
        potentialRevenue: result.potentialRevenue || 0,
        confidence: result.confidence || 0.5
      };
    } catch (error) {
      console.error("Billing optimization error:", error);
      return this.getDefaultBillingResponse();
    }
  }

  private getDefaultBillingResponse(): BillingOptimization {
    return {
      currentLevel: '99213',
      suggestedLevel: '99213',
      justification: 'Current coding appropriate based on available documentation',
      additionalDocumentation: [],
      potentialRevenue: 0,
      confidence: 0.6
    };
  }

  async generateClinicalPathway(
    diagnosis: string,
    patientFactors: string[],
    currentTreatment: string
  ): Promise<{
    nextSteps: string[];
    guidelines: string[];
    timeframes: string[];
    alternativeOptions: string[];
    contraindications: string[];
  }> {
    try {
      // Validate inputs for meaningful clinical content
      if (!diagnosis || diagnosis.trim().length < 3) {
        console.log("Clinical pathway: Invalid or missing diagnosis");
        return this.getDefaultPathwayResponse();
      }

      if (!currentTreatment || currentTreatment.trim().length < 5) {
        console.log("Clinical pathway: Insufficient treatment information");
        return this.getDefaultPathwayResponse();
      }

      const prompt = `
Generate evidence-based clinical pathway ONLY if sufficient clinical information is provided.

DIAGNOSIS: ${diagnosis}
PATIENT_FACTORS: ${patientFactors.join(', ') || 'None specified'}
CURRENT_TREATMENT: ${currentTreatment}

REQUIREMENTS:
1. Only provide recommendations if diagnosis is specific and clear
2. Base pathway on established clinical guidelines
3. Do not speculate beyond provided information
4. Include evidence basis for recommendations

Return JSON format:
{
  "hasSufficientInfo": boolean,
  "nextSteps": ["evidence-based next steps"],
  "guidelines": ["specific guideline references"],
  "timeframes": ["specific timeframes with rationale"],
  "alternativeOptions": ["evidence-based alternatives"],
  "contraindications": ["documented contraindications"]
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a conservative clinical pathway system. Only provide recommendations when sufficient clinical information exists and based on established guidelines."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.1
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      if (!result.hasSufficientInfo) {
        console.log("Clinical pathway: AI determined insufficient information");
        return this.getDefaultPathwayResponse();
      }

      return {
        nextSteps: result.nextSteps || [],
        guidelines: result.guidelines || [],
        timeframes: result.timeframes || [],
        alternativeOptions: result.alternativeOptions || [],
        contraindications: result.contraindications || []
      };
    } catch (error) {
      console.error("Clinical pathway error:", error);
      return this.getDefaultPathwayResponse();
    }
  }

  private getDefaultPathwayResponse() {
    return {
      nextSteps: [],
      guidelines: [],
      timeframes: [],
      alternativeOptions: [],
      contraindications: []
    };
  }
}

export const clinicalIntelligenceService = new ClinicalIntelligenceService();