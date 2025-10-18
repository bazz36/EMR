import { type Patient, type TranscriptionSession } from "@shared/schema";

// Import from transcription service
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

export interface HL7FHIR_Encounter {
  resourceType: "Encounter";
  id: string;
  status: "planned" | "arrived" | "triaged" | "in-progress" | "onleave" | "finished" | "cancelled";
  class: {
    system: "http://terminology.hl7.org/CodeSystem/v3-ActCode";
    code: "AMB" | "EMER" | "FLD" | "HH" | "IMP" | "ACUTE" | "NONAC";
    display: string;
  };
  subject: {
    reference: string;
    display: string;
  };
  period: {
    start: string;
    end?: string;
  };
  reasonCode?: Array<{
    coding: Array<{
      system: string;
      code: string;
      display: string;
    }>;
    text: string;
  }>;
  diagnosis?: Array<{
    condition: {
      reference: string;
      display: string;
    };
    rank: number;
  }>;
  serviceProvider?: {
    reference: string;
    display: string;
  };
}

export interface HL7FHIR_DocumentReference {
  resourceType: "DocumentReference";
  id: string;
  status: "current" | "superseded" | "entered-in-error";
  type: {
    coding: Array<{
      system: "http://loinc.org";
      code: string;
      display: string;
    }>;
  };
  subject: {
    reference: string;
    display: string;
  };
  date: string;
  author: Array<{
    reference: string;
    display: string;
  }>;
  description: string;
  content: Array<{
    attachment: {
      contentType: "text/plain" | "application/pdf" | "text/html";
      data: string;
      title: string;
    };
    format: {
      system: "http://ihe.net/fhir/ValueSet/IHE.FormatCode.codesystem";
      code: string;
      display: string;
    };
  }>;
}

export interface ClinicalDataExport {
  encounters: HL7FHIR_Encounter[];
  documentReferences: HL7FHIR_DocumentReference[];
  observations: any[];
  conditions: any[];
  procedures: any[];
  medications: any[];
  bundle: {
    resourceType: "Bundle";
    id: string;
    timestamp: string;
    total: number;
    type: "document" | "collection";
    entry: Array<{
      resource: any;
      fullUrl: string;
    }>;
  };
}

export interface EHRExportOptions {
  format: 'HL7_FHIR' | 'CDA' | 'CSV' | 'JSON' | 'XML';
  includeAudio?: boolean;
  includeDiagnostics?: boolean;
  includeImages?: boolean;
  anonymize?: boolean;
  dateRange?: {
    start: string;
    end: string;
  };
}

export class EHRIntegrationService {
  private readonly ORGANIZATION_ID = "orthomate-ai-pro";
  private readonly SYSTEM_URL = "https://orthomate.ai";

  async exportToEHR(
    patient: Patient,
    session: TranscriptionSession,
    medicalNote: StructuredMedicalNote,
    options: EHRExportOptions = { format: 'HL7_FHIR' }
  ): Promise<ClinicalDataExport> {
    try {
      const encounter = await this.createEncounter(patient, session, medicalNote);
      const documentRef = await this.createDocumentReference(patient, session, medicalNote);
      
      const observations = await this.createObservations(medicalNote);
      const conditions = await this.createConditions(medicalNote);
      const procedures = await this.createProcedures(medicalNote);
      
      const bundle = this.createBundle([
        encounter,
        documentRef,
        ...observations,
        ...conditions,
        ...procedures
      ]);

      return {
        encounters: [encounter],
        documentReferences: [documentRef],
        observations,
        conditions,
        procedures,
        medications: [],
        bundle
      };
    } catch (error) {
      console.error("EHR export error:", error);
      throw new Error("Failed to export clinical data to EHR format");
    }
  }

  private async createEncounter(
    patient: Patient,
    session: TranscriptionSession,
    medicalNote: StructuredMedicalNote
  ): Promise<HL7FHIR_Encounter> {
    return {
      resourceType: "Encounter",
      id: `encounter-${session.id}`,
      status: session.status === "completed" ? "finished" : "in-progress",
      class: {
        system: "http://terminology.hl7.org/CodeSystem/v3-ActCode",
        code: "AMB",
        display: "Ambulatory"
      },
      subject: {
        reference: `Patient/${patient.id}`,
        display: patient.name
      },
      period: {
        start: new Date(session.createdAt).toISOString(),
        end: session.status === "completed" ? new Date().toISOString() : undefined
      },
      reasonCode: medicalNote.sections.chiefComplaint ? [{
        coding: [{
          system: "http://snomed.info/sct",
          code: "404684003",
          display: "Clinical finding"
        }],
        text: medicalNote.sections.chiefComplaint
      }] : undefined,
      serviceProvider: {
        reference: `Organization/${this.ORGANIZATION_ID}`,
        display: "OrthoPal AI Pro"
      }
    };
  }

  private async createDocumentReference(
    patient: Patient,
    session: TranscriptionSession,
    medicalNote: StructuredMedicalNote
  ): Promise<HL7FHIR_DocumentReference> {
    return {
      resourceType: "DocumentReference",
      id: `document-${session.id}`,
      status: "current",
      type: {
        coding: [{
          system: "http://loinc.org",
          code: "11506-3",
          display: "Progress note"
        }]
      },
      subject: {
        reference: `Patient/${patient.id}`,
        display: patient.name
      },
      date: new Date(session.createdAt).toISOString(),
      author: [{
        reference: `Practitioner/system`,
        display: "OrthoPal AI Pro"
      }],
      description: `AI-generated medical note for ${session.procedure}`,
      content: [{
        attachment: {
          contentType: "text/plain",
          data: Buffer.from(medicalNote.structuredNote).toString('base64'),
          title: `Medical Note - ${session.procedure}`
        },
        format: {
          system: "http://ihe.net/fhir/ValueSet/IHE.FormatCode.codesystem",
          code: "urn:ihe:iti:xds:2017:mimeTypeSufficient",
          display: "mimeType Sufficient"
        }
      }]
    };
  }

  private async createObservations(medicalNote: StructuredMedicalNote): Promise<any[]> {
    const observations: any[] = [];
    
    // Extract vital signs or measurements from the note
    const vitalSigns = this.extractVitalSigns(medicalNote.structuredNote);
    
    for (const vital of vitalSigns) {
      observations.push({
        resourceType: "Observation",
        id: `obs-${Date.now()}-${vital.type}`,
        status: "final",
        category: [{
          coding: [{
            system: "http://terminology.hl7.org/CodeSystem/observation-category",
            code: "vital-signs",
            display: "Vital Signs"
          }]
        }],
        code: {
          coding: [{
            system: "http://loinc.org",
            code: vital.loincCode,
            display: vital.display
          }]
        },
        valueQuantity: {
          value: vital.value,
          unit: vital.unit,
          system: "http://unitsofmeasure.org"
        },
        effectiveDateTime: new Date().toISOString()
      });
    }
    
    return observations;
  }

  private async createConditions(medicalNote: StructuredMedicalNote): Promise<any[]> {
    const conditions: any[] = [];
    
    // Extract conditions from assessment section
    if (medicalNote.sections.assessment) {
      const extractedConditions = this.extractConditions(medicalNote.sections.assessment);
      
      for (const condition of extractedConditions) {
        conditions.push({
          resourceType: "Condition",
          id: `condition-${Date.now()}-${condition.code}`,
          clinicalStatus: {
            coding: [{
              system: "http://terminology.hl7.org/CodeSystem/condition-clinical",
              code: "active",
              display: "Active"
            }]
          },
          verificationStatus: {
            coding: [{
              system: "http://terminology.hl7.org/CodeSystem/condition-ver-status",
              code: "provisional",
              display: "Provisional"
            }]
          },
          category: [{
            coding: [{
              system: "http://terminology.hl7.org/CodeSystem/condition-category",
              code: "problem-list-item",
              display: "Problem List Item"
            }]
          }],
          code: {
            coding: [{
              system: "http://snomed.info/sct",
              code: condition.code,
              display: condition.display
            }],
            text: condition.text
          },
          recordedDate: new Date().toISOString()
        });
      }
    }
    
    return conditions;
  }

  private async createProcedures(medicalNote: StructuredMedicalNote): Promise<any[]> {
    const procedures: any[] = [];
    
    if (medicalNote.detectedProcedures) {
      for (const procedure of medicalNote.detectedProcedures) {
        procedures.push({
          resourceType: "Procedure",
          id: `procedure-${Date.now()}-${procedure.cptCode}`,
          status: "completed",
          category: {
            coding: [{
              system: "http://snomed.info/sct",
              code: "387713003",
              display: "Surgical procedure"
            }]
          },
          code: {
            coding: [{
              system: "http://www.ama-assn.org/go/cpt",
              code: procedure.cptCode,
              display: procedure.procedure
            }],
            text: procedure.procedure
          },
          performedDateTime: new Date().toISOString(),
          reasonCode: [{
            text: procedure.justification
          }]
        });
      }
    }
    
    return procedures;
  }

  private createBundle(resources: any[]): any {
    return {
      resourceType: "Bundle",
      id: `bundle-${Date.now()}`,
      timestamp: new Date().toISOString(),
      total: resources.length,
      type: "document",
      entry: resources.map((resource, index) => ({
        resource,
        fullUrl: `${this.SYSTEM_URL}/fhir/${resource.resourceType}/${resource.id}`
      }))
    };
  }

  private extractVitalSigns(note: string): Array<{
    type: string;
    value: number;
    unit: string;
    loincCode: string;
    display: string;
  }> {
    const vitals = [];
    
    // Blood pressure
    const bpMatch = note.match(/(?:BP|blood pressure)[:\s]*(\d+)\/(\d+)/i);
    if (bpMatch) {
      vitals.push({
        type: "blood-pressure",
        value: parseInt(bpMatch[1]),
        unit: "mmHg",
        loincCode: "8480-6",
        display: "Systolic blood pressure"
      });
    }
    
    // Heart rate
    const hrMatch = note.match(/(?:HR|heart rate)[:\s]*(\d+)/i);
    if (hrMatch) {
      vitals.push({
        type: "heart-rate",
        value: parseInt(hrMatch[1]),
        unit: "bpm",
        loincCode: "8867-4",
        display: "Heart rate"
      });
    }
    
    // Temperature
    const tempMatch = note.match(/(?:temp|temperature)[:\s]*(\d+\.?\d*)/i);
    if (tempMatch) {
      vitals.push({
        type: "temperature",
        value: parseFloat(tempMatch[1]),
        unit: "°F",
        loincCode: "8310-5",
        display: "Body temperature"
      });
    }
    
    return vitals;
  }

  private extractConditions(assessment: string): Array<{
    code: string;
    display: string;
    text: string;
  }> {
    const conditions = [];
    
    // Common orthopedic conditions
    const conditionMappings = {
      "arthritis": { code: "3723001", display: "Arthritis" },
      "fracture": { code: "125605004", display: "Fracture of bone" },
      "sprain": { code: "44465007", display: "Sprain" },
      "strain": { code: "48333001", display: "Strain" },
      "tendinitis": { code: "34840004", display: "Tendinitis" },
      "bursitis": { code: "84017003", display: "Bursitis" },
      "meniscus": { code: "239720000", display: "Meniscal disorder" }
    };
    
    for (const [term, mapping] of Object.entries(conditionMappings)) {
      if (assessment.toLowerCase().includes(term)) {
        conditions.push({
          code: mapping.code,
          display: mapping.display,
          text: assessment.substring(assessment.toLowerCase().indexOf(term), assessment.toLowerCase().indexOf(term) + 100)
        });
      }
    }
    
    return conditions;
  }

  async generateCCDA(clinicalData: ClinicalDataExport): Promise<string> {
    // Generate C-CDA (Clinical Document Architecture) XML
    const ccdaTemplate = `<?xml version="1.0" encoding="UTF-8"?>
<ClinicalDocument xmlns="urn:hl7-org:v3" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <realmCode code="US"/>
  <typeId root="2.16.840.1.113883.1.3" extension="POCD_HD000040"/>
  <templateId root="2.16.840.1.113883.10.20.22.1.1" extension="2015-08-01"/>
  <id root="1.3.6.1.4.1.22812.3.99930.3.1" extension="${clinicalData.bundle.id}"/>
  <code code="34133-9" displayName="Summarization of Episode Note" codeSystem="2.16.840.1.113883.6.1" codeSystemName="LOINC"/>
  <title>OrthoPal AI Pro Clinical Summary</title>
  <effectiveTime value="${new Date().toISOString().replace(/[-T:]/g, '').slice(0, 14)}"/>
  <confidentialityCode code="N" displayName="Normal" codeSystem="2.16.840.1.113883.5.25" codeSystemName="Confidentiality"/>
  <languageCode code="en-US"/>
  <!-- Document content would be inserted here -->
</ClinicalDocument>`;
    
    return ccdaTemplate;
  }
}

export const ehrIntegrationService = new EHRIntegrationService();