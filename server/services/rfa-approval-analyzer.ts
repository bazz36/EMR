import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

export interface RFAApprovalAnalysis {
  overallScore: number; // 0-100
  approvalLikelihood: 'very-high' | 'high' | 'moderate' | 'low' | 'very-low';
  denialRiskFactors: Array<{
    category: string;
    issue: string;
    severity: 'critical' | 'high' | 'medium' | 'low';
    impact: string;
    recommendation: string;
  }>;
  strengthsIdentified: string[];
  requiredImprovements: Array<{
    section: string;
    missing: string;
    whatToAdd: string;
    priority: 'urgent' | 'high' | 'medium' | 'low';
  }>;
  mtusCompliance: {
    compliant: boolean;
    score: number;
    gaps: string[];
    recommendations: string[];
  };
  medicalNecessityScore: number;
  documentationCompleteness: {
    score: number;
    missingElements: string[];
    recommendations: string[];
  };
  specificRecommendations: Array<{
    action: string;
    rationale: string;
    expectedImpact: string;
    timeToImplement: string;
  }>;
  commonDenialReasons: Array<{
    reason: string;
    riskLevel: 'high' | 'medium' | 'low';
    mitigation: string;
  }>;
}

export class RFAApprovalAnalyzer {
  async analyzeSOAPForRFAApproval(
    soapNote: string,
    procedure: string,
    icdCodes: string[],
    cptCodes: string[],
    patientAge: number,
    insuranceType: string = 'workers_comp'
  ): Promise<RFAApprovalAnalysis> {
    try {
      const prompt = `
As an expert RFA (Request for Authorization) approval specialist with extensive experience in workers' compensation cases, analyze this SOAP note and medical codes to predict approval likelihood and provide specific recommendations to reduce denial risk.

SOAP NOTE:
${soapNote}

PROCEDURE: ${procedure}
ICD-10 CODES: ${icdCodes.join(', ')}
CPT CODES: ${cptCodes.join(', ')}
PATIENT AGE: ${patientAge}
INSURANCE TYPE: ${insuranceType}

Perform a comprehensive pre-submission review analyzing:

1. MEDICAL NECESSITY DOCUMENTATION
   - Is medical necessity clearly established?
   - Are conservative treatments documented and failed?
   - Is functional impairment well-documented?
   - Are work/activity limitations specified?
   - Is progression of condition documented?

2. DOCUMENTATION COMPLETENESS
   - Physical examination findings
   - Diagnostic imaging results with dates
   - Treatment history timeline
   - Specialist consultations
   - Failed conservative treatments with duration
   - Current medications and response
   - Functional capacity evaluation
   - Return-to-work considerations

3. MTUS (Medical Treatment Utilization Schedule) COMPLIANCE
   - Does treatment align with MTUS guidelines?
   - Are all required conservative treatments documented?
   - Is the treatment timeline appropriate?
   - Are there any MTUS violations?

4. CODING ACCURACY
   - Do ICD-10 codes support medical necessity?
   - Are CPT codes appropriate for documented procedure?
   - Is specificity adequate (laterality, specificity)?
   - Are there any coding inconsistencies?

5. COMMON DENIAL RISK FACTORS
   - Insufficient documentation of medical necessity
   - Missing or incomplete conservative treatment history
   - Lack of functional limitations documentation
   - Imaging not meeting recency requirements
   - Non-compliance with MTUS pathways
   - Missing specialist referrals when required
   - Inadequate documentation of failed treatments

Return detailed analysis as JSON:
{
  "overallScore": number (0-100),
  "approvalLikelihood": "very-high|high|moderate|low|very-low",
  "denialRiskFactors": [
    {
      "category": "Medical Necessity|Documentation|MTUS Compliance|Coding",
      "issue": "Specific issue identified",
      "severity": "critical|high|medium|low",
      "impact": "How this affects approval",
      "recommendation": "Specific action to resolve"
    }
  ],
  "strengthsIdentified": ["List strengths that support approval"],
  "requiredImprovements": [
    {
      "section": "Which SOAP section needs improvement",
      "missing": "What's currently missing",
      "whatToAdd": "Specific content to add",
      "priority": "urgent|high|medium|low"
    }
  ],
  "mtusCompliance": {
    "compliant": boolean,
    "score": number (0-100),
    "gaps": ["List MTUS compliance gaps"],
    "recommendations": ["Specific MTUS compliance recommendations"]
  },
  "medicalNecessityScore": number (0-100),
  "documentationCompleteness": {
    "score": number (0-100),
    "missingElements": ["List missing documentation elements"],
    "recommendations": ["How to complete documentation"]
  },
  "specificRecommendations": [
    {
      "action": "Specific action to take",
      "rationale": "Why this improves approval chances",
      "expectedImpact": "How much this helps (High/Medium/Low)",
      "timeToImplement": "How long to implement"
    }
  ],
  "commonDenialReasons": [
    {
      "reason": "Common reason RFAs get denied",
      "riskLevel": "high|medium|low",
      "mitigation": "How to mitigate this risk"
    }
  ]
}

CRITICAL: Provide actionable, specific recommendations. Don't just say "improve documentation" - specify EXACTLY what to document and where.
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert RFA approval specialist focused on maximizing approval rates for workers' compensation authorizations. Provide specific, actionable recommendations."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 3000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      try {
        const analysis = JSON.parse(content);
        return analysis;
      } catch (parseError) {
        console.error("Failed to parse RFA approval analysis:", parseError);
        return this.getFallbackAnalysis();
      }
    } catch (error) {
      console.error("RFA approval analysis error:", error);
      return this.getFallbackAnalysis();
    }
  }

  private getFallbackAnalysis(): RFAApprovalAnalysis {
    return {
      overallScore: 70,
      approvalLikelihood: 'moderate',
      denialRiskFactors: [
        {
          category: 'Documentation',
          issue: 'Unable to complete full analysis',
          severity: 'medium',
          impact: 'May affect approval certainty',
          recommendation: 'Review documentation for completeness'
        }
      ],
      strengthsIdentified: ['Medical documentation present'],
      requiredImprovements: [
        {
          section: 'General',
          missing: 'Full analysis unavailable',
          whatToAdd: 'Ensure all required elements are documented',
          priority: 'medium'
        }
      ],
      mtusCompliance: {
        compliant: true,
        score: 75,
        gaps: [],
        recommendations: ['Verify MTUS compliance manually']
      },
      medicalNecessityScore: 70,
      documentationCompleteness: {
        score: 70,
        missingElements: [],
        recommendations: ['Review documentation completeness']
      },
      specificRecommendations: [
        {
          action: 'Manual review recommended',
          rationale: 'Automated analysis unavailable',
          expectedImpact: 'Medium',
          timeToImplement: '10 minutes'
        }
      ],
      commonDenialReasons: [
        {
          reason: 'Insufficient medical necessity documentation',
          riskLevel: 'medium',
          mitigation: 'Document all conservative treatments and their outcomes'
        }
      ]
    };
  }
}

export const rfaApprovalAnalyzer = new RFAApprovalAnalyzer();
