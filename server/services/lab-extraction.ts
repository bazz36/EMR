import { openai } from "./openai-client";

export interface ExtractedLabResult {
  testName: string;
  testCode?: string;
  value: string;
  unit?: string;
  normalRangeLow?: string;
  normalRangeHigh?: string;
  status: "normal" | "abnormal" | "critical" | "pending";
  category?: string;
  orderedBy?: string;
  labName?: string;
  specimenType?: string;
  collectedAt?: Date;
  resultedAt?: Date;
  notes?: string;
}

export interface LabExtractionResult {
  labResults: ExtractedLabResult[];
  documentType: string;
  extractionConfidence: number;
  rawText?: string;
}

export async function extractLabResultsFromText(documentText: string): Promise<LabExtractionResult> {
  const prompt = `You are a medical data extraction specialist. Extract all laboratory test results from the following medical document.

Document Text:
${documentText}

For each lab result found, extract the following information:
- testName: The name of the test (e.g., "Hemoglobin", "White Blood Cell Count", "Creatinine")
- testCode: Lab code if available (e.g., "HGB", "WBC", "CREAT")
- value: The numeric or text result value
- unit: The unit of measurement (e.g., "g/dL", "K/uL", "mg/dL")
- normalRangeLow: Lower bound of normal range if provided
- normalRangeHigh: Upper bound of normal range if provided
- status: Determine if "normal", "abnormal", "critical", or "pending" based on the value and reference range
- category: Category like "Hematology", "Chemistry", "Lipid Panel", etc.
- orderedBy: Ordering physician if mentioned
- labName: Laboratory name if mentioned
- specimenType: Type of specimen (e.g., "Blood", "Urine", "Serum")
- collectedAt: Collection date/time in ISO format if available
- resultedAt: Result date/time in ISO format if available
- notes: Any flags, comments, or special notes about the result

Return JSON:
{
  "labResults": [
    {
      "testName": "string",
      "testCode": "string (optional)",
      "value": "string",
      "unit": "string (optional)",
      "normalRangeLow": "string (optional)",
      "normalRangeHigh": "string (optional)",
      "status": "normal" | "abnormal" | "critical" | "pending",
      "category": "string (optional)",
      "orderedBy": "string (optional)",
      "labName": "string (optional)",
      "specimenType": "string (optional)",
      "collectedAt": "ISO date string (optional)",
      "resultedAt": "ISO date string (optional)",
      "notes": "string (optional)"
    }
  ],
  "documentType": "type of lab report (e.g., Complete Blood Count, Metabolic Panel, etc.)",
  "extractionConfidence": 0.0-1.0
}

Important:
- Status determination logic:
  * "critical": Value significantly outside normal range (e.g., >2x or <0.5x normal)
  * "abnormal": Value outside normal range but not critical
  * "normal": Value within normal range
  * "pending": No normal range provided or cannot determine
- Extract ALL test results, even if some fields are missing
- If a value has a flag like "H" (high) or "L" (low), use that to help determine status`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are a medical laboratory data extraction expert. Extract structured lab data from medical documents with high accuracy. Always return valid JSON."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.1,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    // Convert date strings to Date objects
    if (result.labResults) {
      result.labResults = result.labResults.map((lab: any) => ({
        ...lab,
        collectedAt: lab.collectedAt ? new Date(lab.collectedAt) : undefined,
        resultedAt: lab.resultedAt ? new Date(lab.resultedAt) : undefined,
      }));
    }
    
    return result as LabExtractionResult;
  } catch (error) {
    console.error("Error extracting lab results:", error);
    throw new Error("Failed to extract lab results from document");
  }
}

export function determineLabStatus(
  value: string,
  normalRangeLow?: string,
  normalRangeHigh?: string
): "normal" | "abnormal" | "critical" | "pending" {
  if (!normalRangeLow && !normalRangeHigh) {
    return "pending";
  }

  const numericValue = parseFloat(value);
  if (isNaN(numericValue)) {
    return "pending";
  }

  const lowValue = normalRangeLow ? parseFloat(normalRangeLow) : null;
  const highValue = normalRangeHigh ? parseFloat(normalRangeHigh) : null;

  if (lowValue !== null && highValue !== null) {
    const range = highValue - lowValue;
    if (numericValue >= lowValue && numericValue <= highValue) {
      return "normal";
    }
    if (numericValue < lowValue * 0.5 || numericValue > highValue * 2) {
      return "critical";
    }
    return "abnormal";
  }

  if (lowValue !== null) {
    if (numericValue >= lowValue) return "normal";
    if (numericValue < lowValue * 0.5) return "critical";
    return "abnormal";
  }

  if (highValue !== null) {
    if (numericValue <= highValue) return "normal";
    if (numericValue > highValue * 2) return "critical";
    return "abnormal";
  }

  return "pending";
}
