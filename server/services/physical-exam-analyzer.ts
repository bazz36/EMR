import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || ""
});

// Standardized Physical Exam Checklists for Different Body Regions
export const EXAM_CHECKLISTS = {
  hand: {
    name: "Hand and Wrist Examination",
    standardTests: [
      "Inspection for swelling, deformity, skin changes",
      "Palpation of anatomical landmarks",
      "Range of motion - wrist flexion/extension",
      "Range of motion - radial/ulnar deviation", 
      "Range of motion - finger flexion/extension",
      "Grip strength testing",
      "Pinch strength testing",
      "Finkelstein test (de Quervain's)",
      "Phalen test (carpal tunnel)",
      "Tinel sign at wrist (carpal tunnel)",
      "Sensation testing - median nerve distribution",
      "Sensation testing - ulnar nerve distribution", 
      "Sensation testing - radial nerve distribution",
      "Thenar muscle strength testing",
      "Hypothenar muscle strength testing",
      "Intrinsic muscle testing"
    ],
    mtusRelevance: "MTUS requires comprehensive hand/wrist functional assessment for work-related injuries with specific outcome measures for return-to-work determination"
  },
  
  knee: {
    name: "Knee Examination", 
    standardTests: [
      "Inspection for swelling, deformity, alignment",
      "Palpation of joint lines, patella, ligaments",
      "Range of motion - flexion/extension",
      "Anterior drawer test (ACL)",
      "Posterior drawer test (PCL)", 
      "Lachman test (ACL)",
      "McMurray test (meniscus)",
      "Apley compression test (meniscus)",
      "Valgus stress test (MCL)",
      "Varus stress test (LCL)",
      "Patellar apprehension test",
      "Patellar grind test",
      "Quadriceps strength testing",
      "Hamstring strength testing",
      "Neurovascular assessment"
    ],
    mtusRelevance: "MTUS mandates detailed knee functional assessment with emphasis on stability testing and work capacity evaluation for occupational injuries"
  },

  shoulder: {
    name: "Shoulder Examination",
    standardTests: [
      "Inspection for deformity, muscle atrophy",
      "Palpation of bony landmarks and soft tissues",
      "Range of motion - forward flexion",
      "Range of motion - abduction", 
      "Range of motion - external rotation",
      "Range of motion - internal rotation",
      "Impingement sign (Neer)",
      "Impingement sign (Hawkins)",
      "Supraspinatus test (empty can)",
      "Infraspinatus/teres minor test",
      "Lift-off test (subscapularis)",
      "Biceps tension test (Speed)",
      "Biceps tension test (Yergason)",
      "AC joint compression test",
      "Apprehension test (anterior instability)",
      "Relocation test",
      "Sulcus sign (inferior instability)"
    ],
    mtusRelevance: "MTUS requires comprehensive shoulder functional assessment with specific focus on overhead work capacity and rotator cuff integrity evaluation"
  },

  spine: {
    name: "Spine Examination",
    standardTests: [
      "Inspection for deformity, alignment, skin changes",
      "Palpation of spinous processes and paraspinal muscles",
      "Range of motion - flexion/extension",
      "Range of motion - lateral flexion",
      "Range of motion - rotation",
      "Straight leg raise test",
      "Crossed straight leg raise",
      "Femoral nerve stretch test",
      "Neurological assessment - reflexes",
      "Neurological assessment - sensation",
      "Neurological assessment - motor strength",
      "Spurling test (cervical radiculopathy)",
      "Waddell signs assessment",
      "Gait assessment"
    ],
    mtusRelevance: "MTUS emphasizes comprehensive spine evaluation with functional capacity assessment and neurological screening for work-related back injuries"
  },

  ankle: {
    name: "Ankle and Foot Examination",
    standardTests: [
      "Inspection for swelling, deformity, skin changes",
      "Palpation of bony landmarks and ligaments",
      "Range of motion - dorsiflexion/plantarflexion",
      "Range of motion - inversion/eversion",
      "Anterior drawer test (ATFL)",
      "Talar tilt test (CFL)",
      "Thompson test (Achilles)",
      "Ottawa ankle rules assessment",
      "Weight-bearing assessment",
      "Proprioception testing",
      "Strength testing - dorsiflexors",
      "Strength testing - plantarflexors",
      "Neurovascular assessment"
    ],
    mtusRelevance: "MTUS requires detailed ankle/foot functional assessment with emphasis on weight-bearing capacity and return-to-work mobility evaluation"
  },

  hip: {
    name: "Hip Examination",
    standardTests: [
      "Inspection for deformity, leg length discrepancy",
      "Palpation of bony landmarks and soft tissues",
      "Range of motion - flexion/extension",
      "Range of motion - abduction/adduction",
      "Range of motion - internal/external rotation",
      "FABER test (Patrick test)",
      "FADIR test (impingement)",
      "Trendelenburg test",
      "Ober test (IT band)",
      "Thomas test (hip flexor contracture)",
      "Straight leg raise",
      "Piriformis test",
      "Neurovascular assessment"
    ],
    mtusRelevance: "MTUS mandates comprehensive hip evaluation with functional capacity assessment for occupational activities requiring mobility and weight-bearing"
  }
};

export interface PhysicalExamAnalysis {
  examType: string;
  examName: string;
  positiveFindings: string[];
  negativeFindings: string[];
  unmentionedTests: string[];
  completenessScore: number;
  mtusCompliance: string;
  functionalAssessment: string;
}

export class PhysicalExamAnalyzer {
  
  async analyzePhysicalExam(transcription: string): Promise<PhysicalExamAnalysis[]> {
    try {
      console.log('Analyzing physical exam from transcription:', transcription.substring(0, 200));

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an expert orthopedic medical AI that automatically identifies physical exam types from physician dictation and applies standardized examination checklists.

AVAILABLE EXAM TYPES AND CHECKLISTS:
${Object.entries(EXAM_CHECKLISTS).map(([key, exam]) => 
  `${key.toUpperCase()}: ${exam.name}\nStandard Tests: ${exam.standardTests.join(', ')}\nMTUS Relevance: ${exam.mtusRelevance}\n`
).join('\n')}

YOUR TASK:
1. Identify which type(s) of physical examination are being performed based on the anatomical regions mentioned
2. For each identified exam type, determine which standard tests were mentioned as positive/abnormal
3. Identify which tests were mentioned as negative/normal
4. List all standard tests that were NOT mentioned (these will be inferred as normal/negative)
5. Assess examination completeness and MTUS compliance
6. Provide functional assessment relevant to work capacity evaluation

CRITICAL INSTRUCTIONS:
- Only identify exam types that are clearly indicated by the transcription content
- Distinguish between tests mentioned as positive vs. negative vs. not mentioned at all
- For unmentioned tests, assume they are normal/negative unless contraindicated
- Provide MTUS-compliant functional assessment for work-related injury evaluation
- Calculate completeness score based on percentage of standard tests addressed`
          },
          {
            role: "user", 
            content: `Analyze this physician dictation for physical examination types and findings:

"${transcription}"

Return a JSON array of physical exam analyses, one for each exam type identified. Use this exact structure:

[
  {
    "examType": "hand|knee|shoulder|spine|ankle|hip",
    "examName": "Full name of examination",
    "positiveFindings": ["List of tests mentioned as positive/abnormal"],
    "negativeFindings": ["List of tests mentioned as negative/normal"], 
    "unmentionedTests": ["List of standard tests not mentioned - assume normal"],
    "completenessScore": 85,
    "mtusCompliance": "MTUS compliance assessment with specific guidelines referenced",
    "functionalAssessment": "Work capacity and functional outcome assessment per MTUS requirements"
  }
]`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      const content = response.choices[0].message.content || '{"examAnalyses": []}';
      console.log('Physical exam analysis response:', content);
      
      const parsed = JSON.parse(content);
      const examAnalyses = parsed.examAnalyses || parsed.analyses || parsed;
      
      if (Array.isArray(examAnalyses)) {
        return examAnalyses;
      } else if (Array.isArray(parsed)) {
        return parsed;
      } else {
        return [examAnalyses];
      }

    } catch (error) {
      console.error('Physical exam analysis error:', error);
      return [];
    }
  }

  generateStandardizedExamDocumentation(examAnalyses: PhysicalExamAnalysis[]): string {
    if (examAnalyses.length === 0) {
      return "";
    }

    let documentation = "\n\n**Standardized Physical Examination Documentation:**\n\n";
    
    examAnalyses.forEach((exam, index) => {
      documentation += `**${exam.examName}**\n`;
      documentation += `*Examination Completeness: ${exam.completenessScore}% of standard tests addressed*\n\n`;
      
      if (exam.positiveFindings.length > 0) {
        documentation += `*Positive/Abnormal Findings:*\n`;
        exam.positiveFindings.forEach(finding => {
          documentation += `- ${finding}\n`;
        });
        documentation += "\n";
      }
      
      if (exam.negativeFindings.length > 0) {
        documentation += `*Negative/Normal Findings (As Documented):*\n`;
        exam.negativeFindings.forEach(finding => {
          documentation += `- ${finding}\n`;
        });
        documentation += "\n";
      }
      
      if (exam.unmentionedTests.length > 0) {
        documentation += `*Standard Tests Not Mentioned (Inferred as Normal):*\n`;
        exam.unmentionedTests.forEach(test => {
          documentation += `- ${test}: Normal/Negative (not specifically documented)\n`;
        });
        documentation += "\n";
      }
      
      documentation += `*MTUS Compliance Assessment:*\n${exam.mtusCompliance}\n\n`;
      documentation += `*Functional Assessment:*\n${exam.functionalAssessment}\n\n`;
      
      if (index < examAnalyses.length - 1) {
        documentation += "---\n\n";
      }
    });
    
    return documentation;
  }

  getMTUSExamRequirements(examType: string): string {
    const checklist = EXAM_CHECKLISTS[examType as keyof typeof EXAM_CHECKLISTS];
    return checklist ? checklist.mtusRelevance : "Standard MTUS functional assessment requirements apply";
  }
}

export const physicalExamAnalyzer = new PhysicalExamAnalyzer();