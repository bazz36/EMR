import { openai } from "./openai-client";

export interface ScribeState {
  hpi: string;
  ros: string;
  physicalExam: string;
  assessment: string;
  plan: string;
  flags: Array<{ id: string; type: 'warning' | 'info' | 'error'; message: string }>;
}

const MOCK_KEYWORDS = {
  hpi: ["pain", "hurt", "started", "days ago", "weeks ago", "accident", "fell"],
  ros: ["nausea", "vomiting", "fever", "chills", "numbness", "tingling"],
  physicalExam: ["exam", "tenderness", "swelling", "range of motion", "rom", "strength", "neuro", "intact", "palpation"],
  assessment: ["diagnosis", "suspect", "likely", "strain", "sprain", "fracture", "tear", "radiculopathy"],
  plan: ["plan", "recommend", "prescribe", "mri", "x-ray", "pt", "physical therapy", "follow up", "referral"]
};

// Simple mock implementation for demo environments without an OpenAI key
function processMockExtraction(transcript: string, previousState: ScribeState): ScribeState {
  const lower = transcript.toLowerCase();
  const newState = { ...previousState };

  // Append sentences to respective fields based on keyword matches
  const sentences = transcript.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 0);
  
  // Find only the new sentences (rough approximation)
  const previousText = Object.values(previousState).filter(v => typeof v === 'string').join(" ");
  const newSentences = sentences.filter(s => !previousText.includes(s));

  for (const sentence of newSentences) {
    const sLower = sentence.toLowerCase();
    
    if (MOCK_KEYWORDS.hpi.some(k => sLower.includes(k))) {
      newState.hpi = newState.hpi ? `${newState.hpi} ${sentence}.` : `${sentence}.`;
    }
    else if (MOCK_KEYWORDS.ros.some(k => sLower.includes(k))) {
      newState.ros = newState.ros ? `${newState.ros} ${sentence}.` : `${sentence}.`;
    }
    else if (MOCK_KEYWORDS.physicalExam.some(k => sLower.includes(k))) {
      newState.physicalExam = newState.physicalExam ? `${newState.physicalExam} ${sentence}.` : `${sentence}.`;
    }
    else if (MOCK_KEYWORDS.assessment.some(k => sLower.includes(k))) {
      newState.assessment = newState.assessment ? `${newState.assessment} ${sentence}.` : `${sentence}.`;
    }
    else if (MOCK_KEYWORDS.plan.some(k => sLower.includes(k))) {
      newState.plan = newState.plan ? `${newState.plan} ${sentence}.` : `${sentence}.`;
    }
  }

  // Basic contradiction flagging
  if (lower.includes("right leg") && (newState.hpi.toLowerCase().includes("left leg") || newState.physicalExam.toLowerCase().includes("left leg"))) {
    if (!newState.flags.find(f => f.message.includes("leg side contradiction"))) {
      newState.flags.push({
        id: `flag-${Date.now()}`,
        type: 'warning',
        message: 'Possible leg side contradiction detected: Mentioned both left and right leg.'
      });
    }
  }

  return newState;
}

export async function extractClinicalFieldsStream(
  transcript: string, 
  previousState: ScribeState
): Promise<ScribeState> {
  // If no API key or transcript is too short, use the mock
  if (!process.env.OPENAI_API_KEY || transcript.length < 10) {
    return processMockExtraction(transcript, previousState);
  }

  try {
    const prompt = `
You are an expert AI medical scribe. I will provide an ongoing transcript of a patient encounter, and the PREVIOUS state of the structured medical note.
Your job is to update the structured medical note based on the newly added text in the transcript.

PREVIOUS STATE:
${JSON.stringify(previousState, null, 2)}

CURRENT TRANSCRIPT:
${transcript}

Instructions:
1. Extract and update the HPI, ROS, Physical Exam, Assessment, and Plan fields based on the entire transcript.
2. The extracted text MUST be written in the first person as if it were dictated by the healthcare provider evaluating the patient (e.g., "I evaluated the patient today...").
3. If you detect any contradictions (e.g., patient says "left knee" but later says "right knee", or provider says "no surgery" but prescribes surgical prep), add a warning flag.
4. If critical information is missing for a standard orthopedic note, add an info flag to remind the provider.
5. Output MUST be valid JSON matching the exact schema provided.

Respond strictly with JSON matching this structure:
{
  "hpi": "string",
  "ros": "string",
  "physicalExam": "string",
  "assessment": "string",
  "plan": "string",
  "flags": [
    { "id": "unique-id", "type": "warning" | "info" | "error", "message": "string" }
  ]
}
`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [{ role: "system", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.1,
    });

    const content = response.choices[0].message.content;
    if (content) {
      return JSON.parse(content) as ScribeState;
    }
    return previousState;
  } catch (error) {
    console.error("Error in AI extraction stream:", error);
    // Fallback to mock if API fails
    return processMockExtraction(transcript, previousState);
  }
}
