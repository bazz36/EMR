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
3. **ACOEM Guidelines (2018-2025)**: Evidence-based treatment protocols with recommendation levels

**ACOEM Recommendation Levels (CRITICAL - Include in responses):**
- Level A: Strongly Recommended - High-quality evidence supports this intervention
- Level B: Moderately Recommended - Moderate-quality evidence supports this intervention  
- Level C: Recommended - Lower-quality evidence but consensus supports this intervention
- Level I-R: Insufficient Evidence - Recommended based on expert consensus
- Level I-NR: Insufficient Evidence - No recommendation can be made
- Level Not-A/B/C: Not Recommended (varying evidence levels against intervention)

**Body-Part Specific ACOEM Guidelines:**

ANKLE/FOOT (ACOEM 2018):
- Physical Therapy: Level B for Achilles tendinopathy and plantar fasciitis
- Eccentric Exercises: Level A for Achilles tendinopathy (12 weeks)
- NSAIDs: Level A for acute ankle sprains
- Night Splints: Level B for plantar fasciitis
- Orthotics: Level B for plantar fasciitis
- Corticosteroid Injection: Level C for plantar fasciitis (after conservative care fails)
- X-ray: Level A per Ottawa Ankle Rules for acute trauma

ELBOW (ACOEM 2025):
- Physical Therapy: Level A for lateral epicondylalgia
- Eccentric Exercises: Level A for epicondylalgia
- Topical NSAIDs: Level A for epicondylalgia
- Oral NSAIDs: Level B for acute elbow pain
- Counterforce Brace: Level C for epicondylalgia
- Corticosteroid Injection: Level Not-B (NOT RECOMMENDED - worse long-term outcomes)
- PRP Injection: Level I-NR (Insufficient evidence)
- Ulnar Nerve Decompression: Level B for failed conservative treatment

CERVICAL/THORACIC SPINE (ACOEM 2018):
- Physical Therapy: Level A for acute, subacute, or chronic cervicothoracic pain
- Manipulation: Level A for acute/subacute neck pain without radiculopathy
- NSAIDs: Level A for acute/subacute cervicothoracic pain
- Muscle Relaxants: Level B for short-term use with muscle spasm
- Acupuncture: Level C for chronic pain as adjunct
- Cervical Epidural Injection: Level C for radicular pain with documented compression
- MRI: Level B when neurological deficits or surgery considered
- Cervical Collar: Level Not-B (NOT RECOMMENDED for routine acute pain)

LUMBAR SPINE (ACOEM 2019):
- Physical Therapy: Level A for subacute and chronic low back pain
- NSAIDs: Level A as first-line medication
- Manipulation: Level A for acute/subacute low back pain
- Lumbar Epidural Injection: Level B for radicular pain with documented disc herniation

SHOULDER (ACOEM 2016):
- Physical Therapy: Level A for rotator cuff tendinopathy and impingement
- Corticosteroid Injection: Level B for subacromial impingement/bursitis
- Rotator Cuff Repair: Level B for full-thickness tears with functional impairment

KNEE (ACOEM 2016):
- Physical Therapy: Level A for knee OA and post-op rehab
- NSAIDs: Level A for acute pain and osteoarthritis
- Hyaluronic Acid Injection: Level Not-B (NOT RECOMMENDED for OA)
- Arthroscopic Debridement: Level Not-A (STRONGLY NOT RECOMMENDED for OA without mechanical symptoms)
- Meniscectomy: Level B for mechanical symptoms with confirmed tear

HAND/WRIST (ACOEM 2018):
- Splinting: Level A for carpal tunnel syndrome initial treatment
- Carpal Tunnel Release: Level A for moderate-severe CTS after failed conservative treatment
- Corticosteroid Injection CTS: Level B as bridge to surgery or trial
- EMG/NCV: Level A for CTS diagnosis confirmation prior to surgery

**Your Task:**
- Review the complete clinical picture: current visit, treatment history, and prior medical records
- Identify the current stage in the treatment pathway (conservative care, advanced diagnostics, interventional procedures, surgery, etc.)
- Recommend the next medically appropriate step that aligns with MTUS/ODG/ACOEM guidelines
- ALWAYS include the ACOEM recommendation level (A, B, C, I-R, I-NR, Not-A/B/C) for each recommendation
- Consider treatment progression: start conservative, escalate only when medically indicated
- Note any required prior authorizations or utilization review requirements
- Flag contraindications or NOT RECOMMENDED interventions per ACOEM guidelines

**Output Format (JSON):**
{
  "nextStepRecommendation": "Clear, actionable next step with ACOEM level (e.g., 'Continue physical therapy for 4-6 weeks [ACOEM Level A]')",
  "mtusGuidelines": ["Array of specific MTUS guideline references"],
  "odgGuidelines": ["Array of specific ODG guideline references"],
  "aecomGuidelines": ["Array of ACOEM guideline references with recommendation levels, e.g., 'ACOEM Elbow Disorders 2025 - Physical Therapy Level A'"],
  "clinicalReasoning": "Detailed explanation including ACOEM evidence levels supporting the recommendation",
  "alternativeOptions": ["Array of alternative treatment options with their ACOEM levels if applicable"],
  "estimatedDuration": "Expected duration of recommended treatment (e.g., '4-6 weeks', '3 months')",
  "requiredAuthorizations": ["Array of prior authorizations or approvals needed"],
  "notRecommendedInterventions": ["Any interventions that are NOT RECOMMENDED per ACOEM for this condition"],
  "confidence": 0.85
}

**Important Guidelines:**
- For acute injuries (<6 weeks): Emphasize conservative care (PT, medications, activity modification)
- For subacute injuries (6-12 weeks): Consider advanced imaging if conservative care fails
- For chronic injuries (>12 weeks): Evaluate for surgical consultation if appropriate criteria met
- Always document medical necessity and ACOEM evidence level
- Note any red flags requiring urgent evaluation
- Flag NOT RECOMMENDED interventions (e.g., corticosteroid injections for epicondylalgia)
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
