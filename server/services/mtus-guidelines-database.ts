// Medical Treatment Utilization Schedule (MTUS) Guidelines Database
// Based on official California Department of Industrial Relations MTUS
// Enhanced with ACOEM Guidelines (2018-2025) evidence levels and recommendations

export type ACOEMRecommendationLevel = 
  | "A" // Strongly Recommended - High quality evidence
  | "B" // Moderately Recommended - Moderate quality evidence
  | "C" // Recommended - Low quality evidence but consensus support
  | "I-R" // Insufficient - Recommended (Consensus-based)
  | "I-NR" // Insufficient - No Recommendation
  | "I-Not" // Insufficient - Not Recommended
  | "Not-C" // Not Recommended - Low quality evidence
  | "Not-B" // Moderately Not Recommended
  | "Not-A"; // Strongly Not Recommended

export interface ACOEMEvidence {
  level: ACOEMRecommendationLevel;
  description: string;
  citation: string;
  guidelineYear: number;
  bodyPart?: string;
}

export interface MTUSGuideline {
  procedure: string;
  category: string;
  evidenceLevel: string;
  acoemEvidence?: ACOEMEvidence;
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

// ACOEM Body-Part Specific Guidelines from 2018-2025 PDFs
export const ACOEM_BODY_PART_GUIDELINES: Record<string, Record<string, ACOEMEvidence>> = {
  "ankle_foot": {
    "physical_therapy": {
      level: "B",
      description: "Moderately Recommended for Achilles tendinopathy and plantar fasciitis",
      citation: "ACOEM Ankle and Foot Disorders Guideline, Effective July 16, 2018",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    },
    "eccentric_exercises": {
      level: "A",
      description: "Strongly Recommended for Achilles tendinopathy - Eccentric exercises for 12 weeks",
      citation: "ACOEM Ankle/Foot Guidelines - Achilles Tendinopathy Section",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    },
    "nsaids": {
      level: "A",
      description: "Strongly Recommended for acute ankle sprains and acute pain management",
      citation: "ACOEM Ankle/Foot Guidelines - Initial Care Section",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    },
    "night_splints": {
      level: "B",
      description: "Moderately Recommended for plantar fasciitis when conservative measures insufficient",
      citation: "ACOEM Ankle/Foot Guidelines - Plantar Heel Pain Section",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    },
    "orthotics": {
      level: "B",
      description: "Moderately Recommended for plantar fasciitis and foot biomechanical disorders",
      citation: "ACOEM Ankle/Foot Guidelines - Plantar Heel Pain Section",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    },
    "corticosteroid_injection": {
      level: "C",
      description: "Recommended for select cases of plantar fasciitis unresponsive to conservative care",
      citation: "ACOEM Ankle/Foot Guidelines - Plantar Fasciitis Injection Therapy",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    },
    "surgical_repair_achilles": {
      level: "B",
      description: "Moderately Recommended for acute Achilles tendon rupture in active patients",
      citation: "ACOEM Ankle/Foot Guidelines - Achilles Tendon Rupture Section",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    },
    "mri": {
      level: "C",
      description: "Recommended when clinical diagnosis uncertain or surgical planning needed",
      citation: "ACOEM Ankle/Foot Guidelines - Diagnostic Imaging Section",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    },
    "xray": {
      level: "A",
      description: "Strongly Recommended per Ottawa Ankle Rules for acute trauma evaluation",
      citation: "ACOEM Ankle/Foot Guidelines - Initial Assessment",
      guidelineYear: 2018,
      bodyPart: "Ankle/Foot"
    }
  },
  "elbow": {
    "physical_therapy": {
      level: "A",
      description: "Strongly Recommended for lateral epicondylalgia - progressive resistance exercises",
      citation: "ACOEM Elbow Disorders Guideline, Effective July 14, 2025",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "eccentric_exercises": {
      level: "A",
      description: "Strongly Recommended for lateral and medial epicondylalgia",
      citation: "ACOEM Elbow Disorders - Lateral and Medial Epicondylalgia Section",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "nsaids_topical": {
      level: "A",
      description: "Strongly Recommended - Topical NSAIDs for epicondylalgia",
      citation: "ACOEM Elbow Disorders - Medication Section",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "nsaids_oral": {
      level: "B",
      description: "Moderately Recommended for acute elbow pain and inflammation",
      citation: "ACOEM Elbow Disorders - Initial Care",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "counterforce_brace": {
      level: "C",
      description: "Recommended for symptomatic relief of epicondylalgia during activity",
      citation: "ACOEM Elbow Disorders - Bracing Section",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "corticosteroid_injection": {
      level: "Not-B",
      description: "Moderately Not Recommended for lateral epicondylalgia - short-term benefit only with worse long-term outcomes",
      citation: "ACOEM Elbow Disorders - Injection Therapy Section",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "prp_injection": {
      level: "I-NR",
      description: "Insufficient Evidence - No Recommendation for PRP in epicondylalgia",
      citation: "ACOEM Elbow Disorders - Injection Therapy Section",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "ulnar_nerve_decompression": {
      level: "B",
      description: "Moderately Recommended for ulnar nerve entrapment with failed conservative treatment",
      citation: "ACOEM Elbow Disorders - Ulnar Nerve Entrapment Section",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "emg_ncv": {
      level: "B",
      description: "Moderately Recommended for suspected ulnar neuropathy when clinical exam inconclusive",
      citation: "ACOEM Elbow Disorders - Diagnostic Studies Section",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    },
    "olecranon_bursitis_aspiration": {
      level: "B",
      description: "Moderately Recommended for symptomatic olecranon bursitis, rule out septic",
      citation: "ACOEM Elbow Disorders - Olecranon Bursitis Section",
      guidelineYear: 2025,
      bodyPart: "Elbow"
    }
  },
  "cervical_thoracic": {
    "physical_therapy": {
      level: "A",
      description: "Strongly Recommended - Strengthening and stabilization exercises for acute, subacute, or chronic cervicothoracic pain",
      citation: "ACOEM Cervical and Thoracic Spine Disorders Guideline, Effective October 17, 2018",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "manipulation": {
      level: "A",
      description: "Strongly Recommended for acute and subacute neck pain without radiculopathy",
      citation: "ACOEM C/T Spine Guidelines - Manual Therapy Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "nsaids": {
      level: "A",
      description: "Strongly Recommended for acute and subacute cervicothoracic pain",
      citation: "ACOEM C/T Spine Guidelines - Medications Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "muscle_relaxants": {
      level: "B",
      description: "Moderately Recommended for short-term use in acute cervical pain with muscle spasm",
      citation: "ACOEM C/T Spine Guidelines - Medications Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "acupuncture": {
      level: "C",
      description: "Recommended for chronic cervicothoracic pain as adjunct therapy",
      citation: "ACOEM C/T Spine Guidelines - Acupuncture Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "cervical_epidural_steroid_injection": {
      level: "C",
      description: "Recommended for cervical radicular pain with documented nerve root compression",
      citation: "ACOEM C/T Spine Guidelines - Injection Therapy Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "mri": {
      level: "B",
      description: "Moderately Recommended when neurological deficits present or surgery considered",
      citation: "ACOEM C/T Spine Guidelines - Diagnostic Imaging",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "xray": {
      level: "B",
      description: "Moderately Recommended for acute pain with red flags or chronic cervicothoracic pain",
      citation: "ACOEM C/T Spine Guidelines - Roentgenograms Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "emg": {
      level: "B",
      description: "Moderately Recommended when MRI equivocal and upper extremity symptoms suggest radiculopathy",
      citation: "ACOEM C/T Spine Guidelines - Electromyography Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "cervical_collar": {
      level: "Not-B",
      description: "Moderately Not Recommended for routine use in acute neck pain",
      citation: "ACOEM C/T Spine Guidelines - Collars Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    },
    "anterior_cervical_discectomy": {
      level: "B",
      description: "Moderately Recommended for cervical radiculopathy with failed conservative treatment 6-12 weeks",
      citation: "ACOEM C/T Spine Guidelines - Surgical Intervention Section",
      guidelineYear: 2018,
      bodyPart: "Cervical/Thoracic Spine"
    }
  },
  "lumbar": {
    "physical_therapy": {
      level: "A",
      description: "Strongly Recommended for subacute and chronic low back pain",
      citation: "ACOEM Low Back Disorders Guideline",
      guidelineYear: 2019,
      bodyPart: "Lumbar Spine"
    },
    "nsaids": {
      level: "A",
      description: "Strongly Recommended as first-line medication for acute low back pain",
      citation: "ACOEM Low Back Disorders Guideline - Medications",
      guidelineYear: 2019,
      bodyPart: "Lumbar Spine"
    },
    "manipulation": {
      level: "A",
      description: "Strongly Recommended for acute and subacute low back pain",
      citation: "ACOEM Low Back Disorders Guideline - Manual Therapy",
      guidelineYear: 2019,
      bodyPart: "Lumbar Spine"
    },
    "lumbar_epidural_injection": {
      level: "B",
      description: "Moderately Recommended for radicular pain with documented disc herniation",
      citation: "ACOEM Low Back Disorders Guideline - Injection Therapy",
      guidelineYear: 2019,
      bodyPart: "Lumbar Spine"
    }
  },
  "shoulder": {
    "physical_therapy": {
      level: "A",
      description: "Strongly Recommended for rotator cuff tendinopathy and impingement",
      citation: "ACOEM Shoulder Disorders Guideline",
      guidelineYear: 2016,
      bodyPart: "Shoulder"
    },
    "corticosteroid_injection": {
      level: "B",
      description: "Moderately Recommended for subacromial impingement/bursitis",
      citation: "ACOEM Shoulder Disorders Guideline - Injection Therapy",
      guidelineYear: 2016,
      bodyPart: "Shoulder"
    },
    "rotator_cuff_repair": {
      level: "B",
      description: "Moderately Recommended for full-thickness tears with functional impairment",
      citation: "ACOEM Shoulder Disorders Guideline - Surgical Section",
      guidelineYear: 2016,
      bodyPart: "Shoulder"
    }
  },
  "knee": {
    "physical_therapy": {
      level: "A",
      description: "Strongly Recommended for knee osteoarthritis and post-operative rehabilitation",
      citation: "ACOEM Knee Disorders Guideline",
      guidelineYear: 2016,
      bodyPart: "Knee"
    },
    "nsaids": {
      level: "A",
      description: "Strongly Recommended for acute knee pain and osteoarthritis",
      citation: "ACOEM Knee Disorders Guideline - Medications",
      guidelineYear: 2016,
      bodyPart: "Knee"
    },
    "hyaluronic_acid_injection": {
      level: "Not-B",
      description: "Moderately Not Recommended for knee osteoarthritis",
      citation: "ACOEM Knee Disorders Guideline - Injection Therapy",
      guidelineYear: 2016,
      bodyPart: "Knee"
    },
    "arthroscopic_debridement": {
      level: "Not-A",
      description: "Strongly Not Recommended for knee osteoarthritis without mechanical symptoms",
      citation: "ACOEM Knee Disorders Guideline - Surgical Section",
      guidelineYear: 2016,
      bodyPart: "Knee"
    },
    "meniscectomy": {
      level: "B",
      description: "Moderately Recommended for mechanical symptoms with confirmed meniscal tear",
      citation: "ACOEM Knee Disorders Guideline - Surgical Section",
      guidelineYear: 2016,
      bodyPart: "Knee"
    }
  },
  "hand_wrist": {
    "splinting": {
      level: "A",
      description: "Strongly Recommended for carpal tunnel syndrome initial treatment",
      citation: "ACOEM Hand, Wrist, and Forearm Disorders Guideline",
      guidelineYear: 2018,
      bodyPart: "Hand/Wrist"
    },
    "carpal_tunnel_release": {
      level: "A",
      description: "Strongly Recommended for moderate-severe CTS with failed conservative treatment",
      citation: "ACOEM Hand/Wrist Guideline - Carpal Tunnel Section",
      guidelineYear: 2018,
      bodyPart: "Hand/Wrist"
    },
    "corticosteroid_injection_cts": {
      level: "B",
      description: "Moderately Recommended for mild-moderate CTS as bridge to surgery or trial",
      citation: "ACOEM Hand/Wrist Guideline - Carpal Tunnel Section",
      guidelineYear: 2018,
      bodyPart: "Hand/Wrist"
    },
    "emg_ncv": {
      level: "A",
      description: "Strongly Recommended for CTS diagnosis confirmation prior to surgery",
      citation: "ACOEM Hand/Wrist Guideline - Diagnostic Studies",
      guidelineYear: 2018,
      bodyPart: "Hand/Wrist"
    }
  }
};

// Helper to get ACOEM recommendation level description
export function getACOEMLevelDescription(level: ACOEMRecommendationLevel): string {
  const descriptions: Record<ACOEMRecommendationLevel, string> = {
    "A": "Strongly Recommended - High-quality evidence supports this intervention",
    "B": "Moderately Recommended - Moderate-quality evidence supports this intervention",
    "C": "Recommended - Lower-quality evidence but consensus supports this intervention",
    "I-R": "Insufficient Evidence - Recommended based on expert consensus",
    "I-NR": "Insufficient Evidence - No recommendation can be made",
    "I-Not": "Insufficient Evidence - Not recommended based on expert consensus",
    "Not-C": "Not Recommended - Lower-quality evidence does not support this intervention",
    "Not-B": "Moderately Not Recommended - Moderate-quality evidence does not support this intervention",
    "Not-A": "Strongly Not Recommended - High-quality evidence does not support this intervention"
  };
  return descriptions[level];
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