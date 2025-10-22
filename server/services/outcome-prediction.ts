import { storage } from "../db-storage";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface OutcomePredictionResult {
  successRate: number;
  averagePainReduction: number;
  returnToWorkRate: number;
  complicationRate: number;
  reoperationRate: number;
  averageSatisfaction: number;
  sampleSize: number;
  confidenceLevel: string;
  recommendations: string[];
  similarCases: number;
}

interface TreatmentRecommendation {
  treatmentType: string;
  predictedSuccessRate: number;
  reasoning: string;
  pros: string[];
  cons: string[];
  evidenceQuality: string;
}

export class OutcomePredictionService {
  /**
   * Predict treatment outcomes based on historical data
   */
  async predictOutcome(params: {
    treatmentType: string;
    diagnosis: string;
    userId?: string;
    patientAge?: number;
    injuryDuration?: string;
    priorTreatments?: string[];
    comorbidities?: string[];
  }): Promise<OutcomePredictionResult> {
    try {
      // Get historical outcome data for similar cases
      const outcomes = await storage.getAnonymizedOutcomeData({
        treatmentType: params.treatmentType,
        diagnosis: params.diagnosis,
      });

      if (outcomes.length === 0) {
        return {
          successRate: 0,
          averagePainReduction: 0,
          returnToWorkRate: 0,
          complicationRate: 0,
          reoperationRate: 0,
          averageSatisfaction: 0,
          sampleSize: 0,
          confidenceLevel: "insufficient_data",
          recommendations: ["Insufficient historical data for this treatment/diagnosis combination"],
          similarCases: 0,
        };
      }

      // Calculate success metrics
      const metrics = this.calculateSuccessMetrics(outcomes);

      // Generate AI-powered recommendations
      const recommendations = await this.generateRecommendations(params, metrics);

      return {
        ...metrics,
        sampleSize: outcomes.length,
        confidenceLevel: this.getConfidenceLevel(outcomes.length),
        recommendations,
        similarCases: outcomes.length,
      };
    } catch (error) {
      console.error("Error predicting outcome:", error);
      throw error;
    }
  }

  /**
   * Calculate success metrics from outcome data
   */
  private calculateSuccessMetrics(outcomes: any[]): {
    successRate: number;
    averagePainReduction: number;
    returnToWorkRate: number;
    complicationRate: number;
    reoperationRate: number;
    averageSatisfaction: number;
  } {
    const total = outcomes.length;

    // Define success criteria: excellent/good functional status + no complications + no reoperation
    const successfulOutcomes = outcomes.filter(
      (o) =>
        (o.functionalStatus === "excellent" || o.functionalStatus === "good") &&
        !o.complications &&
        !o.reoperation
    );

    const successRate = (successfulOutcomes.length / total) * 100;

    // Calculate average pain reduction (assuming 0-10 scale)
    const painReductions = outcomes
      .filter((o) => o.painLevelAfter !== null)
      .map((o) => {
        // Calculate reduction: painLevelBefore - painLevelAfter (higher = better reduction)
        const before = o.painLevelBefore || 10; // Assume max pain if not recorded
        return before - o.painLevelAfter;
      });
    const averagePainReduction =
      painReductions.length > 0
        ? painReductions.reduce((a, b) => a + b, 0) / painReductions.length
        : 0;

    // Return to work rate
    const returnToWorkCount = outcomes.filter((o) => o.returnedToWork === true).length;
    const returnToWorkRate = (returnToWorkCount / total) * 100;

    // Complication rate
    const complicationCount = outcomes.filter((o) => o.complications && o.complications.length > 0).length;
    const complicationRate = (complicationCount / total) * 100;

    // Reoperation rate
    const reoperationCount = outcomes.filter((o) => o.reoperation === true).length;
    const reoperationRate = (reoperationCount / total) * 100;

    // Average patient satisfaction (1-5 scale)
    const satisfactionScores = outcomes
      .filter((o) => o.patientSatisfaction !== null)
      .map((o) => o.patientSatisfaction);
    const averageSatisfaction =
      satisfactionScores.length > 0
        ? satisfactionScores.reduce((a, b) => a + b, 0) / satisfactionScores.length
        : 0;

    return {
      successRate,
      averagePainReduction,
      returnToWorkRate,
      complicationRate,
      reoperationRate,
      averageSatisfaction,
    };
  }

  /**
   * Get confidence level based on sample size
   */
  private getConfidenceLevel(sampleSize: number): string {
    if (sampleSize >= 100) return "high";
    if (sampleSize >= 30) return "moderate";
    if (sampleSize >= 10) return "low";
    return "insufficient_data";
  }

  /**
   * Generate AI-powered recommendations based on outcomes
   */
  private async generateRecommendations(
    params: any,
    metrics: any
  ): Promise<string[]> {
    const recommendations: string[] = [];

    // Statistical recommendations
    if (metrics.successRate >= 80) {
      recommendations.push(
        `High success rate (${metrics.successRate.toFixed(1)}%) observed for this treatment`
      );
    } else if (metrics.successRate < 50) {
      recommendations.push(
        `Moderate success rate (${metrics.successRate.toFixed(1)}%) - consider alternative treatments`
      );
    }

    if (metrics.complicationRate > 20) {
      recommendations.push(
        `Elevated complication rate (${metrics.complicationRate.toFixed(1)}%) - counsel patient on risks`
      );
    }

    if (metrics.returnToWorkRate >= 70) {
      recommendations.push(
        `Good return-to-work outcomes (${metrics.returnToWorkRate.toFixed(1)}%)`
      );
    }

    if (metrics.reoperationRate > 10) {
      recommendations.push(
        `Notable reoperation rate (${metrics.reoperationRate.toFixed(1)}%) - ensure thorough initial treatment`
      );
    }

    return recommendations;
  }

  /**
   * Compare multiple treatment options and recommend best approach
   */
  async compareTreatmentOptions(params: {
    diagnosis: string;
    treatmentOptions: string[];
    userId: string;
    patientAge?: number;
    injuryDuration?: string;
  }): Promise<TreatmentRecommendation[]> {
    try {
      const recommendations: TreatmentRecommendation[] = [];

      // Get predictions for each treatment option
      for (const treatment of params.treatmentOptions) {
        const outcome = await this.predictOutcome({
          treatmentType: treatment,
          diagnosis: params.diagnosis,
          userId: params.userId,
          patientAge: params.patientAge,
          injuryDuration: params.injuryDuration,
        });

        recommendations.push({
          treatmentType: treatment,
          predictedSuccessRate: outcome.successRate,
          reasoning: this.generateReasoning(outcome),
          pros: this.generatePros(outcome),
          cons: this.generateCons(outcome),
          evidenceQuality: outcome.confidenceLevel,
        });
      }

      // Sort by success rate
      recommendations.sort((a, b) => b.predictedSuccessRate - a.predictedSuccessRate);

      return recommendations;
    } catch (error) {
      console.error("Error comparing treatment options:", error);
      throw error;
    }
  }

  /**
   * Generate reasoning for treatment recommendation
   */
  private generateReasoning(outcome: OutcomePredictionResult): string {
    const parts: string[] = [];

    if (outcome.sampleSize > 0) {
      parts.push(`Based on ${outcome.sampleSize} similar cases`);
    }

    if (outcome.successRate >= 80) {
      parts.push("demonstrating excellent outcomes");
    } else if (outcome.successRate >= 60) {
      parts.push("showing good results");
    } else {
      parts.push("with moderate success rates");
    }

    return parts.join(", ");
  }

  /**
   * Generate pros for treatment option
   */
  private generatePros(outcome: OutcomePredictionResult): string[] {
    const pros: string[] = [];

    if (outcome.successRate >= 70) {
      pros.push(`High success rate (${outcome.successRate.toFixed(1)}%)`);
    }

    if (outcome.averagePainReduction >= 6) {
      pros.push(`Significant pain reduction (avg ${outcome.averagePainReduction.toFixed(1)} points)`);
    }

    if (outcome.returnToWorkRate >= 70) {
      pros.push(`Strong return-to-work outcomes (${outcome.returnToWorkRate.toFixed(1)}%)`);
    }

    if (outcome.complicationRate < 10) {
      pros.push(`Low complication rate (${outcome.complicationRate.toFixed(1)}%)`);
    }

    if (outcome.averageSatisfaction >= 4) {
      pros.push(`High patient satisfaction (${outcome.averageSatisfaction.toFixed(1)}/5)`);
    }

    return pros;
  }

  /**
   * Generate cons for treatment option
   */
  private generateCons(outcome: OutcomePredictionResult): string[] {
    const cons: string[] = [];

    if (outcome.successRate < 60) {
      cons.push(`Moderate success rate (${outcome.successRate.toFixed(1)}%)`);
    }

    if (outcome.complicationRate > 15) {
      cons.push(`Elevated complication rate (${outcome.complicationRate.toFixed(1)}%)`);
    }

    if (outcome.reoperationRate > 10) {
      cons.push(`Notable reoperation rate (${outcome.reoperationRate.toFixed(1)}%)`);
    }

    if (outcome.returnToWorkRate < 50) {
      cons.push(`Lower return-to-work rate (${outcome.returnToWorkRate.toFixed(1)}%)`);
    }

    if (outcome.confidenceLevel === "low" || outcome.confidenceLevel === "insufficient_data") {
      cons.push("Limited historical data available");
    }

    return cons;
  }

  /**
   * Learn from physician decision patterns
   */
  async analyzePhysicianPatterns(userId: string): Promise<{
    decisionTypes: Map<string, number>;
    commonFactors: string[];
    successRate: number;
    recommendations: string[];
  }> {
    try {
      // Get physician's historical decisions
      const decisions = await storage.getPhysicianDecisionsByUser(userId);

      if (decisions.length === 0) {
        return {
          decisionTypes: new Map(),
          commonFactors: [],
          successRate: 0,
          recommendations: ["Insufficient decision history to analyze patterns"],
        };
      }

      // Analyze decision patterns
      const decisionTypes = new Map<string, number>();
      const allFactors: string[] = [];

      decisions.forEach((decision) => {
        // Count decision types
        const count = decisionTypes.get(decision.decisionType) || 0;
        decisionTypes.set(decision.decisionType, count + 1);

        // Collect influencing factors
        if (decision.influencingFactors) {
          allFactors.push(...decision.influencingFactors);
        }
      });

      // Find most common factors
      const factorCounts = allFactors.reduce((acc, factor) => {
        acc[factor] = (acc[factor] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const commonFactors = Object.entries(factorCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([factor]) => factor);

      // Calculate success rate (if outcomes are linked)
      const decisionsWithOutcomes = decisions.filter((d) => d.outcomeId);
      const successRate =
        decisionsWithOutcomes.length > 0
          ? (decisionsWithOutcomes.filter((d) => d.decisionQuality === "good").length /
              decisionsWithOutcomes.length) *
            100
          : 0;

      return {
        decisionTypes,
        commonFactors,
        successRate,
        recommendations: this.generatePhysicianRecommendations(
          decisionTypes,
          commonFactors,
          successRate
        ),
      };
    } catch (error) {
      console.error("Error analyzing physician patterns:", error);
      throw error;
    }
  }

  /**
   * Generate recommendations based on physician patterns
   */
  private generatePhysicianRecommendations(
    decisionTypes: Map<string, number>,
    commonFactors: string[],
    successRate: number
  ): string[] {
    const recommendations: string[] = [];

    if (successRate >= 80) {
      recommendations.push("Your treatment decisions show excellent outcomes");
    } else if (successRate >= 60) {
      recommendations.push("Your treatment decisions show good outcomes");
    } else if (successRate > 0) {
      recommendations.push("Consider reviewing decision criteria to improve outcomes");
    }

    if (commonFactors.length > 0) {
      recommendations.push(`Common decision factors: ${commonFactors.join(", ")}`);
    }

    return recommendations;
  }
}

export const outcomePredictionService = new OutcomePredictionService();
