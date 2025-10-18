import { OpenAI } from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface PreVisitAssessment {
  chiefComplaint: string;
  symptomSeverity: 'mild' | 'moderate' | 'severe' | 'critical';
  urgencyLevel: 'routine' | 'urgent' | 'emergent';
  recommendedPreparation: string[];
  suggestedTests: string[];
  estimatedDuration: number; // in minutes
  specialInstructions: string[];
  riskFactors: string[];
  flagsForProvider: string[];
  confidence: number;
}

export interface SymptomAnalysis {
  primarySymptoms: Array<{
    symptom: string;
    severity: number; // 1-10 scale
    duration: string;
    triggers: string[];
    relievingFactors: string[];
  }>;
  associatedSymptoms: string[];
  redFlags: string[];
  differentialConsiderations: string[];
  recommendedQuestions: string[];
}

export interface PatientIntakeData {
  symptoms: string;
  duration: string;
  severity: string;
  previousTreatments: string[];
  currentMedications: string[];
  allergies: string[];
  medicalHistory: string[];
  functionalLimitations: string[];
  painLevel: number;
  goalOfVisit: string;
}

export class PreVisitScreeningService {
  async analyzePatientIntake(intakeData: PatientIntakeData): Promise<PreVisitAssessment> {
    try {
      const prompt = `
You are an AI pre-visit screening system for an orthopedic practice. Analyze this patient's intake information and provide a comprehensive pre-visit assessment.

PATIENT INTAKE DATA:
- Symptoms: ${intakeData.symptoms}
- Duration: ${intakeData.duration}
- Severity: ${intakeData.severity}
- Pain Level: ${intakeData.painLevel}/10
- Previous Treatments: ${intakeData.previousTreatments.join(', ') || 'None reported'}
- Current Medications: ${intakeData.currentMedications.join(', ') || 'None reported'}
- Allergies: ${intakeData.allergies.join(', ') || 'None reported'}
- Medical History: ${intakeData.medicalHistory.join(', ') || 'None reported'}
- Functional Limitations: ${intakeData.functionalLimitations.join(', ') || 'None reported'}
- Goal of Visit: ${intakeData.goalOfVisit}

Provide a comprehensive pre-visit assessment including:
1. Chief complaint summary
2. Symptom severity assessment
3. Urgency level determination
4. Recommended preparation for the visit
5. Suggested preliminary tests or imaging
6. Estimated appointment duration
7. Special instructions for the patient
8. Risk factors identified
9. Important flags for the healthcare provider

Focus on orthopedic conditions and prioritize patient safety.

Return JSON format:
{
  "chiefComplaint": "concise summary of main issue",
  "symptomSeverity": "mild|moderate|severe|critical",
  "urgencyLevel": "routine|urgent|emergent",
  "recommendedPreparation": ["preparation items"],
  "suggestedTests": ["recommended tests or imaging"],
  "estimatedDuration": minutes_as_number,
  "specialInstructions": ["patient instructions"],
  "riskFactors": ["identified risk factors"],
  "flagsForProvider": ["important alerts for doctor"],
  "confidence": 0.0-1.0
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a medical screening AI focused on orthopedic conditions. Prioritize patient safety and provide evidence-based recommendations."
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
      
      return {
        chiefComplaint: result.chiefComplaint || intakeData.symptoms,
        symptomSeverity: result.symptomSeverity || 'moderate',
        urgencyLevel: result.urgencyLevel || 'routine',
        recommendedPreparation: result.recommendedPreparation || [],
        suggestedTests: result.suggestedTests || [],
        estimatedDuration: result.estimatedDuration || 30,
        specialInstructions: result.specialInstructions || [],
        riskFactors: result.riskFactors || [],
        flagsForProvider: result.flagsForProvider || [],
        confidence: Math.max(0, Math.min(1, result.confidence || 0.8))
      };
      
    } catch (error) {
      console.error("Pre-visit screening error:", error);
      return this.getDefaultAssessment(intakeData);
    }
  }

  async analyzeSymptoms(symptoms: string, patientAge?: number): Promise<SymptomAnalysis> {
    try {
      const prompt = `
Analyze these orthopedic symptoms and provide a detailed clinical analysis:

SYMPTOMS: ${symptoms}
PATIENT AGE: ${patientAge || 'Not specified'}

Provide detailed symptom analysis including:
1. Primary symptoms breakdown with severity assessment
2. Associated symptoms to inquire about
3. Red flag symptoms requiring immediate attention
4. Differential diagnostic considerations
5. Recommended follow-up questions for the provider

Focus on orthopedic and musculoskeletal conditions.

Return JSON format:
{
  "primarySymptoms": [
    {
      "symptom": "specific symptom",
      "severity": 1-10,
      "duration": "estimated duration",
      "triggers": ["potential triggers"],
      "relievingFactors": ["what helps"]
    }
  ],
  "associatedSymptoms": ["symptoms to ask about"],
  "redFlags": ["concerning symptoms requiring urgent attention"],
  "differentialConsiderations": ["possible diagnoses to consider"],
  "recommendedQuestions": ["specific questions for provider to ask"]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a clinical symptom analysis AI specializing in orthopedic conditions. Provide thorough, evidence-based analysis."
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
      
      return {
        primarySymptoms: result.primarySymptoms || [],
        associatedSymptoms: result.associatedSymptoms || [],
        redFlags: result.redFlags || [],
        differentialConsiderations: result.differentialConsiderations || [],
        recommendedQuestions: result.recommendedQuestions || []
      };
      
    } catch (error) {
      console.error("Symptom analysis error:", error);
      return {
        primarySymptoms: [],
        associatedSymptoms: [],
        redFlags: [],
        differentialConsiderations: [],
        recommendedQuestions: []
      };
    }
  }

  async generatePreVisitInstructions(assessment: PreVisitAssessment): Promise<string> {
    const instructions = `
# Pre-Visit Instructions

## Appointment Preparation
${assessment.recommendedPreparation.map(item => `• ${item}`).join('\n')}

## What to Bring
• List of current medications and dosages
• Previous imaging studies (X-rays, MRI, CT scans)
• Insurance card and photo ID
• List of questions for your doctor

## Before Your Visit
${assessment.specialInstructions.map(item => `• ${item}`).join('\n')}

## Estimated Visit Duration
Approximately ${assessment.estimatedDuration} minutes

## Important Notes
${assessment.flagsForProvider.length > 0 ? 
  assessment.flagsForProvider.map(flag => `⚠️ ${flag}`).join('\n') : 
  '• Please arrive 15 minutes early for check-in'}
`;

    return instructions;
  }

  private getDefaultAssessment(intakeData: PatientIntakeData): PreVisitAssessment {
    return {
      chiefComplaint: intakeData.symptoms,
      symptomSeverity: intakeData.painLevel >= 7 ? 'severe' : intakeData.painLevel >= 4 ? 'moderate' : 'mild',
      urgencyLevel: intakeData.painLevel >= 8 ? 'urgent' : 'routine',
      recommendedPreparation: [
        'Bring list of current medications',
        'Bring previous imaging studies if available',
        'Prepare list of questions for the doctor'
      ],
      suggestedTests: [],
      estimatedDuration: 30,
      specialInstructions: [
        'Arrive 15 minutes early for check-in',
        'Wear comfortable clothing for examination'
      ],
      riskFactors: [],
      flagsForProvider: [],
      confidence: 0.7
    };
  }

  async identifyUrgentCases(assessments: PreVisitAssessment[]): Promise<PreVisitAssessment[]> {
    return assessments
      .filter(assessment => 
        assessment.urgencyLevel === 'emergent' || 
        assessment.urgencyLevel === 'urgent' ||
        assessment.symptomSeverity === 'critical'
      )
      .sort((a, b) => {
        const urgencyOrder = { 'emergent': 3, 'urgent': 2, 'routine': 1 };
        return urgencyOrder[b.urgencyLevel] - urgencyOrder[a.urgencyLevel];
      });
  }

  async generateAppointmentSchedulingRecommendations(assessment: PreVisitAssessment): Promise<{
    appointmentType: string;
    duration: number;
    priority: 'high' | 'medium' | 'low';
    requiresSpecialist: boolean;
    prepTime: number;
  }> {
    return {
      appointmentType: assessment.urgencyLevel === 'emergent' ? 'Emergency Consultation' : 
                     assessment.urgencyLevel === 'urgent' ? 'Urgent Consultation' : 
                     'Standard Consultation',
      duration: assessment.estimatedDuration,
      priority: assessment.urgencyLevel === 'emergent' ? 'high' : 
                assessment.urgencyLevel === 'urgent' ? 'medium' : 'low',
      requiresSpecialist: assessment.riskFactors.length > 2 || assessment.symptomSeverity === 'critical',
      prepTime: Math.max(5, Math.floor(assessment.estimatedDuration * 0.2))
    };
  }
}

export const preVisitScreeningService = new PreVisitScreeningService();