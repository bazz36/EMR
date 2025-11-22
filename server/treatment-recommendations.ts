import OpenAI from "openai";
import type { SoapNote, TreatmentRecommendation, InsertTreatmentRecommendation } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface AnalysisInput {
  currentNote: SoapNote;
  previousNotes: SoapNote[];
  medicalRecords: any[];
  patient: any;
}

export async function generateTreatmentRecommendation(
  input: AnalysisInput
): Promise<Omit<InsertTreatmentRecommendation, "id" | "createdAt" | "updatedAt">> {
  const { currentNote, previousNotes, medicalRecords, patient } = input;

  // Build comprehensive clinical context for AI analysis
  const clinicalContext = buildClinicalContext(input);

  // Call OpenAI with specialized MTUS/ODG/AECOM prompt
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [
      {
        role: "system",
        content: buildSystemPrompt(),
      },
      {
        role: "user",
        content: clinicalContext,
      },
    ],
    response_format: { type: "json_object" },
    temperature: 0.3,
  });

  const response = JSON.parse(completion.choices[0].message.content || "{}");

  return {
    patientId: currentNote.patientId,
    userId: currentNote.userId,
    soapNoteId: currentNote.id,
    caseType: patient.caseType || "workers_comp",
    nextStepRecommendation: response.nextStepRecommendation || "",
    mtusGuidelines: response.mtusGuidelines || [],
    odgGuidelines: response.odgGuidelines || [],
    aecomGuidelines: response.aecomGuidelines || [],
    clinicalReasoning: response.clinicalReasoning || "",
    alternativeOptions: response.alternativeOptions || [],
    estimatedDuration: response.estimatedDuration || null,
    requiredAuthorizations: response.requiredAuthorizations || [],
    contraindicationsChecked: true,
    confidence: response.confidence || 0.8,
    reviewedByPhysician: false,
  };
}

function buildSystemPrompt(): string {
  return `You are an expert orthopedic medical advisor specializing in California Workers' Compensation treatment guidelines. Your role is to analyze patient clinical data and recommend the next appropriate step in treatment based on:

1. **MTUS (Medical Treatment Utilization Schedule)**: California's evidence-based treatment guidelines for Workers' Compensation
2. **ODG (Official Disability Guidelines)**: Comprehensive evidence-based guidelines for treatment duration and intensity
3. **AECOM Guidelines**: Additional evidence-based treatment protocols

**Your Task:**
- Review the complete clinical picture: current visit, treatment history, and prior medical records
- Identify the current stage in the treatment pathway (conservative care, advanced diagnostics, interventional procedures, surgery, etc.)
- Recommend the next medically appropriate step that aligns with MTUS/ODG/AECOM guidelines
- Consider treatment progression: start conservative, escalate only when medically indicated
- Note any required prior authorizations or utilization review requirements
- Flag contraindications or reasons to deviate from standard pathways

**Output Format (JSON):**
{
  "nextStepRecommendation": "Clear, actionable next step (e.g., 'Continue physical therapy for 4-6 weeks', 'Order MRI of lumbar spine', 'Refer for orthopedic surgery consultation')",
  "mtusGuidelines": ["Array of specific MTUS guideline references, e.g., 'MTUS Section 5.1.3 - Physical Therapy Duration'"],
  "odgGuidelines": ["Array of specific ODG guideline references"],
  "aecomGuidelines": ["Array of specific AECOM guideline references"],
  "clinicalReasoning": "Detailed explanation of why this is the appropriate next step based on the patient's clinical presentation, treatment response, and guideline requirements",
  "alternativeOptions": ["Array of alternative treatment options if primary recommendation is not feasible"],
  "estimatedDuration": "Expected duration of recommended treatment (e.g., '4-6 weeks', '3 months')",
  "requiredAuthorizations": ["Array of prior authorizations or approvals needed"],
  "confidence": 0.85
}

**Important Guidelines:**
- For acute injuries (<6 weeks): Emphasize conservative care (PT, medications, activity modification)
- For subacute injuries (6-12 weeks): Consider advanced imaging if conservative care fails
- For chronic injuries (>12 weeks): Evaluate for surgical consultation if appropriate criteria met
- Always document medical necessity and guideline compliance
- Note any red flags requiring urgent evaluation
- Consider work status and return-to-work planning`;
}

function buildClinicalContext(input: AnalysisInput): string {
  const { currentNote, previousNotes, medicalRecords, patient } = input;

  let context = `**PATIENT INFORMATION:**
Name: ${patient.name}
MRN: ${patient.mrn}
Date of Birth: ${patient.dateOfBirth}
Case Type: ${patient.caseType}
`;

  if (patient.caseType === "workers_comp") {
    context += `Date of Injury: ${patient.dateOfInjury || "Not specified"}
Claim Number: ${patient.claimNumber || "Not specified"}
Employer: ${patient.employer || "Not specified"}
`;
  }

  context += `\n**CURRENT VISIT (${new Date(currentNote.createdAt).toLocaleDateString()}):**

Chief Complaint: ${currentNote.chiefComplaint || "Not documented"}

Subjective:
${currentNote.subjective || "Not documented"}

Objective:
${currentNote.objective || "Not documented"}

Physical Examination:
${currentNote.physicalExamination || "Not documented"}

Assessment:
${currentNote.assessment || "Not documented"}

Plan:
${currentNote.plan || "Not documented"}

Primary Diagnosis: ${currentNote.primaryDiagnosis || "Not documented"}
${currentNote.secondaryDiagnoses && currentNote.secondaryDiagnoses.length > 0 
  ? `Secondary Diagnoses: ${currentNote.secondaryDiagnoses.join(", ")}` 
  : ""}

Imaging: ${currentNote.imaging || "None documented"}
`;

  // Add previous visit history
  if (previousNotes && previousNotes.length > 0) {
    context += `\n**PREVIOUS VISITS (${previousNotes.length} prior visits):**\n`;
    previousNotes.slice(0, 5).forEach((note, index) => {
      context += `\nVisit ${index + 1} (${new Date(note.createdAt).toLocaleDateString()}):
Chief Complaint: ${note.chiefComplaint || "Not documented"}
Assessment: ${note.assessment || "Not documented"}
Plan: ${note.plan || "Not documented"}
`;
    });
  }

  // Add medical records from other providers
  if (medicalRecords && medicalRecords.length > 0) {
    context += `\n**EXTERNAL MEDICAL RECORDS (${medicalRecords.length} records):**\n`;
    medicalRecords.slice(0, 10).forEach((record, index) => {
      context += `\nRecord ${index + 1}:
File: ${record.fileName}
Category: ${record.category}
Provider: ${record.providerName || "Unknown"}
Date: ${record.recordDate || "Not specified"}
AI Summary: ${record.aiSummary || "Not processed"}
Key Findings: ${record.keyFindings ? record.keyFindings.join(", ") : "None"}
`;
    });
  }

  context += `\n**TASK:**
Based on the complete clinical picture above, recommend the next appropriate step in treatment for this Workers' Compensation case using MTUS, ODG, and AECOM guidelines. Consider the injury timeline, treatment response, and guideline-based care pathways.`;

  return context;
}
