import OpenAI from "openai";
import { contextAwareEngine } from "./context-aware-engine";
import { orthoEnhancements } from "./ortho-specific-enhancements";
import { workflowSuperpowers } from "./workflow-superpowers";
import { storage } from "../firebase-storage";
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ""
});

// Load MTUS Guidelines
let mtusGuidelines: any = {};
try {
  const mtusPath = path.join(__dirname, '../data/mtus-guidelines.json');
  const mtusData = fs.readFileSync(mtusPath, 'utf8');
  mtusGuidelines = JSON.parse(mtusData);
  console.log('MTUS Guidelines loaded successfully');
} catch (error) {
  console.error('Failed to load MTUS Guidelines:', error);
  // Fallback to empty guidelines if file doesn't exist
  mtusGuidelines = {
    procedures: {},
    guidelines: {},
    utilization_parameters: {}
  };
}

export interface AdvancedScribeRequest {
  rawTranscript: string;
  patientId: string;
  sessionId: string;
  procedureType?: string;
  injuryMechanism?: string;
  symptoms?: string[];
  isWorkComp?: boolean;
  isAmbientMode?: boolean;
  visitType?: string;
}

export interface AdvancedScribeResponse {
  contextualTranscription: any;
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
  patientEducation: any;
  workflowRecommendations: string[];
  billingOptimization: any;
  crossVisitMemory: any;
  qualityAssurance: any;
  complianceChecks: any;
  physicalExamAnalysis?: any[];
  standardizedExamDocumentation?: string;
}

export class AdvancedAIScribe {
  async processAdvancedTranscription(request: AdvancedScribeRequest, userId?: string): Promise<AdvancedScribeResponse> {
    try {
      console.log('Processing advanced AI scribe request:', request.sessionId);

      // Step 1: Context-Aware Transcription Engine
      const contextualTranscription = await contextAwareEngine.processContextualTranscription(request.rawTranscript);
      
      // Ensure we have the raw transcript available for SOAP generation
      contextualTranscription.rawTranscript = request.rawTranscript;
      contextualTranscription.content = request.rawTranscript;

      // Step 2: Cross-Visit Memory Integration
      const crossVisitMemory = await workflowSuperpowers.getCrossVisitMemory(request.patientId);

      // Step 2.5: Fetch Clinic Settings for personalized SOAP notes
      let clinicSettings = null;
      if (userId) {
        try {
          clinicSettings = await storage.getClinicSettings(userId);
          console.log('Clinic settings fetched for SOAP note personalization:', clinicSettings ? 'Found' : 'Not found');
        } catch (error) {
          console.warn('Failed to fetch clinic settings for SOAP note:', error);
        }
      }

      // Step 3: Generate Advanced SOAP Note with clinic settings, personalized writing style, and cross-visit memory
      const soapResult = await contextAwareEngine.generateOrthopedicStructuredNote(contextualTranscription, clinicSettings, userId, undefined, request.visitType, crossVisitMemory);
      console.log('SOAP generation result - Length:', soapResult.soapNote?.length || 0, 'characters');

      // Step 4: Ortho-Specific Enhancements
      let procedureDocumentation = null;
      if (request.procedureType) {
        procedureDocumentation = await orthoEnhancements.generateProcedureDocumentation(
          request.procedureType,
          { sessionId: request.sessionId }
        );
      }

      // Step 5: Injury Mechanism Analysis
      let injuryAnalysis = null;
      if (request.injuryMechanism && request.symptoms) {
        injuryAnalysis = await orthoEnhancements.interpretInjuryMechanism(
          request.injuryMechanism,
          request.symptoms
        );
      }

      // Step 6: Work Comp Documentation
      let workCompData = null;
      if (request.isWorkComp) {
        workCompData = await orthoEnhancements.generateWorkCompDocumentation({
          sessionId: request.sessionId,
          patientId: request.patientId,
          injuryMechanism: request.injuryMechanism
        });
      }

      // Step 7: Patient Education Generation
      const primaryDiagnosis = this.extractPrimaryDiagnosis(soapResult.soapNote);
      const patientEducation = await workflowSuperpowers.generatePatientEducationNote(primaryDiagnosis);

      // Step 8: Billing Optimization
      const billingOptimization = await this.generateBillingOptimization(
        soapResult.soapNote,
        contextualTranscription.detectedProcedures
      );

      // Step 9: Quality Assurance
      const qualityAssurance = await this.performQualityAssurance(soapResult.soapNote);

      // Step 10: Compliance Checks
      const complianceChecks = await this.performComplianceChecks(soapResult.soapNote, request);

      // Step 11: Workflow Recommendations
      const workflowRecommendations = await this.generateWorkflowRecommendations(
        contextualTranscription,
        crossVisitMemory,
        injuryAnalysis
      );

      const finalResult = {
        contextualTranscription,
        soapNote: soapResult.soapNote || "No SOAP note generated",
        clinicalAnalysis: soapResult.clinicalAnalysis || "Clinical analysis not available",
        pertinentNegatives: soapResult.pertinentNegatives || [],
        icdCodes: soapResult.icdCodes || [],
        cptCodes: soapResult.cptCodes || [],
        redFlags: soapResult.redFlags || [],
        aiSuggestions: soapResult.aiSuggestions || [],
        qualityMetrics: soapResult.qualityMetrics || {
          completeness: "Assessment not available",
          clinicalAccuracy: "Assessment not available", 
          recommendations: []
        },
        patientEducation,
        workflowRecommendations,
        billingOptimization,
        crossVisitMemory,
        qualityAssurance,
        complianceChecks,
        physicalExamAnalysis: soapResult.physicalExamAnalysis || [],
        standardizedExamDocumentation: soapResult.standardizedExamDocumentation || ""
      };
      
      console.log('Final advanced scribe result - SOAP Note:', finalResult.soapNote ? 'FOUND' : 'MISSING');
      console.log('SOAP Note content length:', finalResult.soapNote?.length || 0);
      
      return finalResult;

    } catch (error) {
      console.error('Advanced AI scribe processing error:', error);
      
      // Fallback: Generate a basic SOAP note from raw transcript
      try {
        const fallbackSoapNote = await this.generateFallbackSoapNote(request.rawTranscript);
        
        return {
          contextualTranscription: {
            segments: [],
            structuredSections: {},
            medicalTermsExpanded: [],
            detectedProcedures: [],
            overallConfidence: 0.7
          },
          soapNote: fallbackSoapNote,
          clinicalAnalysis: "Fallback clinical analysis - manual review recommended",
          pertinentNegatives: ["Fallback mode - pertinent negatives require manual assessment"],
          icdCodes: [],
          cptCodes: [],
          redFlags: [],
          aiSuggestions: ["Manual assessment required due to processing fallback"],
          qualityMetrics: {
            completeness: "Fallback mode - manual assessment required",
            clinicalAccuracy: "Fallback mode - manual verification needed",
            recommendations: ["Manual review of all clinical content recommended"]
          },
          patientEducation: {
            condition: "General orthopedic condition",
            explanation: "Please discuss your condition with your healthcare provider.",
            treatmentOptions: [],
            expectations: "Treatment timeline varies by individual.",
            warningSigns: ["Increased pain", "Signs of infection", "Loss of function"],
            followUpInstructions: "Follow up as scheduled with your provider."
          },
          workflowRecommendations: ["Manual workflow assessment recommended"],
          billingOptimization: {
            recommendedLevel: "Standard evaluation",
            icdCodes: [],
            cptCodes: [],
            documentation: "Manual billing review recommended"
          },
          crossVisitMemory: {
            patientId: request.patientId,
            priorImaging: [],
            pastNotes: [],
            ongoingTreatments: [],
            chronicConditions: [],
            medicationHistory: []
          },
          qualityAssurance: {
            qualityScore: 0.8,
            recommendations: ["Manual quality review recommended"],
            concerns: []
          },
          complianceChecks: {
            complianceScore: 0.8,
            issues: [],
            recommendations: ["Manual compliance review recommended"]
          }
        };
      } catch (fallbackError) {
        console.error('Fallback SOAP generation also failed:', fallbackError);
        throw new Error('Failed to process advanced transcription - all methods failed');
      }
    }
  }

  async processAmbientListening(conversationTranscript: string, patientId: string): Promise<{
    extractedSOAP: string;
    conversationAnalysis: any;
    patientEngagement: any;
    clinicalInsights: string[];
  }> {
    try {
      // Analyze natural conversation
      const ambientAnalysis = await workflowSuperpowers.generateAmbientListeningAnalysis(conversationTranscript);
      
      // Extract clinical insights
      const clinicalInsights = await this.extractClinicalInsights(conversationTranscript);

      // Analyze patient engagement
      const patientEngagement = await this.analyzePatientEngagement(conversationTranscript);

      return {
        extractedSOAP: ambientAnalysis.extractedSOAP,
        conversationAnalysis: ambientAnalysis,
        patientEngagement,
        clinicalInsights
      };

    } catch (error) {
      console.error('Ambient listening processing error:', error);
      throw new Error('Failed to process ambient listening');
    }
  }

  async answerScribeQuestion(question: string, patientId: string, sessionId: string): Promise<{
    answer: string;
    confidence: number;
    sources: string[];
  }> {
    try {
      // Get patient's cross-visit memory
      const memory = await workflowSuperpowers.getCrossVisitMemory(patientId);
      
      // Get current session data
      const session = await storage.getSession(sessionId);

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an AI-powered medical scribe with access to patient's medical history and current session data.

Answer questions about:
- Previous imaging results
- Past visit findings
- Treatment responses
- Medication history
- Diagnostic results
- Clinical trends

Use only information from the patient's actual medical record. If information is not available, clearly state so. Respond in JSON format.

Patient context: ${JSON.stringify(memory)}
Current session: ${JSON.stringify(session)}`
          },
          {
            role: "user",
            content: question
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Scribe Q&A error:', error);
      return {
        answer: "I don't have access to that information in the current medical record.",
        confidence: 0,
        sources: []
      };
    }
  }

  private extractPrimaryDiagnosis(soapNote: string): string {
    if (!soapNote || typeof soapNote !== 'string') {
      return "General orthopedic condition";
    }
    
    const assessmentMatch = soapNote.match(/Assessment:\s*(.*?)(?=\n|Plan:|$)/i);
    if (assessmentMatch) {
      const assessment = assessmentMatch[1].trim();
      // Extract first diagnosis
      const firstDiagnosis = assessment.split(/[,\n]/)[0].trim();
      return firstDiagnosis.replace(/\(.*?\)/g, '').trim(); // Remove ICD codes
    }
    return "General orthopedic condition";
  }

  private async generateBillingOptimization(soapNote: string, detectedProcedures: any[]): Promise<any> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a medical billing optimization AI expert in orthopedic procedures.

Analyze the SOAP note and detected procedures to provide:
1. Appropriate ICD-10 codes with specificity
2. CPT codes for procedures and evaluations
3. Billing level recommendations (99213-99215)
4. Documentation requirements for higher billing levels
5. Potential revenue optimization opportunities
6. Compliance considerations

Focus on accurate, defensible billing that reflects the documented care. Respond in JSON format.`
          },
          {
            role: "user",
            content: `SOAP Note: ${soapNote}
Detected Procedures: ${JSON.stringify(detectedProcedures)}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Billing optimization error:', error);
      return {
        recommendedLevel: "Standard evaluation",
        icdCodes: [],
        cptCodes: [],
        documentation: "Manual billing review recommended"
      };
    }
  }

  private async performQualityAssurance(soapNote: string): Promise<any> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a medical quality assurance AI that reviews SOAP notes for:

1. Clinical accuracy and completeness
2. Medical necessity documentation
3. Logical consistency between sections
4. Missing critical elements
5. Potential safety concerns
6. Documentation quality metrics

Provide detailed quality assessment with specific recommendations for improvement in JSON format.`
          },
          {
            role: "user",
            content: `Review this SOAP note for quality assurance: ${soapNote}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Quality assurance error:', error);
      return {
        qualityScore: 0.8,
        recommendations: ["Manual quality review recommended"],
        concerns: []
      };
    }
  }

  private async performComplianceChecks(soapNote: string, request: AdvancedScribeRequest): Promise<any> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a healthcare compliance AI that ensures documentation meets:

1. HIPAA requirements
2. Medical necessity standards
3. Coding compliance (ICD-10/CPT)
4. Documentation requirements for billing
5. Specialty-specific guidelines
6. Risk management considerations

Identify compliance issues and provide corrective recommendations in JSON format.`
          },
          {
            role: "user",
            content: `Check compliance for this documentation:
SOAP Note: ${soapNote}
Request Details: ${JSON.stringify(request)}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Compliance checks error:', error);
      return {
        complianceScore: 0.8,
        issues: [],
        recommendations: ["Manual compliance review recommended"]
      };
    }
  }

  private async generateWorkflowRecommendations(
    contextualData: any,
    memory: any,
    injuryAnalysis: any
  ): Promise<string[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a clinical workflow optimization AI that provides actionable recommendations for:

1. Next clinical steps
2. Follow-up scheduling
3. Additional testing needs
4. Referral recommendations
5. Patient education priorities
6. Risk mitigation strategies

Base recommendations on current findings, patient history, and clinical best practices. Return as JSON array.`
          },
          {
            role: "user",
            content: `Generate workflow recommendations in JSON format based on:
Contextual Data: ${JSON.stringify(contextualData)}
Patient Memory: ${JSON.stringify(memory)}
Injury Analysis: ${JSON.stringify(injuryAnalysis)}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const result = JSON.parse(response.choices[0].message.content || '{"recommendations": ["Continue standard care protocol"]}');
      return result.recommendations || ["Continue standard care protocol"];

    } catch (error) {
      console.error('Workflow recommendations error:', error);
      return ["Manual workflow assessment recommended"];
    }
  }

  private async extractClinicalInsights(transcript: string): Promise<string[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "Extract key clinical insights, patterns, and observations from the medical conversation that could inform diagnosis, treatment, or patient care decisions."
          },
          {
            role: "user",
            content: transcript
          }
        ],
        temperature: 0.3
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      return result.insights || [];

    } catch (error) {
      console.error('Clinical insights error:', error);
      return ["Manual clinical review recommended"];
    }
  }

  private async generateFallbackSoapNote(rawTranscript: string): Promise<string> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an expert medical scribe. Generate a proper SOAP note from the provided transcript in JSON format.

Structure the note with:
- Subjective: Patient's chief complaint and history
- Objective: Physical examination findings 
- Assessment: Clinical impression and diagnosis
- Plan: Treatment plan and recommendations

Return the response as JSON with a 'soapNote' field containing the formatted SOAP note.`
          },
          {
            role: "user",
            content: `Generate a SOAP note from this medical transcript: ${rawTranscript}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      return result.soapNote || this.generateBasicSoapNote(rawTranscript);

    } catch (error) {
      console.error('Fallback SOAP generation error:', error);
      return this.generateBasicSoapNote(rawTranscript);
    }
  }

  private generateBasicSoapNote(rawTranscript: string): string {
    return `SUBJECTIVE:
${rawTranscript.substring(0, 200)}...

OBJECTIVE:
Physical examination findings to be documented.

ASSESSMENT:
Clinical impression based on available information.

PLAN:
Treatment plan to be determined based on clinical assessment.

Note: This is a basic SOAP note generated from limited transcript data. Please review and complete as needed.`;
  }

  private async analyzePatientEngagement(transcript: string): Promise<any> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `Analyze patient engagement in the medical conversation including:
1. Patient participation level
2. Understanding of explanations
3. Emotional state indicators
4. Compliance likelihood
5. Educational needs
6. Communication barriers`
          },
          {
            role: "user",
            content: transcript
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3
      });

      return JSON.parse(response.choices[0].message.content || '{}');

    } catch (error) {
      console.error('Patient engagement analysis error:', error);
      return {
        engagementLevel: "Moderate",
        recommendations: ["Standard patient education approach"]
      };
    }
  }
}

export const advancedAIScribe = new AdvancedAIScribe();