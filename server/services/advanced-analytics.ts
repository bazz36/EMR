import OpenAI from 'openai';
import { storage } from '../db-storage';
import { db } from '../db';
import { transcriptionSessions, patientOutcomes, careTeamMembers, physicianDecisions, soapNotes } from '@shared/schema';
import { eq, and, gte, lte, sql, desc } from 'drizzle-orm';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export interface ProviderPerformanceMetrics {
  totalSessions: number;
  averageSessionDuration: number;
  documentationQuality: number;
  patientSatisfactionScore: number;
  clinicalAccuracy: number;
  billingOptimization: number;
  timeEfficiency: number;
  voiceCommandUsage: number;
  trendsOverTime: {
    date: string;
    sessions: number;
    quality: number;
    efficiency: number;
  }[];
}

export interface OutcomeAnalytics {
  totalOutcomes: number;
  averageSuccessRate: number;
  averagePainReduction: number;
  returnToWorkRate: number;
  patientSatisfaction: number;
  complicationRate: number;
  topTreatments: Array<{
    treatmentType: string;
    successRate: number;
    totalCases: number;
  }>;
  trendsOverTime: {
    date: string;
    outcomes: number;
    successRate: number;
  }[];
}

export interface CollaborationStats {
  totalTeamMembers: number;
  activeCollaborations: number;
  sharedPatients: number;
  teamEffectiveness: number;
}

export interface ClinicalInsightsReport {
  commonDiagnoses: Array<{
    diagnosis: string;
    frequency: number;
    averageSessionTime: number;
    complications: string[];
  }>;
  procedureOutcomes: Array<{
    procedure: string;
    successRate: number;
    recommendedImprovements: string[];
  }>;
  riskFactorAnalysis: {
    highRiskPatterns: string[];
    preventableComplications: string[];
    earlyWarningSignals: string[];
  };
  populationHealthInsights: {
    ageGroupTrends: Record<string, any>;
    seasonalPatterns: Record<string, any>;
    geographicInsights: Record<string, any>;
  };
}

export interface PredictiveAnalytics {
  patientOutcomePredictions: Array<{
    patientId: number;
    predictedOutcome: string;
    confidence: number;
    riskFactors: string[];
    recommendations: string[];
  }>;
  resourceOptimization: {
    staffingRecommendations: string[];
    equipmentUtilization: string[];
    scheduleOptimization: string[];
  };
  clinicalTrends: {
    emergingPatterns: string[];
    qualityImprovement: string[];
    riskPrevention: string[];
  };
}

export class AdvancedAnalyticsService {
  async generateProviderPerformanceReport(
    userId: string,
    timeRange: { start: Date; end: Date }
  ): Promise<ProviderPerformanceMetrics> {
    try {
      // Query sessions for the provider in the time range
      const sessions = await db
        .select()
        .from(transcriptionSessions)
        .where(
          and(
            eq(transcriptionSessions.userId, userId),
            gte(transcriptionSessions.createdAt, timeRange.start),
            lte(transcriptionSessions.createdAt, timeRange.end)
          )
        );

      const totalSessions = sessions.length;

      // Calculate average session duration (in minutes)
      const averageSessionDuration =
        totalSessions > 0
          ? sessions.reduce((sum, s) => sum + (s.duration || 0), 0) / totalSessions
          : 0;

      // Calculate documentation quality based on word count and confidence
      const documentationQuality =
        totalSessions > 0
          ? sessions.reduce((sum, s) => {
              const wordScore = Math.min((s.wordCount || 0) / 500, 1) * 50;
              const confidenceScore = (s.confidence || 0) * 50;
              return sum + wordScore + confidenceScore;
            }, 0) / totalSessions
          : 0;

      // Get patient satisfaction from outcomes
      const outcomes = await db
        .select()
        .from(patientOutcomes)
        .where(
          and(
            eq(patientOutcomes.userId, userId),
            gte(patientOutcomes.createdAt, timeRange.start),
            lte(patientOutcomes.createdAt, timeRange.end)
          )
        );

      const patientSatisfactionScore =
        outcomes.length > 0
          ? outcomes.reduce((sum, o) => sum + (o.patientSatisfaction || 0), 0) / outcomes.length
          : 0;

      // Calculate clinical accuracy from completed SOAP notes
      const completedSessions = sessions.filter((s) => s.status === 'completed');
      const clinicalAccuracy = (completedSessions.length / (totalSessions || 1)) * 100;

      // Calculate billing optimization (sessions with complete billing codes)
      const sessionsWithBilling = await db
        .select()
        .from(soapNotes)
        .where(
          and(
            eq(soapNotes.userId, userId),
            gte(soapNotes.createdAt, timeRange.start),
            lte(soapNotes.createdAt, timeRange.end)
          )
        );

      const billingOptimization =
        sessionsWithBilling.length > 0
          ? (sessionsWithBilling.filter(
              (n) => n.cptCodes && n.cptCodes.length > 0 && n.primaryDiagnosis
            ).length /
              sessionsWithBilling.length) *
            100
          : 0;

      // Time efficiency based on session duration vs complexity
      const timeEfficiency =
        totalSessions > 0
          ? sessions.reduce((sum, s) => {
              const expectedDuration = (s.wordCount || 0) / 150; // ~150 words/min speaking rate
              const efficiency =
                expectedDuration > 0 ? Math.min(expectedDuration / ((s.duration || 1) / 60), 1.5) : 1;
              return sum + efficiency * 66.7;
            }, 0) / totalSessions
          : 0;

      // Trends over time (group by day)
      const trendsMap = new Map<string, { sessions: number; qualitySum: number; efficiencySum: number }>();
      sessions.forEach((s) => {
        const dateKey = s.createdAt.toISOString().split('T')[0];
        const existing = trendsMap.get(dateKey) || { sessions: 0, qualitySum: 0, efficiencySum: 0 };
        const wordScore = Math.min((s.wordCount || 0) / 500, 1) * 50;
        const confidenceScore = (s.confidence || 0) * 50;
        const quality = wordScore + confidenceScore;
        const expectedDuration = (s.wordCount || 0) / 150;
        const efficiency =
          expectedDuration > 0 ? Math.min(expectedDuration / ((s.duration || 1) / 60), 1.5) * 66.7 : 50;
        trendsMap.set(dateKey, {
          sessions: existing.sessions + 1,
          qualitySum: existing.qualitySum + quality,
          efficiencySum: existing.efficiencySum + efficiency,
        });
      });

      const trendsOverTime = Array.from(trendsMap.entries())
        .map(([date, data]) => ({
          date,
          sessions: data.sessions,
          quality: data.qualitySum / data.sessions,
          efficiency: data.efficiencySum / data.sessions,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      // Voice command usage - estimate from session engagement (duration > 0 and meaningful content)
      const voiceCommandUsage =
        totalSessions > 0
          ? (sessions.filter((s) => (s.duration || 0) > 0 && (s.wordCount || 0) > 50).length /
              totalSessions) *
            100
          : 0;

      return {
        totalSessions,
        averageSessionDuration,
        documentationQuality,
        patientSatisfactionScore,
        clinicalAccuracy,
        billingOptimization,
        timeEfficiency,
        voiceCommandUsage,
        trendsOverTime,
      };
    } catch (error) {
      console.error("Provider performance report error:", error);
      throw error;
    }
  }

  async generateOutcomeAnalytics(
    userId: string,
    timeRange: { start: Date; end: Date }
  ): Promise<OutcomeAnalytics> {
    try {
      const outcomes = await db
        .select()
        .from(patientOutcomes)
        .where(
          and(
            eq(patientOutcomes.userId, userId),
            gte(patientOutcomes.createdAt, timeRange.start),
            lte(patientOutcomes.createdAt, timeRange.end)
          )
        );

      const totalOutcomes = outcomes.length;

      // Calculate average success rate (based on pain reduction and functional status)
      const successfulOutcomes = outcomes.filter((o) => {
        const painImproved = o.painLevelBefore !== null && o.painLevelAfter !== null && 
                            o.painLevelAfter < o.painLevelBefore;
        const goodFunctionalStatus = o.functionalStatus === 'normal' || o.functionalStatus === 'mild limitation';
        return painImproved || goodFunctionalStatus;
      });
      const averageSuccessRate =
        totalOutcomes > 0 ? (successfulOutcomes.length / totalOutcomes) * 100 : 0;

      // Calculate average pain reduction
      const outcomesWithPain = outcomes.filter(
        (o) => o.painLevelBefore !== null && o.painLevelAfter !== null
      );
      const averagePainReduction =
        outcomesWithPain.length > 0
          ? outcomesWithPain.reduce(
              (sum, o) => sum + ((o.painLevelBefore! - o.painLevelAfter!) / 10) * 100,
              0
            ) / outcomesWithPain.length
          : 0;

      // Calculate return to work rate
      const returnToWorkRate =
        totalOutcomes > 0
          ? (outcomes.filter((o) => o.returnedToWork).length / totalOutcomes) * 100
          : 0;

      // Patient satisfaction
      const outcomesWithSatisfaction = outcomes.filter((o) => o.patientSatisfaction !== null);
      const patientSatisfaction =
        outcomesWithSatisfaction.length > 0
          ? outcomesWithSatisfaction.reduce((sum, o) => sum + (o.patientSatisfaction! / 10) * 100, 0) /
            outcomesWithSatisfaction.length
          : 0;

      // Complication rate
      const complicationRate =
        totalOutcomes > 0
          ? (outcomes.filter((o) => o.complications && o.complications.length > 0).length /
              totalOutcomes) *
            100
          : 0;

      // Top treatments by success rate
      const treatmentMap = new Map<
        string,
        { improved: number; total: number }
      >();
      outcomes.forEach((o) => {
        const treatment = o.treatmentType || 'Unknown';
        const existing = treatmentMap.get(treatment) || { improved: 0, total: 0 };
        const painImproved = o.painLevelBefore !== null && o.painLevelAfter !== null && 
                            o.painLevelAfter < o.painLevelBefore;
        const goodFunctionalStatus = o.functionalStatus === 'normal' || o.functionalStatus === 'mild limitation';
        const isImproved = painImproved || goodFunctionalStatus;
        treatmentMap.set(treatment, {
          improved: existing.improved + (isImproved ? 1 : 0),
          total: existing.total + 1,
        });
      });

      const topTreatments = Array.from(treatmentMap.entries())
        .map(([treatmentType, data]) => ({
          treatmentType,
          successRate: (data.improved / data.total) * 100,
          totalCases: data.total,
        }))
        .sort((a, b) => b.successRate - a.successRate)
        .slice(0, 10);

      // Trends over time
      const trendsMap = new Map<string, { outcomes: number; improved: number }>();
      outcomes.forEach((o) => {
        const dateKey = o.createdAt.toISOString().split('T')[0];
        const existing = trendsMap.get(dateKey) || { outcomes: 0, improved: 0 };
        const painImproved = o.painLevelBefore !== null && o.painLevelAfter !== null && 
                            o.painLevelAfter < o.painLevelBefore;
        const goodFunctionalStatus = o.functionalStatus === 'normal' || o.functionalStatus === 'mild limitation';
        const isImproved = painImproved || goodFunctionalStatus;
        trendsMap.set(dateKey, {
          outcomes: existing.outcomes + 1,
          improved: existing.improved + (isImproved ? 1 : 0),
        });
      });

      const trendsOverTime = Array.from(trendsMap.entries())
        .map(([date, data]) => ({
          date,
          outcomes: data.outcomes,
          successRate: (data.improved / data.outcomes) * 100,
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      return {
        totalOutcomes,
        averageSuccessRate,
        averagePainReduction,
        returnToWorkRate,
        patientSatisfaction,
        complicationRate,
        topTreatments,
        trendsOverTime,
      };
    } catch (error) {
      console.error("Outcome analytics error:", error);
      throw error;
    }
  }

  async generateCollaborationStats(userId: string): Promise<CollaborationStats> {
    try {
      // Get team members where user is the primary physician
      const teamMembers = await db
        .select()
        .from(careTeamMembers)
        .where(eq(careTeamMembers.userId, userId));

      const totalTeamMembers = teamMembers.length;

      // Get active team members
      const activeCollaborations = teamMembers.filter((m) => m.status === 'active').length;

      // Get shared patients count
      const sharedPatientAccess = await storage.getSharedPatientAccess(userId);
      const sharedPatientsCount = sharedPatientAccess?.length || 0;

      // Team effectiveness (based on active vs total)
      const teamEffectiveness =
        totalTeamMembers > 0 ? (activeCollaborations / totalTeamMembers) * 100 : 0;

      return {
        totalTeamMembers,
        activeCollaborations,
        sharedPatients: sharedPatientsCount,
        teamEffectiveness,
      };
    } catch (error) {
      console.error("Collaboration stats error:", error);
      throw error;
    }
  }

  async generateClinicalInsightsReport(
    userId: string,
    timeRange: { start: Date; end: Date }
  ): Promise<ClinicalInsightsReport> {
    try {
      // Get sessions for diagnosis patterns
      const sessions = await db
        .select()
        .from(transcriptionSessions)
        .where(
          and(
            eq(transcriptionSessions.userId, userId),
            gte(transcriptionSessions.createdAt, timeRange.start),
            lte(transcriptionSessions.createdAt, timeRange.end)
          )
        );

      // Get outcomes for procedure analysis
      const outcomes = await db
        .select()
        .from(patientOutcomes)
        .where(
          and(
            eq(patientOutcomes.userId, userId),
            gte(patientOutcomes.createdAt, timeRange.start),
            lte(patientOutcomes.createdAt, timeRange.end)
          )
        );

      // Common diagnoses
      const diagnosisMap = new Map<
        string,
        { frequency: number; totalTime: number; complications: Set<string> }
      >();
      sessions.forEach((s) => {
        const diagnosis = s.chiefComplaint || 'Unknown';
        const existing = diagnosisMap.get(diagnosis) || {
          frequency: 0,
          totalTime: 0,
          complications: new Set<string>(),
        };
        diagnosisMap.set(diagnosis, {
          frequency: existing.frequency + 1,
          totalTime: existing.totalTime + (s.duration || 0),
          complications: existing.complications,
        });
      });

      const commonDiagnoses = Array.from(diagnosisMap.entries())
        .map(([diagnosis, data]) => ({
          diagnosis,
          frequency: data.frequency,
          averageSessionTime: data.totalTime / data.frequency,
          complications: Array.from(data.complications),
        }))
        .sort((a, b) => b.frequency - a.frequency)
        .slice(0, 10);

      // Procedure outcomes (note: duration data not available in patientOutcomes, would need session linkage)
      const procedureMap = new Map<
        string,
        { successful: number; total: number }
      >();
      outcomes.forEach((o) => {
        const procedure = o.procedure || 'Unknown';
        const existing = procedureMap.get(procedure) || { successful: 0, total: 0 };
        const painImproved = o.painLevelBefore !== null && o.painLevelAfter !== null && 
                            o.painLevelAfter < o.painLevelBefore;
        const goodFunctionalStatus = o.functionalStatus === 'normal' || o.functionalStatus === 'mild limitation';
        const isSuccessful = painImproved || goodFunctionalStatus;
        procedureMap.set(procedure, {
          successful: existing.successful + (isSuccessful ? 1 : 0),
          total: existing.total + 1,
        });
      });

      const procedureOutcomes = Array.from(procedureMap.entries())
        .map(([procedure, data]) => {
          const successRate = (data.successful / data.total) * 100;
          return {
            procedure,
            successRate,
            recommendedImprovements: successRate < 80 
              ? ['Consider alternative approaches', 'Enhanced patient selection'] 
              : ['Maintain current protocols'],
          };
        })
        .sort((a, b) => {
          const aData = procedureMap.get(a.procedure);
          const bData = procedureMap.get(b.procedure);
          return (bData?.total || 0) - (aData?.total || 0);
        })
        .slice(0, 10);

      // Risk factor analysis
      const highRiskPatterns: string[] = [];
      const preventableComplications: string[] = [];
      const earlyWarningSignals: string[] = [];

      outcomes.forEach((o) => {
        if (o.complications && o.complications.trim().length > 0) {
          preventableComplications.push(o.complications);
        }
      });

      return {
        commonDiagnoses,
        procedureOutcomes,
        riskFactorAnalysis: {
          highRiskPatterns: Array.from(new Set(highRiskPatterns)),
          preventableComplications: Array.from(new Set(preventableComplications)),
          earlyWarningSignals: Array.from(new Set(earlyWarningSignals)),
        },
        populationHealthInsights: {
          ageGroupTrends: {},
          seasonalPatterns: {},
          geographicInsights: {},
        },
      };
    } catch (error) {
      console.error("Clinical insights report error:", error);
      throw error;
    }
  }

  async generatePredictiveAnalytics(
    patientData: any[],
    historicalOutcomes: any[]
  ): Promise<PredictiveAnalytics> {
    try {
      const prompt = `
As a predictive analytics expert in orthopedic medicine, analyze patient data and historical outcomes to generate predictions:

PATIENT DATA: ${JSON.stringify(patientData.slice(0, 5), null, 2)}
HISTORICAL OUTCOMES: ${JSON.stringify(historicalOutcomes.slice(0, 5), null, 2)}

Generate predictions for:
1. Patient outcome predictions with confidence scores
2. Resource optimization recommendations
3. Clinical trend analysis

Return JSON with actionable predictive insights that can improve patient care and operational efficiency.

Structure:
{
  "patientOutcomePredictions": [
    {
      "patientId": number,
      "predictedOutcome": "string",
      "confidence": number,
      "riskFactors": ["string"],
      "recommendations": ["string"]
    }
  ],
  "resourceOptimization": {
    "staffingRecommendations": ["string"],
    "equipmentUtilization": ["string"],
    "scheduleOptimization": ["string"]
  },
  "clinicalTrends": {
    "emergingPatterns": ["string"],
    "qualityImprovement": ["string"],
    "riskPrevention": ["string"]
  }
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.4,
        max_tokens: 2500
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      try {
        return JSON.parse(content);
      } catch (parseError) {
        // Return empty predictions if parsing fails
        return {
          patientOutcomePredictions: [],
          resourceOptimization: {
            staffingRecommendations: [],
            equipmentUtilization: [],
            scheduleOptimization: []
          },
          clinicalTrends: {
            emergingPatterns: [],
            qualityImprovement: [],
            riskPrevention: []
          }
        };
      }
    } catch (error) {
      console.error("Predictive analytics error:", error);
      throw error;
    }
  }

  async generateComplianceReport(
    practiceData: any,
    timeRange: { start: Date; end: Date }
  ): Promise<{
    overallScore: number;
    areas: Array<{
      category: string;
      score: number;
      issues: string[];
      recommendations: string[];
    }>;
    riskAssessment: {
      level: 'low' | 'medium' | 'high';
      factors: string[];
      mitigationSteps: string[];
    };
  }> {
    try {
      const prompt = `
As a healthcare compliance expert, assess practice compliance across key areas:

PRACTICE DATA: ${JSON.stringify(practiceData, null, 2)}

Evaluate compliance in:
1. Documentation standards (HIPAA, medical records)
2. Billing accuracy (CPT codes, diagnosis codes)
3. Patient safety protocols
4. Quality measures
5. Regulatory requirements

Generate a comprehensive compliance report with scores, issues, and recommendations.

Return JSON:
{
  "overallScore": number,
  "areas": [
    {
      "category": "string",
      "score": number,
      "issues": ["string"],
      "recommendations": ["string"]
    }
  ],
  "riskAssessment": {
    "level": "low|medium|high",
    "factors": ["string"],
    "mitigationSteps": ["string"]
  }
}
`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.2,
        max_tokens: 2000
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      try {
        return JSON.parse(content);
      } catch (parseError) {
        // Return empty compliance report if parsing fails
        return {
          overallScore: 0,
          areas: [],
          riskAssessment: {
            level: 'low',
            factors: [],
            mitigationSteps: []
          }
        };
      }
    } catch (error) {
      console.error("Compliance report error:", error);
      throw error;
    }
  }
}

export const advancedAnalyticsService = new AdvancedAnalyticsService();
