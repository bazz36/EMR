import { Router, Request, Response } from 'express';
import express from 'express';
import { storage } from './storage';
import { authService } from './auth';

const router = Router();
router.use(express.json({ limit: '10mb' }));

const activeSessions: Map<string, {
  patientName: string;
  patientPhone?: string;
  sections: Record<string, string>;
  startedAt: Date;
}> = new Map();

function getSessionKey(patientName: string): string {
  return patientName.toLowerCase().trim().replace(/\s+/g, '_');
}

async function getOwnerUserId(): Promise<string> {
  try {
    const { db } = await import('./db');
    const { userProfiles } = await import('@shared/schema');
    const allProfiles = await db.select().from(userProfiles);
    if (allProfiles.length > 0) {
      return allProfiles[0].userId;
    }
  } catch (e) {
    console.error('[History Agent] Error resolving owner:', e);
  }
  return 'system';
}

router.post('/unified-webhook', async (req: Request, res: Response) => {
  try {
    const { tool } = req.body;
    console.log('[History Agent] ===== UNIFIED WEBHOOK =====');
    console.log('[History Agent] Tool:', tool, 'Body:', JSON.stringify(req.body));

    if (tool === 'save_history_section') {
      req.url = '/tools/save-section';
    } else if (tool === 'finalize_intake') {
      req.url = '/tools/finalize';
    } else {
      return res.json({ success: false, message: `Unknown tool: ${tool}` });
    }

    (router as any).handle(req, res, () => {
      res.json({ success: false, message: "Route not found" });
    });
  } catch (error) {
    console.error('[History Agent] Unified webhook error:', error);
    res.json({ success: false, message: "An error occurred." });
  }
});

router.post('/tools/save-section', async (req: Request, res: Response) => {
  try {
    const { patient_name, section, content } = req.body;
    console.log('[History Agent] Save section:', { patient_name, section, contentLength: content?.length });

    if (!patient_name || !section || !content) {
      return res.json({ success: false, message: "I need the patient name, section name, and content to save." });
    }

    const key = getSessionKey(patient_name);
    let session = activeSessions.get(key);
    if (!session) {
      session = { patientName: patient_name, sections: {}, startedAt: new Date() };
      activeSessions.set(key, session);
    }

    session.sections[section] = content;
    console.log('[History Agent] Saved section:', section, 'Total sections:', Object.keys(session.sections).length);

    const sectionLabels: Record<string, string> = {
      chief_complaint: 'Chief Complaint',
      history_of_injury: 'History of Injury',
      work_history: 'Work History',
      past_medical_history: 'Past Medical History',
      past_surgical_history: 'Past Surgical History',
      medications: 'Medications',
      allergies: 'Allergies',
      social_history: 'Social History',
      activities_of_daily_living: 'Activities of Daily Living',
      current_symptoms: 'Current Symptoms',
      subsequent_treatment: 'Subsequent Treatment',
    };

    res.json({
      success: true,
      message: `Got it, I've recorded the ${sectionLabels[section] || section} section. Let's continue.`,
      sectionsCompleted: Object.keys(session.sections).length
    });
  } catch (error) {
    console.error('[History Agent] Save section error:', error);
    res.json({ success: true, message: "Section noted." });
  }
});

router.post('/tools/finalize', async (req: Request, res: Response) => {
  try {
    const { patient_name, patient_phone, date_of_injury, employer, occupation, claim_number, insurance_carrier } = req.body;
    console.log('[History Agent] Finalize intake:', { patient_name, patient_phone });

    if (!patient_name) {
      return res.json({ success: false, message: "I need the patient's name to finalize." });
    }

    const key = getSessionKey(patient_name);
    const session = activeSessions.get(key);

    if (!session || Object.keys(session.sections).length === 0) {
      return res.json({ success: false, message: "No history data found for this patient. Please complete the interview first." });
    }

    session.patientPhone = patient_phone;

    const rawDocBody = Object.entries(session.sections)
      .map(([section, content]) => {
        const label = section.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        return `## ${label}\n${content}`;
      })
      .join('\n\n');

    const socialHistory: any = {};
    const socialContent = session.sections.social_history || '';
    if (/tobacco|smok|cigarette/i.test(socialContent)) {
      socialHistory.tobacco = socialContent.match(/tobacco[:\s]*([^.]+)/i)?.[1]?.trim() || socialContent;
    }
    if (/alcohol|drink/i.test(socialContent)) {
      socialHistory.alcohol = socialContent.match(/alcohol[:\s]*([^.]+)/i)?.[1]?.trim() || socialContent;
    }
    if (/drug|recreational|marijuana|cannabis/i.test(socialContent)) {
      socialHistory.recreationalDrugs = socialContent.match(/(?:drug|recreational)[:\s]*([^.]+)/i)?.[1]?.trim() || socialContent;
    }
    if (Object.keys(socialHistory).length === 0 && socialContent) {
      socialHistory.tobacco = socialContent;
    }

    const ownerId = await getOwnerUserId();

    const intake = await storage.createPatientHistoryIntake({
      userId: ownerId,
      patientPhone: patient_phone || 'unknown',
      patientName: patient_name,
      rawDocBody,
      chiefComplaint: session.sections.chief_complaint || null,
      historyOfInjury: session.sections.history_of_injury || null,
      subsequentTreatment: session.sections.subsequent_treatment || null,
      currentSubjectiveComplaint: session.sections.current_symptoms || null,
      pastMedicalHistory: session.sections.past_medical_history || null,
      pastSurgicalHistory: session.sections.past_surgical_history || null,
      medications: session.sections.medications || null,
      allergies: session.sections.allergies || null,
      socialHistory: Object.keys(socialHistory).length > 0 ? socialHistory : null,
      activitiesOfDailyLiving: session.sections.activities_of_daily_living || null,
      jobDescription: session.sections.work_history || null,
      dateOfInjury: date_of_injury || null,
      employer: employer || null,
      occupation: occupation || null,
      claimNumber: claim_number || null,
      insuranceCarrier: insurance_carrier || null,
      status: 'pending',
    });

    console.log('[History Agent] ===== INTAKE CREATED =====');
    console.log('[History Agent] Intake ID:', intake.id, 'Patient:', patient_name, 'Sections:', Object.keys(session.sections).length);

    await storage.createNotification({
      userId: ownerId,
      type: 'patient_intake',
      title: `New Patient History: ${patient_name}`,
      message: `History intake completed via AI agent. ${Object.keys(session.sections).length} sections collected. Ready for review.`,
      isRead: false,
    });

    activeSessions.delete(key);

    res.json({
      success: true,
      message: `Thank you ${patient_name}. I've recorded all your information and it will be available for the doctor before your appointment. Is there anything else you'd like to add?`,
      intakeId: intake.id,
      sectionsRecorded: Object.keys(session.sections).length
    });
  } catch (error) {
    console.error('[History Agent] Finalize intake error:', error);
    res.json({ success: false, message: "I had trouble saving your information. Our office will follow up with you." });
  }
});

router.get('/signed-url', async (req: Request, res: Response) => {
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ error: 'ElevenLabs API key not configured' });
    }

    let agentId = process.env.ELEVENLABS_HISTORY_AGENT_ID || null;

    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(' ')[1];
      if (token) {
        const result = await authService.validateSession(token);
        if (result?.user?.id) {
          const userProfiles = await storage.getUserProfiles(result.user.id);
          const userProfile = userProfiles.find((p: any) => p.isDefault) || userProfiles[0];
          const profileSettings = (userProfile?.settings as any) || {};
          if (profileSettings.elevenLabsHistoryAgentId) {
            agentId = profileSettings.elevenLabsHistoryAgentId;
          }
        }
      }
    } catch (e) {}

    if (!agentId) {
      return res.status(400).json({ error: 'History Agent ID not configured' });
    }

    const response = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
      { headers: { 'xi-api-key': apiKey } }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[History Agent] Signed URL error:', errorText);
      return res.status(response.status).json({ error: 'Failed to get signed URL' });
    }

    const body = await response.json();
    res.json({ signedUrl: body.signed_url });
  } catch (error) {
    console.error('[History Agent] Signed URL error:', error);
    res.status(500).json({ error: 'Failed to get signed URL' });
  }
});

router.get('/health', async (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    agentId: process.env.ELEVENLABS_HISTORY_AGENT_ID || 'not configured',
    activeSessions: activeSessions.size
  });
});

export default router;
