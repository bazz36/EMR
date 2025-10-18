/**
 * 2023 AMA E&M Rules Engine - Deterministic Implementation
 * 
 * This engine implements the official 2023 AMA E&M guidelines with:
 * - Proper "2 of 3" MDM complexity determination
 * - Deterministic problem/data/risk assessment tables
 * - Accurate time-based vs MDM-based level selection
 * - Specific documentation requirements validation
 */

// 2023 AMA Problem Complexity Categories
export enum ProblemComplexity {
  MINIMAL = 'minimal',           // Self-limited or minor (e.g., cold, insect bite)
  LOW = 'low',                   // 2+ self-limited, 1 stable chronic illness
  MODERATE = 'moderate',         // 1+ chronic illness with exacerbation/progression, 2+ stable chronic
  HIGH = 'high'                  // 1+ chronic illness with severe exacerbation, acute/chronic illness with systemic symptoms
}

// 2023 AMA Data Complexity Categories  
export enum DataComplexity {
  MINIMAL = 'minimal',           // Category 1: 0-1 points
  LOW = 'low',                   // Category 2: 2 points  
  MODERATE = 'moderate',         // Category 3: 3 points
  HIGH = 'high'                  // Category 3: 4+ points
}

// 2023 AMA Risk of Complications Categories
export enum RiskComplexity {
  MINIMAL = 'minimal',           // Minimal risk of morbidity from additional diagnostic testing or treatment
  LOW = 'low',                   // Low risk of morbidity from additional diagnostic testing or treatment
  MODERATE = 'moderate',         // Moderate risk of morbidity from additional diagnostic testing or treatment
  HIGH = 'high'                  // High risk of morbidity from additional diagnostic testing or treatment
}

// Overall MDM Complexity (determined by 2 of 3 rule)
export enum MDMComplexity {
  STRAIGHTFORWARD = 'straightforward',
  LOW = 'low',
  MODERATE = 'moderate', 
  HIGH = 'high'
}

// E&M Visit Types and Levels
export enum VisitType {
  NEW_PATIENT = 'new_patient',           // 99202-99205
  ESTABLISHED_PATIENT = 'established'    // 99212-99215
}

// Time Thresholds for Time-Based Billing (2023 Guidelines)
export const TIME_THRESHOLDS = {
  [VisitType.NEW_PATIENT]: {
    '99202': { min: 15, max: 29 },
    '99203': { min: 30, max: 44 },
    '99204': { min: 45, max: 59 },
    '99205': { min: 60, max: 74 }
  },
  [VisitType.ESTABLISHED_PATIENT]: {
    '99212': { min: 10, max: 19 },
    '99213': { min: 20, max: 29 },
    '99214': { min: 30, max: 39 },
    '99215': { min: 40, max: 54 }
  }
} as const;

// MDM to E&M Level Mapping
export const MDM_TO_LEVEL_MAP = {
  [VisitType.NEW_PATIENT]: {
    [MDMComplexity.STRAIGHTFORWARD]: '99202',
    [MDMComplexity.LOW]: '99203', 
    [MDMComplexity.MODERATE]: '99204',
    [MDMComplexity.HIGH]: '99205'
  },
  [VisitType.ESTABLISHED_PATIENT]: {
    [MDMComplexity.STRAIGHTFORWARD]: '99212',
    [MDMComplexity.LOW]: '99213',
    [MDMComplexity.MODERATE]: '99214', 
    [MDMComplexity.HIGH]: '99215'
  }
} as const;

export interface EMResult {
  level: string;
  visitType: VisitType;
  isTimeBased: boolean;
  timeSpentMinutes?: number;
  mdmComplexity: MDMComplexity;
  problemComplexity: ProblemComplexity;
  dataComplexity: DataComplexity;
  riskComplexity: RiskComplexity;
  rationale: string;
  documentationRequirements: string[];
  qualifiesForTimeBased: boolean;
  qualifiesForMDMBased: boolean;
  requiresProlonged?: boolean;
  prolongedCode?: string;
  prolongedUnits?: number;
}

export interface ClinicalData {
  problems: Array<{
    description: string;
    type: 'self_limited' | 'stable_chronic' | 'exacerbated_chronic' | 'new_problem' | 'acute_complex';
    complexity: ProblemComplexity;
  }>;
  dataElements: Array<{
    type: 'test_ordered' | 'test_reviewed' | 'external_notes' | 'independent_interpretation' | 'discussion_external_physician';
    description: string;
    points: number;
  }>;
  riskFactors: Array<{
    type: 'medication_management' | 'procedure_risk' | 'illness_injury_threat' | 'social_determinants';
    description: string;
    riskLevel: RiskComplexity;
  }>;
  timeDocumentation: {
    totalTimeMinutes?: number;
    counselingTimeMinutes?: number;
    coordinationTimeMinutes?: number;
    activitiesDocumented: string[];
    hasProperTimeDocumentation: boolean;
  };
}

export class EMRulesEngine2023 {
  
  /**
   * Primary method: Calculate E&M level using 2023 AMA guidelines
   */
  calculateEMLevel(
    clinicalData: ClinicalData,
    visitType: VisitType = VisitType.ESTABLISHED_PATIENT
  ): EMResult {
    
    // Step 1: Assess each MDM component
    const problemComplexity = this.assessProblemComplexity(clinicalData.problems);
    const dataComplexity = this.assessDataComplexity(clinicalData.dataElements);
    const riskComplexity = this.assessRiskComplexity(clinicalData.riskFactors);
    
    // Step 2: Determine overall MDM complexity using "2 of 3" rule
    const mdmComplexity = this.applyTwoOfThreeRule(problemComplexity, dataComplexity, riskComplexity);
    
    // Step 3: Determine if time-based billing is appropriate and beneficial
    const timeBasedAnalysis = this.analyzeTimeBasedBilling(clinicalData.timeDocumentation, visitType);
    const mdmBasedLevel = MDM_TO_LEVEL_MAP[visitType][mdmComplexity];
    
    // Step 4: Choose the higher appropriate level (time-based vs MDM-based)
    const finalResult = this.selectOptimalLevel(timeBasedAnalysis, mdmBasedLevel, visitType);
    
    return {
      ...finalResult,
      visitType,
      mdmComplexity,
      problemComplexity,
      dataComplexity,
      riskComplexity,
      qualifiesForTimeBased: timeBasedAnalysis.qualifies,
      qualifiesForMDMBased: true,
      requiresProlonged: finalResult.requiresProlonged,
      prolongedCode: finalResult.prolongedCode,
      prolongedUnits: finalResult.prolongedUnits,
      documentationRequirements: this.generateDocumentationRequirements(finalResult, clinicalData),
      rationale: this.generateRationale(finalResult, problemComplexity, dataComplexity, riskComplexity, timeBasedAnalysis)
    };
  }

  /**
   * Assess problem complexity based on 2023 AMA problem table
   */
  private assessProblemComplexity(problems: ClinicalData['problems']): ProblemComplexity {
    if (problems.length === 0) return ProblemComplexity.MINIMAL;
    
    const highComplexityProblems = problems.filter(p => 
      p.type === 'acute_complex' || 
      (p.type === 'exacerbated_chronic' && p.description.toLowerCase().includes('severe'))
    );
    
    const moderateComplexityProblems = problems.filter(p =>
      p.type === 'exacerbated_chronic' ||
      p.type === 'new_problem' ||
      (p.type === 'stable_chronic' && problems.filter(sp => sp.type === 'stable_chronic').length >= 2)
    );
    
    const lowComplexityProblems = problems.filter(p =>
      (p.type === 'self_limited' && problems.filter(sp => sp.type === 'self_limited').length >= 2) ||
      (p.type === 'stable_chronic' && problems.filter(sp => sp.type === 'stable_chronic').length === 1)
    );
    
    // Apply 2023 AMA problem complexity hierarchy
    if (highComplexityProblems.length >= 1) return ProblemComplexity.HIGH;
    if (moderateComplexityProblems.length >= 1) return ProblemComplexity.MODERATE;
    if (lowComplexityProblems.length >= 1) return ProblemComplexity.LOW;
    
    return ProblemComplexity.MINIMAL;
  }

  /**
   * Assess data complexity using 2023 AMA data categories and point system
   */
  private assessDataComplexity(dataElements: ClinicalData['dataElements']): DataComplexity {
    const totalPoints = dataElements.reduce((sum, element) => sum + element.points, 0);
    
    // 2023 AMA Data Point Categories:
    // Category 1: Tests ordered, reviewed, or independent interpretation (1 point each, max 2)
    // Category 2: Independent historian discussion (1 point)  
    // Category 3: Discussion with external physician (2 points)
    
    if (totalPoints >= 4) return DataComplexity.HIGH;
    if (totalPoints === 3) return DataComplexity.MODERATE;
    if (totalPoints === 2) return DataComplexity.LOW;
    
    return DataComplexity.MINIMAL;
  }

  /**
   * Assess risk complexity using 2023 AMA risk table
   */
  private assessRiskComplexity(riskFactors: ClinicalData['riskFactors']): RiskComplexity {
    if (riskFactors.length === 0) return RiskComplexity.MINIMAL;
    
    // Find highest risk level among all factors
    const riskLevels = riskFactors.map(factor => factor.riskLevel);
    
    if (riskLevels.includes(RiskComplexity.HIGH)) return RiskComplexity.HIGH;
    if (riskLevels.includes(RiskComplexity.MODERATE)) return RiskComplexity.MODERATE;
    if (riskLevels.includes(RiskComplexity.LOW)) return RiskComplexity.LOW;
    
    return RiskComplexity.MINIMAL;
  }

  /**
   * Apply 2023 AMA "2 of 3" rule for MDM complexity determination
   */
  private applyTwoOfThreeRule(
    problemComplexity: ProblemComplexity,
    dataComplexity: DataComplexity, 
    riskComplexity: RiskComplexity
  ): MDMComplexity {
    
    // Convert to numeric values for easier comparison
    const getComplexityValue = (complexity: ProblemComplexity | DataComplexity | RiskComplexity): number => {
      if (complexity === 'minimal') return 0;
      if (complexity === 'low') return 1;
      if (complexity === 'moderate') return 2;
      if (complexity === 'high') return 3;
      return 0;
    };
    
    const values = [
      getComplexityValue(problemComplexity),
      getComplexityValue(dataComplexity),
      getComplexityValue(riskComplexity)
    ].sort((a, b) => b - a); // Sort descending
    
    // Take the middle value (2nd highest) per 2023 AMA guidelines
    const determiningValue = values[1];
    
    switch (determiningValue) {
      case 3: return MDMComplexity.HIGH;
      case 2: return MDMComplexity.MODERATE;
      case 1: return MDMComplexity.LOW;
      default: return MDMComplexity.STRAIGHTFORWARD;
    }
  }

  /**
   * Analyze time-based billing eligibility and level per 2021/2023 guidelines
   */
  private analyzeTimeBasedBilling(
    timeDoc: ClinicalData['timeDocumentation'],
    visitType: VisitType
  ): { qualifies: boolean; level?: string; timeSpent?: number; requiresProlonged?: boolean; prolongedCode?: string; prolongedUnits?: number } {
    
    // Must have total time documented (2021/2023 guidelines - no counseling threshold required)
    if (!timeDoc.totalTimeMinutes) {
      return { qualifies: false };
    }
    
    const thresholds = TIME_THRESHOLDS[visitType];
    const totalTime = timeDoc.totalTimeMinutes;
    
    // Check for prolonged services beyond highest level
    const highestLevel = visitType === VisitType.NEW_PATIENT ? '99205' : '99215';
    const highestThreshold = visitType === VisitType.NEW_PATIENT 
      ? TIME_THRESHOLDS[VisitType.NEW_PATIENT]['99205']
      : TIME_THRESHOLDS[VisitType.ESTABLISHED_PATIENT]['99215'];
    
    // Calculate prolonged services per 2021/2023 guidelines
    const prolongedThreshold = visitType === VisitType.NEW_PATIENT 
      ? highestThreshold.max + 15  // 74 + 15 = 89 minutes for first 99417 unit
      : highestThreshold.max + 15; // 54 + 15 = 69 minutes for first G2212 unit
    
    if (totalTime >= prolongedThreshold) {
      // Calculate number of prolonged units (each 15-minute increment)
      const baseTime = highestThreshold.max;
      const excessTime = totalTime - baseTime;
      const prolongedUnits = Math.floor(excessTime / 15);
      
      const prolongedCode = visitType === VisitType.NEW_PATIENT ? '99417' : 'G2212';
      return {
        qualifies: true,
        level: highestLevel,
        timeSpent: totalTime,
        requiresProlonged: true,
        prolongedCode,
        prolongedUnits
      };
    }
    
    // Handle time between highest level max and prolonged threshold
    if (totalTime > highestThreshold.max) {
      return {
        qualifies: true,
        level: highestLevel,
        timeSpent: totalTime,
        requiresProlonged: false
      };
    }
    
    // Find appropriate level based on total time
    for (const [level, range] of Object.entries(thresholds)) {
      if (totalTime >= range.min && totalTime <= range.max) {
        return {
          qualifies: true,
          level,
          timeSpent: totalTime,
          requiresProlonged: false
        };
      }
    }
    
    return { qualifies: false };
  }

  /**
   * Select optimal E&M level (time-based vs MDM-based)
   */
  private selectOptimalLevel(
    timeBasedAnalysis: { qualifies: boolean; level?: string; timeSpent?: number; requiresProlonged?: boolean; prolongedCode?: string; prolongedUnits?: number },
    mdmBasedLevel: string,
    visitType: VisitType
  ): { level: string; isTimeBased: boolean; timeSpentMinutes?: number; requiresProlonged?: boolean; prolongedCode?: string; prolongedUnits?: number } {
    
    if (!timeBasedAnalysis.qualifies) {
      return {
        level: mdmBasedLevel,
        isTimeBased: false,
        requiresProlonged: false
      };
    }
    
    // Compare levels and choose higher reimbursement
    const levelValues: Record<string, number> = {
      '99202': 1, '99203': 2, '99204': 3, '99205': 4,
      '99212': 1, '99213': 2, '99214': 3, '99215': 4
    };
    
    const timeBasedValue = levelValues[timeBasedAnalysis.level!] || 0;
    const mdmBasedValue = levelValues[mdmBasedLevel] || 0;
    
    if (timeBasedValue > mdmBasedValue) {
      return {
        level: timeBasedAnalysis.level!,
        isTimeBased: true,
        timeSpentMinutes: timeBasedAnalysis.timeSpent,
        requiresProlonged: timeBasedAnalysis.requiresProlonged,
        prolongedCode: timeBasedAnalysis.prolongedCode,
        prolongedUnits: timeBasedAnalysis.prolongedUnits
      };
    }
    
    return {
      level: mdmBasedLevel,
      isTimeBased: false,
      requiresProlonged: false
    };
  }

  /**
   * Generate specific documentation requirements for the selected level
   */
  private generateDocumentationRequirements(
    result: { level: string; isTimeBased: boolean; timeSpentMinutes?: number; requiresProlonged?: boolean; prolongedCode?: string; prolongedUnits?: number },
    clinicalData: ClinicalData
  ): string[] {
    const requirements: string[] = [];
    
    if (result.isTimeBased) {
      requirements.push(`Document total time spent: ${result.timeSpentMinutes} minutes on date of service`);
      requirements.push('Document specific activities performed during the encounter');
      if (result.requiresProlonged && result.prolongedUnits) {
        requirements.push(`Add ${result.prolongedUnits} unit(s) of prolonged service code ${result.prolongedCode}`);
        requirements.push('Document additional time spent and activities beyond the base service');
      }
    } else {
      requirements.push('Document medical decision making complexity');
      requirements.push('Document problem assessment and management');
      if (clinicalData.dataElements.length > 0) {
        requirements.push('Document data reviewed and analysis');
      }
      if (clinicalData.riskFactors.length > 0) {
        requirements.push('Document risk assessment and management');
      }
    }
    
    return requirements;
  }

  /**
   * Generate detailed rationale for the E&M level determination
   */
  private generateRationale(
    result: { level: string; isTimeBased: boolean; timeSpentMinutes?: number; requiresProlonged?: boolean; prolongedCode?: string; prolongedUnits?: number },
    problemComplexity: ProblemComplexity,
    dataComplexity: DataComplexity,
    riskComplexity: RiskComplexity,
    timeBasedAnalysis: { qualifies: boolean; level?: string; timeSpent?: number; requiresProlonged?: boolean; prolongedCode?: string; prolongedUnits?: number }
  ): string {
    
    if (result.isTimeBased) {
      let rationale = `Time-based E&M level ${result.level}: ${result.timeSpentMinutes} minutes total time on date of service per 2021/2023 AMA guidelines.`;
      if (result.requiresProlonged && result.prolongedUnits) {
        rationale += ` Additional ${result.prolongedUnits} unit(s) of prolonged service code ${result.prolongedCode} required for time beyond standard level.`;
      }
      return rationale;
    }
    
    return `MDM-based E&M level ${result.level}: Problems (${problemComplexity}), Data (${dataComplexity}), Risk (${riskComplexity}). Overall complexity determined by 2 of 3 rule per 2023 AMA guidelines.`;
  }

  /**
   * Extract clinical data from SOAP note text using pattern recognition
   */
  extractClinicalDataFromSOAP(soapNote: any): ClinicalData {
    const content = `${soapNote.subjective || ''} ${soapNote.objective || ''} ${soapNote.assessment || ''} ${soapNote.plan || ''}`;
    
    return {
      problems: this.extractProblems(content, soapNote.assessment || ''),
      dataElements: this.extractDataElements(content),
      riskFactors: this.extractRiskFactors(content, soapNote.plan || ''),
      timeDocumentation: this.extractTimeDocumentation(content)
    };
  }

  private extractProblems(content: string, assessment: string): ClinicalData['problems'] {
    const problems: ClinicalData['problems'] = [];
    
    // Pattern recognition for different problem types
    const patterns = {
      acute_complex: /acute|emergent|urgent|severe|critical/i,
      exacerbated_chronic: /exacerbation|flare|worsening|progression/i,
      stable_chronic: /stable|chronic|ongoing|maintained/i,
      self_limited: /minor|mild|self.limited|resolving/i
    };
    
    // Extract numbered diagnoses or problem lists
    const diagnosisMatches = assessment.match(/\d+\.?\s*([^\n.]+)/g) || [assessment];
    
    diagnosisMatches.forEach(diagnosis => {
      let type: 'self_limited' | 'stable_chronic' | 'exacerbated_chronic' | 'new_problem' | 'acute_complex' = 'new_problem';
      let complexity = ProblemComplexity.LOW;
      
      if (patterns.acute_complex.test(diagnosis)) {
        type = 'acute_complex';
        complexity = ProblemComplexity.HIGH;
      } else if (patterns.exacerbated_chronic.test(diagnosis)) {
        type = 'exacerbated_chronic';
        complexity = ProblemComplexity.MODERATE;
      } else if (patterns.stable_chronic.test(diagnosis)) {
        type = 'stable_chronic';
        complexity = ProblemComplexity.LOW;
      } else if (patterns.self_limited.test(diagnosis)) {
        type = 'self_limited';
        complexity = ProblemComplexity.MINIMAL;
      }
      
      problems.push({
        description: diagnosis.trim(),
        type,
        complexity
      });
    });
    
    return problems;
  }

  private extractDataElements(content: string): ClinicalData['dataElements'] {
    const elements: ClinicalData['dataElements'] = [];
    
    // Pattern recognition for data elements
    if (/ordered|requested|sent for|scheduled/.test(content.toLowerCase())) {
      elements.push({
        type: 'test_ordered',
        description: 'Diagnostic tests ordered',
        points: 1
      });
    }
    
    if (/reviewed|analyzed|interpreted|results/.test(content.toLowerCase())) {
      elements.push({
        type: 'test_reviewed',
        description: 'Test results reviewed',
        points: 1
      });
    }
    
    if (/prior records|previous|outside/.test(content.toLowerCase())) {
      elements.push({
        type: 'external_notes',
        description: 'External records reviewed',
        points: 1
      });
    }
    
    if (/independent interpretation|personal review/.test(content.toLowerCase())) {
      elements.push({
        type: 'independent_interpretation',
        description: 'Independent interpretation performed',
        points: 1
      });
    }
    
    if (/discussed with|consulted|contacted/.test(content.toLowerCase())) {
      elements.push({
        type: 'discussion_external_physician',
        description: 'Discussion with external physician',
        points: 2
      });
    }
    
    return elements;
  }

  private extractRiskFactors(content: string, plan: string): ClinicalData['riskFactors'] {
    const factors: ClinicalData['riskFactors'] = [];
    
    // High risk indicators
    if (/surgery|surgical|operative/.test(plan.toLowerCase())) {
      factors.push({
        type: 'procedure_risk',
        description: 'Surgical intervention planned',
        riskLevel: RiskComplexity.HIGH
      });
    }
    
    // Moderate risk indicators
    if (/injection|procedure|steroid/.test(plan.toLowerCase())) {
      factors.push({
        type: 'procedure_risk',
        description: 'Invasive procedure planned',
        riskLevel: RiskComplexity.MODERATE
      });
    }
    
    // Medication management
    if (/prescription|medication|drug/.test(plan.toLowerCase())) {
      const riskLevel = /controlled|narcotic|opioid/.test(plan.toLowerCase()) 
        ? RiskComplexity.MODERATE 
        : RiskComplexity.LOW;
      
      factors.push({
        type: 'medication_management',
        description: 'Prescription drug management',
        riskLevel
      });
    }
    
    return factors;
  }

  private extractTimeDocumentation(content: string): ClinicalData['timeDocumentation'] {
    const timeMatch = content.match(/(\d+)\s*minutes?/i);
    const counselingMatch = content.match(/(\d+)\s*minutes?\s*(counseling|discussion|education)/i);
    
    return {
      totalTimeMinutes: timeMatch ? parseInt(timeMatch[1]) : undefined,
      counselingTimeMinutes: counselingMatch ? parseInt(counselingMatch[1]) : undefined,
      coordinationTimeMinutes: 0,
      activitiesDocumented: [],
      hasProperTimeDocumentation: !!timeMatch  // Remove counseling dependency per 2021/2023 guidelines
    };
  }
}

export const emRulesEngine2023 = new EMRulesEngine2023();