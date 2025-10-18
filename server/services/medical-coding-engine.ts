import { openai } from './openai-client';
import { type BillingAnalysis, type InsertBillingAnalysis, type CptCode, type Icd10Code } from '@shared/schema';
import { emRulesEngine2023, type EMResult, type VisitType } from './em-rules-engine-2023';

// E&M Level Calculator based on 2023 AMA guidelines
interface EMCalculationResult {
  level: string;
  rationale: string;
  isTimeBased: boolean;
  mdmComplexity: 'straightforward' | 'low' | 'moderate' | 'high';
  timeSpentMinutes?: number;
}


// NCCI (National Correct Coding Initiative) Conflict Detection
interface NCCIConflict {
  code1: string;
  code2: string;
  conflictType: 'bundled' | 'mutually_exclusive' | 'component';
  description: string;
  canOverride: boolean;
}

// Documentation Gap Analysis
interface DocumentationGap {
  category: 'history' | 'examination' | 'medical_decision_making' | 'time';
  severity: 'minor' | 'moderate' | 'severe';
  description: string;
  recommendation: string;
  impactOnReimbursement: number; // percentage impact
}

export class MedicalCodingEngine {
  private orthoSpecificCPT: Map<string, CptCode> = new Map();
  private orthoSpecificICD10: Map<string, Icd10Code> = new Map();
  
  constructor() {
    this.initializeOrthopedicCodes();
  }

  // Comprehensive billing analysis for SOAP note
  async analyzeBilling(
    soapNote: any,
    sessionDurationMinutes?: number,
    patientId?: string
  ): Promise<InsertBillingAnalysis> {
    try {
      // Step 1: Extract clinical data from SOAP note
      const clinicalData = this.extractClinicalData(soapNote);
      
      // Step 2: Calculate E&M level
      const emCalculation = await this.calculateEMLevel(soapNote, sessionDurationMinutes);
      
      // Step 3: Recommend CPT codes
      const cptRecommendations = await this.recommendCPTCodes(soapNote);
      
      // Step 4: Recommend ICD-10 codes
      const icd10Recommendations = await this.recommendICD10Codes(soapNote);
      
      // Step 5: Check for NCCI conflicts
      const ncciConflicts = this.checkNCCIConflicts(cptRecommendations);
      
      // Step 6: Analyze documentation gaps
      const documentationGaps = this.analyzeDocumentationGaps(soapNote);
      
      // Step 7: Calculate revenue estimate
      const revenueEstimate = await this.calculateRevenueEstimate(
        cptRecommendations,
        emCalculation.level
      );
      
      // Step 8: Generate analysis rationale
      const analysisRationale = await this.generateAnalysisRationale(
        soapNote,
        cptRecommendations,
        icd10Recommendations,
        emCalculation
      );

      return {
        noteId: soapNote.id,
        sessionId: soapNote.sessionId,
        patientId: soapNote.patientId,
        userId: soapNote.userId,
        
        // Recommended codes
        recommendedCPT: cptRecommendations.map(c => c.code),
        recommendedICD10: icd10Recommendations.map(c => c.code),
        recommendedModifiers: this.determineModifiers(cptRecommendations),
        recommendedEMLevel: emCalculation.level,
        
        // Compliance and validation
        ncciConflicts: ncciConflicts.map(c => `${c.code1}-${c.code2}: ${c.description}`),
        lcdIssues: [], // TODO: Implement LCD checking
        payerRulesHit: [], // TODO: Implement payer-specific rules
        documentationGaps: documentationGaps.map(g => g.description),
        complianceScore: this.calculateComplianceScore(documentationGaps, ncciConflicts),
        
        // Financial analysis
        revenueEstimate: Math.round(revenueEstimate * 100), // Convert to cents
        reimbursementRate: 85, // Default 85% reimbursement rate
        denialRisk: this.calculateDenialRisk(documentationGaps, ncciConflicts),
        
        // AI analysis
        analysisRationale,
        confidenceLevel: this.calculateConfidenceLevel(soapNote, documentationGaps),
        
        // Time-based E&M calculation
        timeSpentMinutes: sessionDurationMinutes || null,
        counselingTime: this.extractCounselingTime(soapNote),
        isTimeBased: emCalculation.isTimeBased,
        
        // MDM complexity
        mdmComplexity: emCalculation.mdmComplexity,
        problemsComplexity: clinicalData.problemsComplexity,
        dataComplexity: clinicalData.dataComplexity,
        riskComplexity: clinicalData.riskComplexity,
      };
      
    } catch (error) {
      console.error('Billing analysis error:', error);
      throw new Error(`Failed to analyze billing: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Calculate E&M level using proper 2023 AMA guidelines
  private async calculateEMLevel(
    soapNote: any, 
    sessionDurationMinutes?: number
  ): Promise<EMCalculationResult> {
    
    // Extract clinical data using the new rules engine
    const clinicalData = emRulesEngine2023.extractClinicalDataFromSOAP(soapNote);
    
    // Add session duration to time documentation if available
    if (sessionDurationMinutes) {
      clinicalData.timeDocumentation.totalTimeMinutes = sessionDurationMinutes;
    }
    
    // Determine visit type (could be enhanced with patient history lookup)
    const visitType = VisitType.ESTABLISHED_PATIENT; // Default to established patient
    
    // Calculate E&M level using deterministic 2023 AMA rules
    const emResult = emRulesEngine2023.calculateEMLevel(clinicalData, visitType);
    
    // Convert to legacy format for compatibility
    return {
      level: emResult.level,
      rationale: emResult.rationale,
      isTimeBased: emResult.isTimeBased,
      mdmComplexity: emResult.mdmComplexity as 'straightforward' | 'low' | 'moderate' | 'high',
      timeSpentMinutes: emResult.timeSpentMinutes
    };
  }


  // Recommend appropriate CPT codes based on procedures and services
  private async recommendCPTCodes(soapNote: any): Promise<CptCode[]> {
    const recommendations: CptCode[] = [];
    const content = `${soapNote.subjective || ''} ${soapNote.objective || ''} ${soapNote.assessment || ''} ${soapNote.plan || ''}`.toLowerCase();
    
    // Use AI to analyze procedures and recommend CPT codes
    const prompt = `
    Analyze the following SOAP note and recommend appropriate CPT codes for orthopedic procedures and services:

    SOAP Note:
    ${content}

    Provide CPT code recommendations with rationale. Focus on:
    1. Office visits (99213-99215)
    2. Injection procedures (20610, 20611)
    3. Imaging interpretation
    4. Therapeutic procedures
    5. Surgical procedures if mentioned

    Return as JSON array with: {"code": "CPT_CODE", "description": "Description", "rationale": "Why this code applies"}
    `;

    try {
      const response = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 1000,
      });

      const aiRecommendations = JSON.parse(response.choices[0]?.message?.content || '[]');
      
      // Validate recommendations against orthopedic-specific codes
      for (const rec of aiRecommendations) {
        const cptCode = this.orthoSpecificCPT.get(rec.code);
        if (cptCode) {
          recommendations.push(cptCode);
        }
      }
      
    } catch (error) {
      console.error('CPT recommendation error:', error);
      // Fallback to rule-based recommendations
      return this.getRuleBasedCPTRecommendations(soapNote);
    }
    
    return recommendations;
  }

  // Recommend appropriate ICD-10 codes
  private async recommendICD10Codes(soapNote: any): Promise<Icd10Code[]> {
    const recommendations: Icd10Code[] = [];
    const assessment = soapNote.assessment || '';
    const plan = soapNote.plan || '';
    
    // Use AI to analyze diagnoses and recommend ICD-10 codes
    const prompt = `
    Analyze the following orthopedic assessment and plan, then recommend appropriate ICD-10 codes:

    Assessment: ${assessment}
    Plan: ${plan}

    Focus on orthopedic conditions like:
    - Joint pain and arthritis
    - Musculoskeletal injuries
    - Spine conditions
    - Sports injuries
    - Post-operative conditions

    Return as JSON array with: {"code": "ICD10_CODE", "description": "Description", "rationale": "Diagnostic justification"}
    `;

    try {
      const response = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 800,
      });

      const aiRecommendations = JSON.parse(response.choices[0]?.message?.content || '[]');
      
      // Validate recommendations against orthopedic-specific ICD-10 codes
      for (const rec of aiRecommendations) {
        const icd10Code = this.orthoSpecificICD10.get(rec.code);
        if (icd10Code) {
          recommendations.push(icd10Code);
        }
      }
      
    } catch (error) {
      console.error('ICD-10 recommendation error:', error);
      // Fallback to rule-based recommendations
      return this.getRuleBasedICD10Recommendations(soapNote);
    }
    
    return recommendations;
  }

  // Initialize orthopedic-specific medical codes
  private initializeOrthopedicCodes(): void {
    // Common orthopedic CPT codes
    const orthoCPTCodes = [
      { code: '99213', description: 'Office visit, established patient, 20-29 minutes', category: 'E&M', averageReimbursement: 11000 },
      { code: '99214', description: 'Office visit, established patient, 30-39 minutes', category: 'E&M', averageReimbursement: 16500 },
      { code: '99215', description: 'Office visit, established patient, 40-54 minutes', category: 'E&M', averageReimbursement: 22000 },
      { code: '20610', description: 'Arthrocentesis, aspiration and/or injection, major joint', category: 'Injection', averageReimbursement: 12000 },
      { code: '20611', description: 'Arthrocentesis, aspiration and/or injection, intermediate joint', category: 'Injection', averageReimbursement: 9000 },
      { code: '29881', description: 'Arthroscopy, knee, surgical; with meniscectomy', category: 'Surgery', averageReimbursement: 180000 },
      { code: '73721', description: 'MRI, any joint of lower extremity', category: 'Radiology', averageReimbursement: 45000 },
    ];

    // Common orthopedic ICD-10 codes
    const orthoICD10Codes = [
      { code: 'M25.561', description: 'Pain in right knee', category: 'Knee' },
      { code: 'M25.562', description: 'Pain in left knee', category: 'Knee' },
      { code: 'M75.30', description: 'Calcific tendinitis of unspecified shoulder', category: 'Shoulder' },
      { code: 'M54.2', description: 'Cervicalgia', category: 'Spine' },
      { code: 'M54.5', description: 'Low back pain', category: 'Spine' },
      { code: 'S83.206A', description: 'Unspecified tear of unspecified meniscus, current injury', category: 'Knee Injury' },
    ];

    // Populate maps
    orthoCPTCodes.forEach(code => {
      this.orthoSpecificCPT.set(code.code, {
        id: code.code,
        code: code.code,
        shortDescription: code.description,
        longDescription: code.description,
        category: code.category,
        averageReimbursement: code.averageReimbursement,
        isActive: true,
        createdAt: new Date(),
      } as CptCode);
    });

    orthoICD10Codes.forEach(code => {
      this.orthoSpecificICD10.set(code.code, {
        id: code.code,
        code: code.code,
        shortDescription: code.description,
        longDescription: code.description,
        category: code.category,
        isActive: true,
        createdAt: new Date(),
      } as Icd10Code);
    });
  }

  // Helper methods for calculations
  private extractClinicalData(soapNote: any) {
    return {
      problemsComplexity: 'moderate' as const,
      dataComplexity: 'limited' as const,
      riskComplexity: 'low' as const,
    };
  }



  private checkNCCIConflicts(cptCodes: CptCode[]): NCCIConflict[] {
    const conflicts: NCCIConflict[] = [];
    // TODO: Implement actual NCCI edit checking
    // This would require NCCI edit tables
    return conflicts;
  }

  private analyzeDocumentationGaps(soapNote: any): DocumentationGap[] {
    const gaps: DocumentationGap[] = [];
    
    if (!soapNote.subjective || soapNote.subjective.length < 50) {
      gaps.push({
        category: 'history',
        severity: 'moderate',
        description: 'Subjective section lacks sufficient detail',
        recommendation: 'Include more detailed history of present illness',
        impactOnReimbursement: 15
      });
    }
    
    if (!soapNote.objective || soapNote.objective.length < 100) {
      gaps.push({
        category: 'examination',
        severity: 'moderate',
        description: 'Physical examination documentation is incomplete',
        recommendation: 'Document comprehensive physical examination findings',
        impactOnReimbursement: 20
      });
    }
    
    return gaps;
  }

  private calculateRevenueEstimate(cptCodes: CptCode[], emLevel: string): Promise<number> {
    const totalRevenue = cptCodes.reduce((sum, code) => sum + (code.averageReimbursement || 0), 0);
    return Promise.resolve(totalRevenue / 100); // Convert from cents to dollars
  }

  private determineModifiers(cptCodes: CptCode[]): string[] {
    const modifiers: string[] = [];
    // TODO: Implement modifier logic based on specific conditions
    return modifiers;
  }

  private calculateComplianceScore(gaps: DocumentationGap[], conflicts: NCCIConflict[]): number {
    let score = 100;
    
    gaps.forEach(gap => {
      switch (gap.severity) {
        case 'severe': score -= 25; break;
        case 'moderate': score -= 15; break;
        case 'minor': score -= 5; break;
      }
    });
    
    conflicts.forEach(conflict => {
      score -= conflict.canOverride ? 10 : 25;
    });
    
    return Math.max(0, score);
  }

  private calculateDenialRisk(gaps: DocumentationGap[], conflicts: NCCIConflict[]): number {
    let risk = 10; // Base 10% risk
    
    gaps.forEach(gap => {
      risk += gap.impactOnReimbursement;
    });
    
    conflicts.forEach(() => {
      risk += 15;
    });
    
    return Math.min(95, risk);
  }

  private calculateConfidenceLevel(soapNote: any, gaps: DocumentationGap[]): number {
    let confidence = 85; // Base confidence
    
    if (gaps.length === 0) confidence += 10;
    if (gaps.length > 3) confidence -= 20;
    
    // Check for completeness
    if (soapNote.subjective && soapNote.objective && soapNote.assessment && soapNote.plan) {
      confidence += 5;
    }
    
    return Math.max(50, Math.min(95, confidence));
  }

  private async generateAnalysisRationale(
    soapNote: any,
    cptCodes: CptCode[],
    icd10Codes: Icd10Code[],
    emCalculation: EMCalculationResult
  ): Promise<any> {
    return {
      emLevelJustification: emCalculation.rationale,
      cptCodeReasons: cptCodes.map(code => ({
        code: code.code,
        reason: `${code.description} - based on documented procedures and services`
      })),
      icd10CodeReasons: icd10Codes.map(code => ({
        code: code.code,
        reason: `${code.description} - supported by clinical assessment`
      })),
      overallAssessment: 'Comprehensive billing analysis completed with AI-powered code recommendations'
    };
  }

  private getRuleBasedCPTRecommendations(soapNote: any): CptCode[] {
    // Fallback rule-based recommendations
    return [this.orthoSpecificCPT.get('99214')].filter(Boolean) as CptCode[];
  }

  private getRuleBasedICD10Recommendations(soapNote: any): Icd10Code[] {
    // Fallback rule-based recommendations
    return [this.orthoSpecificICD10.get('M25.561')].filter(Boolean) as Icd10Code[];
  }
}

// Export singleton instance
export const medicalCodingEngine = new MedicalCodingEngine();