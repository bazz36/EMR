import { OpenAI } from 'openai';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface LiveDecisionSupport {
  suggestedQuestions: string[];
  diagnosticConsiderations: string[];
  recommendedTests: string[];
  treatmentSuggestions: string[];
  riskFlags: string[];
  followUpActions: string[];
  confidence: number;
  urgency: 'low' | 'medium' | 'high' | 'critical';
}

export interface ClinicalAlert {
  type: 'diagnostic' | 'safety' | 'workflow' | 'medication' | 'procedure';
  priority: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  message: string;
  action: string;
  timestamp: string;
  dismissed: boolean;
}

export class LiveDecisionSupportService {
  private alertHistory: ClinicalAlert[] = [];
  private conversationContext: string[] = [];
  private lastAnalysis: number = 0;
  private readonly MIN_ANALYSIS_INTERVAL = 5000; // 5 seconds

  async provideLiveSupport(
    currentTranscript: string,
    patientAge?: number,
    chiefComplaint?: string,
    vitalSigns?: any
  ): Promise<LiveDecisionSupport> {
    try {
      const now = Date.now();
      
      // Rate limiting to prevent excessive API calls
      if (now - this.lastAnalysis < this.MIN_ANALYSIS_INTERVAL) {
        return this.getDefaultResponse();
      }

      this.lastAnalysis = now;
      
      // Only analyze if we have meaningful content
      if (!currentTranscript || currentTranscript.trim().length < 100) {
        return this.getDefaultResponse();
      }

      // Update conversation context
      this.conversationContext.push(currentTranscript);
      if (this.conversationContext.length > 10) {
        this.conversationContext.shift(); // Keep only last 10 exchanges
      }

      const contextualTranscript = this.conversationContext.join('\n');

      const prompt = `
You are a real-time clinical decision support system providing live assistance to an orthopedic physician during a patient encounter.

CURRENT CONVERSATION CONTEXT:
${contextualTranscript}

PATIENT INFO:
- Age: ${patientAge || 'Unknown'}
- Chief Complaint: ${chiefComplaint || 'Not specified'}
- Vital Signs: ${vitalSigns ? JSON.stringify(vitalSigns) : 'Not provided'}

Provide LIVE decision support including:

1. SUGGESTED QUESTIONS: Questions the doctor should ask next based on the conversation
2. DIAGNOSTIC CONSIDERATIONS: Possible diagnoses to consider given symptoms mentioned
3. RECOMMENDED TESTS: Tests or examinations that would be appropriate
4. TREATMENT SUGGESTIONS: Initial treatment considerations
5. RISK FLAGS: Any concerning symptoms or red flags mentioned
6. FOLLOW UP ACTIONS: Recommended next steps or scheduling

IMPORTANT: Only suggest items that are:
- Directly relevant to the conversation content
- Appropriate for an orthopedic practice
- Evidence-based and clinically sound
- Actionable in the current context

Return JSON format:
{
  "suggestedQuestions": ["specific questions based on conversation"],
  "diagnosticConsiderations": ["possible diagnoses to consider"],
  "recommendedTests": ["appropriate tests or examinations"],
  "treatmentSuggestions": ["initial treatment considerations"],
  "riskFlags": ["concerning symptoms or red flags"],
  "followUpActions": ["recommended next steps"],
  "confidence": 0.0-1.0,
  "urgency": "low|medium|high|critical"
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a conservative clinical decision support system. Only provide specific, actionable recommendations based on the conversation content. Never speculate or provide generic advice."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_tokens: 1000
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        suggestedQuestions: result.suggestedQuestions || [],
        diagnosticConsiderations: result.diagnosticConsiderations || [],
        recommendedTests: result.recommendedTests || [],
        treatmentSuggestions: result.treatmentSuggestions || [],
        riskFlags: result.riskFlags || [],
        followUpActions: result.followUpActions || [],
        confidence: Math.max(0, Math.min(1, result.confidence || 0.7)),
        urgency: result.urgency || 'low'
      };
      
    } catch (error) {
      console.error("Live decision support error:", error);
      return this.getDefaultResponse();
    }
  }

  async generateClinicalAlert(
    alertType: 'diagnostic' | 'safety' | 'workflow' | 'medication' | 'procedure',
    context: string,
    priority: 'low' | 'medium' | 'high' | 'critical' = 'medium'
  ): Promise<ClinicalAlert> {
    const alert: ClinicalAlert = {
      type: alertType,
      priority,
      title: this.getAlertTitle(alertType, priority),
      message: context,
      action: this.getRecommendedAction(alertType),
      timestamp: new Date().toISOString(),
      dismissed: false
    };

    this.alertHistory.push(alert);
    return alert;
  }

  getActiveAlerts(): ClinicalAlert[] {
    return this.alertHistory.filter(alert => !alert.dismissed);
  }

  dismissAlert(timestamp: string): boolean {
    const alert = this.alertHistory.find(a => a.timestamp === timestamp);
    if (alert) {
      alert.dismissed = true;
      return true;
    }
    return false;
  }

  private getDefaultResponse(): LiveDecisionSupport {
    return {
      suggestedQuestions: [],
      diagnosticConsiderations: [],
      recommendedTests: [],
      treatmentSuggestions: [],
      riskFlags: [],
      followUpActions: [],
      confidence: 0.0,
      urgency: 'low'
    };
  }

  private getAlertTitle(type: string, priority: string): string {
    const titles = {
      diagnostic: 'Diagnostic Consideration',
      safety: 'Safety Alert',
      workflow: 'Workflow Suggestion',
      medication: 'Medication Advisory',
      procedure: 'Procedure Recommendation'
    };
    return `${priority.toUpperCase()}: ${titles[type as keyof typeof titles]}`;
  }

  private getRecommendedAction(type: string): string {
    const actions = {
      diagnostic: 'Consider additional evaluation',
      safety: 'Review patient safety protocols',
      workflow: 'Optimize current workflow',
      medication: 'Verify medication interactions',
      procedure: 'Confirm procedure requirements'
    };
    return actions[type as keyof typeof actions];
  }

  clearContext(): void {
    this.conversationContext = [];
  }
}

export const liveDecisionSupportService = new LiveDecisionSupportService();