// Medical Treatment Utilization Schedule (MTUS) Guidelines Database
// Based on official California Department of Industrial Relations MTUS

export interface MTUSGuideline {
  procedure: string;
  category: string;
  evidenceLevel: string;
  utilization: {
    frequency: string;
    duration: string;
    maximumVisits?: string;
  };
  medicalNecessity: string[];
  priorAuthRequired: boolean;
  documentation: string[];
  conservativeCare: string[];
  progressionCriteria: string[];
  returnToWorkGuidelines: string;
  costEffectiveness: string;
  qualityMetrics: string[];
}

export const MTUS_GUIDELINES_DATABASE: Record<string, MTUSGuideline> = {
  "Physical Therapy": {
    procedure: "Physical Therapy",
    category: "Conservative Treatment",
    evidenceLevel: "Evidence-based with strong research support",
    utilization: {
      frequency: "2-3 visits per week",
      duration: "6-12 weeks initial authorization",
      maximumVisits: "24 visits per episode without re-authorization"
    },
    medicalNecessity: [
      "Documented functional deficit with objective measures",
      "Clear rehabilitation potential with specific functional goals",
      "Patient compliance with home exercise program",
      "No contraindications to active rehabilitation"
    ],
    priorAuthRequired: false,
    documentation: [
      "Initial functional assessment with baseline measurements",
      "Specific functional goals with timeline",
      "Progress notes every 2 weeks with objective measures",
      "Discharge planning criteria established"
    ],
    conservativeCare: [
      "Home exercise program compliance",
      "Activity modification as appropriate",
      "Patient education on condition management"
    ],
    progressionCriteria: [
      "20% improvement in functional measures within 4 weeks",
      "Patient adherence to treatment recommendations",
      "Absence of complications or adverse reactions"
    ],
    returnToWorkGuidelines: "Functional capacity evaluation recommended if no return to work after 6 weeks of treatment",
    costEffectiveness: "Cost-effective first-line treatment with documented outcomes supporting continued authorization",
    qualityMetrics: [
      "Functional outcome measures (DASH, KOOS, etc.)",
      "Pain scale improvements",
      "Return to work rates",
      "Patient satisfaction scores"
    ]
  },

  "MRI": {
    procedure: "Magnetic Resonance Imaging (MRI)",
    category: "Diagnostic Imaging",
    evidenceLevel: "Evidence-based when specific clinical criteria met",
    utilization: {
      frequency: "One study per anatomical region per episode",
      duration: "N/A - single diagnostic procedure"
    },
    medicalNecessity: [
      "Clinical findings suggest internal derangement not evident on standard imaging",
      "Conservative treatment failure after 6 weeks",
      "Neurological deficits requiring surgical consideration",
      "Unexplained persistent symptoms with negative plain films"
    ],
    priorAuthRequired: true,
    documentation: [
      "Detailed clinical examination findings",
      "Results of conservative treatment attempted",
      "Specific clinical question MRI will answer",
      "How results will change treatment plan"
    ],
    conservativeCare: [
      "Minimum 6 weeks conservative treatment unless red flags present",
      "Plain radiographs completed and reviewed",
      "Physical therapy trial when appropriate"
    ],
    progressionCriteria: [
      "Failure of conservative measures",
      "Progressive neurological symptoms",
      "Consideration of surgical intervention"
    ],
    returnToWorkGuidelines: "MRI findings must correlate with functional limitations and work restrictions",
    costEffectiveness: "High-cost procedure justified only when results will significantly alter treatment approach",
    qualityMetrics: [
      "Correlation between MRI findings and clinical symptoms",
      "Impact on treatment decision-making",
      "Avoidance of unnecessary repeat imaging"
    ]
  },

  "Epidural Steroid Injection": {
    procedure: "Epidural Steroid Injection",
    category: "Interventional Pain Management",
    evidenceLevel: "Moderate evidence for short-term pain relief",
    utilization: {
      frequency: "Maximum 3 injections per 6-month period",
      duration: "Effects typically 3-6 months",
      maximumVisits: "6 injections per year maximum"
    },
    medicalNecessity: [
      "Radicular pain with nerve root compression documented by imaging",
      "Failed conservative treatment for minimum 6 weeks",
      "Functional limitations impacting activities of daily living",
      "Patient is surgical candidate if injection fails"
    ],
    priorAuthRequired: true,
    documentation: [
      "Imaging studies confirming nerve root compression",
      "Documentation of conservative treatment failure",
      "Functional assessment and pain scores",
      "Informed consent with realistic expectations"
    ],
    conservativeCare: [
      "Physical therapy trial completed",
      "Oral medications optimized",
      "Activity modification attempted"
    ],
    progressionCriteria: [
      "50% pain reduction for minimum 6 weeks after injection",
      "Functional improvement in activities of daily living",
      "Delayed need for surgical intervention"
    ],
    returnToWorkGuidelines: "Successful injection should facilitate return to work within 4-6 weeks with appropriate restrictions",
    costEffectiveness: "Cost-effective when it avoids or delays surgical intervention",
    qualityMetrics: [
      "Pain reduction scores (VAS/NRS)",
      "Functional improvement measures",
      "Duration of symptom relief",
      "Return to work outcomes"
    ]
  },

  "Arthroscopic Surgery": {
    procedure: "Arthroscopic Surgery",
    category: "Surgical Intervention",
    evidenceLevel: "Evidence-based for specific indications",
    utilization: {
      frequency: "Single procedure per episode unless complications",
      duration: "Recovery 6-12 weeks depending on procedure"
    },
    medicalNecessity: [
      "Mechanical symptoms (locking, catching) with confirmed internal derangement",
      "Failed conservative treatment for minimum 12 weeks",
      "MRI or clinical findings supporting surgical pathology",
      "Functional limitations despite optimal conservative care"
    ],
    priorAuthRequired: true,
    documentation: [
      "Comprehensive conservative treatment record",
      "Imaging studies supporting surgical indication",
      "Pre-operative functional assessment",
      "Realistic post-operative goals and timeline"
    ],
    conservativeCare: [
      "Minimum 12 weeks physical therapy unless contraindicated",
      "Anti-inflammatory medications trial",
      "Activity modification and work restrictions"
    ],
    progressionCriteria: [
      "Failure of all appropriate conservative measures",
      "Persistent mechanical symptoms",
      "Imaging confirmation of surgical pathology"
    ],
    returnToWorkGuidelines: "Post-operative rehabilitation plan with specific return-to-work timeline based on job demands",
    costEffectiveness: "High-cost intervention justified when conservative care fails and functional restoration expected",
    qualityMetrics: [
      "Post-operative functional outcomes",
      "Complication rates",
      "Patient satisfaction",
      "Return to work success rates"
    ]
  },

  "Chiropractic Care": {
    procedure: "Chiropractic Treatment",
    category: "Conservative Treatment",
    evidenceLevel: "Evidence-based for specific conditions (acute low back pain, neck pain)",
    utilization: {
      frequency: "2-3 visits per week initially",
      duration: "6-12 weeks initial authorization",
      maximumVisits: "24 visits per episode"
    },
    medicalNecessity: [
      "Mechanical spine pain without neurological compromise",
      "Objective findings on examination",
      "No contraindications to spinal manipulation",
      "Patient able to participate in active treatment"
    ],
    priorAuthRequired: false,
    documentation: [
      "Initial examination with objective findings",
      "Treatment plan with specific goals",
      "Progress notes with measurable outcomes",
      "Coordination with other treating providers"
    ],
    conservativeCare: [
      "Patient education on condition and self-management",
      "Exercise prescription and home program",
      "Ergonomic and activity modification counseling"
    ],
    progressionCriteria: [
      "Improvement in pain and function within 2-4 weeks",
      "Increased range of motion and decreased muscle spasm",
      "Patient compliance with treatment recommendations"
    ],
    returnToWorkGuidelines: "Coordinate with employer for ergonomic assessment and gradual return to full duties",
    costEffectiveness: "Cost-effective for acute mechanical spine conditions when used appropriately",
    qualityMetrics: [
      "Pain and functional improvement scores",
      "Range of motion measurements",
      "Return to work timeline",
      "Patient satisfaction with care"
    ]
  },

  "Occupational Therapy": {
    procedure: "Occupational Therapy",
    category: "Conservative Treatment",
    evidenceLevel: "Evidence-based for work-related upper extremity conditions",
    utilization: {
      frequency: "2-3 visits per week",
      duration: "6-8 weeks initial authorization",
      maximumVisits: "20 visits per episode"
    },
    medicalNecessity: [
      "Functional deficits affecting work performance",
      "Upper extremity condition requiring specialized intervention",
      "Need for work conditioning or job simulation",
      "Ergonomic assessment and modification required"
    ],
    priorAuthRequired: false,
    documentation: [
      "Job description and physical demands analysis",
      "Functional capacity evaluation when appropriate",
      "Progress notes with work-related functional improvements",
      "Employer communication regarding restrictions"
    ],
    conservativeCare: [
      "Ergonomic education and workplace modification",
      "Home exercise program specific to work demands",
      "Gradual return to work activities"
    ],
    progressionCriteria: [
      "Improved work-related functional tasks",
      "Reduced pain with work activities",
      "Successful return to modified or full duty work"
    ],
    returnToWorkGuidelines: "Coordinate with employer for gradual return with specific work restrictions and modifications",
    costEffectiveness: "Cost-effective when focused on specific work-related functional deficits",
    qualityMetrics: [
      "Work-specific functional improvements",
      "Return to work success rates",
      "Reduction in workplace injury recurrence",
      "Employer satisfaction with outcomes"
    ]
  }
};

export class MTUSGuidelinesService {
  
  static getGuidelineForProcedure(procedure: string): MTUSGuideline | null {
    // First try exact match
    if (MTUS_GUIDELINES_DATABASE[procedure]) {
      return MTUS_GUIDELINES_DATABASE[procedure];
    }
    
    // Try partial matches for common procedure variations
    const procedureLower = procedure.toLowerCase();
    
    for (const [key, guideline] of Object.entries(MTUS_GUIDELINES_DATABASE)) {
      if (procedureLower.includes(key.toLowerCase()) || key.toLowerCase().includes(procedureLower)) {
        return guideline;
      }
    }
    
    // Check for common procedure keywords
    if (procedureLower.includes('therapy') || procedureLower.includes('physical')) {
      return MTUS_GUIDELINES_DATABASE["Physical Therapy"];
    }
    
    if (procedureLower.includes('mri') || procedureLower.includes('magnetic')) {
      return MTUS_GUIDELINES_DATABASE["MRI"];
    }
    
    if (procedureLower.includes('injection') || procedureLower.includes('epidural')) {
      return MTUS_GUIDELINES_DATABASE["Epidural Steroid Injection"];
    }
    
    if (procedureLower.includes('arthroscop') || procedureLower.includes('surgery')) {
      return MTUS_GUIDELINES_DATABASE["Arthroscopic Surgery"];
    }
    
    if (procedureLower.includes('chiropract') || procedureLower.includes('manipulation')) {
      return MTUS_GUIDELINES_DATABASE["Chiropractic Care"];
    }
    
    if (procedureLower.includes('occupational') || procedureLower.includes('work conditioning')) {
      return MTUS_GUIDELINES_DATABASE["Occupational Therapy"];
    }
    
    return null;
  }
  
  static generateMTUSCompliantDocumentation(procedures: string[]): string {
    let documentation = "";
    
    for (const procedure of procedures) {
      const guideline = this.getGuidelineForProcedure(procedure);
      
      if (guideline) {
        documentation += `\n**MTUS Guidelines for ${guideline.procedure}:**\n`;
        documentation += `• Evidence Level: ${guideline.evidenceLevel}\n`;
        documentation += `• Medical Necessity: ${guideline.medicalNecessity.join(', ')}\n`;
        documentation += `• Utilization: ${guideline.utilization.frequency}, ${guideline.utilization.duration}\n`;
        documentation += `• Prior Authorization: ${guideline.priorAuthRequired ? 'Required' : 'Not Required'}\n`;
        documentation += `• Conservative Care Requirements: ${guideline.conservativeCare.join(', ')}\n`;
        documentation += `• Return to Work: ${guideline.returnToWorkGuidelines}\n`;
        documentation += `• Cost-Effectiveness: ${guideline.costEffectiveness}\n\n`;
      }
    }
    
    return documentation;
  }
  
  static validateProcedureAgainstMTUS(procedure: string, clinicalFindings: string[]): {
    compliant: boolean;
    issues: string[];
    recommendations: string[];
  } {
    const guideline = this.getGuidelineForProcedure(procedure);
    
    if (!guideline) {
      return {
        compliant: false,
        issues: [`No MTUS guidelines found for procedure: ${procedure}`],
        recommendations: ["Consult MTUS manual for specific procedure guidelines"]
      };
    }
    
    const issues: string[] = [];
    const recommendations: string[] = [];
    
    // Check medical necessity criteria
    const medicalNecessityMet = guideline.medicalNecessity.some(criteria => 
      clinicalFindings.some(finding => 
        finding.toLowerCase().includes(criteria.toLowerCase().split(' ')[0])
      )
    );
    
    if (!medicalNecessityMet) {
      issues.push("Medical necessity criteria may not be fully documented");
      recommendations.push(`Ensure documentation includes: ${guideline.medicalNecessity.join(', ')}`);
    }
    
    // Add prior authorization reminder
    if (guideline.priorAuthRequired) {
      recommendations.push(`Prior authorization required for ${procedure}`);
    }
    
    // Add conservative care requirements
    recommendations.push(`Conservative care requirements: ${guideline.conservativeCare.join(', ')}`);
    
    return {
      compliant: issues.length === 0,
      issues,
      recommendations
    };
  }
}