import { openai } from "./openai-client";
import { db } from "../db";
import { operativeNotes, InsertOperativeNote } from "../../shared/schema";
import { eq, desc } from "drizzle-orm";

export interface OperativeNoteResponse {
  sideOfSurgery: string;
  preoperativeDiagnosis: string;
  postoperativeDiagnosis: string;
  procedurePerformed: string;
  fullNote: string;
  cptCodes: string[];
  icd10Codes: string[];
  billingAnalysis: string;
}

export async function generateOperativeNote(
  transcript: string,
  noteStyle: "short" | "academic" = "academic"
): Promise<OperativeNoteResponse> {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI API Key is required for generating operative notes.");
  }

  const prompt = `
You are an expert orthopedic surgeon's AI scribe. You are tasked with generating a complete, professional Operative Note based on a brief, raw dictation from the surgeon.

RAW DICTATION:
"""
${transcript}
"""

INSTRUCTIONS:
1. Extract the "Side of Surgery" (e.g., Left, Right, Bilateral).
2. Extract or infer the "Preoperative Diagnosis".
3. Extract or infer the "Postoperative Diagnosis" (often the same as preoperative unless specified).
4. Extract the "Procedure Performed".
5. Generate the "Full Operative Note" in a ${noteStyle === "academic" ? "highly detailed, step-by-step academic format covering patient prep, anesthesia, incision, findings, procedure steps, closure, and condition upon transfer" : "concise, short format focusing strictly on the key surgical actions taken"}.
6. Determine the most accurate CPT codes based on the procedure.
7. Determine the most accurate ICD-10 codes based on the diagnosis.
8. Provide a "Billing Analysis" paragraph explaining how the generated note supports the suggested CPT and ICD-10 codes to maximize valid billing and avoid denials.

Output MUST be a valid JSON object matching this schema:
{
  "sideOfSurgery": "string",
  "preoperativeDiagnosis": "string",
  "postoperativeDiagnosis": "string",
  "procedurePerformed": "string",
  "fullNote": "string",
  "cptCodes": ["string"],
  "icd10Codes": ["string"],
  "billingAnalysis": "string"
}
`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "system", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.2,
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error("Failed to generate note content.");
    }

    return JSON.parse(content) as OperativeNoteResponse;
  } catch (error) {
    console.error("Error generating operative note:", error);
    throw new Error("Failed to generate the operative note. Please check the API configuration.");
  }
}

export async function saveOperativeNote(data: InsertOperativeNote) {
  const [note] = await db.insert(operativeNotes).values(data).returning();
  return note;
}

export async function getPatientOperativeNotes(patientId: string) {
  return await db.query.operativeNotes.findMany({
    where: eq(operativeNotes.patientId, patientId),
    orderBy: [desc(operativeNotes.createdAt)]
  });
}
