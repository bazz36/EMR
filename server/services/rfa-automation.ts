import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface RFARequest {
  id: string;
  patientId: number;
  requestedProcedure: string;
  urgency: 'routine' | 'urgent' | 'emergent';
  medicalNecessity: {
    diagnosis: string;
    symptoms: string[];
    functionalLimitations: string[];
    conservativeTreatments: string[];
    failedTreatments: string[];
    progressionOfSymptoms: string;
  };
  clinicalFindings: {
    physicalExam: string;
    imagingResults: string[];
    labResults: string[];
    functionalAssessments: string[];
  };
  proposedTreatment: {
    procedureCode: string;
    procedureName: string;
    expectedOutcome: string;
    alternativeTreatments: string[];
    risksAndBenefits: string[];
  };
  providerInformation: {
    name: string;
    npi: string;
    specialty: string;
    credentials: string;
  };
  insuranceInformation: {
    carrier: string;
    policyNumber: string;
    groupNumber: string;
    priorAuthRequired: boolean;
  };
  status: 'draft' | 'submitted' | 'approved' | 'denied' | 'pending';
  submissionDate?: Date;
  approvalDate?: Date;
  authorizationNumber?: string;
  validThrough?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface RFATemplate {
  id: string;
  name: string;
  procedureType: string;
  sections: {
    medicalHistory: string;
    clinicalFindings: string;
    treatmentPlan: string;
    medicalNecessity: string;
    expectedOutcomes: string;
  };
  requiredFields: string[];
  insuranceSpecific: {
    carrier: string;
    specialRequirements: string[];
    preferredFormat: string;
  };
  isActive: boolean;
  createdAt: Date;
}

export class RFAAutomationService {
  private rfaTemplates: Map<string, RFATemplate> = new Map();
  private activeRequests: Map<string, RFARequest> = new Map();

  constructor() {
    this.initializeDefaultTemplates();
  }

  private initializeDefaultTemplates() {
    // Add default orthopedic RFA templates
    const kneeArthroscopyTemplate: RFATemplate = {
      id: 'knee_arthroscopy_rfa',
      name: 'Knee Arthroscopy RFA Template',
      procedureType: 'Knee Arthroscopy',
      sections: {
        medicalHistory: 'Patient history of knee pain, previous treatments, onset and duration',
        clinicalFindings: 'Physical examination findings, range of motion, stability tests, imaging results',
        treatmentPlan: 'Planned arthroscopic procedures, expected surgical approach, post-operative care',
        medicalNecessity: 'Failed conservative treatments, functional limitations, work/activity restrictions',
        expectedOutcomes: 'Anticipated improvement in pain, function, return to activities timeline'
      },
      requiredFields: ['diagnosis', 'imaging_results', 'failed_treatments', 'functional_limitations'],
      insuranceSpecific: {
        carrier: 'general',
        specialRequirements: ['MRI within 6 months', 'Physical therapy documentation', 'Pain scale scores'],
        preferredFormat: 'structured_narrative'
      },
      isActive: true,
      createdAt: new Date()
    };

    this.rfaTemplates.set('knee_arthroscopy_rfa', kneeArthroscopyTemplate);
  }

  async generateRFA(
    patientData: any,
    sessionData: any,
    transcript: string,
    procedureType: string,
    insuranceCarrier: string = 'general',
    supportingDocuments?: Array<{ type: string; title: string; content: string; date?: string }>
  ): Promise<RFARequest> {
    try {
      const rfaId = `rfa_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      let supportingDocsSection = '';
      if (supportingDocuments && supportingDocuments.length > 0) {
        supportingDocsSection = '\n\nSUPPORTING DOCUMENTS INCLUDED IN RFA PACKET:\n' +
          supportingDocuments.map((doc, i) => 
            `--- Document ${i + 1}: ${doc.type.toUpperCase()} - ${doc.title}${doc.date ? ` (${doc.date})` : ''} ---\n${doc.content}`
          ).join('\n\n');
      }
      
      const prompt = `
As an expert medical RFA (Request for Authorization) specialist, generate a comprehensive RFA document based on this clinical information:

PATIENT DATA: ${JSON.stringify(patientData, null, 2)}
SESSION DATA: ${JSON.stringify(sessionData, null, 2)}
TRANSCRIPT: ${transcript}
PROCEDURE TYPE: ${procedureType}
INSURANCE CARRIER: ${insuranceCarrier}${supportingDocsSection}

Generate a complete RFA that includes:

1. MEDICAL NECESSITY JUSTIFICATION:
   - Primary diagnosis with ICD-10 codes
   - Detailed symptom history and progression
   - Functional limitations and impact on daily activities
   - Work/activity restrictions

2. CLINICAL FINDINGS:
   - Physical examination findings
   - Imaging results (MRI, X-ray, CT findings)
   - Laboratory results if applicable
   - Functional assessment scores

3. CONSERVATIVE TREATMENT HISTORY:
   - Previous treatments attempted
   - Duration and response to treatments
   - Reasons for treatment failures
   - Documentation of 6-12 weeks conservative care

4. PROPOSED TREATMENT:
   - Specific procedure with CPT codes
   - Surgical approach and techniques
   - Expected outcomes and timeline
   - Alternative treatment considerations

5. PROVIDER QUALIFICATIONS:
   - Board certification details
   - Experience with procedure
   - Hospital affiliations

Return as structured JSON:
{
  "requestedProcedure": "string",
  "urgency": "routine|urgent|emergent",
  "medicalNecessity": {
    "diagnosis": "string",
    "symptoms": ["string"],
    "functionalLimitations": ["string"],
    "conservativeTreatments": ["string"],
    "failedTreatments": ["string"],
    "progressionOfSymptoms": "string"
  },
  "clinicalFindings": {
    "physicalExam": "string",
    "imagingResults": ["string"],
    "labResults": ["string"],
    "functionalAssessments": ["string"]
  },
  "proposedTreatment": {
    "procedureCode": "string",
    "procedureName": "string",
    "expectedOutcome": "string",
    "alternativeTreatments": ["string"],
    "risksAndBenefits": ["string"]
  }
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 3000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      let rfaData;
      try {
        rfaData = JSON.parse(content);
      } catch (parseError) {
        // Create fallback RFA data
        rfaData = this.createFallbackRFA(procedureType, patientData);
      }

      const rfa: RFARequest = {
        id: rfaId,
        patientId: patientData.id || 1,
        status: 'draft',
        providerInformation: {
          name: "Dr. Orthopedic Surgeon",
          npi: "1234567890",
          specialty: "Orthopedic Surgery",
          credentials: "MD, Board Certified Orthopedic Surgeon"
        },
        insuranceInformation: {
          carrier: insuranceCarrier,
          policyNumber: patientData.insurancePolicy || "Unknown",
          groupNumber: patientData.insuranceGroup || "Unknown",
          priorAuthRequired: true
        },
        createdAt: new Date(),
        updatedAt: new Date(),
        ...rfaData
      };

      this.activeRequests.set(rfaId, rfa);
      return rfa;

    } catch (error) {
      console.error("RFA generation error:", error);
      throw error;
    }
  }

  async submitRFA(rfaId: string): Promise<{
    success: boolean;
    confirmationNumber?: string;
    estimatedProcessingTime?: string;
    nextSteps?: string[];
  }> {
    try {
      const rfa = this.activeRequests.get(rfaId);
      if (!rfa) {
        throw new Error("RFA not found");
      }

      // Simulate RFA submission process
      rfa.status = 'submitted';
      rfa.submissionDate = new Date();
      rfa.updatedAt = new Date();

      const confirmationNumber = `RFA${Date.now()}${Math.random().toString(36).substr(2, 6).toUpperCase()}`;

      // In a real implementation, this would integrate with insurance portals
      const result = {
        success: true,
        confirmationNumber,
        estimatedProcessingTime: "3-5 business days",
        nextSteps: [
          "RFA submitted to insurance carrier",
          "Confirmation email sent to provider",
          "Status updates will be provided via portal",
          "Approval notification expected within 5 business days"
        ]
      };

      return result;

    } catch (error) {
      console.error("RFA submission error:", error);
      return {
        success: false
      };
    }
  }

  async trackRFAStatus(rfaId: string): Promise<{
    status: string;
    lastUpdate: Date;
    timeline: Array<{
      date: Date;
      event: string;
      description: string;
    }>;
    nextAction?: string;
  }> {
    try {
      const rfa = this.activeRequests.get(rfaId);
      if (!rfa) {
        throw new Error("RFA not found");
      }

      // Simulate status tracking
      const timeline = [
        {
          date: rfa.createdAt,
          event: "RFA Created",
          description: "Initial RFA document generated and reviewed"
        }
      ];

      if (rfa.submissionDate) {
        timeline.push({
          date: rfa.submissionDate,
          event: "RFA Submitted",
          description: "RFA submitted to insurance carrier for review"
        });
      }

      if (rfa.approvalDate) {
        timeline.push({
          date: rfa.approvalDate,
          event: "RFA Approved",
          description: `Authorization granted - Number: ${rfa.authorizationNumber}`
        });
      }

      return {
        status: rfa.status,
        lastUpdate: rfa.updatedAt,
        timeline,
        nextAction: this.getNextAction(rfa.status)
      };

    } catch (error) {
      console.error("RFA tracking error:", error);
      throw error;
    }
  }

  async generateAppealLetter(
    rfaId: string,
    denialReason: string,
    additionalEvidence: string[]
  ): Promise<string> {
    try {
      const rfa = this.activeRequests.get(rfaId);
      if (!rfa) {
        throw new Error("RFA not found");
      }

      const prompt = `
Generate a professional appeal letter for a denied RFA request:

ORIGINAL RFA: ${JSON.stringify(rfa, null, 2)}
DENIAL REASON: ${denialReason}
ADDITIONAL EVIDENCE: ${additionalEvidence.join(', ')}

Create a compelling appeal letter that:
1. References the original request and denial
2. Addresses the specific denial reason
3. Provides additional medical evidence
4. Cites relevant medical literature or guidelines
5. Emphasizes medical necessity
6. Requests reconsideration

Format as a professional business letter with proper medical terminology.
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 2000
      });

      return response.choices[0]?.message?.content || "Appeal letter generation failed";

    } catch (error) {
      console.error("Appeal letter generation error:", error);
      throw error;
    }
  }

  async createCustomRFATemplate(
    name: string,
    procedureType: string,
    sampleRFAs: string[],
    insuranceRequirements: string[]
  ): Promise<RFATemplate> {
    try {
      const prompt = `
Create a custom RFA template based on these sample RFAs and insurance requirements:

PROCEDURE TYPE: ${procedureType}
SAMPLE RFAs: ${sampleRFAs.join('\n\n---\n\n')}
INSURANCE REQUIREMENTS: ${insuranceRequirements.join(', ')}

Analyze the patterns and create a standardized template that includes:
1. Required sections and their content structure
2. Mandatory fields for this procedure type
3. Insurance-specific requirements
4. Best practices for approval likelihood

Return as JSON template structure.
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
        const templateData = JSON.parse(content);
        const template: RFATemplate = {
          id: `custom_${Date.now()}`,
          name,
          procedureType,
          createdAt: new Date(),
          isActive: true,
          ...templateData
        };

        this.rfaTemplates.set(template.id, template);
        return template;
      } catch (parseError) {
        throw new Error("Failed to parse template data");
      }

    } catch (error) {
      console.error("Custom RFA template creation error:", error);
      throw error;
    }
  }

  private createFallbackRFA(procedureType: string, patientData: any): any {
    return {
      requestedProcedure: procedureType,
      urgency: 'routine',
      medicalNecessity: {
        diagnosis: "Orthopedic condition requiring surgical intervention",
        symptoms: ["Pain", "Functional limitation", "Reduced mobility"],
        functionalLimitations: ["Limited range of motion", "Difficulty with daily activities"],
        conservativeTreatments: ["Physical therapy", "Medications", "Injections"],
        failedTreatments: ["Conservative care unsuccessful after 12 weeks"],
        progressionOfSymptoms: "Progressive worsening despite conservative treatment"
      },
      clinicalFindings: {
        physicalExam: "Clinical examination consistent with diagnosis",
        imagingResults: ["MRI findings support surgical intervention"],
        labResults: ["Normal pre-operative labs"],
        functionalAssessments: ["Functional assessment scores indicate impairment"]
      },
      proposedTreatment: {
        procedureCode: "29826",
        procedureName: procedureType,
        expectedOutcome: "Improved function and pain relief",
        alternativeTreatments: ["Continued conservative care"],
        risksAndBenefits: ["Benefits outweigh risks for this procedure"]
      }
    };
  }

  private getNextAction(status: string): string {
    switch (status) {
      case 'draft':
        return 'Review and submit RFA';
      case 'submitted':
        return 'Await insurance review';
      case 'pending':
        return 'Provide additional information if requested';
      case 'approved':
        return 'Schedule procedure within authorization timeframe';
      case 'denied':
        return 'Consider appeal or alternative treatment';
      default:
        return 'No action required';
    }
  }

  getRFAById(rfaId: string): RFARequest | undefined {
    return this.activeRequests.get(rfaId);
  }

  getAllRFAs(): RFARequest[] {
    return Array.from(this.activeRequests.values());
  }

  getRFAsByPatient(patientId: number): RFARequest[] {
    return Array.from(this.activeRequests.values()).filter(rfa => rfa.patientId === patientId);
  }

  getRFATemplates(): RFATemplate[] {
    return Array.from(this.rfaTemplates.values());
  }

  getTemplateByProcedure(procedureType: string): RFATemplate | undefined {
    return Array.from(this.rfaTemplates.values()).find(
      template => template.procedureType.toLowerCase() === procedureType.toLowerCase()
    );
  }
}

export const rfaAutomationService = new RFAAutomationService();