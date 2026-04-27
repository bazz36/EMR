import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { transcriptionService } from "./services/transcription";
import { authService } from "./auth";
import { authenticateToken, optionalAuth, logPhiAccess, requireSubscription, type AuthenticatedRequest } from "./middleware";
import emrRoutes from "./routes/emr";
import complianceRoutes from "./routes/compliance";
import stripeRoutes from "./routes/stripe";
import { contractsRouter } from "./routes/contracts";
import { registerN8nRoutes } from "./n8n-integration";
import { rbac, Permission } from "./security/rbac";
import twilio from "twilio";
import { 
  insertPatientSchema,
  insertTemplateSchema, 
  insertSessionSchema,
  insertTranscriptionSchema,
  insertSoapNoteSchema,
  loginSchema, 
  signupSchema, 
  forgotPasswordSchema, 
  resetPasswordSchema,
  insertUserProfileSchema,
  insertClinicSettingsSchema,
  createCareTeamInvitationApiSchema,
  updateCareTeamMemberApiSchema,
  createCaseCommentApiSchema,
  updateCaseCommentApiSchema,
  sharePatientApiSchema,
  updateSharedPatientAccessApiSchema,
  addCareTeamMemberApiSchema,
  createPatientOutcomeApiSchema,
  updatePatientOutcomeApiSchema,
  createTreatmentProtocolApiSchema,
  createPhysicianDecisionApiSchema,
  createAppointmentApiSchema,
  updateAppointmentApiSchema,
  createScheduleAvailabilityApiSchema,
  createScheduleBlockoutApiSchema,
  createVoiceCallLogApiSchema,
  createAppointmentTypeApiSchema,
  createNoteExportTemplateApiSchema,
  createBillingPayerApiSchema,
  createBillingBillApiSchema,
  updateBillingBillApiSchema,
  createBillingPaymentApiSchema,
  createBillingAppealApiSchema,
  updateBillingAppealApiSchema,
  createBillingTaskApiSchema,
  submitBillElectronicallyApiSchema,
  createSecondReviewApiSchema,
  updateSecondReviewApiSchema
} from "@shared/schema";
import { z } from "zod";
import { ZodError } from "zod";
import { auditLogger } from "./security/audit-logger";

// Helper function to parse doc_body from ElevenLabs/n8n voice agent
function parseDocBody(docBody: string): {
  patientName?: string;
  chiefComplaint?: string;
  historyOfInjury?: string;
  subsequentTreatment?: string;
  currentSubjectiveComplaint?: string;
  pastMedicalHistory?: string;
  pastSurgicalHistory?: string;
  medications?: string;
  allergies?: string;
  socialHistory?: { tobacco?: string; alcohol?: string; recreationalDrugs?: string };
  activitiesOfDailyLiving?: string;
  jobDescription?: string;
  dateOfInjury?: string;
  employer?: string;
  occupation?: string;
  claimNumber?: string;
  insuranceCarrier?: string;
} {
  const result: ReturnType<typeof parseDocBody> = {};
  
  // Helper to extract value after a field name
  const extractField = (text: string, fieldName: string): string | undefined => {
    const regex = new RegExp(`${fieldName}[:\\t\\n]+([^\\n]+)`, 'i');
    const match = text.match(regex);
    if (match && match[1]) {
      const value = match[1].trim();
      return value === 'Not Reported' || value === '' ? undefined : value;
    }
    return undefined;
  };

  // Helper to extract section content (text until next section header)
  const extractSection = (text: string, sectionName: string): string | undefined => {
    const sectionRegex = new RegExp(`${sectionName}[:\\n]+([\\s\\S]*?)(?=\\n[A-Z][A-Z\\s/]+[:\\n]|$)`, 'i');
    const match = text.match(sectionRegex);
    if (match && match[1]) {
      const value = match[1].trim().replace(/\\n/g, '\n').replace(/\\t/g, ' ');
      return value === 'Not Reported' || value === '' ? undefined : value;
    }
    return undefined;
  };

  // Parse structured fields
  result.patientName = extractField(docBody, 'Patient Name');
  result.dateOfInjury = extractField(docBody, 'Date of Injury');
  result.employer = extractField(docBody, 'Employer');
  result.occupation = extractField(docBody, 'Occupation');
  result.claimNumber = extractField(docBody, 'Claim Number');
  result.insuranceCarrier = extractField(docBody, 'Insurance Carrier');
  
  // Parse sections
  result.chiefComplaint = extractSection(docBody, 'CHIEF COMPLAINT');
  result.historyOfInjury = extractSection(docBody, 'HISTORY OF INJURY');
  result.subsequentTreatment = extractSection(docBody, 'SUBSEQUENT TREATMENT');
  result.currentSubjectiveComplaint = extractSection(docBody, 'CURRENT SUBJECTIVE COMPLAINT');
  result.pastMedicalHistory = extractSection(docBody, 'PAST MEDICAL HISTORY');
  result.pastSurgicalHistory = extractSection(docBody, 'PAST SURGICAL HISTORY');
  result.medications = extractSection(docBody, 'MEDICATIONS');
  result.allergies = extractSection(docBody, 'ALLERGIES');
  result.jobDescription = extractSection(docBody, 'JOB DESCRIPTION AT THE TIME OF INJURY');
  result.activitiesOfDailyLiving = extractSection(docBody, 'ACTIVITIES OF DAILY LIVING');
  
  // Parse social history
  const socialHistorySection = extractSection(docBody, 'SOCIAL HISTORY');
  if (socialHistorySection) {
    result.socialHistory = {
      tobacco: extractField(socialHistorySection, 'Tobacco'),
      alcohol: extractField(socialHistorySection, 'Alcohol'),
      recreationalDrugs: extractField(socialHistorySection, 'Recreational Drugs'),
    };
  }

  return result;
}

// Generate EDI 837P (Professional Claim) content for electronic billing
function generateEDI837P(bill: any, patient: any, controlNumber: string): string {
  const now = new Date();
  const dateStr = now.toISOString().split('T')[0].replace(/-/g, '');
  const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '').slice(0, 4);
  
  const segments = [
    `ISA*00*          *00*          *ZZ*ORTHOPALAI     *ZZ*CLEARINGHOUSE  *${dateStr}*${timeStr}*^*00501*${controlNumber}*0*P*:~`,
    `GS*HC*ORTHOPALAI*CLEARINGHOUSE*${dateStr}*${timeStr}*1*X*005010X222A1~`,
    `ST*837*0001*005010X222A1~`,
    `BHT*0019*00*${bill.billNumber || bill.id}*${dateStr}*${timeStr}*CH~`,
    `NM1*41*2*ORTHOPAL AI PRO*****46*${bill.billingProviderNpi || '1234567890'}~`,
    `PER*IC*BILLING DEPT*TE*5551234567~`,
    `NM1*40*2*CLEARINGHOUSE*****46*987654321~`,
    `HL*1**20*1~`,
    `NM1*85*2*ORTHOPAL AI PRO*****XX*${bill.billingProviderNpi || '1234567890'}~`,
    `N3*123 MEDICAL CENTER DR~`,
    `N4*ANYTOWN*CA*90210~`,
    `REF*EI*123456789~`,
    `HL*2*1*22*0~`,
    `SBR*P*18*******WC~`,
    `NM1*IL*1*${patient.lastName || 'PATIENT'}*${patient.firstName || 'UNKNOWN'}****MI*${patient.claimNumber || 'CLAIM001'}~`,
    `N3*${patient.address || '123 PATIENT ST'}~`,
    `N4*${patient.city || 'ANYTOWN'}*${patient.state || 'CA'}*${patient.zipCode || '90210'}~`,
    `DMG*D8*${patient.dateOfBirth ? new Date(patient.dateOfBirth).toISOString().split('T')[0].replace(/-/g, '') : '19800101'}*${patient.gender?.charAt(0) || 'U'}~`,
    `NM1*PR*2*WORKERS COMP CARRIER*****PI*WC001~`,
    `CLM*${bill.billNumber || bill.id}*${bill.totalCharged || 0}***11:B:1*Y*A*Y*Y~`,
    `DTP*431*D8*${bill.dateOfService ? new Date(bill.dateOfService).toISOString().split('T')[0].replace(/-/g, '') : dateStr}~`,
    `REF*Y4*${patient.claimNumber || 'CLAIM001'}~`,
  ];

  // Add diagnosis codes
  const icdCodes = bill.icdCodes || ['M54.5'];
  icdCodes.forEach((icd: string, index: number) => {
    segments.push(`HI*${index === 0 ? 'ABK' : 'ABF'}:${icd.replace('.', '')}~`);
  });

  // Add service lines
  const cptCodes = bill.cptCodes || [{ code: '99213', chargeAmount: 150, units: 1 }];
  cptCodes.forEach((cpt: any, index: number) => {
    segments.push(`LX*${index + 1}~`);
    segments.push(`SV1*HC:${cpt.code}*${cpt.chargeAmount}*UN*${cpt.units}***1~`);
    segments.push(`DTP*472*D8*${bill.dateOfService ? new Date(bill.dateOfService).toISOString().split('T')[0].replace(/-/g, '') : dateStr}~`);
  });

  segments.push(`SE*${segments.length - 1}*0001~`);
  segments.push(`GE*1*1~`);
  segments.push(`IEA*1*${controlNumber}~`);

  return segments.join('\n');
}

// Helper to find patient by phone number
async function findPatientByPhone(userId: string, phone: string) {
  // Normalize phone number for matching
  const normalizedPhone = phone.replace(/\D/g, '');
  const patients = await storage.getPatients(userId);
  
  // Try to find patient with matching phone in their contact info
  // This is a simple implementation - in production you'd want a phone field on patients
  for (const patient of patients) {
    if (patient.claimsAdjusterContact?.includes(normalizedPhone) || 
        patient.claimsAdjusterContact?.includes(phone)) {
      return patient;
    }
  }
  return null;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // TEMPORARY: Manual subscription activation endpoint
  app.post("/api/admin/activate-subscription", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email required" });
      }
      
      console.log('🔧 Admin: Looking for user with email:', email);
      const user = await storage.getUserByEmail(email);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      console.log('🔧 Admin: Found user, current status:', user.subscriptionStatus);
      const updatedUser = await storage.updateUser(user.id, {
        subscriptionStatus: 'pro',
        stripeCustomerId: 'manually_activated_' + Date.now(),
        subscriptionId: 'manual_activation_' + Date.now()
      });
      
      console.log('✅ Admin: User manually activated to pro status');
      return res.json({ 
        success: true, 
        user: { 
          id: updatedUser?.id, 
          email: updatedUser?.email, 
          subscriptionStatus: updatedUser?.subscriptionStatus 
        } 
      });
    } catch (error) {
      console.error('❌ Admin activation failed:', error);
      return res.status(500).json({ error: 'Failed to activate subscription' });
    }
  });

  // Create test user account with pro access
  app.post("/api/admin/create-test-account", async (req, res) => {
    try {
      // Security: require admin key from environment variable
      const adminKey = req.headers['x-admin-key'];
      const expectedAdminKey = process.env.ADMIN_KEY || process.env.ADMIN_SECRET_KEY;
      
      if (!expectedAdminKey) {
        console.error('ADMIN_KEY environment variable not configured');
        return res.status(500).json({ error: "Server configuration error" });
      }
      
      if (adminKey !== expectedAdminKey) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const testEmail = 'demo@orthomate.ai';
      const testPassword = 'Demo123!';

      // Check if test user already exists
      const existingUser = await storage.getUserByEmail(testEmail);
      if (existingUser) {
        // Just update to pro status if user exists
        await storage.updateUser(existingUser.id, {
          subscriptionStatus: 'pro',
          stripeCustomerId: 'test_account_' + Date.now(),
          subscriptionId: 'test_subscription_' + Date.now()
        });
        
        return res.json({ 
          success: true, 
          message: 'Test account already exists and updated to pro status',
          credentials: { email: testEmail, password: testPassword }
        });
      }

      // Create the test user with pro access
      console.log('🧪 Creating test user account with pro access...');
      const testUser = await authService.createUser({
        email: testEmail,
        password: testPassword,
        firstName: 'Demo',
        lastName: 'User'
      } as any);

      // Immediately set to pro status
      await storage.updateUser(testUser.id, {
        subscriptionStatus: 'pro',
        stripeCustomerId: 'test_account_' + Date.now(),
        subscriptionId: 'test_subscription_' + Date.now()
      });

      console.log('✅ Test account created successfully with pro access');
      return res.json({ 
        success: true, 
        message: 'Test account created with pro access',
        credentials: { 
          email: testEmail, 
          password: testPassword 
        }
      });
    } catch (error) {
      console.error('❌ Test account creation failed:', error);
      return res.status(500).json({ error: 'Failed to create test account' });
    }
  });

  // Create public demo account with pro access
  app.post("/api/admin/create-public-demo", async (req, res) => {
    try {
      // Security: require admin key from environment variable
      const adminKey = req.headers['x-admin-key'];
      const expectedAdminKey = process.env.ADMIN_KEY || process.env.ADMIN_SECRET_KEY;
      
      if (!expectedAdminKey) {
        console.error('ADMIN_KEY environment variable not configured');
        return res.status(500).json({ error: "Server configuration error" });
      }
      
      if (adminKey !== expectedAdminKey) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const publicEmail = 'public@orthomate.ai';
      const publicPassword = 'PublicDemo2024!';

      // Check if public demo user already exists
      const existingUser = await storage.getUserByEmail(publicEmail);
      if (existingUser) {
        // Just update to pro status if user exists
        await storage.updateUser(existingUser.id, {
          subscriptionStatus: 'pro',
          stripeCustomerId: 'public_demo_' + Date.now(),
          subscriptionId: 'public_demo_sub_' + Date.now()
        });
        
        return res.json({ 
          success: true, 
          message: 'Public demo account already exists and updated to pro status',
          credentials: { email: publicEmail, password: publicPassword }
        });
      }

      // Create the public demo user with pro access
      console.log('👥 Creating public demo account with pro access...');
      const publicUser = await authService.createUser({
        email: publicEmail,
        password: publicPassword,
        firstName: 'Public',
        lastName: 'Demo'
      } as any);

      // Immediately set to pro status
      await storage.updateUser(publicUser.id, {
        subscriptionStatus: 'pro',
        stripeCustomerId: 'public_demo_' + Date.now(),
        subscriptionId: 'public_demo_sub_' + Date.now()
      });

      console.log('✅ Public demo account created successfully with pro access');
      return res.json({ 
        success: true, 
        message: 'Public demo account created with pro access',
        credentials: { 
          email: publicEmail, 
          password: publicPassword 
        }
      });
    } catch (error) {
      console.error('❌ Public demo account creation failed:', error);
      return res.status(500).json({ error: 'Failed to create public demo account' });
    }
  });

  
  // DISABLED: Legacy signup endpoint that bypassed contract acceptance
  // All signups now MUST go through the contract-aware signup-pending flow
  app.post("/api/auth/signup", async (req, res) => {
    return res.status(410).json({ 
      error: "This signup method is no longer available. Please use the contract-aware signup process.",
      message: "For security and compliance reasons, all new accounts must accept required contracts during registration.",
      redirectTo: "/signup"
    });
  });

  // Cleanup endpoint to manually delete broken user records and unlock accounts
  app.post("/api/auth/cleanup-user", async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email required" });
      }
      
      // Delete all user records with this email (skip for memory storage)
      let snapshot: any = null;
      if (storage.constructor.name === 'FirebaseStorage') {
        snapshot = await (storage as any).db?.collection('users').where('email', '==', email).get();
      }
      if (snapshot && !snapshot.empty) {
        for (const doc of snapshot.docs) {
          await doc.ref.delete();
          console.log('Deleted broken user record:', doc.id);
        }
      }
      
      // Clear any lockout attempts for this email
      authService.clearFailedAttempts(email);
      
      res.json({ message: "User records cleaned up and unlocked", deleted: snapshot?.size || 0 });
    } catch (error) {
      console.error("Cleanup error:", error);
      res.status(500).json({ message: "Cleanup failed" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const data = loginSchema.parse(req.body);
      const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
      const userAgent = req.headers['user-agent'] || 'unknown';
      
      const user = await authService.authenticateUser(data.email, data.password, ipAddress, userAgent);
      if (!user) {
        // Check if this is a user who needs to complete contract acceptance
        const existingUser = await storage.getUserByEmail(data.email.toLowerCase());
        if (existingUser && existingUser.subscriptionStatus === 'pending_contracts') {
          return res.status(403).json({ 
            message: "Please complete your account setup by accepting the required contracts",
            requiresContractAcceptance: true,
            userId: existingUser.id
          });
        }
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const session = await authService.createSession(user.id, ipAddress, userAgent);

      res.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        token: session.token,
        expiresAt: session.expiresAt,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.post("/api/auth/logout", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
      await authService.revokeSession(req.session.token, req.user.id, ipAddress);
      res.json({ message: "Logged out successfully" });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ message: "Logout failed" });
    }
  });

  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const data = forgotPasswordSchema.parse(req.body);
      
      const result = await authService.initiatePasswordReset(data.email);
      
      // Always return success to prevent email enumeration
      res.json({ message: "If the email exists, a reset link has been sent" });
      
      // In a real application, you would send an email here
      if (result) {
        console.log(`Password reset token for ${result.user.email}: ${result.resetToken}`);
      }
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Password reset error:", error);
      res.status(500).json({ message: "Password reset failed" });
    }
  });

  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const data = resetPasswordSchema.parse(req.body);
      
      const user = await authService.resetPassword(data.token, data.password);
      if (!user) {
        return res.status(400).json({ message: "Invalid or expired reset token" });
      }

      res.json({ message: "Password reset successfully" });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Password reset error:", error);
      res.status(500).json({ message: "Password reset failed" });
    }
  });

  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const data = resetPasswordSchema.parse(req.body);
      
      const user = await authService.resetPassword(data.token, data.password);
      if (!user) {
        return res.status(400).json({ message: "Invalid or expired reset token" });
      }

      res.json({ message: "Password reset successfully" });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Password reset error:", error);
      res.status(500).json({ message: "Password reset failed" });
    }
  });

  app.get("/api/auth/me", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const profiles = await authService.getUserProfiles(req.user.id);
      res.json({
        user: req.user, // Return the full user object
        profiles,
      });
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Failed to fetch user data" });
    }
  });

  // Update user settings (AI learning toggle, etc.)
  app.patch("/api/auth/settings", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const { enableAIStyleLearning } = req.body;
      
      const updates: any = {};
      if (typeof enableAIStyleLearning === 'boolean') {
        updates.enableAIStyleLearning = enableAIStyleLearning;
      }
      
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid settings to update" });
      }
      
      const updatedUser = await storage.updateUser(userId, updates);
      
      console.log(`✅ Updated user settings for ${userId}:`, updates);
      res.json({ 
        success: true, 
        settings: { enableAIStyleLearning: updatedUser?.enableAIStyleLearning } 
      });
    } catch (error) {
      console.error("User settings update error:", error);
      res.status(500).json({ error: "Failed to update user settings" });
    }
  });

  // ============================================
  // TELEHEALTH VIDEO CALL ROUTES
  // ============================================

  app.post("/api/telehealth/sessions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { patientId } = req.body;
      if (!patientId) {
        return res.status(400).json({ error: "Patient ID is required" });
      }
      const doctorId = req.user.id.toString();
      const roomCode = `room-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const session = await storage.createTelehealthSession({
        patientId: patientId.toString(),
        doctorId,
        status: 'waiting',
        roomCode,
      });

      res.json(session);
    } catch (error) {
      console.error("Create telehealth session error:", error);
      res.status(500).json({ error: "Failed to create telehealth session" });
    }
  });

  app.get("/api/telehealth/sessions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const doctorId = req.user.id.toString();
      const sessions = await storage.getTelehealthSessionsByDoctor(doctorId);
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch telehealth sessions" });
    }
  });

  app.get("/api/telehealth/sessions/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const session = await storage.getTelehealthSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch telehealth session" });
    }
  });

  app.get("/api/telehealth/room/:roomCode", async (req, res) => {
    try {
      const session = await storage.getTelehealthSessionByRoom(req.params.roomCode);
      if (!session) {
        return res.status(404).json({ error: "Room not found" });
      }
      res.json(session);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch room" });
    }
  });

  app.post("/api/telehealth/sessions/:id/signal", async (req, res) => {
    try {
      const session = await storage.getTelehealthSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      const currentData = (session.signalingData as any) || {};
      const { type, data, from } = req.body;

      if (type === 'offer') {
        currentData.offer = data;
        currentData.offerFrom = from;
      } else if (type === 'answer') {
        currentData.answer = data;
        currentData.answerFrom = from;
      } else if (type === 'ice-candidate') {
        if (!currentData.iceCandidates) currentData.iceCandidates = [];
        currentData.iceCandidates.push({ data, from, timestamp: Date.now() });
      }

      await storage.updateTelehealthSession(session.id, { signalingData: currentData });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to send signal" });
    }
  });

  app.get("/api/telehealth/sessions/:id/signal", async (req, res) => {
    try {
      const session = await storage.getTelehealthSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      const lastSeen = parseInt(req.query.lastSeen as string) || 0;
      const signalingData = (session.signalingData as any) || {};

      const newCandidates = (signalingData.iceCandidates || []).filter(
        (c: any) => c.timestamp > lastSeen
      );

      res.json({
        offer: signalingData.offer,
        offerFrom: signalingData.offerFrom,
        answer: signalingData.answer,
        answerFrom: signalingData.answerFrom,
        iceCandidates: newCandidates,
        status: session.status,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to get signals" });
    }
  });

  app.patch("/api/telehealth/sessions/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const session = await storage.getTelehealthSession(req.params.id);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      const updates: any = {};
      if (req.body.status) updates.status = req.body.status;
      if (req.body.status === 'in_progress' && !session.startedAt) {
        updates.startedAt = new Date();
      }
      if (req.body.status === 'completed') {
        updates.endedAt = new Date();
        if (session.startedAt) {
          updates.duration = Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000);
        }
      }
      if (req.body.transcriptionSessionId) updates.transcriptionSessionId = req.body.transcriptionSessionId;
      if (req.body.soapNoteId) updates.soapNoteId = req.body.soapNoteId;

      const updated = await storage.updateTelehealthSession(session.id, updates);
      res.json(updated);
    } catch (error) {
      console.error("Update telehealth session error:", error);
      res.status(500).json({ error: "Failed to update telehealth session" });
    }
  });

  // ============================================
  // BULK TRAINING PIPELINE ROUTES
  // ============================================
  
  const multer = (await import('multer')).default;
  const pdfParse = (await import('pdf-parse')).default;
  const mammoth = await import('mammoth');
  const uploadStorage = multer.memoryStorage();
  const allowedMimes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword'
  ];
  const trainingUpload = multer({ 
    storage: uploadStorage, 
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req: any, file: any, cb: any) => {
      if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Only PDF and DOCX files are supported'));
      }
    }
  });

  const splitMultiNoteText = (text: string): string[] => {
    const boundaries = [
      /\n\s*(?:SOAP\s+NOTE|CLINIC\s+NOTE|PROGRESS\s+NOTE|OFFICE\s+VISIT|CONSULTATION|FOLLOW[- ]?UP\s+NOTE|NEW\s+PATIENT)\s*\n/gi,
      /\n\s*(?:Date\s+of\s+(?:Service|Visit|Exam)\s*:)/gi,
      /\n\s*(?:SUBJECTIVE|CHIEF\s+COMPLAINT|HPI|HISTORY\s+OF\s+PRESENT)\s*[\s:]/gi,
      /\n-{5,}\n|\n={5,}\n|\n\*{5,}\n/g,
      /\f/g
    ];

    let splitPoints = new Set<number>();
    splitPoints.add(0);

    for (const pattern of boundaries) {
      let match;
      const regex = new RegExp(pattern.source, pattern.flags);
      while ((match = regex.exec(text)) !== null) {
        splitPoints.add(match.index);
      }
    }

    const sortedPoints = [...splitPoints].sort((a, b) => a - b);
    const notes: string[] = [];

    for (let i = 0; i < sortedPoints.length; i++) {
      const start = sortedPoints[i];
      const end = i + 1 < sortedPoints.length ? sortedPoints[i + 1] : text.length;
      const segment = text.slice(start, end).trim();
      if (segment.length > 0 && segment.split(/\s+/).length >= 20) {
        notes.push(segment);
      }
    }

    if (notes.length === 0 && text.trim().split(/\s+/).length >= 20) {
      return [text.trim()];
    }

    return notes;
  };

  app.post("/api/training/upload-pdfs", authenticateToken, (req: any, res: any, next: any) => {
    trainingUpload.array('files', 50)(req, res, (err: any) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ error: "File too large. Maximum 10MB per file." });
        }
        if (err.code === 'LIMIT_FILE_COUNT') {
          return res.status(400).json({ error: "Too many files. Maximum 50 files per upload." });
        }
        if (err.message === 'Only PDF and DOCX files are supported') {
          return res.status(400).json({ error: err.message });
        }
        return res.status(400).json({ error: "Upload error: " + err.message });
      }
      next();
    });
  }, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id.toString();
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: "No files provided" });
      }

      const batch = await storage.createTrainingBatch({
        userId,
        status: 'uploading',
        totalNotes: 0,
        processedNotes: 0,
        validNotes: 0
      });

      let validCount = 0;
      let totalNotes = 0;
      for (const file of files) {
        try {
          let fullText = '';
          const isDocx = file.originalname.toLowerCase().endsWith('.docx') ||
            file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
            file.mimetype === 'application/msword';

          if (isDocx) {
            const result = await mammoth.extractRawText({ buffer: file.buffer });
            fullText = result.value?.trim() || '';
          } else {
            const parsed = await pdfParse(file.buffer);
            fullText = parsed.text?.trim() || '';
          }
          const sourceType = isDocx ? 'docx' : 'pdf';

          const detectedNotes = splitMultiNoteText(fullText);

          if (detectedNotes.length === 0) {
            await storage.createTrainingNote({
              batchId: batch.id,
              userId,
              sourceType,
              fileName: file.originalname,
              rawText: fullText,
              wordCount: fullText.split(/\s+/).filter(Boolean).length,
              isValid: false,
              validationError: 'Could not detect valid clinic notes (fewer than 20 words)'
            });
            totalNotes++;
            continue;
          }

          for (let ni = 0; ni < detectedNotes.length; ni++) {
            const noteText = detectedNotes[ni];
            const wordCount = noteText.split(/\s+/).filter(Boolean).length;
            const isValid = wordCount >= 20;
            const noteName = detectedNotes.length > 1
              ? `${file.originalname} (note ${ni + 1}/${detectedNotes.length})`
              : file.originalname;

            await storage.createTrainingNote({
              batchId: batch.id,
              userId,
              sourceType,
              fileName: noteName,
              rawText: noteText,
              wordCount,
              isValid,
              validationError: isValid ? null : 'Note has fewer than 20 words'
            });

            if (isValid) validCount++;
            totalNotes++;
          }
        } catch (parseErr: any) {
          const errSourceType = file.originalname.toLowerCase().endsWith('.docx') ? 'docx' : 'pdf';
          await storage.createTrainingNote({
            batchId: batch.id,
            userId,
            sourceType: errSourceType,
            fileName: file.originalname,
            rawText: '',
            wordCount: 0,
            isValid: false,
            validationError: `File parse error: ${parseErr.message}`
          });
          totalNotes++;
        }
      }

      await storage.updateTrainingBatch(batch.id, {
        status: 'uploaded',
        totalNotes,
        processedNotes: totalNotes,
        validNotes: validCount
      });

      res.json({
        batchId: batch.id,
        totalFiles: files.length,
        totalNotes,
        validNotes: validCount,
        invalidNotes: totalNotes - validCount
      });
    } catch (error: any) {
      console.error("Training PDF upload error:", error);
      res.status(500).json({ error: "Failed to process PDF uploads" });
    }
  });

  app.post("/api/training/paste-text", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id.toString();
      const { texts } = req.body;

      if (!texts || !Array.isArray(texts) || texts.length === 0) {
        return res.status(400).json({ error: "Provide an array of note texts" });
      }
      if (texts.length > 200) {
        return res.status(400).json({ error: "Maximum 200 notes per batch" });
      }
      for (let i = 0; i < texts.length; i++) {
        if (typeof texts[i] !== 'string') {
          return res.status(400).json({ error: `Note at index ${i} must be a string` });
        }
        if (texts[i].length > 50000) {
          return res.status(400).json({ error: `Note at index ${i} exceeds 50,000 character limit` });
        }
      }

      const batch = await storage.createTrainingBatch({
        userId,
        status: 'uploading',
        totalNotes: 0,
        processedNotes: 0,
        validNotes: 0
      });

      let validCount = 0;
      let totalNotes = 0;
      for (let i = 0; i < texts.length; i++) {
        const rawText = (texts[i] || '').trim();
        const detectedNotes = splitMultiNoteText(rawText);
        const notesToProcess = detectedNotes.length > 0 ? detectedNotes : (rawText.length > 0 ? [rawText] : []);

        for (let ni = 0; ni < notesToProcess.length; ni++) {
          const text = notesToProcess[ni].trim();
          const wordCount = text.split(/\s+/).filter(Boolean).length;
          const isValid = wordCount >= 20;
          const noteName = notesToProcess.length > 1
            ? `Pasted Note ${i + 1} (${ni + 1}/${notesToProcess.length})`
            : `Pasted Note ${i + 1}`;

          await storage.createTrainingNote({
            batchId: batch.id,
            userId,
            sourceType: 'paste',
            fileName: noteName,
            rawText: text,
            wordCount,
            isValid,
            validationError: isValid ? null : 'Note has fewer than 20 words'
          });

          if (isValid) validCount++;
          totalNotes++;
        }
      }

      await storage.updateTrainingBatch(batch.id, {
        status: 'uploaded',
        totalNotes,
        processedNotes: totalNotes,
        validNotes: validCount
      });

      res.json({
        batchId: batch.id,
        totalNotes,
        validNotes: validCount,
        invalidNotes: totalNotes - validCount
      });
    } catch (error: any) {
      console.error("Training paste error:", error);
      res.status(500).json({ error: "Failed to process pasted notes" });
    }
  });

  app.get("/api/training/batches", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id.toString();
      const batches = await storage.getTrainingBatchesByUser(userId);
      res.json(batches);
    } catch (error) {
      console.error("Training batches fetch error:", error);
      res.status(500).json({ error: "Failed to fetch training batches" });
    }
  });

  app.get("/api/training/batches/:batchId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const batch = await storage.getTrainingBatch(req.params.batchId);
      if (!batch || batch.userId !== req.user.id.toString()) {
        return res.status(404).json({ error: "Batch not found" });
      }
      const notes = await storage.getTrainingNotesByBatch(batch.id);
      res.json({ ...batch, notes });
    } catch (error) {
      console.error("Training batch detail error:", error);
      res.status(500).json({ error: "Failed to fetch batch details" });
    }
  });

  app.post("/api/training/batches/:batchId/start", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const batch = await storage.getTrainingBatch(req.params.batchId);
      if (!batch || batch.userId !== req.user.id.toString()) {
        return res.status(404).json({ error: "Batch not found" });
      }
      if (batch.status !== 'uploaded') {
        return res.status(400).json({ error: `Cannot start training from status: ${batch.status}` });
      }

      await storage.updateTrainingBatch(batch.id, { status: 'queued' });

      const { backgroundJobService } = await import("./services/background-jobs");
      await backgroundJobService.scheduleBulkTrainingJob(req.user.id.toString(), batch.id);

      res.json({ success: true, message: "Training started" });
    } catch (error) {
      console.error("Training start error:", error);
      res.status(500).json({ error: "Failed to start training" });
    }
  });

  app.post("/api/training/batches/:batchId/accept", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id.toString();
      const batch = await storage.getTrainingBatch(req.params.batchId);
      if (!batch || batch.userId !== userId) {
        return res.status(404).json({ error: "Batch not found" });
      }
      if (batch.status !== 'preview_ready') {
        return res.status(400).json({ error: `Style preview not ready (status: ${batch.status})` });
      }

      const storedProfile = batch.analyzedProfile as any;
      if (!storedProfile) {
        return res.status(500).json({ error: "No analyzed profile found. Please retrain." });
      }

      await storage.deactivateWritingStyleProfile(userId);

      const newProfile = await storage.createWritingStyleProfile({
        userId: storedProfile.userId,
        profileId: storedProfile.profileId || null,
        formality: storedProfile.formality || 'moderate',
        verbosity: storedProfile.verbosity || 'detailed',
        terminology: storedProfile.terminology || null,
        sectionOrder: storedProfile.sectionOrder || null,
        commonPhrases: storedProfile.commonPhrases || null,
        sentencePatterns: storedProfile.sentencePatterns || null,
        sectionPreferences: storedProfile.sectionPreferences || null,
        confidence: storedProfile.confidence || 0,
        lastTrainedAt: storedProfile.lastTrainedAt ? new Date(storedProfile.lastTrainedAt) : new Date(),
        sourceNoteCount: storedProfile.sourceNoteCount || 0,
        sourceNoteIds: storedProfile.sourceNoteIds || null,
        isActive: true,
        version: storedProfile.version || 1,
        qualityScore: storedProfile.qualityScore || null,
      });

      await storage.updateTrainingBatch(batch.id, {
        status: 'accepted',
        resultProfileId: newProfile.id
      });

      const { clearStyleProfileCache } = await import("./services/context-aware-engine");
      clearStyleProfileCache(userId);

      await storage.updateUser(userId, { enableAIStyleLearning: true });

      res.json({
        success: true,
        profileId: newProfile.id,
        confidence: Math.round((newProfile.confidence || 0) * 100)
      });
    } catch (error) {
      console.error("Training accept error:", error);
      res.status(500).json({ error: "Failed to accept style profile" });
    }
  });

  app.delete("/api/training/batches/:batchId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const batch = await storage.getTrainingBatch(req.params.batchId);
      if (!batch || batch.userId !== req.user.id.toString()) {
        return res.status(404).json({ error: "Batch not found" });
      }
      await storage.deleteTrainingBatch(batch.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Training batch delete error:", error);
      res.status(500).json({ error: "Failed to delete training batch" });
    }
  });

  // Contract-based signup endpoints
  app.post("/api/auth/signup-pending", async (req, res) => {
    try {
      const data = signupSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(data.email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }

      // Create pending user account (inactive until contracts are accepted)
      const user = await authService.createUser({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
      });

      // Mark user as pending activation
      await storage.updateUser(user.id, {
        subscriptionStatus: 'pending_contracts'
      });

      await auditLogger.logAuth({
        action: 'SIGNUP_PENDING',
        userId: user.id,
        email: data.email,
        ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
        userAgent: req.headers['user-agent'],
        details: { pending_contract_acceptance: true },
      });

      res.json({
        userId: user.id,
        message: "Account created pending contract acceptance"
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Pending signup error:", error);
      res.status(500).json({ error: "Failed to create pending account" });
    }
  });

  app.post("/api/auth/activate-account", async (req, res) => {
    try {
      const { userId } = req.body;
      
      if (!userId) {
        return res.status(400).json({ error: "User ID is required" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Check if user has accepted required contracts
      // Regular users need: TOS + BAA
      // Pilot users need: Pilot Agreement + BAA
      const acceptances = await storage.getUserContractAcceptances(userId);
      const acceptedTypes = acceptances.map(a => a.contractType);
      
      const hasPilotAgreement = acceptedTypes.includes('pilot_agreement');
      const hasTermsOfService = acceptedTypes.includes('terms_of_service');
      const hasBAA = acceptedTypes.includes('business_associate_agreement');
      
      // Determine if user is pilot user based on what they accepted
      const isPilotUser = hasPilotAgreement && !hasTermsOfService;
      
      // Validate required contracts based on user type
      if (isPilotUser) {
        // Pilot users must have: Pilot Agreement + BAA
        if (!hasPilotAgreement || !hasBAA) {
          return res.status(400).json({ 
            error: "Pilot users must accept Pilot Agreement and Business Associate Agreement",
            missing: {
              pilot_agreement: !hasPilotAgreement,
              business_associate_agreement: !hasBAA
            }
          });
        }
      } else {
        // Regular users must have: TOS + BAA
        if (!hasTermsOfService || !hasBAA) {
          return res.status(400).json({ 
            error: "Users must accept Terms of Service and Business Associate Agreement",
            missing: {
              terms_of_service: !hasTermsOfService,
              business_associate_agreement: !hasBAA
            }
          });
        }
      }

      // Activate the account
      const updatedUser = await storage.updateUser(userId, {
        subscriptionStatus: 'free', // Default to free account
        isEmailVerified: true
      });

      await auditLogger.logAuth({
        action: 'ACCOUNT_ACTIVATED',
        userId: userId,
        email: user.email,
        ipAddress: req.ip || req.connection.remoteAddress || 'unknown',
        userAgent: req.headers['user-agent'],
        details: { contracts_accepted: true },
      });

      res.json({
        success: true,
        message: "Account activated successfully",
        user: {
          id: updatedUser?.id,
          email: updatedUser?.email,
          subscriptionStatus: updatedUser?.subscriptionStatus
        }
      });
    } catch (error) {
      console.error("Account activation error:", error);
      res.status(500).json({ error: "Failed to activate account" });
    }
  });

  // User Profile routes
  app.get("/api/profiles", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const profiles = await authService.getUserProfiles(req.user.id);
      res.json(profiles);
    } catch (error) {
      console.error("Get profiles error:", error);
      res.status(500).json({ message: "Failed to fetch profiles" });
    }
  });

  app.post("/api/profiles", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      // Clean the request body by filtering out null values
      const {
        profileName,
        specialty,
        licenseNumber,
        npiNumber,
        hospitalAffiliation,
        isDefault,
        settings
      } = req.body;
      
      const profileData = {
        userId: req.user.id,
        profileName,
        specialty,
        isDefault: isDefault || false,
        ...(licenseNumber && licenseNumber !== null && { licenseNumber }),
        ...(npiNumber && npiNumber !== null && { npiNumber }),
        ...(hospitalAffiliation && hospitalAffiliation !== null && { hospitalAffiliation }),
        ...(settings && { settings })
      };
      
      const data = insertUserProfileSchema.parse(profileData as any);
      
      const profile = await authService.createUserProfile(data as any);
      res.json(profile);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Create profile error:", error);
      res.status(500).json({ message: "Failed to create profile" });
    }
  });

  app.put("/api/profiles/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const profileId = req.params.id;
      const updates = req.body;
      
      const profile = await authService.updateUserProfile(profileId, req.user.id, updates);
      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }
      
      res.json(profile);
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  app.delete("/api/profiles/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const profileId = req.params.id;
      
      const success = await authService.deleteUserProfile(profileId, req.user.id);
      if (!success) {
        return res.status(404).json({ message: "Profile not found" });
      }
      
      res.json({ message: "Profile deleted successfully" });
    } catch (error) {
      console.error("Delete profile error:", error);
      res.status(500).json({ message: "Failed to delete profile" });
    }
  });

  // Clinic Note Headers - Custom header management
  app.get("/api/clinic-note-headers", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id?.toString();
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const profileId = req.query.profileId as string | undefined;
      
      let headers = await storage.getClinicNoteHeaders(userId, profileId);
      
      // If no headers exist, initialize with defaults
      if (headers.length === 0) {
        headers = await storage.initializeDefaultHeaders(userId);
      }
      
      res.json(headers);
    } catch (error) {
      console.error("Get clinic note headers error:", error);
      res.status(500).json({ error: "Failed to fetch clinic note headers" });
    }
  });

  app.post("/api/clinic-note-headers", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id?.toString();
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const { name, displayOrder, profileId } = req.body;
      
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: "Header name is required" });
      }
      
      const header = await storage.createClinicNoteHeader({
        userId,
        profileId: profileId || null,
        name: name.trim(),
        displayOrder: displayOrder || 0,
        isActive: true,
        isDefault: false,
      });
      
      res.json(header);
    } catch (error) {
      console.error("Create clinic note header error:", error);
      res.status(500).json({ error: "Failed to create clinic note header" });
    }
  });

  app.put("/api/clinic-note-headers/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id?.toString();
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const headerId = req.params.id;
      const updates = req.body;
      
      // Verify ownership
      const existing = await storage.getClinicNoteHeader(headerId);
      if (!existing || existing.userId !== userId) {
        return res.status(404).json({ error: "Header not found" });
      }
      
      const header = await storage.updateClinicNoteHeader(headerId, updates);
      res.json(header);
    } catch (error) {
      console.error("Update clinic note header error:", error);
      res.status(500).json({ error: "Failed to update clinic note header" });
    }
  });

  app.delete("/api/clinic-note-headers/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id?.toString();
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const headerId = req.params.id;
      
      // Verify ownership
      const existing = await storage.getClinicNoteHeader(headerId);
      if (!existing || existing.userId !== userId) {
        return res.status(404).json({ error: "Header not found" });
      }
      
      await storage.deleteClinicNoteHeader(headerId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete clinic note header error:", error);
      res.status(500).json({ error: "Failed to delete clinic note header" });
    }
  });

  // Patient routes with HIPAA compliance
  app.get("/api/patients", authenticateToken, requireSubscription,
    authenticateToken, 
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('patient'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const patients = await storage.getAllPatients(req.user.id.toString());
        res.json(patients);
      } catch (error) {
        console.error("Get patients error:", error);
        res.status(500).json({ message: "Failed to fetch patients" });
      }
    }
  );

  app.post("/api/patients", authenticateToken, requireSubscription,
    authenticateToken,
    rbac.requirePermission(Permission.CREATE_PATIENTS),
    async (req: AuthenticatedRequest, res) => {
      try {
        console.log('Patient creation request body:', req.body);
        const data = insertPatientSchema.parse({
          ...req.body,
          userId: req.user.id.toString()
        });
        console.log('Parsed patient data:', data);
        const patient = await storage.createPatient(data);
        
        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: patient.id,
          action: 'CREATE',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { created_new_patient: true }
        });

        res.json(patient);
      } catch (error) {
        if (error instanceof z.ZodError) {
          console.log('Patient validation errors:', error.errors);
          res.status(400).json({ message: "Invalid patient data", errors: error.errors });
        } else {
          console.error("Create patient error:", error);
          res.status(500).json({ message: "Failed to create patient" });
        }
      }
    }
  );

  app.post("/api/extract-referral", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { fileData, fileName, mimeType } = req.body;
      if (!fileData || typeof fileData !== 'string') {
        return res.status(400).json({ message: "No file data provided" });
      }

      const allowedMimes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/tiff', 'image/bmp'];
      if (mimeType && !allowedMimes.includes(mimeType)) {
        return res.status(400).json({ message: "Unsupported file type. Please upload a PDF or image file." });
      }

      const maxSizeBytes = 10 * 1024 * 1024;
      const estimatedSize = (fileData.length * 3) / 4;
      if (estimatedSize > maxSizeBytes) {
        return res.status(400).json({ message: "File is too large. Maximum size is 10MB." });
      }

      const openai = (await import("./services/openai-client")).openai;

      const isImage = mimeType?.startsWith('image/');
      const isPdf = mimeType === 'application/pdf';

      let messages: any[] = [];
      const systemPrompt = `You are a medical document data extraction specialist. Extract patient demographic and case information from this referral letter. Return a JSON object with ONLY the fields you can confidently extract. Use null for any field you cannot find. The fields to extract are:

{
  "name": "Patient full name",
  "dateOfBirth": "YYYY-MM-DD format",
  "gender": "male/female/other",
  "phone": "Phone number",
  "email": "Email address",
  "address": "Full street address",
  "city": "City",
  "state": "State",
  "zipCode": "ZIP code",
  "caseType": "workers_comp or personal_injury or private_insurance",
  "claimNumber": "Workers comp claim number",
  "dateOfInjury": "YYYY-MM-DD format",
  "employer": "Employer name",
  "occupation": "Patient occupation",
  "bodyPartsOnClaim": "Body parts mentioned (comma separated)",
  "insuranceProvider": "Insurance company name",
  "insuranceId": "Insurance member ID",
  "insuranceGroup": "Insurance group number",
  "adjusterName": "Claims adjuster name",
  "adjusterNumber": "Adjuster phone or ID",
  "attorneyName": "Attorney name if mentioned",
  "attorneyPhone": "Attorney phone if mentioned",
  "referringPhysician": "Name of referring doctor",
  "referralReason": "Reason for referral / chief complaint",
  "diagnosisCodes": "Any ICD-10 codes mentioned (comma separated)",
  "diagnosisDescription": "Primary diagnosis or condition described"
}

Return ONLY valid JSON, no markdown formatting, no explanation.`;

      if (isImage) {
        messages = [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: "Extract patient demographic and referral information from this document image." },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${fileData}` } }
            ]
          }
        ];
      } else if (isPdf) {
        const pdfParse = (await import('pdf-parse')).default;
        const pdfBuffer = Buffer.from(fileData, 'base64');
        let textContent = '';
        try {
          const pdfData = await pdfParse(pdfBuffer);
          textContent = pdfData.text || '';
        } catch (pdfErr) {
          console.warn("PDF text extraction failed, treating as scanned document:", pdfErr);
          textContent = '';
        }

        if (textContent.trim().length > 50) {
          messages = [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Extract patient demographic and referral information from this referral letter:\n\n${textContent.substring(0, 15000)}` }
          ];
        } else {
          messages = [
            { role: "system", content: systemPrompt },
            {
              role: "user",
              content: [
                { type: "text", text: "This appears to be a scanned PDF. Extract patient demographic and referral information from this document image." },
                { type: "image_url", image_url: { url: `data:application/pdf;base64,${fileData}` } }
              ]
            }
          ];
        }
      } else {
        const textContent = Buffer.from(fileData, 'base64').toString('utf-8');
        messages = [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Extract patient demographic and referral information from this document:\n\n${textContent.substring(0, 15000)}` }
        ];
      }

      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages,
        max_tokens: 2000,
        temperature: 0.1,
      });

      const responseText = completion.choices[0]?.message?.content || '{}';
      const cleaned = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const extracted = JSON.parse(cleaned);

      const nullsRemoved: Record<string, any> = {};
      for (const [key, value] of Object.entries(extracted)) {
        if (value !== null && value !== undefined && value !== '' && value !== 'null') {
          nullsRemoved[key] = value;
        }
      }

      res.json({ extracted: nullsRemoved, fileName });
    } catch (error) {
      console.error("Referral extraction error:", error);
      res.status(500).json({ message: "Failed to extract referral data" });
    }
  });

  app.get("/api/patients/:id", authenticateToken, requireSubscription,
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('patient'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const id = parseInt(req.params.id);
        const patient = await storage.getPatient(id);
        
        if (!patient) {
          return res.status(404).json({ message: "Patient not found" });
        }

        // Check if user can access this patient
        const canAccess = await rbac.canAccessPatient(req.user.id, id, req.ipAddress);
        if (!canAccess) {
          return res.status(403).json({ message: "Access denied" });
        }

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: id,
          action: 'VIEW',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { patient_record_accessed: true }
        });

        res.json(patient);
      } catch (error) {
        console.error("Get patient error:", error);
        res.status(500).json({ message: "Failed to fetch patient" });
      }
    }
  );

  // Update patient information
  app.patch("/api/patients/:id", authenticateToken, requireSubscription,
    authenticateToken,
    rbac.requirePermission(Permission.CREATE_PATIENTS),
    async (req: AuthenticatedRequest, res) => {
      try {
        const patientId = req.params.id;
        console.log("[PATCH /api/patients/:id] Request body:", JSON.stringify(req.body, null, 2));
        
        // Get existing patient
        const existingPatient = await storage.getPatient(patientId);
        if (!existingPatient) {
          return res.status(404).json({ message: "Patient not found" });
        }

        // Update allowed fields
        const allowedFields = [
          'name', 'claimNumber', 'dateOfInjury', 'adjusterNumber', 
          'claimsAdjusterContact', 'urNumber', 'mpnName', 'caseType', 
          'caseStatus', 'bodyPartsOnClaim', 'pastMedicalSummary',
          'insuranceProvider', 'attorneyName', 'attorneyContact',
          'employerName', 'employerContact', 'settlementAmount', 'settlementDate',
          'lastChiefComplaint', 'surgeryNeeded', 'surgeryStatus', 
          'surgeryDenialReason', 'surgeryApprovalDate'
        ];
        
        const updates: Record<string, any> = {};
        for (const field of allowedFields) {
          if (req.body[field] !== undefined) {
            updates[field] = req.body[field];
          }
        }
        console.log("[PATCH /api/patients/:id] Updates to apply:", JSON.stringify(updates, null, 2));

        const updatedPatient = await storage.updatePatient(patientId, updates);
        console.log("[PATCH /api/patients/:id] Update result:", updatedPatient ? "success" : "failed");

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: patientId,
          action: 'UPDATE',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { fields_updated: Object.keys(updates) }
        });

        res.json(updatedPatient);
      } catch (error) {
        console.error("Update patient error:", error);
        res.status(500).json({ message: "Failed to update patient" });
      }
    }
  );

  // Get patient sessions (visit history)
  app.get("/api/patients/:id/sessions", authenticateToken, requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('patient'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const patientId = req.params.id;
        
        // Check if user can access this patient
        const canAccess = await rbac.canAccessPatient(req.user.id, parseInt(patientId), req.ipAddress);
        if (!canAccess) {
          return res.status(403).json({ message: "Access denied" });
        }

        const sessions = await storage.getPatientSessions(patientId);
        
        // Transform for frontend with visit date
        const visitHistory = sessions.map(session => ({
          id: session.id,
          visitDate: session.createdAt,
          visitType: session.visitType,
          visitCategory: session.visitCategory,
          chiefComplaint: session.chiefComplaint,
          procedure: session.procedure,
          status: session.status,
        }));

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: parseInt(patientId),
          action: 'VIEW',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { accessed_visit_history: true }
        });

        res.json(visitHistory);
      } catch (error) {
        console.error("Get patient sessions error:", error);
        res.status(500).json({ message: "Failed to fetch patient sessions" });
      }
    }
  );

  // Get patient SOAP notes (diagnoses, imaging, etc.)
  app.get("/api/patients/:id/soap-notes", authenticateToken, requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('patient'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const patientId = req.params.id;
        
        // Check if user can access this patient
        const canAccess = await rbac.canAccessPatient(req.user.id, parseInt(patientId), req.ipAddress);
        if (!canAccess) {
          return res.status(403).json({ message: "Access denied" });
        }

        const soapNotes = await storage.getPatientSOAPNotes(patientId);

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: parseInt(patientId),
          action: 'VIEW',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { accessed_soap_notes: true }
        });

        res.json(soapNotes);
      } catch (error) {
        console.error("Get patient SOAP notes error:", error);
        res.status(500).json({ message: "Failed to fetch patient SOAP notes" });
      }
    }
  );

  // History Intake Routes
  app.post("/api/patients/:id/trigger-history-call", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const patientId = req.params.id;
      const patient = await storage.getPatient(patientId);
      
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      const anyPatient = patient as any;
      if (!anyPatient.phone) {
        return res.status(400).json({ error: "Patient does not have a phone number on file" });
      }

      const apiKey = process.env.ELEVENLABS_API_KEY;
      // You can define a specific agent ID in env, or use a default one
      const agentId = process.env.HISTORY_AGENT_ID || process.env.ELEVENLABS_AGENT_ID;
      
      if (!apiKey || !agentId) {
        return res.status(500).json({ 
          error: "ElevenLabs API Key or Agent ID is not configured. Please add them to your .env file." 
        });
      }

      // Format phone number to E.164
      let formattedPhone = anyPatient.phone.replace(/\D/g, '');
      if (formattedPhone.length === 10) {
        formattedPhone = '+1' + formattedPhone;
      } else if (!formattedPhone.startsWith('+')) {
        formattedPhone = '+' + formattedPhone;
      }

      // Trigger ElevenLabs Outbound Call
      const response = await fetch(`https://api.elevenlabs.io/v1/convai/phone/create-call`, {
        method: 'POST',
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          agent_id: agentId,
          recipient_phone_number: formattedPhone
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        console.error("ElevenLabs Outbound Call Error:", errText);
        return res.status(500).json({ error: "Failed to initiate call via ElevenLabs" });
      }

      res.json({ success: true, message: "Call initiated successfully" });
    } catch (error) {
      console.error("Trigger history call error:", error);
      res.status(500).json({ error: "Failed to trigger history call" });
    }
  });

  app.get("/api/patients/:id/pending-intakes", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const patientId = req.params.id;
      const { db } = await import("./db");
      const { patientHistoryIntakes } = await import("@shared/schema");
      const { eq, and } = await import("drizzle-orm");
      
      const intakes = await db.select().from(patientHistoryIntakes)
        .where(
          and(
            eq(patientHistoryIntakes.patientId, patientId as any),
            eq(patientHistoryIntakes.status, "pending")
          )
        );
        
      res.json(intakes);
    } catch (error) {
      console.error("Get pending intakes error:", error);
      res.status(500).json({ error: "Failed to fetch pending intakes" });
    }
  });

  app.post("/api/patients/:id/convert-intake-to-note", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id?.toString();
      const patientId = req.params.id;
      const { intakeId } = req.body;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { db } = await import("./db");
      const { patientHistoryIntakes } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");
      
      const [intake] = await db.select().from(patientHistoryIntakes)
        .where(eq(patientHistoryIntakes.id, intakeId));

      if (!intake) {
        return res.status(404).json({ error: "Intake not found" });
      }

      const anyIntake = intake as any;
      
      // Convert Intake to SOAP Note Subjective Section
      const hpi = anyIntake.historyOfInjury || anyIntake.chiefComplaint || "History obtained via AI Agent.";
      const pmh = anyIntake.pastMedicalHistory || "None reported.";
      const psh = anyIntake.pastSurgicalHistory || "None reported.";
      const meds = anyIntake.medications || "None reported.";
      const allg = anyIntake.allergies || "NKDA.";
      const ros = anyIntake.reviewOfSystems || "See AI transcript.";
      const social = anyIntake.activitiesOfDailyLiving || "Not noted.";

      const structuredSubjective = `
**Chief Complaint:** ${anyIntake.chiefComplaint || 'Unknown'}
**History of Present Illness:** ${hpi}

**Past Medical History:** ${pmh}
**Past Surgical History:** ${psh}
**Medications:** ${meds}
**Allergies:** ${allg}

**Social/ADL History:** ${social}
**Review of Systems:** ${ros}
      `.trim();

      // Create Draft SOAP Note
      const newNote = await storage.createSoapNote({
        userId,
        patientId,
        chiefComplaint: anyIntake.chiefComplaint || "Initial Consultation via AI Intake",
        subjective: structuredSubjective,
        objective: "",
        assessment: "",
        plan: "",
        sessionId: `intake-${intakeId}`,
        status: "draft",
        confidence: 1.0,
        isFinalized: false
      });

      // Mark intake as completed
      await db.update(patientHistoryIntakes)
        .set({ status: "completed" })
        .where(eq(patientHistoryIntakes.id, intakeId));

      res.json(newNote);
    } catch (error) {
      console.error("Convert intake to note error:", error);
      res.status(500).json({ error: "Failed to convert intake to note" });
    }
  });

  // Operative Notes Routes
  app.post("/api/operative-notes/generate", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { transcript, noteStyle } = req.body;
      if (!transcript) {
        return res.status(400).json({ error: "Transcript is required" });
      }
      
      const { generateOperativeNote } = await import("./services/operative-notes");
      const generatedNote = await generateOperativeNote(transcript, noteStyle);
      
      res.json(generatedNote);
    } catch (error) {
      console.error("Generate operative note error:", error);
      res.status(500).json({ error: "Failed to generate operative note" });
    }
  });

  app.post("/api/operative-notes", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id?.toString();
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const { saveOperativeNote } = await import("./services/operative-notes");
      const noteData = {
        ...req.body,
        userId
      };
      
      const savedNote = await saveOperativeNote(noteData);
      res.json(savedNote);
    } catch (error) {
      console.error("Save operative note error:", error);
      res.status(500).json({ error: "Failed to save operative note" });
    }
  });

  app.get("/api/patients/:id/operative-notes", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const patientId = req.params.id;
      const { getPatientOperativeNotes } = await import("./services/operative-notes");
      
      const notes = await getPatientOperativeNotes(patientId);
      res.json(notes);
    } catch (error) {
      console.error("Get operative notes error:", error);
      res.status(500).json({ error: "Failed to fetch operative notes" });
    }
  });

  // Get patient lab results
  app.get("/api/patients/:id/lab-results",
    authenticateToken,
    requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('patient'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const patientId = req.params.id;
        
        const canAccess = await rbac.canAccessPatient(req.user.id, parseInt(patientId), req.ipAddress);
        if (!canAccess) {
          return res.status(403).json({ message: "Access denied" });
        }

        const labResults = await storage.getPatientLabResults(patientId);

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: parseInt(patientId),
          action: 'VIEW',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { accessed_lab_results: true }
        });

        res.json(labResults);
      } catch (error) {
        console.error("Get patient lab results error:", error);
        res.status(500).json({ message: "Failed to fetch patient lab results" });
      }
    }
  );

  // Get administrative patient comments
  app.get("/api/patients/:id/admin-comments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const patientId = req.params.id;
      const comments = await storage.getPatientComments(patientId);
      res.json(comments);
    } catch (error) {
      console.error("Error fetching patient comments:", error);
      res.status(500).json({ error: "Failed to fetch patient comments" });
    }
  });

  // Create administrative patient comment
  app.post("/api/patients/:id/admin-comments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const userName = req.user?.firstName && req.user?.lastName 
        ? `${req.user.firstName} ${req.user.lastName}` 
        : req.user?.email || "Staff Member";
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patientId = req.params.id;
      const { comment, commentType = "general" } = req.body;

      if (!comment) {
        return res.status(400).json({ error: "Comment text is required" });
      }

      const newComment = await storage.createPatientComment({
        userId: userId.toString(),
        patientId,
        comment,
        commentType,
        authorName: userName,
        isInternal: true
      });

      res.json(newComment);
    } catch (error) {
      console.error("Error creating patient comment:", error);
      res.status(500).json({ error: "Failed to create comment" });
    }
  });

  // Delete administrative patient comment
  app.delete("/api/admin-comments/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      await storage.deletePatientComment(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting patient comment:", error);
      res.status(500).json({ error: "Failed to delete comment" });
    }
  });

  // Get patient medical records
  app.get("/api/patients/:id/medical-records", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const patientId = req.params.id;
      const records = await storage.getPatientUploadedMedicalRecords(patientId);
      res.json(records);
    } catch (error) {
      console.error("Error fetching medical records:", error);
      res.status(500).json({ error: "Failed to fetch medical records" });
    }
  });

  // Upload and process medical record with AI summarization
  app.post("/api/patients/:id/medical-records/process", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patientId = req.params.id;
      const { documentText, fileName, category = "medical_records", documentType = "other", providerName, recordDate } = req.body;

      if (!documentText || !fileName) {
        return res.status(400).json({ error: "Document text and file name are required" });
      }

      // Create AI summary using OpenAI
      const openai = (await import("./services/openai-client")).default;
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a medical records analyst. Summarize the following medical record, extracting key findings, diagnoses, medications, and important clinical information. Be concise but thorough."
          },
          {
            role: "user",
            content: `Please summarize this medical record:\n\n${documentText.substring(0, 8000)}`
          }
        ],
        temperature: 0.3,
      });

      const aiSummary = completion.choices[0]?.message?.content || "Unable to generate summary";

      // Extract key findings using AI
      const findingsCompletion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "Extract 3-5 key clinical findings from this medical record as a JSON array of strings. Focus on diagnoses, significant test results, procedures, and critical medications."
          },
          {
            role: "user",
            content: documentText.substring(0, 8000)
          }
        ],
        temperature: 0.2,
        response_format: { type: "json_object" }
      });

      let keyFindings: string[] = [];
      try {
        const findingsResponse = JSON.parse(findingsCompletion.choices[0]?.message?.content || "{}");
        keyFindings = findingsResponse.findings || findingsResponse.keyFindings || [];
      } catch (e) {
        keyFindings = ["Summary available in AI Summary section"];
      }

      // Create medical record entry
      const newRecord = await storage.createUploadedMedicalRecord({
        patientId,
        userId: userId.toString(),
        fileName,
        fileType: "text/plain",
        fileSize: documentText.length,
        fileUrl: "processed-text",
        category,
        documentType,
        providerName,
        recordDate,
        extractionStatus: "completed",
        extractedData: { fullText: documentText },
        aiSummary,
        keyFindings,
        processedAt: new Date()
      });

      res.json(newRecord);
    } catch (error) {
      console.error("Error processing medical record:", error);
      res.status(500).json({ error: "Failed to process medical record" });
    }
  });

  app.get("/api/patients/:id/compile-records", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const patientId = req.params.id;
      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }

      const [soapNotes, medicalRecords, referrals, dicomStudies, clinicSettings] = await Promise.all([
        storage.getSoapNotesByPatient(patientId),
        storage.getPatientUploadedMedicalRecords(patientId),
        storage.getPatientReferrals(patientId),
        storage.getPatientDicomStudies(patientId),
        storage.getClinicSettings(req.user?.id || 'system'),
      ]);

      let billingDocs: any[] = [];
      try {
        const allBillingDocs = await storage.getBillingDocuments(req.user?.id || 'system');
        billingDocs = allBillingDocs.filter((d: any) => d.patientId === patientId);
      } catch (e) {}

      const categorizedRecords = {
        referralDocuments: medicalRecords.filter((r: any) => r.documentType === 'clinic_note' && r.fileName?.toLowerCase().includes('referral')),
        adjudicationLetters: medicalRecords.filter((r: any) => r.fileName?.toLowerCase().includes('adjudication') || r.fileName?.toLowerCase().includes('adjudic')),
        form4600: medicalRecords.filter((r: any) => r.fileName?.toLowerCase().includes('4600') || r.fileName?.toLowerCase().includes('pr-2')),
        rfaDocuments: medicalRecords.filter((r: any) => r.documentType === 'rfa'),
        denials: medicalRecords.filter((r: any) => r.documentType === 'denial'),
        workStatusReports: medicalRecords.filter((r: any) => r.documentType === 'work_status'),
        imagingReports: medicalRecords.filter((r: any) => r.documentType === 'imaging'),
        clinicNotes: medicalRecords.filter((r: any) => r.documentType === 'clinic_note'),
        otherRecords: medicalRecords.filter((r: any) => r.documentType === 'other'),
      };

      res.json({
        patient,
        clinicSettings,
        soapNotes: soapNotes.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        medicalRecords,
        categorizedRecords,
        referrals,
        dicomStudies,
        billingDocs,
        compiledAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error compiling patient records:", error);
      res.status(500).json({ error: "Failed to compile patient records" });
    }
  });

  // Delete medical record
  app.delete("/api/medical-records/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const { uploadedMedicalRecords } = await import("@shared/schema");
      await db.delete(uploadedMedicalRecords).where(eq(uploadedMedicalRecords.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting medical record:", error);
      res.status(500).json({ error: "Failed to delete medical record" });
    }
  });

  // Extract and create lab results from document text
  app.post("/api/patients/:id/lab-results/extract",
    authenticateToken,
    requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    async (req: AuthenticatedRequest, res) => {
      try {
        const patientId = req.params.id;
        const { documentText, category = "lab_results" } = req.body;

        if (!documentText) {
          return res.status(400).json({ message: "Document text is required" });
        }

        const canAccess = await rbac.canAccessPatient(req.user.id, parseInt(patientId), req.ipAddress);
        if (!canAccess) {
          return res.status(403).json({ message: "Access denied" });
        }

        const { extractLabResultsFromText } = await import("./services/lab-extraction");
        const extractionResult = await extractLabResultsFromText(documentText);

        const createdLabResults = [];
        for (const lab of extractionResult.labResults) {
          const labResult = await storage.createLabResult({
            patientId,
            userId: req.user.id.toString(),
            testName: lab.testName,
            testCode: lab.testCode,
            value: lab.value,
            unit: lab.unit,
            normalRangeLow: lab.normalRangeLow,
            normalRangeHigh: lab.normalRangeHigh,
            status: lab.status,
            category: lab.category,
            orderedBy: lab.orderedBy,
            labName: lab.labName,
            specimenType: lab.specimenType,
            collectedAt: lab.collectedAt,
            resultedAt: lab.resultedAt,
            notes: lab.notes,
          });
          createdLabResults.push(labResult);
        }

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: parseInt(patientId),
          action: 'CREATE',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { 
            extracted_lab_results: createdLabResults.length,
            extraction_confidence: extractionResult.extractionConfidence
          }
        });

        res.json({
          success: true,
          labResults: createdLabResults,
          extractionConfidence: extractionResult.extractionConfidence,
          documentType: extractionResult.documentType
        });
      } catch (error) {
        console.error("Lab extraction error:", error);
        res.status(500).json({ message: "Failed to extract lab results" });
      }
    }
  );

  // Create manual lab result
  app.post("/api/lab-results",
    authenticateToken,
    requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    async (req: AuthenticatedRequest, res) => {
      try {
        const labData = {
          ...req.body,
          userId: req.user.id.toString()
        };

        const canAccess = await rbac.canAccessPatient(req.user.id, parseInt(labData.patientId), req.ipAddress);
        if (!canAccess) {
          return res.status(403).json({ message: "Access denied" });
        }

        const labResult = await storage.createLabResult(labData);

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: parseInt(labData.patientId),
          action: 'CREATE',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { created_lab_result: labResult.id }
        });

        res.json(labResult);
      } catch (error) {
        console.error("Create lab result error:", error);
        res.status(500).json({ message: "Failed to create lab result" });
      }
    }
  );

  // ============================================================
  // Notification Routes
  // ============================================================

  // Get all notifications for user
  app.get("/api/notifications",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
        const notifications = await storage.getNotifications(req.user.id.toString(), limit);
        res.json(notifications);
      } catch (error) {
        console.error("Get notifications error:", error);
        res.status(500).json({ message: "Failed to fetch notifications" });
      }
    }
  );

  // Get unread notifications
  app.get("/api/notifications/unread",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        const notifications = await storage.getUnreadNotifications(req.user.id.toString());
        res.json(notifications);
      } catch (error) {
        console.error("Get unread notifications error:", error);
        res.status(500).json({ message: "Failed to fetch unread notifications" });
      }
    }
  );

  // Get unread count
  app.get("/api/notifications/unread/count",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        const count = await storage.getUnreadNotificationCount(req.user.id.toString());
        res.json({ count });
      } catch (error) {
        console.error("Get unread count error:", error);
        res.status(500).json({ message: "Failed to fetch unread count" });
      }
    }
  );

  // Create notification (internal use)
  app.post("/api/notifications",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        const notificationData = {
          userId: req.user.id.toString(),
          type: req.body.type,
          priority: req.body.priority || "normal",
          title: req.body.title,
          message: req.body.message,
          actionUrl: req.body.actionUrl,
          relatedEntityId: req.body.relatedEntityId,
          relatedEntityType: req.body.relatedEntityType,
        };

        const notification = await storage.createNotification(notificationData);
        res.json(notification);
      } catch (error) {
        console.error("Create notification error:", error);
        res.status(500).json({ message: "Failed to create notification" });
      }
    }
  );

  // Mark notification as read
  app.patch("/api/notifications/:id/read",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        const notification = await storage.markNotificationAsRead(req.params.id);
        if (!notification) {
          return res.status(404).json({ message: "Notification not found" });
        }
        res.json(notification);
      } catch (error) {
        console.error("Mark notification as read error:", error);
        res.status(500).json({ message: "Failed to mark notification as read" });
      }
    }
  );

  // Mark all notifications as read
  app.patch("/api/notifications/read-all",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        await storage.markAllNotificationsAsRead(req.user.id.toString());
        res.json({ success: true });
      } catch (error) {
        console.error("Mark all as read error:", error);
        res.status(500).json({ message: "Failed to mark all as read" });
      }
    }
  );

  // Delete notification
  app.delete("/api/notifications/:id",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        await storage.deleteNotification(req.params.id);
        res.json({ success: true });
      } catch (error) {
        console.error("Delete notification error:", error);
        res.status(500).json({ message: "Failed to delete notification" });
      }
    }
  );

  // Delete all notifications
  app.delete("/api/notifications",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        await storage.deleteAllNotifications(req.user.id.toString());
        res.json({ success: true });
      } catch (error) {
        console.error("Delete all notifications error:", error);
        res.status(500).json({ message: "Failed to delete all notifications" });
      }
    }
  );

  // ============================================================
  // Notification Preferences Routes
  // ============================================================

  // Get notification preferences
  app.get("/api/notification-preferences",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        let prefs = await storage.getNotificationPreferences(req.user.id.toString());
        
        // Create default preferences if they don't exist
        if (!prefs) {
          prefs = await storage.createNotificationPreferences({
            userId: req.user.id.toString(),
            appointmentReminders: true,
            reminderTimeBefore: 24,
            criticalAlerts: true,
            abnormalLabResults: true,
            sessionCompleted: true,
            soapNoteGenerated: true,
            systemUpdates: false,
            emailNotifications: false,
          });
        }
        
        res.json(prefs);
      } catch (error) {
        console.error("Get notification preferences error:", error);
        res.status(500).json({ message: "Failed to fetch notification preferences" });
      }
    }
  );

  // Update notification preferences
  app.patch("/api/notification-preferences",
    authenticateToken,
    async (req: AuthenticatedRequest, res) => {
      try {
        const updates = {
          appointmentReminders: req.body.appointmentReminders,
          reminderTimeBefore: req.body.reminderTimeBefore,
          criticalAlerts: req.body.criticalAlerts,
          abnormalLabResults: req.body.abnormalLabResults,
          sessionCompleted: req.body.sessionCompleted,
          soapNoteGenerated: req.body.soapNoteGenerated,
          systemUpdates: req.body.systemUpdates,
          emailNotifications: req.body.emailNotifications,
        };

        // Filter out undefined values
        const filteredUpdates = Object.fromEntries(
          Object.entries(updates).filter(([_, v]) => v !== undefined)
        );

        const prefs = await storage.updateNotificationPreferences(
          req.user.id.toString(),
          filteredUpdates
        );

        if (!prefs) {
          return res.status(404).json({ message: "Notification preferences not found" });
        }

        res.json(prefs);
      } catch (error) {
        console.error("Update notification preferences error:", error);
        res.status(500).json({ message: "Failed to update notification preferences" });
      }
    }
  );

  // Update lab result
  app.patch("/api/lab-results/:id",
    authenticateToken,
    requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { id } = req.params;
        const labResult = await storage.getLabResult(id);

        if (!labResult) {
          return res.status(404).json({ message: "Lab result not found" });
        }

        const canAccess = await rbac.canAccessPatient(req.user.id, parseInt(labResult.patientId), req.ipAddress);
        if (!canAccess) {
          return res.status(403).json({ message: "Access denied" });
        }

        const updated = await storage.updateLabResult(id, req.body);

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: parseInt(labResult.patientId),
          action: 'UPDATE',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { updated_lab_result: id }
        });

        res.json(updated);
      } catch (error) {
        console.error("Update lab result error:", error);
        res.status(500).json({ message: "Failed to update lab result" });
      }
    }
  );

  // Delete lab result
  app.delete("/api/lab-results/:id",
    authenticateToken,
    requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { id } = req.params;
        const labResult = await storage.getLabResult(id);

        if (!labResult) {
          return res.status(404).json({ message: "Lab result not found" });
        }

        const canAccess = await rbac.canAccessPatient(req.user.id, parseInt(labResult.patientId), req.ipAddress);
        if (!canAccess) {
          return res.status(403).json({ message: "Access denied" });
        }

        await storage.deleteLabResult(id);

        await auditLogger.logPhiAccess({
          userId: req.user.id,
          patientId: parseInt(labResult.patientId),
          action: 'DELETE',
          ipAddress: req.ipAddress,
          userAgent: req.headers['user-agent'],
          details: { deleted_lab_result: id }
        });

        res.json({ success: true });
      } catch (error) {
        console.error("Delete lab result error:", error);
        res.status(500).json({ message: "Failed to delete lab result" });
      }
    }
  );

  // Template routes
  app.get("/api/templates", authenticateToken, requireSubscription, async (req, res) => {
    try {
      let templates = await storage.getAllTemplates();

      const hasSecondaryTreating = templates.some(t =>
        t.name?.includes("Secondary Treating Physician") || t.name?.includes("STP Initial Ortho Eval")
      );
      if (!hasSecondaryTreating) {
        const defaultTemplate = await storage.createTemplate({
          name: "STP Initial Orthopedic Evaluation / RFA",
          description: "Secondary Treating Physician's Initial Orthopedic Evaluation and Request for Authorization template for workers' compensation cases",
          category: "Workers' Compensation",
          content: `[POPULATE THIS TEMPLATE WITH THE INFORMATION FROM THE ENCOUNTER ONLY. DO NOT MAKE ANY ASSUMPTIONS. WRITE THE NOTE FROM THE PHYSICIAN'S PERSPECTIVE. DO NOT MISS ANY DETAIL IN EACH SECTION. MAKE SURE EVERY RELEVANT SENTENCE IN THE TRANSCRIPT IS ACCOUNTED FOR IN THE NOTE PRODUCED.]

[DATE OF NOTE] [LOCATION OF EVALUATION]
Attn.: [RECIPIENT NAME]
[RECIPIENT ADDRESS]
Tel#: [RECIPIENT PHONE NUMBER]
Fax#: [RECIPIENT FAX NUMBER]

Re: [PATIENT NAME]
Employer: [EMPLOYER NAME]
Occupation: [PATIENT OCCUPATION]
Claim No.: [CLAIM NUMBER]
Date of Injury: [DATE OF INJURY]
Date of Evaluation: [DATE OF EVALUATION]

SECONDARY TREATING PHYSICIAN'S INITIAL ORTHOPEDIC EVALUATION/ REQUEST FOR AUTHORIZATION

Gentlepersons:

[INTRODUCTORY PARAGRAPH: Include patient age, handedness, reason for referral, and location of evaluation.]

JOB DESCRIPTION AT THE TIME OF INJURY:
[DESCRIBE THE PATIENT'S JOB DUTIES AND PHYSICAL REQUIREMENTS AT THE TIME OF INJURY. BE SPECIFIC ON JOB DUTIES]

HISTORY OF INJURY (As related by patient):
[SUMMARIZE THE PATIENT'S ACCOUNT OF THE INJURY, INCLUDING DATE, LOCATION, MECHANISM OF INJURY, AND IMMEDIATE AFTERMATH.]

SUBSEQUENT TREATMENT:
[DESCRIBE ANY MEDICAL TREATMENT RECEIVED AFTER THE INJURY, INCLUDING HOSPITALIZATIONS, SURGERIES, AND THERAPIES.]

CURRENT SUBJECTIVE COMPLAINT:
[LIST THE PATIENT'S CURRENT COMPLAINTS AND SYMPTOMS. WHEN DISCUSSING SYMPTOMS BE VERY DETAILED]

PREVIOUS/SUBSEQUENT INDUSTRIAL AND NON-INDUSTRIAL INJURIES:
[NOTE ANY PREVIOUS OR SUBSEQUENT INJURIES REPORTED BY THE PATIENT.]

PAST MEDICAL HISTORY:
[INCLUDE ANY RELEVANT PAST MEDICAL HISTORY.]

PAST SURGICAL HISTORY:
[LIST ANY PAST SURGICAL PROCEDURES.]

SOCIAL HISTORY:
[INCLUDE DETAILS ABOUT THE PATIENT'S SOCIAL HISTORY, SUCH AS MARITAL STATUS, CHILDREN, AND LIFESTYLE HABITS.]

FAMILY HISTORY:
[NOTE ANY RELEVANT FAMILY MEDICAL HISTORY.]

OBJECTIVE FINDINGS OF PHYSICAL EXAMINATION:
[VITAL SIGNS AND PHYSICAL EXAMINATION FINDINGS, INCLUDE RANGE OF MOTION IN DEGREES, POSITIVE OR NEGATIVE FINDINGS WITH SPECIFIC EXAM MANEUVERS.]

REVIEW OF MEDICAL RECORDS:
[SUMMARIZE RELEVANT INFORMATION FROM THE PATIENT'S MEDICAL RECORDS.]

DIAGNOSES:
[LIST THE DIAGNOSES IDENTIFIED DURING THE EVALUATION AND FROM THE MRI IMPRESSION.]

DISCUSSION:
[PROVIDE A DISCUSSION OF THE PATIENT'S CONDITION, INCLUDING PROPOSED TREATMENT PLANS AND SURGICAL RECOMMENDATIONS.]

RECOMMENDED MEDICAL TREATMENT:
[LIST THE RECOMMENDED TREATMENTS AND PROCEDURES, INCLUDING MEDICATIONS, THERAPIES, AND SURGERIES. INCLUDE REFERENCES TO MEDICAL GUIDELINES IF APPLICABLE.]

WORK STATUS:
[STATE THE PATIENT'S CURRENT WORK STATUS AND ANY RECOMMENDATIONS REGARDING WORK RESTRICTIONS OR DISABILITY.]

DISCLOSURE:
[INCLUDE A STATEMENT OF DISCLOSURE AND COMPLIANCE WITH RELEVANT GUIDELINES AND REGULATIONS.]

DATED THIS [DATE] IN [LOCATION].
Sincerely,

[PHYSICIAN NAME]
[PHYSICIAN TITLE]
[PHYSICIAN INITIALS]`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, defaultTemplate];
      }

      const hasPIEvalTemplate = templates.some(t =>
        t.name?.includes("PI Orthopedic Evaluation") || t.name?.includes("Personal Injury Ortho Eval")
      );
      if (!hasPIEvalTemplate) {
        const piTemplate = await storage.createTemplate({
          name: "PI Orthopedic Evaluation",
          description: "Personal Injury orthopedic evaluation template with detailed physical exam defaults for knee, shoulder, elbow, and wrist, including causation analysis",
          category: "Personal Injury",
          content: `[Add the header Basem Attum M.D. Board Eligible Orthopedic Surgeon 6640 Van Nuys Blvd #101, Van Nuys, CA-91405 10610 Lower Azusa Road, El Monte CA 91731, THE HEADER SHOULD BE IN BOLD SIZE 20 FONT].

[POPULATE THIS TEMPLATE WITH THE INFORMATION FROM THE ENCOUNTER ONLY. DO NOT MAKE ANY ASSUMPTIONS. WRITE THE NOTE FROM THE PHYSICIAN'S PERSPECTIVE. DO NOT MISS ANY DETAIL IN EACH SECTION. MAKE SURE EVERY RELEVANT SENTENCE IN THE TRANSCRIPT IS ACCOUNTED FOR IN THE NOTE PRODUCED.]

**Date of Service:** [INSERT DATE OF SERVICE]
**Date of Injury:** [INSERT DATE OF INJURY]
**Date of Birth:** [INSERT DATE OF BIRTH]

**CHIEF COMPLAINT**
[DESCRIBE THE PATIENT'S MAIN COMPLAINT, INCLUDING PAIN LEVEL, LOCATION, AND TRIGGERS.]

**HISTORY OF PRESENT ILLNESS**
[PROVIDE A DETAILED ACCOUNT OF THE INCIDENT LEADING TO THE INJURY, INCLUDING DATE AND CIRCUMSTANCES. DESCRIBE THE SYMPTOMS EXPERIENCED BY THE PATIENT IMMEDIATELY AFTER THE INJURY AND EXPLAIN SYMPTOMS ON THE DAY OF THE OFFICE VISIT, THEIR IMPACT ON DAILY ACTIVITIES, AND ANY RELEVANT HISTORY PRIOR TO THE INCIDENT.][INCLUDE IF A POLICE REPORT WAS FILED, IF THEY SEEKED CARE IMMEDIATELY AFTERWARDS, WHAT TREATMENT THEY HAVE HAD, WHAT THE PAIN LEVEL IS, WHAT ARE THE CURRENT SYMPTOMS AND HOW THEY IMPACT DAILY LIFE]

**ALLERGIES**
[LIST ANY KNOWN ALLERGIES OR STATE "NO KNOWN DRUG ALLERGIES."]

**PAST SURGICAL HISTORY**
[LIST ANY PAST SURGICAL HISTORY OR STATE "NO PAST SURGICAL HISTORY."]

**PAST MEDICAL HISTORY**
[LIST ANY PAST MEDICAL HISTORY OR STATE "NO PAST MEDICAL HISTORY."]

**PHYSICAL EXAMINATION**
[DESCRIBE THE PATIENT'S GENERAL APPEARANCE AND BEHAVIOR DURING THE EXAMINATION. DETAIL THE FINDINGS OF THE PHYSICAL EXAMINATION, PARTICULARLY FOCUSING ON THE AFFECTED AREA.]

[WHEN DISCUSSING THE KNEE DEFAULT TO
KNEE EXAM

KNEES                                          RIGHT      LEFT       NORMAL
Extension                                      0               0              0
Flexion                                          150          150           150

TESTS
Collateral Ligament - MEDIAL        NEG        NEG        NEG
Collateral Ligament - LATERAL       NEG        NEG        NEG
Drawer's sign - POSTERIOR              NEG        NEG        NEG
Sub patellar crepitation                    NEG        NEG        NEG
Effusion                                           NEG        NEG        NEG
Lachman                                          NEG        NEG        NEG
+ PNST                                            NEG        NEG        NEG
Medial Joint Line Tenderness          NEG        NEG        NEG
Lateral Joint Line Tenderness          NEG        NEG        NEG
McMurrays                                       NEG        NEG        NEG
UNLESS OTHERWISE NOTED]

[WHEN DISCUSSING THE SHOULDER DEFAULT TO
                                  RIGHT          LEFT          NORMAL
Extension                        40              40              40
Forward Flexion              180            180            180
Abduction                        180            180            180
Adduction                         30              30              30
External Rotation              90              90              90
Internal Rotation               80              80              80

Hawkins                             Neg           Neg            Neg
Neer                                   Neg           Neg            Neg
Impingement                     Neg           Neg            Neg
Apprehension                    Neg           Neg            Neg
Biceps                                Neg           Neg            Neg
Deltoid Atrophy                 Neg           Neg            Neg
AC Joint Appearance        Neg           Neg            Neg
Rotator Cuff Strength       Neg           Neg            Neg
UNLESS OTHERWISE STATED]

[WHEN DISCUSSING THE ELBOW DEFAULT TO
PALPATION                                      RIGHT           LEFT          NORMAL
ECRB TENDERNESS                        NEG              NEG           NEG
Medial Epicondyle tenderness       NEG              NEG           NEG
FROMENTS SIGN                             NEG              NEG           NEG
EXTENSION                                      FULL             FULL          FULL
FLEXION                                           FULL             FULL          FULL
PRONATION                                     FULL             FULL          FULL
SUPINATION                                    FULL             FULL          FULL
UNLESS OTHERWISE STATED]

[WHEN DISCUSSING THE WRIST DEFAULT TO
                                        RIGHT               LEFT
EXTENSION                       FULL                 FULL
FLEXION                            FULL                 FULL
RADIAL DEVIATION            FULL                 FULL
ULNAR DEVIATION            FULL                 FULL

PHALENS                            NEG                   NEG
DURKENS                           NEG                   NEG
TINELS                                NEG                   NEG
FINKLESTEINS                   NEG                   NEG
UNLESS OTHERWISE STATED]

**DIAGNOSTIC STUDIES**
[LIST ANY DIAGNOSTIC STUDIES PERFORMED AND THEIR FINDINGS.]

**DIAGNOSIS**
[STATE THE DIAGNOSIS BASED ON THE EXAMINATION AND DIAGNOSTIC STUDIES AND ENUMERATE THE DIAGNOSES WITH ICD-10 CODES.]

**PLAN**
[DESCRIBE THE DISCUSSION WITH THE PATIENT REGARDING THEIR CONDITION, TREATMENT OPTIONS, AND ANY PROCEDURES PERFORMED DURING THE VISIT. INCLUDE ANY RECOMMENDATIONS FOR FUTURE TREATMENT OR FOLLOW-UP.]

**CAUSATION:**
[EXPLAIN THE CAUSATION OF THE PATIENT'S INJURIES BASED ON THE ACCIDENT DETAILS.]

**DISCLOSURE NOTICE**
[INCLUDE A STATEMENT REGARDING THE PURPOSE OF THE REPORT AND ANY LEGAL DISCLAIMERS OR NOTICES, AS APPROPRIATE.]`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, piTemplate];
      }

      const hasPIProgressTemplate = templates.some(t =>
        t.name?.includes("PI Progress Report")
      );
      if (!hasPIProgressTemplate) {
        const piProgressTemplate = await storage.createTemplate({
          name: "PI Progress Report",
          description: "Personal Injury progress report template with last-visit summary, musculoskeletal exam, neurological exam, causation, disability status, and work restrictions",
          category: "Personal Injury",
          content: `[POPULATE THIS TEMPLATE WITH THE INFORMATION FROM THE ENCOUNTER ONLY. DO NOT MAKE ANY ASSUMPTIONS. WRITE THE NOTE FROM THE PHYSICIAN'S PERSPECTIVE. DO NOT MISS ANY DETAIL IN EACH SECTION. MAKE SURE EVERY RELEVANT SENTENCE IN THE TRANSCRIPT IS ACCOUNTED FOR IN THE NOTE PRODUCED.]

LAST-VISIT SUMMARY HPI:
[PROVIDE A DETAILED SUMMARY OF THE PATIENT'S PRESENTATION AT THE LAST VISIT, INCLUDING DATE, SYMPTOMS, AND ANY RELEVANT MEDICAL HISTORY OR TEST RESULTS. ENSURE TO INCLUDE SPECIFIC DETAILS SUCH AS THE PRESENCE OR ABSENCE OF TRAUMA, AND ANY IMAGING RESULTS WITH DESCRIPTIONS OF FINDINGS.]

LAST-VISIT SUMMARY IMAGING:
[INCLUDE ANY IMAGING STUDIES DISCUSSED DURING THE LAST VISIT, ALONG WITH A SUMMARY OF THE FINDINGS. IF NO IMAGING WAS DISCUSSED, STATE THAT CLEARLY.]

LAST-VISIT SUMMARY ASSESSMENT:
[PROVIDE A CLEAR ASSESSMENT BASED ON THE LAST VISIT, INCLUDING DIAGNOSES AND ANY CONTRIBUTING FACTORS TO THE PATIENT'S CONDITION.]

LAST-VISIT SUMMARY PLAN:
[OUTLINE THE PLAN THAT WAS ESTABLISHED DURING THE LAST VISIT, INCLUDING TREATMENTS, MEDICATIONS, REFERRALS, AND FOLLOW-UP PLANS. ENSURE TO INCLUDE SPECIFIC RECOMMENDATIONS AND TIMEFRAMES FOR FOLLOW-UP.]

[Populate the following sections with the information provided in the transcript. Do not add any additional information.]

PERSONAL INJURY PROGRESS REPORT

History of Injury:
[DESCRIBE THE PATIENT, INCLUDING AGE, GENDER, AND RELEVANT DEMOGRAPHICS. STATE THE INCIDENT DATE AND DETAILS OF THE ACCIDENT, INCLUDING LOCATION AND CIRCUMSTANCES. MENTION ANY IMMEDIATE MEDICAL ATTENTION RECEIVED.]

Current Subjective Complaints:
[LIST THE PATIENT'S CURRENT COMPLAINTS, INCLUDING PAIN LOCATIONS, PAIN RATINGS, AND DESCRIPTIONS OF PAIN. INCLUDE ANY ADDITIONAL SYMPTOMS SUCH AS MIGRAINES OR MENTAL FOGGINESS. NOTE HOW THESE SYMPTOMS AFFECT DAILY ACTIVITIES AND SLEEP.]

History of Treatment:
[SUMMARIZE THE PATIENT'S TREATMENT HISTORY, INCLUDING INITIAL HOSPITAL VISITS AND ANY FOLLOW-UP CARE. MENTION THE CURRENT TREATING PHYSICIAN.]

Current Medical Treatment:
[STATE THE CURRENT MEDICAL TREATMENT BEING PROVIDED BY THE PHYSICIAN.]

Review of Records:
[MENTION ANY MEDICAL RECORDS OBTAINED FROM OTHER FACILITIES.]

Medications:
[LIST ALL CURRENT MEDICATIONS, INCLUDING DOSAGES.]

Reactions and Allergies to Medications:
[NOTE ANY REACTIONS OR ALLERGIES TO MEDICATIONS, OR STATE IF NONE ARE REPORTED.]

REVIEW OF SYSTEMS:
[LIST ANY NEGATIVE OR POSITIVE FINDINGS FOR EACH BODY SYSTEM AS REPORTED BY THE PATIENT.]

PHYSICAL EXAMINATION:
[PROVIDE DETAILS OF THE PHYSICAL EXAMINATION, INCLUDING GENERAL APPEARANCE, VITAL SIGNS, AND FINDINGS FOR EACH BODY PART EXAMINED.]

MUSCULOSKELETAL SYSTEM:
[DESCRIBE THE EXAMINATION FINDINGS FOR THE CERVICAL SPINE, SHOULDER, ELBOW, THORACOLUMBAR SPINE, KNEE, AND ANKLE, INCLUDING INSPECTION, PALPATION, RANGE OF MOTION, AND ORTHOPEDIC TEST RESULTS.]

NEUROLOGICAL EXAM:
[INCLUDE MENTAL STATUS, TRAUMATIC BRAIN INJURY EVALUATION, CRANIAL NERVE EXAM, REFLEXES, SENSORY FUNCTION, MOTOR FUNCTION, AND ANY ABNORMAL MUSCLE MOVEMENTS.]

Station and Gait:
[DESCRIBE THE PATIENT'S STATION AND GAIT, INCLUDING ANY TESTS PERFORMED.]

Coordination:
[NOTE THE RESULTS OF COORDINATION TESTS.]

Diagnostic Studies:
[LIST ALL DIAGNOSTIC STUDIES PERFORMED, INCLUDING DATES AND RESULTS.]

Diagnoses:
[ENUMERATE THE DIAGNOSES WITH ICD-10 CODES.]

Causation:
[EXPLAIN THE CAUSATION OF THE PATIENT'S INJURIES BASED ON THE ACCIDENT DETAILS.]

Discussion:
[DISCUSS THE PATIENT'S PROGRESS, ANY CONTINUED SYMPTOMS, AND FUTURE PLANS FOR EVALUATION OR TREATMENT.]

Treatment Plan:
[LIST THE TREATMENT PLAN, INCLUDING REFERRALS, MEDICATIONS, AND ANY OTHER RECOMMENDATIONS.]

Disability Status:
[STATE THE PATIENT'S CURRENT WORK STATUS AND WHETHER THEY ARE ON DISABILITY.]

Work Restrictions:
[NOTE ANY WORK RESTRICTIONS DUE TO THE INJURIES.]`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, piProgressTemplate];
      }

      const hasSurgeryRequestTemplate = templates.some(t =>
        t.name?.includes("Request for Surgery") || t.name?.includes("Surgical Request")
      );
      if (!hasSurgeryRequestTemplate) {
        const surgeryTemplate = await storage.createTemplate({
          name: "Request for Surgery - Shoulder",
          description: "Shoulder surgery request template with detailed physical exam, special tests, surgical plan, CPT codes, and causation discussion for workers' comp and PI cases",
          category: "Workers' Compensation",
          content: `[POPULATE THIS TEMPLATE WITH THE INFORMATION FROM THE ENCOUNTER ONLY. DO NOT MAKE ANY ASSUMPTIONS. WRITE THE NOTE FROM THE PHYSICIAN'S PERSPECTIVE. DO NOT MISS ANY DETAIL IN EACH SECTION. MAKE SURE EVERY RELEVANT SENTENCE IN THE TRANSCRIPT IS ACCOUNTED FOR IN THE NOTE PRODUCED.]

Chief Complaint: [AGE]-year-old [GENDER] presenting with right/left shoulder pain secondary to a partial rotator cuff tear, AC joint arthritis, subacromial impingement, and biceps tendonitis.

History of Present Illness: The patient reports persistent shoulder pain and weakness, exacerbated by overhead activities and lifting. Symptoms have progressively worsened over the past several months. The patient denies any history of dislocations or acute trauma. No erythema, edema, or warmth reported. No open skin lesions or injuries. No numbness, tingling, or upper extremity weakness beyond the affected shoulder. Pain scale reported as __/10.

Review of Systems:
- Constitutional: No fever, no chills, no malaise.
- Musculoskeletal: Reports shoulder pain and limited range of motion. Denies instability or weakness beyond the affected shoulder.
- Neurological: No numbness, no tingling, no weakness.
- Integumentary: No skin breakdown, no rash, no erythema.
- Cardiovascular: No chest pain, no palpitations.
- Respiratory: No shortness of breath, no cough.

Physical Examination:
- Inspection: No erythema, edema, or signs of infection.
- Palpation: Tenderness over the AC joint and bicipital groove.
- Range of Motion (ROM): __ degrees (forward flexion, abduction, external/internal rotation).
- Special Tests:
  - Neer Impingement Test: Positive
  - Hawkins-Kennedy Test: Positive
  - Speed's Test: Positive
  - O'Brien's Test: Positive
  - Empty Can Test: Positive
  - Drop Arm Test: Negative
  - AC Joint Compression Test: Positive
  - Biceps Load Test: Positive

Assessment:
- Full rotator cuff tear
- AC joint arthritis
- Subacromial impingement
- Biceps tendonitis

Plan:
- Treatment: Surgical intervention with subacromial decompression, distal clavicle excision, rotator cuff debridement, and biceps tenodesis.
- Physical Therapy: Prehabilitation prior to surgery for strengthening and mobility improvement.
- Pain Management: Continue with NSAIDs as needed for pain control.
- Activity Modification: Advised to avoid repetitive overhead activities and heavy lifting.
- Surgical Plan: Proceed with subacromial decompression, distal clavicle excision, rotator cuff debridement, and biceps tenodesis.

DIAGNOSES:
1. Right shoulder post-traumatic subacromial impingement.
2. Right shoulder post-traumatic rotator cuff tendinosis.
3. Right shoulder post-traumatic acromioclavicular joint osteoarthritis.
4. Right shoulder likely labral injury.

DISCUSSION:
This is an evaluation for a shoulder injury. The patient was injured in the course of occupation. The injured shoulder pain worsens with activities and improvement in symptoms has plateaued despite conservative measures. I currently recommend operative management of the right/left shoulder injury, specifically arthroscopic shoulder subacromial decompression, distal clavicle resection, possible rotator cuff debridement versus repair, and labral debridement versus repair. Surgery is being recommended because conservative measures including medications, physical therapy, and activity modification have failed to provide adequate relief. The patient's symptoms continue to interfere with daily activities and work function. The risks, benefits, and alternatives to surgical intervention have been discussed with the patient in detail.

- Follow-up: Post-surgical follow-up as needed.
- ER Return Precautions: Signs and symptoms of infection discussed, including increased pain, swelling, redness, fever, or drainage.
- Patient Education: Risks, benefits, and expectations discussed in detail.
- Patient agrees with the above plan.

Surgical Procedures: Pros: Improves shoulder function, reduces pain, and addresses structural abnormalities contributing to symptoms. Cons: Requires surgery, extended rehabilitation, and potential risks such as infection, stiffness, or incomplete symptom resolution.

Patient elected for Subacromial Decompression, Distal Clavicle Excision, Rotator Cuff Debridement, and Biceps Tenodesis.

Codes:
- E&M Code: 99213
- CPT Codes:
  - 29826 (Subacromial decompression)
  - 29824 (Distal clavicle excision)
  - 29822 (Rotator cuff debridement)
  - 29827 (Biceps tenodesis)
- Total RVU Generation: __ (Breakdown based on procedural and evaluation components).`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, surgeryTemplate];
      }

      const hasWcSoapTemplate = templates.some(t =>
        t.name?.includes("WC Comprehensive SOAP") || t.name?.includes("Workers Comp Comprehensive SOAP")
      );
      if (!hasWcSoapTemplate) {
        const wcSoapTemplate = await storage.createTemplate({
          name: "WC Comprehensive SOAP Note",
          description: "Comprehensive Workers' Compensation SOAP note template with detailed AI instructions for HPI, physical exam, assessment & plan with ICD-10/CPT codes, and patient instructions letter",
          category: "Workers' Compensation",
          content: `[POPULATE THIS TEMPLATE WITH THE INFORMATION FROM THE ENCOUNTER ONLY. DO NOT MAKE ANY ASSUMPTIONS. WRITE THE NOTE FROM THE PHYSICIAN'S PERSPECTIVE. DO NOT MISS ANY DETAIL IN EACH SECTION. MAKE SURE EVERY RELEVANT SENTENCE IN THE TRANSCRIPT IS ACCOUNTED FOR IN THE NOTE PRODUCED.]

[OBTAIN THE INFORMATION STARTING FROM DATE OF NOTE TO DATE EVALUATION FROM PREVIOUS NOTE]
[DATE OF NOTE] [LOCATION OF EVALUATION]
Attn.: [RECIPIENT NAME]
[RECIPIENT ADDRESS]
Tel#: [RECIPIENT PHONE NUMBER]
Fax#: [RECIPIENT FAX NUMBER]

Re: [PATIENT NAME]
Employer: [EMPLOYER NAME]
Occupation: [PATIENT OCCUPATION]
Claim No.: [CLAIM NUMBER]
Date of Injury: [DATE OF INJURY]
Date of Evaluation: [DATE OF EVALUATION]

[All medication dosages must be written in numeric format (clinical notation) with appropriate units (e.g., 2.5 mg, not 'two point five milligrams'). Use standard abbreviations such as mg, mcg, g, mL, and units.]

[Follow specified heading hierarchy (h6 for main sections). ALL headings must be h6 level and BOLD. NEVER use headings larger than h6. Section headings should be written in bold.]
[For any sections or subsections listed below where data is unavailable, missing, unreported, or not discussed, please insert 'Not provided' as the value.]

###### **Subjective**

###### **Chief Complaint (CC)**
[Insert the CC or presenting problems as reported by the patient ONLY. This can be a symptom, condition, previous diagnosis or another short statement that describes why the patient is presenting today. The CC is similar to the title of a paper, allowing the reader to get a sense of what the rest of the document will entail. There may be multiple complaints to include, but ensure that this particular chief complaint section captures the major topic(s) of the encounter.]

###### **History of Present Illness (HPI)**

[Insert 2-3 complete summary sentences that encapsulate the entire HPI of the patient overall.]

[HPI RULES:
- DO NOT include any clinician-discussed plans or assessments in HPI
- Only include patient-reported information confirmed/acknowledged by the patient
- Do not include weight, BMI, or vitals in the HPI section
- NEVER include the AGE of the patient in HPI
- NEVER include clinician discussion, advice, or recommendations
- Exclude any details stemming from current clinician discussions, treatment plans, or recommendations
- Historical entries must be as specific as possible with chronological details
- Do not include treatments that are about to start as they reflect current discussions rather than past events]

[For each complaint/reason for visit, format as follows:]

**[Insert Complaint/Reason for Visit]**
[One sentence summary based on patient-provided history]
- [Bullet point with ALL details mentioned by the patient relevant to this specific complaint]
- [Timeline or progression of events in detail, accurately recounting all events]
- [Do not filter for perceived relevance - include all mentioned details]

[Repeat template for each complaint as needed]

[IMPORTANT: Keep all HPI-related content nested under this section. Do not include Screening History, Medical History, Surgical History, Family History, or Social History under HPI - they are separate sections.]

###### **Medical History**
[Insert pertinent current or past medical conditions as provided in the transcript.]

###### **Screening History**
[Include if available: mammogram, pap, LMP, etc. Capture the type of screening and date if available.]

###### **Surgical History**
[Include the year of the surgery and surgeon if possible as provided in the transcript.]

###### **Family History**
[Include pertinent family history. Capture which relative and disease if information is available.]

###### **Social History**
[Insert the social history as provided in the transcript. Use the HEADSS acronym: Home and Environment; Education, Employment, Eating; Activities; Drugs; Sexuality; and Suicide/Depression. If information is not available, DO NOT mention it - simply do not include any text as a negative indicator.]

###### **Review of Systems (ROS):**

###### **Allergies:**
[Capture allergen name as well as reaction, if available. Otherwise, state the information is not currently available.]

###### **Objective**

[Insert the objective data from the patient encounter. IMPORTANT: Only document what the provider observes or states - do not include any patient-reported information in this section.]

- **Physical Exam Findings:** [Include all relevant physical exam findings, structured properly for a clinical note. Distinguish between symptoms (subjective, under Subjective heading) and signs (objective findings, documented here).]
- **Laboratory Data:** [Insert the laboratory data as provided in the transcript.]
- **Imaging Results:** [Insert the imaging results as provided in the transcript.]
- **Other Diagnostic Data:** [Insert the other diagnostic data as provided in the transcript.]

###### **Assessment and Plan**

[Provide detailed summary written from the clinician's perspective synthesizing ALL available information (subjective patient reports, objective data, clinician observations). DO NOT write in the first person. Include the patient's perspective, concerns, goals, and agreement/understanding where discussed and relevant.]

[For ALL diagnoses - include ALL diagnoses mentioned ANYWHERE in the transcript. ALWAYS prioritize provided ICD-10 codes. Each assessment must contain only ONE ICD-10 code.]

[For each diagnosis, format as follows:]

**[Insert Diagnosis]** - [ICD-10 Code]
[3-sentence clinician assessment summary that justifies this diagnosis, integrating relevant subjective/objective data and patient perspective.]
- **Plan:** [What options were discussed, risks/benefits/side effects reviewed, agreed-upon plan with specifics. Include patient agreement/understanding. CRITICAL: Do not include any information not explicitly mentioned during the encounter.]
- **Ordered Diagnostic Tests:** [Be specific - name specific labs rather than just saying "labs". Insert 'Not provided' if none.]
- **Medications/Supplements:** [Name, dose, frequency, route, duration - only populate if known. Insert 'Not provided' if none.]
- **Lifestyle Measures:** [Be specific about what was discussed. Insert 'Not provided' if none.]
- **Referrals:** [What specialty referred to. Insert 'Not provided' if none.]
- **Follow Up:** [Specific appointment date or time frame. Insert 'Not provided' if none.]

[Repeat for each diagnosis]

###### **CPT Codes:**
1. [CPT Code]: [Description]
2. [CPT Code]: [Description]

###### **ICD-10 Codes:**
[Insert ALL ICD-10 codes associated with EACH diagnosis in the Assessment & Plan section, in the same order as they appear above.]
1. [ICD-10 Code]: [Description]
2. [ICD-10 Code]: [Description]

###### **Patient Instructions:**
Dear [Patient's Name],
It was great to see you today! Below is a summary of the plan we decided upon together:

[Organized by problem list, with specific bullets under each heading:]

Regarding your [insert relevant condition]:
- [Specific details]
- [Treatment plan]

[Repeat for each diagnosis]

If you have any questions or experience any new symptoms, please do not hesitate to reach out to our office.
Sincerely, [PROVIDER NAME or Your Medical Team]`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, wcSoapTemplate];
      }

      const hasWcFollowUpTemplate = templates.some(t =>
        t.name?.includes("WC Follow-Up SOAP") || t.name?.includes("WC Progress SOAP")
      );
      if (!hasWcFollowUpTemplate) {
        const wcFollowUpTemplate = await storage.createTemplate({
          name: "WC Follow-Up SOAP Note",
          description: "Workers' Compensation follow-up/progress SOAP note with Last-Visit Summary carry-forward, structured ROS checklist, current medications, assessment & plan with ICD-10/CPT codes, and patient instructions",
          category: "Workers' Compensation",
          content: `[POPULATE THIS TEMPLATE WITH THE INFORMATION FROM THE ENCOUNTER ONLY. DO NOT MAKE ANY ASSUMPTIONS. WRITE THE NOTE FROM THE PHYSICIAN'S PERSPECTIVE. DO NOT MISS ANY DETAIL IN EACH SECTION. MAKE SURE EVERY RELEVANT SENTENCE IN THE TRANSCRIPT IS ACCOUNTED FOR IN THE NOTE PRODUCED.]

LAST-VISIT SUMMARY HPI:
[PROVIDE A DETAILED SUMMARY OF THE PATIENT'S PRESENTATION AT THE LAST VISIT, INCLUDING DATE, SYMPTOMS, AND ANY RELEVANT MEDICAL HISTORY OR TEST RESULTS. ENSURE TO INCLUDE SPECIFIC DETAILS SUCH AS THE PRESENCE OR ABSENCE OF TRAUMA, AND ANY IMAGING RESULTS WITH DESCRIPTIONS OF FINDINGS.]

LAST-VISIT SUMMARY IMAGING:
[INCLUDE ANY IMAGING STUDIES DISCUSSED DURING THE LAST VISIT, ALONG WITH A SUMMARY OF THE FINDINGS. IF NO IMAGING WAS DISCUSSED, STATE THAT CLEARLY.]

LAST-VISIT SUMMARY ASSESSMENT:
[PROVIDE A CLEAR ASSESSMENT BASED ON THE LAST VISIT, INCLUDING DIAGNOSES AND ANY CONTRIBUTING FACTORS TO THE PATIENT'S CONDITION.]

LAST-VISIT SUMMARY PLAN:
[OUTLINE THE PLAN THAT WAS ESTABLISHED DURING THE LAST VISIT, INCLUDING TREATMENTS, MEDICATIONS, REFERRALS, AND FOLLOW-UP PLANS. ENSURE TO INCLUDE SPECIFIC RECOMMENDATIONS AND TIMEFRAMES FOR FOLLOW-UP.]

[Populate the following sections with the information provided in the transcript. Do not add any additional information.]

###### **Subjective**

###### **Chief Complaint (CC)**
[Insert the CC or presenting problems as reported by the patient in the transcript. This can be a symptom, condition, previous diagnosis or another short statement that describes why the patient is presenting today. Examples: chest pain, decreased appetite, shortness of breath.]

###### **History of Present Illness (HPI)**
[Insert the HPI as provided in the transcript. Documentation in this section comes from the "subjective" experiences, personal views or feelings of the patient or someone close to them. The HPI should begin with a simple one line opening statement including the patient's age, sex and reason for the visit. Example: X-year old female/male presenting with condition. Insert details as elaborated by the patient in the transcript. Use the OLDCARTS acronym as a guide: Onset, Location, Duration, Characterization, Aggravating factors, Relieving factors, Temporal factors, Severity.]

###### **Medical History**
[Insert pertinent current or past medical conditions as provided in the transcript.]

###### **Surgical History**
[Include the year of the surgery and surgeon if possible as provided in the transcript.]

###### **Family History**
[Include pertinent family history. Avoid documenting the medical history of every person in the patient's family.]

###### **Social History**
[Insert the social history as provided in the transcript. Use the acronym HEADSS: Home and Environment; Education, Employment, Eating; Activities; Drugs; Sexuality; and Suicide/Depression.]

###### **Review of Systems (ROS)**
[Insert the ROS as provided in the transcript. Include only the items below that were covered in the transcript, otherwise omit them.]
- Constitutional: Fever, chills, weight changes, fatigue, weakness.
- Eyes: Vision changes, pain, redness, discharge, double vision.
- ENT: Hearing loss, tinnitus, nasal congestion, sore throat, dysphagia.
- Cardiovascular: Chest pain, palpitations, edema, syncope.
- Respiratory: Cough, shortness of breath, wheezing, hemoptysis.
- Gastrointestinal: Nausea, vomiting, diarrhea, constipation, abdominal pain.
- Genitourinary: Dysuria, frequency, urgency, incontinence.
- Musculoskeletal: Joint pain, stiffness, muscle weakness, swelling.
- Skin: Rash, itching, dryness, lesions, changes in moles.
- Neurological: Headache, dizziness, numbness, weakness, seizures.
- Psychiatric: Depression, anxiety, mood changes, difficulty sleeping.
- Endocrine: Heat or cold intolerance, polyuria, polydipsia, changes in hair/skin.
- Hematologic/Lymphatic: Easy bruising, bleeding, swollen lymph nodes.
- Allergic/Immunologic: Allergies, frequent infections, autoimmune symptoms.

###### **Current Medications**
[Insert the current medications mentioned in the transcript with corrected medication name ONLY IF spelled incorrectly. For each medication include: medication name, dose, route, and frequency. Example: Medication Name amount mg orally every X to X hours for X days.]

###### **Objective**

- **Vital Signs:** [Insert the vital signs as provided in the transcript.]
- **Physical Exam Findings:** [Insert the physical exam findings as provided in the transcript.]
- **Laboratory Data:** [Insert the laboratory data as provided in the transcript.]
- **Imaging Results:** [Insert the imaging results as provided in the transcript.]
- **Other Diagnostic Data:** [Insert the other diagnostic data as provided in the transcript.]

[Be careful to distinguish between symptoms and signs. Symptoms are the patient's subjective description (documented under Subjective). Signs are objective findings (documented here).]

###### **Assessment & Plan**

[Provide the synthesis of subjective and objective evidence to arrive at a diagnosis. Assess the patient's status through analysis of the problem, possible interaction of problems, and changes in status. List each problem in order of importance.]

Diagnosis: [Insert problem/diagnosis as provided in the transcript]
Plan: [Insert plan as provided in the transcript. Do not include if not mentioned.]
ICD-10: [Insert most appropriate valid ICD-10 code]

Diagnosis: [Insert problem/diagnosis as provided in the transcript]
Plan: [Insert plan as provided in the transcript. Do not include if not mentioned.]
ICD-10: [Insert most appropriate valid ICD-10 code]

[Repeat for each diagnosis as needed]

###### **CPT Codes:**
[Insert only the CPT codes (E&M and procedures) inferred from the transcript with descriptions.]
1. [CPT Code]: [Description]
2. [CPT Code]: [Description]

###### **ICD-10 Codes:**
[Insert the ICD-10 codes captured in the Assessment & Plan section with descriptions.]
1. [ICD-10 Code]: [Description]
2. [ICD-10 Code]: [Description]

###### **Patient Instructions:**
[Insert patient instructions as provided in the transcript. This is information the patient should know about their condition and self-care. Do not include if not mentioned in the transcript.]`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, wcFollowUpTemplate];
      }

      const hasPiInitialEvalTemplate = templates.some(t =>
        t.name?.includes("PI Initial Evaluation - Orthopedic") || t.name?.includes("PI Ortho Initial Eval")
      );
      if (!hasPiInitialEvalTemplate) {
        const piInitialEvalTemplate = await storage.createTemplate({
          name: "PI Initial Evaluation - Orthopedic",
          description: "Personal Injury initial orthopedic evaluation with first-person physician narrative, mechanism of injury, detailed physical exam with ROM and special tests, imaging-based diagnoses, causation statement, and medical-legal disclosure notice",
          category: "Personal Injury",
          content: `[POPULATE THIS TEMPLATE WITH THE INFORMATION FROM THE ENCOUNTER ONLY. DO NOT MAKE ANY ASSUMPTIONS. WRITE THE NOTE FROM THE PHYSICIAN'S PERSPECTIVE IN THE FIRST PERSON. DO NOT MISS ANY DETAIL IN EACH SECTION. MAKE SURE EVERY RELEVANT SENTENCE IN THE TRANSCRIPT IS ACCOUNTED FOR IN THE NOTE PRODUCED.]

[PROVIDER NAME]
[PROVIDER CREDENTIALS]
[PRACTICE ADDRESS LINE 1]
[PRACTICE ADDRESS LINE 2]

Date of Service: [DATE OF SERVICE]
Date of Injury: [DATE OF INJURY]
Date of Birth: [DATE OF BIRTH]
Patient Name: [PATIENT NAME]

###### **CHIEF COMPLAINT**

[Insert the chief complaint as reported by the patient. State the presenting problem, body parts affected, and mechanism of injury.]

###### **HISTORY OF PRESENT ILLNESS**

[Write a detailed, comprehensive history in the first person from the physician's perspective. Include:
- Mechanism of injury (motor vehicle accident, slip and fall, etc.)
- Whether a police report was filed
- Whether airbags were deployed (if MVA)
- Symptoms experienced immediately after the injury
- Any immediate treatment received (ER visit, urgent care, etc.)
- Detailed description of current symptoms for each affected body part
- Whether symptoms are activity-related and what activities aggravate them
- What symptoms the patient is currently experiencing
- Include the statement: "These symptoms were not present before the accident occurred."
- At the end of the section add: "The symptoms are directly related to the mechanism of injury described above."]

###### **ALLERGIES**

[Insert known allergies and reactions. If no known allergies, state "No known drug allergies (NKDA)."]

###### **PAST SURGICAL HISTORY**

[Insert relevant past surgical history as provided in the transcript.]

###### **PAST MEDICAL HISTORY**

[Insert pertinent past medical conditions as provided in the transcript.]

###### **PHYSICAL EXAMINATION**

[Begin with: "[Patient name] is stable, alert, and oriented x3. [Patient name] is pleasant, cooperative, and appears truthful."]

[For each body part examined, include:
- Inspection findings
- Palpation findings
- Range of motion measurements (degrees)
- Special/orthopedic tests performed and results
- End each body part section with: "Otherwise normal range of motion and orthopedic tests."]

Cervical Spine:
- Inspection: [findings]
- Palpation: [findings]
- ROM: Flexion __ degrees, Extension __ degrees, Lateral Flexion R/L __ degrees, Rotation R/L __ degrees
- Special Tests: [Spurling's, Distraction, Compression results]
- Otherwise normal range of motion and orthopedic tests.

Lumbar Spine:
- Inspection: [findings]
- Palpation: [findings]
- ROM: Flexion __ degrees, Extension __ degrees, Lateral Flexion R/L __ degrees, Rotation R/L __ degrees
- Special Tests: [SLR, Slump, Kemp's results]
- Otherwise normal range of motion and orthopedic tests.

Right/Left Shoulder:
- Inspection: [findings]
- Palpation: [findings]
- ROM: Flexion __ degrees, Abduction __ degrees, External Rotation __ degrees, Internal Rotation __ degrees
- Special Tests: [Neer, Hawkins-Kennedy, Empty Can, Speed's, O'Brien's results]
- Otherwise normal range of motion and orthopedic tests.

Right/Left Knee:
- Inspection: [findings]
- Palpation: [findings]
- ROM: Flexion __ degrees, Extension __ degrees
- Special Tests: [McMurray's, Lachman's, Anterior/Posterior Drawer, Varus/Valgus Stress results]
- Otherwise normal range of motion and orthopedic tests.

[Add additional body parts as examined]

###### **DIAGNOSTIC STUDIES**

[Insert imaging results and diagnostic studies as provided in the transcript. Include MRI, X-ray, CT scan findings with detailed descriptions.]

###### **DIAGNOSIS**

[Take diagnoses from the results of imaging and clinical examination. List each diagnosis with ICD-10 code:]
1. [Diagnosis] - [ICD-10 Code]
2. [Diagnosis] - [ICD-10 Code]
3. [Diagnosis] - [ICD-10 Code]

###### **PLAN**

[Begin with: "It was a pleasure evaluating [patient name]. I discussed the injuries in detail and how they correlate with the mechanism of injury."]

[Then state the treatment plan and future care recommendations including:
- Physical therapy prescription (frequency, duration)
- Medication management
- Additional imaging if needed
- Referrals to specialists
- Activity modifications
- Follow-up schedule]

###### **CAUSATION**

The patient's subjective complaints are consistent with the history of injury described by the patient. It is my opinion that if the patient has correctly stated accurate information, the current condition is due to the injury that occurred on [DATE OF INJURY].

###### **DISCLOSURE NOTICE**

The above report is for medical/legal assessment of injuries and is not to be construed as a complete physical examination for general health purposes. Only those symptoms which are believed to have been involved in the injury or that might relate to the injury have been assessed. Regarding the general health of this patient, the patient has the right to obtain a physical examination for general purposes with a personal physician.

Notice is hereby given that pursuant to the patient's authorization and California Civil Code Section 2882.1, the undersigned claims a lien for all medical services rendered to patients on any sums that may be recovered by the patient by reason of accident or occurrence.`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, piInitialEvalTemplate];
      }

      const hasHistoryTakingTemplate = templates.some(t =>
        t.name?.includes("History Taking") || t.name?.includes("Patient History Intake")
      );
      if (!hasHistoryTakingTemplate) {
        const historyTakingTemplate = await storage.createTemplate({
          name: "WC History Taking & Intake",
          description: "Comprehensive workers' compensation patient history intake template covering injury mechanism (CT/DOI), job duties, body part complaints with pain descriptions, ADL impact, review of systems, past medical/surgical/injury history, and social history",
          category: "Workers' Compensation",
          content: `[PLEASE WRITE IN COMPLETE SENTENCES, NO ABBREVIATIONS, CORRECT GRAMMAR AND PUNCTUATION. PLEASE DO NOT ADD DIAGNOSIS INTO THE HISTORY.]
[IF DISCREPANCIES ARE FOUND IN LEGAL PAPERWORK/CASE, PLEASE ADVISE OFFICE STAFF BEFORE CONTINUING HISTORY.]
[DO NOT ADD/DELETE BODY PARTS THAT ARE NOT/OR ARE MENTIONED ON LEGAL DOCS.]

###### **HISTORY OF INJURY**

[Select injury type: CT (Continuous Trauma) or DOI (Specific Date of Injury)]

**For Continuous Trauma (CT):**
(Mr./Ms. [First Last Name]) developed pain symptoms to (his/her [body parts]) due to repetitive work duties such as ([job description - not body movements]) while working for ([company]) in the capacity of a/an ([job title]).

In addition, patient acquired secondary issues such as ([Non-Musculoskeletal Symptoms - PSYCHE, HYPERTENSION, ETC.])

Mr./Ms. ([reported/did not report]) the injury to their ([job title of person reported injury to]) and he/she was ([not]) informed by the employer about filling out paperwork for workers' compensation when the injury was reported.

Mr./Ms. stated that he/she was ([not]) referred for medical treatment by the employer. He/she underwent:
- X-ray of ([body parts if applicable])
- MRI scan of ([body parts if applicable])
- Completed ([# sessions]) of physical therapy
- ([# sessions]) acupuncture treatment, found it ([helpful/not helpful])
- Prescribed medication(s) for pain and inflammation: [list medications]
- Was ([given/not given]) work restrictions and ([continues/continued]) to work with pain and ([worsening/worsened]) with job duties

Mr./Ms. stated that (he/she [did not]) self-procured treatment at ([name of place and city]) or with ([M.D. name and specialty]).

He/She engaged the services of an attorney because the patient required adequate medical treatment due to the industrial injuries caused by repetitive customary work duties.

[Ask patient if the Attorney has referred them to any doctors - if so, describe Doctors, specialty, medical treatment completed by patient]

Mr./Ms. is currently ([working/not working/retired/on TTD]) at this time for ([same/another company]).

[IF PATIENT DOES NOT REMEMBER NAME, DATE, OR LOCATION: "Patient does not recall exact date/location/name of doctor/clinic"]

**For Date of Injury (DOI):**
Mr./Ms. ([specify in DETAIL how patient injured themselves and body parts]).

[Example: While lifting a heavy bag of corn that weighed approximately 50 pounds, Mrs. Doe slipped on a banana peel causing her to fall onto her buttocks, striking her right knee to the wall, and using her right arm to attempt to catch herself. Mrs. Doe was not able to get up instantly and was assisted by two coworkers. She felt a slight soreness in her lumbar spine and right knee but thought it would diminish on its own. Later after work, Mrs. Doe was in very severe pain and reported her injury.]

Mr./Ms. ([reported/did not report]) the accident to their ([job title of person reported injury to]) and he/she was ([not]) informed by the employer about filling out paperwork for workers' compensation when the injury was reported.

[Continue with same treatment history format as CT above]

###### **BODY PARTS INJURED**
[Copy body parts from history]

###### **TREATMENT RECEIVED**
[Copy treatment details from history]

###### **EMPLOYMENT DETAILS**

- Date patient began working for employer: [mm/dd/yyyy]
- Hours worked per day: [number]
- Days worked per week: [number]

**Job Duties:**
[PLEASE BE AS DETAILED AS POSSIBLE WITH JOB DUTIES]
[Example: Required to lift and carry heavy boxes of materials that weighed approximately 50-100 pounds from one location to the next, required to push and pull a non-electric pallet jack, was required to use specialized equipment such as ladders, operating forklifts, and using company pick-up trucks to complete job tasks.]

**Physical Requirements of Job:**
[Select all applicable: repetitive bending, crouching, fine manipulation, grasping, gripping, kneeling, prolonged sitting, prolonged strenuous activity, pulling, pushing, sitting, squatting, standing, stooping, turning, twisting, walking, work at or over shoulder level, awkward positions]

**Currently Employed:** [Yes/No - if not, last date of work: mm/dd/yyyy]

###### **PRESENT COMPLAINTS**

**Activities of Daily Living:**

Self-Care, Personal Hygiene: As a result of the industrially-related accident, the patient reports a [slight/moderate/severe] difficulty with bathing, changing clothes, cleaning the home, getting in the shower, getting out of bed, grocery shopping, household chores, putting shoes and socks on, sweeping, taking out trash, and washing dishes.

Physical Activity: As a result of the industrial-related accident, the patient has a [slight/moderate/severe] difficulty with bending, carrying, climbing stairs, crouching, kneeling, lifting, pulling, pushing, reaching, reclining, running, sitting, squatting, standing, stooping, twisting, and walking.

Non-Specialized Hand Activities: As a result of the industrial-related accident, the patient has a [slight/moderate/severe] difficulty with applying pressure, applying torque, grasping, gripping, lifting, and tactile discrimination.

Travel: As a result of the industrial-related accident, the patient has a [slight/moderate/severe] difficulty with driving a car, prolonged sitting, and riding in cars.

Sleep: The patient reports a [slight/moderate/severe] difficulty maintaining a nightly sleeping pattern, including frequent waking cycles, inability to fall asleep due to pain, lack of sleep causing reduced daytime alertness, and reports sleeping approximately [# hours due to pain] hours per night without medication and approximately [# hours before pain] hours per night with medication, as a result of the industrial-related accident.

###### **REVIEW OF SYSTEMS**

- Constitutional: The patient denies fever or chills.
- Allergy/Immunology: The patient denies blistering skin or hives.
- Skin: The patient denies rash, abscess, laceration, burn, bruise, or trauma.
- Eyes: The patient denies pain, blurry/double vision, or redness of the eyes.
- ENT: The patient denies ear pain or sore throat.
- Respiratory: The patient denies shortness of breath.
- Cardiovascular: The patient denies chest pain.
- Gastrointestinal: The patient denies any gastrointestinal pain.
- Musculoskeletal: [Document per body part below]
- Neurological: The patient denies any neurological symptoms.
- Psychiatric: The patient denies any psychiatric symptoms.

###### **PAST MEDICAL HISTORY**
The patient denies any illnesses. / [List illnesses and current treatment with medications]
[Example: Diabetes Type #2, currently under PCP care, is taking Metformin.]

###### **PAST SURGICAL HISTORY**
The patient denies any prior surgeries. / [List all past surgeries with year]
[Example: Appendectomy, 2001. If patient does not recall date: "Appendectomy (Patient does not recall the exact date at this time)"]

###### **PAST WORK-RELATED INJURIES**
The patient denies any previous work injuries.
Prior to the injury, the patient was in good physical condition. Prior to the injury, the patient had no problems with his currently injured body parts.

[If applicable, describe prior work injuries in detail: employer, mechanism, body parts, treatment received, legal representation, outcome/settlement, and whether pain resolved]

###### **PAST AUTOMOBILE, SPORTS, OR PERSONAL INJURIES**
The patient denies any previous automobile/sports injuries.
Prior to the injury, the patient was in good physical condition. Prior to the injury, the patient had no problems with his currently injured body parts.

[If applicable, describe prior injuries in detail: mechanism, body parts, treatment received, legal representation, outcome/settlement, and whether pain resolved]

###### **CURRENT MEDICATIONS**
The patient is currently taking [list of medications with mg and intake method] / Patient does not currently use any medication at this time.

###### **ALLERGIES**
The patient does not report any known allergies. / [List allergies and reactions]

###### **BODY PART COMPLAINTS**

[Include only the body parts that are injured. Use the templates below for each affected body part:]

**Head:**
The patient complains of [constant/frequent/intermittent] [global/occipital/bi-temporal] headaches. The patient [reports/denies] sensitivity to light and/or sound. The patient [reports/denies] ringing of the ears. The headaches last approximately [minutes/hours] and occur [number] times a week. Headaches are alleviated by [medication/relaxation/etc.].

**Cervical Spine:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the cervical spine radiating to the posterior portion of the bilateral shoulders and into the [trapezius/scapulae] portion of the upper back, described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy] and associated with intermittent numbness and tingling radiating to the [medial/lateral] portion of the upper extremity into [all digits/specific digits] of the hands. Pain rated [__/10]. The patient reports that medication helps reduce cervical pain to [__/10].

**Thoracic Spine:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the thoracic spine radiating into the [cervical/lumbar], described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy]. Pain rated [__/10]. The patient reports that medication helps reduce thoracic pain to [__/10].

**Lumbar Spine:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the lumbar spine radiating into the [lateral/medial/anterior/posterior] portion of the [thigh/calf] into the plantar portion of the feet and into [all toes/specific toes], described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy] and associated with intermittent numbness and tingling. Pain rated [__/10]. The patient reports that medication helps reduce lower back pain to [__/10].

**Shoulder:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the [right/left] shoulder radiating to the posterior portion of the shoulder and into the [trapezius/scapulae] portion of the upper back/[medial/lateral] portion of the upper extremity, described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy] and associated with intermittent numbness and tingling into [all digits/specific digits]. Pain rated [__/10]. The patient reports that medication helps reduce shoulder pain to [__/10].

**Elbow/Forearm:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the [right/left] [elbow/forearm] radiating to the [medial/lateral] portion of the forearm, described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy] and associated with intermittent numbness and tingling radiating into [all digits/specific digits] of the hands. Pain rated [__/10]. The patient reports that medication helps reduce elbow/forearm pain to [__/10].

**Wrist:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the [right/left] wrist radiating to the [palm/dorsal] portion of the [hand/wrist], described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy] associated with intermittent numbness and tingling into [all digits/specific digits] of the hand. Pain rated [__/10]. The patient reports that medication helps reduce wrist pain to [__/10].

**Hand:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the [right/left] hand radiating to the [palm/dorsal] portion of the [hand/wrist], described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy] associated with intermittent numbness and tingling into [all digits/specific digits] of the hand. Pain rated [__/10]. The patient reports that medication helps reduce hand pain to [__/10].

**Hip:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the [right/left] hip, described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy]. Pain rated [__/10]. The patient reports that medication helps reduce hip pain to [__/10].

**Knee:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the [right/left] knee, described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy]. The patient [reports/denies] that his/her knee [locks/gives out] when walking. Pain rated [__/10]. The patient reports that medication helps reduce knee pain to [__/10].

**Ankle:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the [right/left] ankle, described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy]. Pain rated [__/10]. The patient reports that medication helps reduce ankle pain to [__/10].

**Foot:**
The patient complains of [constant/frequent/intermittent/activity-dependent] pain in the [right/left] foot, described as [sore/aching/stabbing/sharp/burning/pulsing/dull/heavy]. Pain rated [__/10]. The patient reports that medication helps reduce foot pain to [__/10].`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, historyTakingTemplate];
      }

      const hasMtusTemplate = templates.some(t =>
        t.name?.includes("MTUS") || t.name?.includes("Medical Treatment Utilization")
      );
      if (!hasMtusTemplate) {
        const mtusTemplate = await storage.createTemplate({
          name: "MTUS Guidelines RFA & Treatment Reference",
          description: "California MTUS (Medical Treatment Utilization Schedule) guideline-based RFA language, physical exam templates, medications, DME, and specialist referrals organized by body part (cervical, thoracic, lumbar, shoulder, elbow, wrist/hand, hip, knee, ankle, foot)",
          category: "Workers' Compensation",
          content: `[USE THIS TEMPLATE AS A REFERENCE FOR MTUS-COMPLIANT RFA LANGUAGE. SELECT THE APPROPRIATE BODY PART(S) AND TREATMENT(S) BASED ON THE ENCOUNTER. ALL RFA REQUESTS MUST CITE CALIFORNIA MTUS GUIDELINES.]

========================================
BODY PART TREATMENT OPTIONS
========================================

For each injured body part, the following treatment modalities are available. Select and customize based on the encounter:

###### **CERVICAL SPINE**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Chronic Cervicothoracic Pain
- Chiropractic Manipulation (98940) - 2x/week for 3 weeks - MTUS: Manual Therapy and Manipulation, trial of 6 visits over 2 weeks
- Physiotherapy (97110) - 2x/week for 3 weeks - MTUS: Strengthening and Stabilization Exercises for Cervicothoracic Pain
- Shockwave Therapy (99199) - 1x/week for 6 weeks initial, 3 weeks if improvement noted
- MRI w/o Contrast (72141) - ACOEM Guidelines Chapter 8
- X-ray (72040) - MTUS: X-ray for Acute/Subacute/Chronic Cervicothoracic Pain
- EMG/NCV bilateral upper extremities - MTUS: EMG with Upper Extremity Symptoms
- CT Scan of cervical spine
- Epidural Steroid Injection (CPT 64722, 62284, 77003) - under fluoroscopic guidance at MAC sedation
- Neurosurgeon Consultation

Physical Exam Template:
- Palpation: tenderness at disc levels C1-C2 through C7-T1, bilaterally/right/left
- Paraspinal muscles, suboccipital muscles, trapezius, scapula tenderness
- DTR: C5 Biceps, C6 Brachioradialis, C7 Triceps (2/2 normal)
- Upper Dermatome: sensory deficit C5-C8 dermatomes
- Upper Myotome: motor deficit C5-C8 myotomes

###### **THORACIC SPINE**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Chronic Cervicothoracic Pain
- Chiropractic Manipulation (98940) - 2x/week for 3 weeks - MTUS: Manual Therapy and Manipulation
- Physiotherapy (97110) - 2x/week for 3 weeks - Core-strengthening program
- MRI w/o Contrast (72146) - ACOEM Guidelines Chapter 8
- X-ray (72070) - MTUS: X-ray for Cervicothoracic Pain
- CT Scan of thoracic spine
- Epidural Steroid Injection (CPT 64722, 62284) - under MAC sedation
- Neurosurgeon Consultation

###### **LUMBAR SPINE**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Chronic Low Back Pain
- Chiropractic Manipulation (98940) - 2x/week for 3 weeks - MTUS: Manual Therapy and Manipulation
- Physiotherapy (97110) - 2x/week for 3 weeks - Strengthening exercises
- Aqua Therapy - MTUS: Aquatic Therapy for Subacute/Chronic Low Back Pain (for patients with co-morbidities)
- Shockwave Therapy (99199) - 1x/week for 6 weeks initial
- MRI w/o Contrast (72148) - MTUS: MRI for Subacute/Chronic Radicular Syndromes
- X-ray (72110) - MTUS: X-ray for Acute/Subacute/Chronic Low Back Pain
- X-ray Flexion/Extension/Oblique Views - rule out spondylolisthesis instability
- EMG/NCV bilateral lower extremities - MTUS: EMG with Leg Symptoms
- CT Scan (72125) - MTUS: CT for Radicular Pain Syndrome
- CT Myelography (72125) - MTUS: Myelography in Uncommon Situations
- Selective Nerve Root Block (SNRB) - diagnostic at L5/S1
- Epidural Steroid Injection (CPT 64722, 62284) - L4-L5, L5-S1 under MAC sedation
- Neurosurgeon Consultation

Physical Exam Template:
- Lateral rotation R/L degrees
- Palpation: midline tenderness T12-L1 through S1, bilaterally
- Paraspinal muscles, SI joint, iliac crest, buttocks tenderness
- Heel/toe ambulation assessment
- Lower Dermatome: sensory deficit L1-S1 dermatomes
- Lower Myotome: motor deficit L1-L5 myotomes
- DTR: L4 Patellar, S1 Achilles (2/2 normal)

###### **SHOULDERS**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Chronic Rotator Cuff Tendinopathies
- Physiotherapy (97110) - 2x/week for 3 weeks - Joint rehabilitation program
- Chiropractic Manipulation (98940) - 2x/week for 3 weeks
- Shockwave (99599) - 1x/week for 3 weeks - MTUS: ESWT for Calcific Rotator Cuff Tendinitis
- X-ray (73030) - MTUS: X-rays for Acute/Subacute/Chronic Shoulder Pain
- MRI w/o Contrast (73221) - MTUS: Rotator Cuff Tears, Tendinosis, Impingement
- MR Arthrogram (73325) - MTUS: MR Arthrogram for Labral Tears
- Orthopedic Surgeon Consultation (99204)
- Subacromial Steroid Injection - MTUS: Moderately recommended for rotator cuff tendinopathies

Physical Exam Template:
- Palpable tenderness: biceps, triceps, pectoralis, infraspinatus
- Orthopedic Tests: Jobe's, Neer, Hawkins-Kennedy, Speed's, O'Brien's, Empty Can, Drop Arm

###### **ELBOWS**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Chronic Lateral Epicondylalgia
- Physiotherapy (97110) - 2x/week for 3 weeks - Joint rehabilitation
- Chiropractic Manipulation (98940) - 2x/week for 3 weeks
- Shockwave (99199) - 1x/week for 3 weeks
- X-ray (73080) - MTUS: X-rays for Acute/Subacute/Chronic Elbow Pain
- MRI w/o Contrast (73221)
- Orthopedic Surgeon Consultation (99204)
- Steroid Injection - MTUS: For patients who failed NSAIDs, exercise, elbow straps, activity modification

###### **WRISTS/HANDS**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Chronic Persistent Pain
- Physiotherapy (97110) - 2x/week for 3 weeks - Joint rehabilitation
- Chiropractic Manipulation (98940) - 2x/week for 3 weeks
- Shockwave (99199) - 1x/week for 3 weeks
- X-ray Wrists (73110) / Hands (73130) - MTUS: X-rays for Wrist Sprains / Hand Osteoarthrosis
- EMG/NCV bilateral upper extremities - ACOEM: Electrodiagnostic Studies for CTS
- MRI w/o Contrast (73221) - MTUS: MRI for TFCC Tears
- Orthopedic Surgeon Consultation (99204)
- Steroid Injection - MTUS: For de Quervain's or wrist compartment tendinosis

###### **HIPS**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Hip Osteoarthrosis
- Physiotherapy (97110) - 2x/week for 3 weeks - Joint rehabilitation
- Chiropractic Manipulation (98940) - 2x/week for 3 weeks
- Aqua Therapy - MTUS: Hydrotherapy for Hip Osteoarthrosis (co-morbidities)
- X-ray Unilateral (75302) / Bilateral (73522) - MTUS: Radiographs for Hip Osteoarthrosis
- MRI (73721) - MTUS: MRI for Hip Joint Pathology
- MR Arthrogram (73722, 27093) - MTUS: Femoroacetabular Impingement/Labral Tears
- Orthopedic Surgeon Consultation (99204)

###### **KNEES**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Chronic Knee Osteoarthrosis
- Physiotherapy (97110) - 2x/week for 3 weeks - MTUS: Strengthening Exercises for Knee Osteoarthrosis
- Aqua Therapy - MTUS: Aquatic Therapy for Knee Osteoarthrosis
- Shockwave (99199) - 1x/week for 3 weeks
- X-ray (73562) - MTUS: X-ray for Acute/Subacute/Chronic Knee Pain
- Genicular Diagnostic Nerve Block (post-replacement)
- MRI (73721) - MTUS: X-ray and MRI for Meniscal Tears
- MR Arthrogram (73722, 27369) - MTUS: Advanced Meniscal/Cartilage Imaging
- Orthopedic Surgeon Consultation (99204)

###### **ANKLES**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks - MTUS: Acupuncture for Ankle Sprain
- Physiotherapy (97110) - 2x/week for 3 weeks
- Shockwave (99199) - 1x/week for 3 weeks
- X-ray - MTUS: X-rays for Ankle Pain
- MRI - MTUS: MRI for Ankle Pathology
- Orthopedic Surgeon Consultation (99204)

###### **FEET**
Available Treatments:
- Acupuncture (97810, 97811) - 2x/week for 3 weeks
- Physiotherapy (97110) - 2x/week for 3 weeks
- Shockwave (99199) - 1x/week for 3 weeks - MTUS: ESWT for Plantar Fasciitis
- X-ray - MTUS: X-rays for Foot Pain
- MRI - MTUS: MRI for Foot Pathology
- Podiatry Consultation

========================================
DME (DURABLE MEDICAL EQUIPMENT)
========================================
- Spine Kit (E1399)
- Shoulder/Elbow Kit (E1399)
- Hand/Wrist Kit (E1399)
- Knee Kit (E1399)
- Foot/Ankle Kit (E1399)
- Cervical Traction (E0855)
- Cervical Pillow
- Lumbar Traction (E1399)
- LSO Back Brace (L0637)
- L/S Pneumatic OSSUR Brace (L0631)
- Airplane Shoulder Brace (L3670)
- Medvantage Sling (L3670)
- Elbow Brace (L3710)
- Wrist Brace (L3984)
- Thumb Spica (L3806)
- Unloader Knee Brace with MMT (L1843)
- ACL Knee Brace (L1845)
- PRO Patellar Stabilizer Brace (L1810)
- OTS Hinged Knee Brace (L1810, L2430x2)
- Ankle Support (L1971)
- Pneumatic Moon Boot (L4360)
- Cane (E0100)
- 4-Wheel Walker with Seat (E0144)
- Point Multi Stim (E1399) with supplies (A4595) - 3x/day for 30 min per ODG/MTUS

========================================
COMMON MEDICATIONS
========================================
- Ibuprofen (Motrin) 800mg - 1 tablet PO q6-8h PRN pain/inflammation
- Tramadol (Ultram) 50mg - 1 tablet PO q6-8h PRN pain
- Baclofen (Lioresal) 10mg - 1 tablet PO BID
- Esomeprazole (Nexium) 20mg - 1 capsule PO BID
- Trazodone (Desyrel) 100mg - 1 tablet PO QHS
- Naproxen (Naprosyn) 500mg - 1 tablet PO BID PRN pain/inflammation
- Lidocaine Patches (Lidoderm) 5% - 12hrs on/12hrs off
- Gabapentin 300/400/600mg - 1 tablet PO TID for neuropathic pain
- Flexeril (Cyclobenzaprine) 7.5/10mg - 1 tablet PO q6-8h PRN muscle spasms
- Pregabalin (Lyrica) 50/75mg - 1 capsule PO TID
- Cymbalta (Duloxetine) 30/60mg - 1 capsule PO daily for neuropathic/musculoskeletal pain
- Topical: Lidocaine 5% Ointment, Voltaren Gel (Diclofenac 3%)

========================================
SPECIALIST REFERRALS
========================================
- Neurosurgeon Consultation
- Orthopedic Surgeon Consultation (99204)
- Internal Medicine Consultation (hypertension/medical clearance)
- Psychological Consultation (onset of psychological symptoms)
- Podiatry Consultation
- Dental Consultation
- Dermatology Consultation
- Neurological Consultation
- Otolaryngologist/ENT Consultation
- Ophthalmologist Consultation
- Pulmonologist Consultation
- Urology Consultation
- Vascular Surgeon Consultation
- Ergonomic Specialist Evaluation

========================================
DISCUSSION TEMPLATES
========================================

Disability Ratings:
- Headache Disability Index: ___% disability
- Oswestry Neck Disability Index: ____%
- Oswestry Back Disability Index: ____%
- Upper Limb Functional Index: ____% functionality
- Lower Limb Functional Index: ____% functionality

Improvement Tracking:
- Patient reports ____% improvement in [body part] with [treatment type]

Pending Treatment:
- Patient has ___ pending sessions of [treatment] to the [body part]

Future Medical Care:
- [Body part]: patient has failed conservative treatment, recommend pain management consultation for possible epidural injections
- [Body part]: patient should have access to conservative treatment (acupuncture, chiropractic, physical therapy) as needed
- [Body part]: patient should have access to orthopedic consultation for possible injections/surgical intervention

P&S (Permanent and Stationary):
- Patient has reached Maximum Medical Improvement and is considered Permanent and Stationary on today's visit
- Patient has been released from care

[NOTE: The full MTUS Guidelines reference document with complete citation language is available in the system. When generating RFA requests, use the exact MTUS citation language for each treatment modality.]`,
          isDefault: true,
          isCustom: false
        });
        templates = [...templates, mtusTemplate];
      }

      res.json(templates);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch templates" });
    }
  });

  app.post("/api/templates", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const data = insertTemplateSchema.parse(req.body);
      const template = await storage.createTemplate(data);
      res.json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid template data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create template" });
      }
    }
  });

  app.patch("/api/templates/:id", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const template = await storage.updateTemplate(id, updates);
      if (!template) {
        return res.status(404).json({ message: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      res.status(500).json({ message: "Failed to update template" });
    }
  });

  app.delete("/api/templates/:id", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteTemplate(id);
      if (!success) {
        return res.status(404).json({ message: "Template not found" });
      }
      res.json({ message: "Template deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete template" });
    }
  });

  // Doctor preferences endpoints
  app.get("/api/preferences", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const profileId = parseInt(req.query.profileId as string) || 1; // Default profile
      
      let preferences = await storage.getDoctorPreferences(userId, profileId);
      
      // Create default preferences if none exist
      if (!preferences) {
        const defaultPrefs = {
          id: `${userId}-${profileId}`,
          userId: userId.toString(),
          profileId: profileId.toString(),
          defaultView: "dashboard",
          autoSaveInterval: 30,
          voiceCommandsEnabled: true,
          liveSupportEnabled: true,
          preferredNoteFormat: "soap",
          autoGenerateRFA: false,
          includePhysicalExam: true,
          includePertinentNegatives: true
        };
        preferences = await storage.createOrUpdateDoctorPreferences(defaultPrefs);
      }
      
      res.json(preferences);
    } catch (error) {
      console.error("Error fetching preferences:", error);
      res.status(500).json({ message: "Failed to fetch preferences" });
    }
  });

  app.patch("/api/preferences", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const profileId = parseInt(req.body.profileId) || 1;
      const updates = req.body;
      
      const updatedPreferences = await storage.createOrUpdateDoctorPreferences({ 
        id: `${userId}-${profileId}`,
        userId: userId.toString(),
        profileId: profileId.toString(),
        ...updates 
      });
      
      res.json(updatedPreferences);
    } catch (error) {
      console.error("Error updating preferences:", error);
      res.status(500).json({ message: "Failed to update preferences" });
    }
  });

  // Custom templates endpoints
  app.get("/api/custom-templates", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const profileId = parseInt(req.query.profileId as string);
      
      const templates = await storage.getUserCustomTemplates(userId, profileId);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching custom templates:", error);
      res.status(500).json({ message: "Failed to fetch custom templates" });
    }
  });

  app.post("/api/custom-templates", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const templateData = { ...req.body, userId };
      
      const template = await storage.createCustomTemplate(templateData);
      res.json(template);
    } catch (error) {
      console.error("Error creating custom template:", error);
      res.status(500).json({ message: "Failed to create custom template" });
    }
  });

  app.patch("/api/custom-templates/:id", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      
      // TODO: Implement updateCustomTemplate in FirebaseStorage
      const existingTemplate = await storage.getCustomTemplate(id);
      if (!existingTemplate) {
        return res.status(404).json({ message: "Template not found" });
      }
      const template = { ...existingTemplate, ...updates };
      
      res.json(template);
    } catch (error) {
      console.error("Error updating custom template:", error);
      res.status(500).json({ message: "Failed to update custom template" });
    }
  });

  app.delete("/api/custom-templates/:id", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      
      // TODO: Implement deleteCustomTemplate in FirebaseStorage
      const existingTemplate = await storage.getCustomTemplate(id);
      if (!existingTemplate) {
        return res.status(404).json({ message: "Template not found" });
      }
      const success = true;
      
      res.json({ message: "Template deleted successfully" });
    } catch (error) {
      console.error("Error deleting custom template:", error);
      res.status(500).json({ message: "Failed to delete custom template" });
    }
  });

  // MTUS Scribe Templates endpoints - Authorization request language with MTUS references
  app.get("/api/mtus-scribe-templates", async (req, res) => {
    try {
      const { mtusScribeTemplatesService } = await import("./services/mtus-scribe-templates");
      const templates = mtusScribeTemplatesService.getAllTemplates();
      res.json(templates);
    } catch (error) {
      console.error("Error fetching MTUS scribe templates:", error);
      res.status(500).json({ message: "Failed to fetch MTUS scribe templates" });
    }
  });

  app.get("/api/mtus-scribe-templates/body-part/:bodyPart", async (req, res) => {
    try {
      const { mtusScribeTemplatesService } = await import("./services/mtus-scribe-templates");
      const bodyPart = req.params.bodyPart;
      const templates = mtusScribeTemplatesService.getTemplatesByBodyPart(bodyPart);
      res.json(templates);
    } catch (error) {
      console.error("Error fetching MTUS templates by body part:", error);
      res.status(500).json({ message: "Failed to fetch MTUS templates" });
    }
  });

  app.get("/api/mtus-scribe-templates/search", async (req, res) => {
    try {
      const { mtusScribeTemplatesService } = await import("./services/mtus-scribe-templates");
      const keyword = req.query.q as string || '';
      const templates = mtusScribeTemplatesService.searchTemplates(keyword);
      res.json(templates);
    } catch (error) {
      console.error("Error searching MTUS templates:", error);
      res.status(500).json({ message: "Failed to search MTUS templates" });
    }
  });

  app.get("/api/mtus-scribe-templates/physical-exam", async (req, res) => {
    try {
      const { mtusScribeTemplatesService } = await import("./services/mtus-scribe-templates");
      const templates = mtusScribeTemplatesService.getPhysicalExamTemplates();
      res.json(templates);
    } catch (error) {
      console.error("Error fetching physical exam templates:", error);
      res.status(500).json({ message: "Failed to fetch physical exam templates" });
    }
  });

  app.get("/api/mtus-scribe-templates/physical-exam/:bodyPart", async (req, res) => {
    try {
      const { mtusScribeTemplatesService } = await import("./services/mtus-scribe-templates");
      const bodyPart = req.params.bodyPart;
      const template = mtusScribeTemplatesService.getPhysicalExamTemplate(bodyPart);
      if (template) {
        res.json(template);
      } else {
        res.status(404).json({ message: "Physical exam template not found for this body part" });
      }
    } catch (error) {
      console.error("Error fetching physical exam template:", error);
      res.status(500).json({ message: "Failed to fetch physical exam template" });
    }
  });

  app.post("/api/mtus-scribe-templates/generate-authorization", async (req, res) => {
    try {
      const { mtusScribeTemplatesService } = await import("./services/mtus-scribe-templates");
      const { bodyPart, treatmentType, customizations } = req.body;
      
      const template = mtusScribeTemplatesService.getTemplate(bodyPart, treatmentType);
      if (!template) {
        return res.status(404).json({ message: "Template not found for specified body part and treatment type" });
      }

      // Apply any customizations (disc levels, side, etc.)
      let authText = template.authorizationText;
      if (customizations) {
        if (customizations.discLevels) {
          authText = authText.replace('____', customizations.discLevels);
          authText = authText.replace('disc levels', `disc levels ${customizations.discLevels}`);
        }
        if (customizations.side) {
          authText = authText.replace('bilaterally/right side/left side', customizations.side);
          authText = authText.replace('bilaterally / on the right side / on the left side', customizations.side);
        }
        if (customizations.frequency) {
          authText = authText.replace(template.frequency, customizations.frequency);
        }
        if (customizations.duration) {
          authText = authText.replace(template.duration, customizations.duration);
        }
      }

      res.json({
        ...template,
        authorizationText: authText
      });
    } catch (error) {
      console.error("Error generating authorization text:", error);
      res.status(500).json({ message: "Failed to generate authorization text" });
    }
  });

  // AMA 5th Edition Impairment Rating endpoints
  const impairmentRatingInputSchema = z.object({
    patientId: z.number().min(1, "Valid patient ID is required"),
    patientName: z.string().min(1, "Patient name is required"),
    dateOfInjury: z.string().optional().default(''),
    bodyPart: z.string().min(1, "Body part is required"),
    soapNotes: z.array(z.string()).optional().default([]),
    imagingResults: z.array(z.string()).optional().default([]),
    medicalRecords: z.array(z.string()).optional().default([]),
    physicalExamFindings: z.string().optional().default(''),
    diagnosisCodes: z.array(z.string()).optional().default([]),
    proceduresPerformed: z.array(z.string()).optional().default([])
  });

  app.post("/api/impairment-rating/calculate", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const { amaImpairmentRatingService } = await import("./services/ama-impairment-rating");
      
      // Validate input with Zod schema
      const parseResult = impairmentRatingInputSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: "Invalid input data", 
          errors: parseResult.error.errors.map(e => e.message) 
        });
      }
      
      const input = parseResult.data;

      // Check if there's enough clinical data
      const hasData = input.soapNotes.length > 0 || input.physicalExamFindings || input.imagingResults.length > 0;
      if (!hasData) {
        return res.status(400).json({ 
          message: "Insufficient clinical data. At least one SOAP note, physical exam, or imaging result is required." 
        });
      }

      const result = await amaImpairmentRatingService.calculateRating(input);
      
      // Log PHI access for HIPAA compliance
      console.log(`[AUDIT] Impairment rating calculated for patient ${input.patientId} by user ${req.user.id}`);
      
      res.json(result);
    } catch (error) {
      console.error("Impairment rating calculation error:", error);
      res.status(500).json({ message: "Failed to calculate impairment rating" });
    }
  });

  app.get("/api/impairment-rating/reference/:bodyPart", async (req, res) => {
    try {
      const { AMA_QUICK_REFERENCE } = await import("./services/ama-impairment-rating");
      const bodyPart = req.params.bodyPart.toLowerCase();
      
      let reference;
      if (bodyPart.includes('cervical') || bodyPart.includes('thoracic') || bodyPart.includes('lumbar') || bodyPart.includes('spine')) {
        reference = AMA_QUICK_REFERENCE.spine;
      } else if (bodyPart.includes('shoulder') || bodyPart.includes('elbow') || bodyPart.includes('wrist') || bodyPart.includes('hand')) {
        reference = AMA_QUICK_REFERENCE.upperExtremity;
      } else if (bodyPart.includes('hip') || bodyPart.includes('knee') || bodyPart.includes('ankle') || bodyPart.includes('foot')) {
        reference = AMA_QUICK_REFERENCE.lowerExtremity;
      } else {
        reference = { message: "No specific reference table for this body part" };
      }
      
      res.json(reference);
    } catch (error) {
      console.error("Error fetching AMA reference:", error);
      res.status(500).json({ message: "Failed to fetch AMA reference tables" });
    }
  });

  app.post("/api/impairment-rating/combine", async (req, res) => {
    try {
      const { amaImpairmentRatingService } = await import("./services/ama-impairment-rating");
      const { values } = req.body;
      
      if (!Array.isArray(values)) {
        return res.status(400).json({ message: "Values must be an array of numbers" });
      }
      
      const combined = amaImpairmentRatingService.combineImpairments(values);
      res.json({ combined, values, formula: "A + B(1-A) applied sequentially" });
    } catch (error) {
      console.error("Combined values calculation error:", error);
      res.status(500).json({ message: "Failed to calculate combined values" });
    }
  });

  // Case history endpoints
  app.get("/api/case-history", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const profileId = parseInt(req.query.profileId as string);
      
      const caseHistory = await storage.getCaseHistory(userId, profileId);
      res.json(caseHistory);
    } catch (error) {
      console.error("Error fetching case history:", error);
      res.status(500).json({ message: "Failed to fetch case history" });
    }
  });

  app.post("/api/case-history", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const caseData = { ...req.body, userId };
      
      const caseHistory = await storage.createCaseHistory(caseData);
      res.json(caseHistory);
    } catch (error) {
      console.error("Error creating case history:", error);
      res.status(500).json({ message: "Failed to create case history" });
    }
  });

  // Writing style learning endpoints
  app.get("/api/writing-style", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const profileId = parseInt(req.query.profileId as string) || 1;
      
      const styleHistory = await storage.getWritingStyleHistory(userId);
      res.json(styleHistory);
    } catch (error) {
      console.error("Error fetching writing style:", error);
      res.status(500).json({ message: "Failed to fetch writing style" });
    }
  });

  app.post("/api/writing-style", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const styleData = { ...req.body, userId };
      
      const styleHistory = await storage.createWritingStyleHistory(styleData);
      res.json(styleHistory);
    } catch (error) {
      console.error("Error saving writing style:", error);
      res.status(500).json({ message: "Failed to save writing style" });
    }
  });

  // Session cleanup utility
  app.post("/api/sessions/cleanup", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      // Get all sessions that are stuck in recording/active state for more than 1 hour
      const sessions = await storage.getRecentSessions(1, 100);
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      
      let cleanedCount = 0;
      for (const session of sessions) {
        if ((session.status === 'recording' || session.status === 'active') && 
            new Date(session.updatedAt) < oneHourAgo) {
          await storage.updateSession(session.id, { status: 'completed' });
          cleanedCount++;
        }
      }
      
      res.json({ message: `Cleaned up ${cleanedCount} stale sessions`, cleanedCount });
    } catch (error) {
      res.status(500).json({ message: "Failed to cleanup sessions" });
    }
  });

  // Get sessions by patient ID or recent sessions
  app.get("/api/sessions", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { patientId, limit = 50 } = req.query;
      const userId = (req as any).userId;
      
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      let sessions;
      if (patientId) {
        // Get all user sessions and filter by patient
        const allSessions = await storage.getUserSessions(userId.toString());
        sessions = allSessions.filter(session => 
          session.patientId?.toString() === patientId.toString()
        );
      } else {
        sessions = await storage.getUserSessions(userId.toString());
      }
      
      // Limit results
      sessions = sessions.slice(0, parseInt(limit as string));
      
      // Enrich sessions with patient data and content
      const enrichedSessions = await Promise.all(
        sessions.map(async (session: any) => {
          const patient = session.patientId ? await storage.getPatient(parseInt(session.patientId.toString())) : null;
          const transcription = await storage.getTranscriptionBySession(session.id);
          const soapNote = await storage.getSoapNoteBySession(session.id);
          
          return {
            ...session,
            patient,
            transcription,
            soapNote
          };
        })
      );

      res.json(enrichedSessions);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      res.status(500).json({ message: "Failed to fetch sessions" });
    }
  });

  // Session routes
  app.get("/api/sessions/recent", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      
      // Get user ID from the request
      const userId = (req as any).userId;
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      // Get user sessions with proper error handling for Firebase indexes
      const allSessions = await storage.getUserSessions(userId.toString());
      
      // Enhance with patient data, transcriptions, and SOAP notes
      const enhancedSessions = await Promise.all(
        allSessions.map(async (session) => {
          const patient = session.patientId ? await storage.getPatient(parseInt(session.patientId.toString())) : null;
          const transcription = await storage.getTranscriptionBySession(session.id);
          const soapNote = await storage.getSoapNoteBySession(session.id);
          
          console.log(`Session ${session.id} transcription loaded:`, {
            hasTranscription: !!transcription,
            rawTranscriptLength: transcription?.rawTranscript?.length || 0,
            contentLength: transcription?.content?.length || 0
          });
          
          return { ...session, patient, transcription, soapNote };
        })
      );
      
      res.json(enhancedSessions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch recent sessions" });
    }
  });

  app.post("/api/sessions", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const userId = (req as any).userId;
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const data = insertSessionSchema.parse(req.body);
      const sessionData = { ...data, userId: userId.toString() };
      const session = await storage.createSession(sessionData);
      res.json(session);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid session data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create session" });
      }
    }
  });

  app.patch("/api/sessions/:id", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const id = req.params.id; // Keep as string for Firebase
      const updates = req.body;
      
      console.log(`Updating session ${id} with:`, updates);
      
      const session = await storage.updateSession(id, updates);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      
      console.log(`Session ${id} updated successfully`);
      res.json(session);
    } catch (error) {
      console.error(`Failed to update session ${req.params.id}:`, error);
      res.status(500).json({ message: "Failed to update session" });
    }
  });

  app.get("/api/sessions/:id", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const id = req.params.id; // Keep as string for Firebase
      const session = await storage.getSession(id);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }
      
      const patient = session.patientId ? await storage.getPatient(parseInt(session.patientId.toString())) : null;
      const transcription = await storage.getTranscriptionBySession(id);
      const soapNote = await storage.getSoapNoteBySession(id);
      
      console.log(`Session ${id} transcription content length:`, transcription?.content?.length || 0);
      console.log(`Session ${id} transcription preview:`, transcription?.content?.substring(0, 100) || 'No content');
      
      res.json({ ...session, patient, transcription, soapNote });
    } catch (error) {
      console.error('Error fetching session:', error);
      res.status(500).json({ message: "Failed to fetch session" });
    }
  });

  // Transcription routes
  app.get("/api/transcriptions/:sessionId", authenticateToken, async (req, res) => {
    try {
      const { sessionId } = req.params;
      const transcription = await storage.getTranscriptionBySession(sessionId);
      
      if (!transcription) {
        return res.status(404).json({ message: "No transcription found for this session", content: null });
      }
      
      res.json(transcription);
    } catch (error) {
      console.error("Error fetching transcription:", error);
      res.status(500).json({ message: "Failed to fetch transcription" });
    }
  });

  app.post("/api/transcriptions", authenticateToken, requireSubscription, async (req, res) => {
    try {
      console.log('=== TRANSCRIPTION SAVE REQUEST ===');
      console.log('Session ID:', req.body.sessionId);
      console.log('Raw transcript length:', req.body.rawTranscript?.length || 0);
      console.log('Raw transcript preview:', req.body.rawTranscript?.substring(0, 200) || 'No content');
      console.log('Content length:', req.body.content?.length || 0);
      console.log('Is finalized:', req.body.isFinalized);
      
      const data = insertTranscriptionSchema.parse(req.body);
      console.log('Validation passed, creating transcription...');
      
      const transcription = await storage.createTranscription(data);
      console.log('Transcription created successfully with ID:', transcription.id);
      console.log('Saved raw transcript length:', transcription.rawTranscript?.length || 0);
      
      res.json(transcription);
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error('Transcription validation error:', error.errors);
        res.status(400).json({ message: "Invalid transcription data", errors: error.errors });
      } else {
        console.error('Transcription creation error:', error);
        res.status(500).json({ message: "Failed to create transcription" });
      }
    }
  });

  app.patch("/api/transcriptions/:id", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const id = req.params.id; // Keep as string for Firebase
      const updates = req.body;
      const transcription = await storage.updateTranscription(id, updates);
      if (!transcription) {
        return res.status(404).json({ message: "Transcription not found" });
      }
      res.json(transcription);
    } catch (error) {
      res.status(500).json({ message: "Failed to update transcription" });
    }
  });

  // AI Enhancement route
  app.post("/api/transcriptions/enhance", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { text } = req.body;
      if (!text) {
        return res.status(400).json({ message: "Text is required" });
      }
      
      const enhanced = await transcriptionService.enhanceOrthopedicTranscription(text);
      res.json(enhanced);
    } catch (error) {
      console.error("Enhancement error:", error);
      res.status(500).json({ message: "Failed to enhance transcription" });
    }
  });

  // SOAP Note Regeneration with Changes
  app.post("/api/transcriptions/regenerate-soap", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { sessionId, originalTranscript, currentSOAPNote, changeRequest } = req.body;
      
      if (!originalTranscript || !currentSOAPNote || !changeRequest) {
        return res.status(400).json({ message: "Original transcript, current SOAP note, and change request are required" });
      }

      // Import the context-aware engine for SOAP generation
      const { contextAwareEngine } = await import("./services/context-aware-engine");
      
      // Fetch clinic settings for personalized SOAP note regeneration
      let clinicSettings = null;
      try {
        clinicSettings = await storage.getClinicSettings(req.user.id.toString());
        console.log('Clinic settings fetched for SOAP note regeneration:', clinicSettings ? 'Found' : 'Not found');
      } catch (error) {
        console.warn('Failed to fetch clinic settings for SOAP note regeneration:', error);
      }
      
      // Generate updated SOAP note with specific changes and personalized writing style
      const regeneratedNote = await contextAwareEngine.regenerateSOAPWithChanges(
        originalTranscript,
        currentSOAPNote,
        changeRequest,
        clinicSettings,
        req.user.id.toString()
      );
      
      console.log('SOAP note regenerated with changes for session:', sessionId);
      res.json(regeneratedNote);
    } catch (error) {
      console.error("SOAP regeneration error:", error);
      res.status(500).json({ message: "Failed to regenerate SOAP note with changes" });
    }
  });

  // Billing Evaluation API endpoint
  app.post("/api/transcriptions/billing-evaluation", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { soapNote, sessionId } = req.body;
      
      if (!soapNote) {
        return res.status(400).json({ message: "SOAP note is required" });
      }

      // Import OpenAI for billing evaluation
      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY
      });
      
      // Generate billing evaluation using AI
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a clinical documentation expert. Analyze this SOAP note and identify the primary condition/diagnosis. Then provide an extensive list of specific symptoms, clinical findings, and associated conditions that are commonly present with this exact disorder that the doctor may have missed documenting.

Focus on providing comprehensive clinical details specific to the identified condition, not generic billing advice.

Return JSON format with:
{
  "primaryCondition": "exact condition/diagnosis identified from SOAP note",
  "billingLevel": "Level 3/4/5",
  "completenessScore": 0.85,
  "commonSymptomsYouMayHaveMissed": [
    "Specific symptom 1 commonly seen with [condition] - ask patient about presence/absence",
    "Specific symptom 2 with this disorder - document severity/frequency",
    "Associated finding 3 that often accompanies this condition"
  ],
  "detailedPhysicalExamFindings": [
    "Specific examination maneuver for this condition and expected findings",
    "Measurement or test specific to this disorder (include normal values)",
    "Palpation finding commonly present with this condition",
    "Visual inspection findings typical of this disorder"
  ],
  "associatedConditions": [
    "Condition 1 that frequently co-occurs with primary diagnosis",
    "Comorbidity commonly seen with this disorder",
    "Secondary condition to screen for with this diagnosis"
  ],
  "functionalAssessments": [
    "Specific functional limitation assessment for this condition",
    "Activity restriction commonly present with this disorder",
    "Quality of life impact specific to this condition"
  ],
  "diagnosticConsiderations": [
    "Differential diagnosis to consider and rule out",
    "Additional testing that may be indicated for this condition",
    "Risk factors specific to this disorder to document"
  ],
  "reviewOfSystems": [
    "System-specific symptoms to ask about with this condition",
    "Associated symptoms in other organ systems",
    "Constitutional symptoms that may be present"
  ],
  "clinicalPearls": [
    "Important clinical detail often missed with this condition",
    "Prognostic factor to document for this disorder",
    "Treatment response indicator specific to this condition"
  ]
}`
          },
          {
            role: "user",
            content: `Evaluate this SOAP note for billing completeness:\n\n${soapNote}`
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.2
      });

      const billingAnalysis = JSON.parse(response.choices[0].message.content || '{}');
      
      console.log(`Billing evaluation completed for session: ${sessionId}`);
      res.json({ billingAnalysis });
    } catch (error) {
      console.error("Billing evaluation error:", error);
      res.status(500).json({ message: "Failed to evaluate billing completeness" });
    }
  });

  // AI-powered SOAP note enhancement with billing recommendations
  app.post("/api/soap/enhance-with-recommendation", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { sessionId, currentSOAPNote, recommendation } = req.body;
      
      if (!currentSOAPNote || !recommendation) {
        return res.status(400).json({ message: "Current SOAP note and recommendation are required" });
      }

      // Import OpenAI for SOAP enhancement
      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY
      });

      console.log(`Enhancing SOAP note for session ${sessionId} with recommendation`);
      
      // Use AI to intelligently add the recommendation to the SOAP note
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are an expert medical documentation specialist. Your task is to intelligently enhance a SOAP note by incorporating a billing optimization recommendation in a natural, clinically appropriate way.

CRITICAL RULES:
1. Preserve the existing SOAP note structure and all existing content
2. Add the recommendation's clinical information naturally into the appropriate SOAP section(s)
3. Maintain professional medical documentation style
4. DO NOT add generic phrases like "as recommended" or "for billing purposes"
5. Integrate the information as if the physician naturally documented it during the visit
6. If the recommendation suggests asking about a symptom, document it as either present (with details) or explicitly denied/absent
7. Enhance documentation specificity to support higher billing levels
8. Keep the same formatting style and section headers

Where to add information:
- Symptoms/complaints → Subjective section
- Physical exam findings → Objective section
- Diagnostic considerations → Assessment section
- Treatment plans → Plan section

Return the enhanced SOAP note as plain text, maintaining the exact same structure and formatting as the input.`
          },
          {
            role: "user",
            content: `Current SOAP Note:
${currentSOAPNote}

Billing Optimization Recommendation to incorporate:
${recommendation}

Please enhance the SOAP note by naturally integrating this recommendation's clinical information. The enhancement should appear as if the physician documented this information during the original visit.`
          }
        ],
        temperature: 0.3
      });

      const enhancedSOAPNote = response.choices[0].message.content?.trim() || currentSOAPNote;
      
      // Save the enhanced SOAP note back to the session
      if (sessionId) {
        try {
          await storage.updateTranscription({
            sessionId: sessionId.toString(),
            medicallyEnhanced: enhancedSOAPNote,
            isFinalized: true
          });
          console.log(`Enhanced SOAP note saved to session ${sessionId}`);
        } catch (saveError) {
          console.error('Failed to save enhanced SOAP note:', saveError);
          // Continue anyway as we still want to return the enhanced note
        }
      }
      
      console.log(`SOAP note enhancement completed for session: ${sessionId}`);
      res.json({ enhancedSOAPNote });
    } catch (error) {
      console.error("SOAP enhancement error:", error);
      res.status(500).json({ message: "Failed to enhance SOAP note with recommendation" });
    }
  });

  // Generate structured medical note like Sully AI
  app.post("/api/transcriptions/generate-note", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { transcript, procedureType } = req.body;
      if (!transcript) {
        return res.status(400).json({ message: "Transcript is required" });
      }
      
      const structuredNote = await transcriptionService.generateStructuredMedicalNote(transcript, procedureType);
      res.json(structuredNote);
    } catch (error) {
      console.error("Note generation error:", error);
      res.status(500).json({ message: "Failed to generate structured medical note" });
    }
  });

  // SOAP Notes routes
  app.get("/api/soap-notes/:id", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const id = req.params.id;
      const soapNote = await storage.getSoapNote(id);
      if (!soapNote) {
        return res.status(404).json({ message: "SOAP note not found" });
      }
      res.json(soapNote);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch SOAP note" });
    }
  });

  app.get("/api/soap-notes/session/:sessionId", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const sessionId = req.params.sessionId;
      const soapNote = await storage.getSoapNoteBySession(sessionId);
      if (!soapNote) {
        return res.status(404).json({ message: "SOAP note not found for session" });
      }
      res.json(soapNote);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch SOAP note" });
    }
  });

  app.get("/api/soap-notes/patient/:patientId", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const patientId = req.params.patientId;
      const soapNotes = await storage.getSoapNotesByPatient(patientId);
      res.json(soapNotes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch SOAP notes for patient" });
    }
  });

  app.post("/api/soap-notes", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.body.userId && req.user?.id) {
        req.body.userId = req.user.id.toString();
      }
      console.log('Creating SOAP note with data:', JSON.stringify(req.body, null, 2));
      
      // Validate the data against the schema
      const data = insertSoapNoteSchema.parse(req.body);
      console.log('SOAP note data validated successfully');
      
      // Create the SOAP note
      const soapNote = await storage.createSoapNote(data);
      console.log('SOAP note created successfully with ID:', soapNote.id);
      
      res.json(soapNote);
    } catch (error) {
      console.error('SOAP note creation error:', error);
      if (error instanceof z.ZodError) {
        console.error('Validation errors:', error.errors);
        res.status(400).json({ 
          message: "Invalid SOAP note data", 
          errors: error.errors,
          receivedData: req.body
        });
      } else {
        console.error('Storage error:', error);
        res.status(500).json({ 
          message: "Failed to create SOAP note",
          error: error instanceof Error ? error.message : "Unknown error"
        });
      }
    }
  });

  app.patch("/api/soap-notes/:id", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const id = req.params.id;
      const updates = req.body;
      const soapNote = await storage.updateSoapNote(id, updates);
      if (!soapNote) {
        return res.status(404).json({ message: "SOAP note not found" });
      }

      // Auto-generate treatment recommendation for Workers' Comp cases when finalized
      // IMPORTANT: Check if this update is setting isFinalized to true
      const wasNotFinalized = soapNote && !soapNote.isFinalized;
      const isNowFinalized = updates.isFinalized === true;
      
      if (wasNotFinalized && isNowFinalized) {
        // Finalization is happening - generate treatment recommendation
        const patient = await storage.getPatient(soapNote.patientId);
        
        if (patient && patient.caseType === "workers_comp") {
          // Check if recommendation already exists
          const existingRecommendation = await storage.getTreatmentRecommendationBySoapNote(id);
          
          if (!existingRecommendation) {
            // Generate in background (don't block response)
            setImmediate(async () => {
              try {
                console.log(`[Workers' Comp] Auto-generating treatment recommendation for SOAP note ${id}`);
                
                // Re-fetch to ensure we have the finalized state
                const finalizedSoapNote = await storage.getSoapNote(id);
                if (!finalizedSoapNote || !finalizedSoapNote.isFinalized) {
                  console.error(`[Workers' Comp] SOAP note ${id} not found or not finalized after update`);
                  return;
                }
                
                const previousNotes = await storage.getSoapNotesByPatient(finalizedSoapNote.patientId);
                const filteredPreviousNotes = previousNotes.filter((note) => note.id !== id);
                const medicalRecords = await storage.getPatientUploadedMedicalRecords(finalizedSoapNote.patientId);
                
                const { generateTreatmentRecommendation } = await import("./treatment-recommendations");
                const recommendationData = await generateTreatmentRecommendation({
                  currentNote: finalizedSoapNote,
                  previousNotes: filteredPreviousNotes,
                  medicalRecords,
                  patient,
                });
                
                const recommendation = await storage.createTreatmentRecommendation(recommendationData);
                console.log(`[Workers' Comp] Treatment recommendation generated successfully: ${recommendation.id}`);
              } catch (error) {
                console.error("[Workers' Comp] Failed to auto-generate treatment recommendation:", error);
                // Log detailed error for debugging
                if (error instanceof Error) {
                  console.error("[Workers' Comp] Error details:", {
                    message: error.message,
                    stack: error.stack,
                    soapNoteId: id,
                  });
                }
              }
            });
          }
        }
      }

      res.json(soapNote);
    } catch (error) {
      res.status(500).json({ message: "Failed to update SOAP note" });
    }
  });

  // Treatment Recommendations (Workers' Comp)
  app.post("/api/treatment-recommendations/generate", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { soapNoteId } = req.body;
      const userId = req.user?.id;

      if (!soapNoteId) {
        return res.status(400).json({ message: "SOAP note ID is required" });
      }

      // Get the SOAP note
      const soapNote = await storage.getSoapNote(soapNoteId);
      if (!soapNote) {
        return res.status(404).json({ message: "SOAP note not found" });
      }

      // Get patient information
      const patient = await storage.getPatient(soapNote.patientId);
      if (!patient) {
        return res.status(404).json({ message: "Patient not found" });
      }

      // Only generate for Workers' Comp cases
      if (patient.caseType !== "workers_comp") {
        return res.status(400).json({ message: "Treatment recommendations are only available for Workers' Comp cases" });
      }

      // Check if recommendation already exists for this SOAP note
      const existingRecommendation = await storage.getTreatmentRecommendationBySoapNote(soapNoteId);
      if (existingRecommendation) {
        return res.json(existingRecommendation);
      }

      // Get all previous SOAP notes for this patient
      const previousNotes = await storage.getSoapNotesByPatient(soapNote.patientId);
      const filteredPreviousNotes = previousNotes.filter((note) => note.id !== soapNoteId);

      // Get medical records for this patient
      const medicalRecords = await storage.getPatientUploadedMedicalRecords(soapNote.patientId);

      // Generate treatment recommendation using AI
      const { generateTreatmentRecommendation } = await import("./treatment-recommendations");
      const recommendationData = await generateTreatmentRecommendation({
        currentNote: soapNote,
        previousNotes: filteredPreviousNotes,
        medicalRecords,
        patient,
      });

      // Save the recommendation
      const recommendation = await storage.createTreatmentRecommendation(recommendationData);

      // Log PHI access
      await auditLogger.logPhiAccess({
        userId: userId!.toString(),
        action: "CREATE",
        resourceType: "treatment_recommendation",
        resourceId: recommendation.id,
        details: { patientId: patient.id, soapNoteId },
      });

      res.json(recommendation);
    } catch (error) {
      console.error("Treatment recommendation generation error:", error);
      res.status(500).json({ 
        message: "Failed to generate treatment recommendation",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.get("/api/treatment-recommendations/soap-note/:soapNoteId", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const soapNoteId = req.params.soapNoteId;
      const recommendation = await storage.getTreatmentRecommendationBySoapNote(soapNoteId);
      if (!recommendation) {
        return res.status(404).json({ message: "Treatment recommendation not found" });
      }
      res.json(recommendation);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch treatment recommendation" });
    }
  });

  app.get("/api/treatment-recommendations/patient/:patientId", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const patientId = req.params.patientId;
      const recommendations = await storage.getTreatmentRecommendationsByPatient(patientId);
      res.json(recommendations);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch treatment recommendations" });
    }
  });

  app.patch("/api/treatment-recommendations/:id/review", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const id = req.params.id;
      const userId = req.user?.id;
      const recommendation = await storage.updateTreatmentRecommendation(id, {
        reviewedByPhysician: true,
      });
      if (!recommendation) {
        return res.status(404).json({ message: "Treatment recommendation not found" });
      }

      await auditLogger.logPhiAccess({
        userId: userId!.toString(),
        action: "UPDATE",
        resourceType: "treatment_recommendation",
        resourceId: id,
        details: { action: "physician_review" },
      });

      res.json(recommendation);
    } catch (error) {
      res.status(500).json({ message: "Failed to mark recommendation as reviewed" });
    }
  });

  // Patient History Intake Webhook (ElevenLabs/n8n integration)
  // This endpoint receives patient history data from external voice agents
  // Security: Uses API key + timestamp validation to prevent replay attacks
  const patientIntakeWebhookSchema = z.object({
    userId: z.string().min(1, "userId is required"),
    patientPhone: z.string().min(1, "patientPhone is required"),
    patientName: z.string().optional(),
    docBody: z.string().min(1, "docBody is required"),
    timestamp: z.number().optional(), // Unix timestamp for replay protection
  });

  app.post("/api/patient-history-intake/webhook", async (req, res) => {
    try {
      const apiKey = req.headers["x-api-key"];
      const expectedApiKey = process.env.PATIENT_INTAKE_WEBHOOK_API_KEY;
      
      // Validate API key
      if (!expectedApiKey || apiKey !== expectedApiKey) {
        console.warn("[Webhook] Invalid API key attempt from:", req.ip);
        return res.status(401).json({ message: "Invalid or missing API key" });
      }
      
      // Validate payload with Zod
      const parseResult = patientIntakeWebhookSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: "Invalid request body",
          errors: parseResult.error.errors.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      const { userId, patientPhone, patientName, docBody, timestamp } = parseResult.data;
      
      // Optional: Validate timestamp for replay protection (within 5 minutes)
      if (timestamp) {
        const now = Math.floor(Date.now() / 1000);
        const fiveMinutes = 5 * 60;
        if (Math.abs(now - timestamp) > fiveMinutes) {
          return res.status(400).json({ message: "Request timestamp expired" });
        }
      }
      
      // Verify the userId exists in the system
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(400).json({ message: "Invalid userId - user not found" });
      }
      
      // Parse the docBody to extract structured fields
      const parsedData = parseDocBody(docBody);
      
      // Create the intake record (patient linking done manually by staff)
      const intake = await storage.createPatientHistoryIntake({
        userId,
        patientId: null, // Manual linking required for accuracy
        patientPhone,
        patientName: parsedData.patientName || patientName || null,
        rawDocBody: docBody,
        chiefComplaint: parsedData.chiefComplaint || null,
        historyOfInjury: parsedData.historyOfInjury || null,
        subsequentTreatment: parsedData.subsequentTreatment || null,
        currentSubjectiveComplaint: parsedData.currentSubjectiveComplaint || null,
        pastMedicalHistory: parsedData.pastMedicalHistory || null,
        pastSurgicalHistory: parsedData.pastSurgicalHistory || null,
        medications: parsedData.medications || null,
        allergies: parsedData.allergies || null,
        socialHistory: parsedData.socialHistory || null,
        activitiesOfDailyLiving: parsedData.activitiesOfDailyLiving || null,
        jobDescription: parsedData.jobDescription || null,
        dateOfInjury: parsedData.dateOfInjury || null,
        employer: parsedData.employer || null,
        occupation: parsedData.occupation || null,
        claimNumber: parsedData.claimNumber || null,
        insuranceCarrier: parsedData.insuranceCarrier || null,
        status: "pending",
      });
      
      await auditLogger.logPhiAccess({
        userId,
        action: "CREATE",
        resourceType: "patient_history_intake",
        resourceId: intake.id,
        ipAddress: req.ip,
        details: { 
          source: "external_voice_agent",
          patientPhone: patientPhone.slice(-4).padStart(patientPhone.length, '*'),
        },
      });
      
      res.status(201).json({ 
        success: true,
        intakeId: intake.id,
        message: "Patient history intake received successfully"
      });
    } catch (error) {
      console.error("Patient history intake webhook error:", error);
      res.status(500).json({ 
        message: "Failed to process patient history intake",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Validation schema for updating patient history intake
  const updatePatientIntakeSchema = z.object({
    patientId: z.string().nullable().optional(),
    status: z.enum(["pending", "reviewed", "used"]).optional(),
  });

  // Get patient history intakes for current user
  app.get("/api/patient-history-intakes", authenticateToken, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const intakes = await storage.getPatientHistoryIntakesByUser(userId);
      
      await auditLogger.logPhiAccess({
        userId,
        action: "READ",
        resourceType: "patient_history_intake",
        resourceId: "list",
        details: { count: intakes.length },
      });
      
      res.json(intakes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch patient history intakes" });
    }
  });

  // Get pending patient history intakes
  app.get("/api/patient-history-intakes/pending", authenticateToken, async (req, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const intakes = await storage.getPendingPatientHistoryIntakes(userId);
      
      await auditLogger.logPhiAccess({
        userId,
        action: "READ",
        resourceType: "patient_history_intake",
        resourceId: "pending_list",
        details: { count: intakes.length },
      });
      
      res.json(intakes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch pending patient history intakes" });
    }
  });

  // Get patient history intakes for a specific patient
  app.get("/api/patient-history-intakes/patient/:patientId", authenticateToken, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      // Verify patient belongs to user
      const patient = await storage.getPatient(patientId);
      if (!patient || patient.userId !== userId) {
        return res.status(404).json({ message: "Patient not found" });
      }
      
      const intakes = await storage.getPatientHistoryIntakesByPatient(patientId);
      
      await auditLogger.logPhiAccess({
        userId,
        action: "READ",
        resourceType: "patient_history_intake",
        resourceId: patientId,
        details: { count: intakes.length, patientId },
      });
      
      res.json(intakes);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch patient history intakes" });
    }
  });

  // Update patient history intake (link to patient, mark as reviewed)
  app.patch("/api/patient-history-intakes/:id", authenticateToken, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      // Validate request body
      const parseResult = updatePatientIntakeSchema.safeParse(req.body);
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: "Invalid request body",
          errors: parseResult.error.errors.map(e => ({ field: e.path.join('.'), message: e.message }))
        });
      }
      
      const { patientId, status } = parseResult.data;
      
      const intake = await storage.getPatientHistoryIntake(id);
      if (!intake || intake.userId !== userId) {
        return res.status(404).json({ message: "Patient history intake not found" });
      }
      
      const updates: Record<string, any> = {};
      if (patientId !== undefined) {
        // Verify patient belongs to user if linking
        if (patientId !== null) {
          const patient = await storage.getPatient(patientId);
          if (!patient || patient.userId !== userId) {
            return res.status(400).json({ message: "Invalid patientId" });
          }
        }
        updates.patientId = patientId;
      }
      if (status !== undefined) {
        updates.status = status;
        if (status === "reviewed") {
          updates.reviewedAt = new Date();
        }
      }
      
      const updated = await storage.updatePatientHistoryIntake(id, updates);
      
      await auditLogger.logPhiAccess({
        userId,
        action: "UPDATE",
        resourceType: "patient_history_intake",
        resourceId: id,
        details: { updates: Object.keys(updates) },
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: "Failed to update patient history intake" });
    }
  });

  // Delete patient history intake
  app.delete("/api/patient-history-intakes/:id", authenticateToken, async (req, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const intake = await storage.getPatientHistoryIntake(id);
      if (!intake || intake.userId !== userId) {
        return res.status(404).json({ message: "Patient history intake not found" });
      }
      
      await storage.deletePatientHistoryIntake(id);
      
      await auditLogger.logPhiAccess({
        userId,
        action: "DELETE",
        resourceType: "patient_history_intake",
        resourceId: id,
        details: { phi_disposed: true },
      });
      
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete patient history intake" });
    }
  });

  app.post("/api/patient-history-intakes/:id/generate-consultation", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const intake = await storage.getPatientHistoryIntake(id);
      if (!intake) {
        return res.status(404).json({ message: "Patient history intake not found" });
      }
      
      if (intake.userId !== userId && intake.userId !== 'system') {
        return res.status(403).json({ message: "Access denied" });
      }
      
      if (!intake.patientId) {
        return res.status(400).json({ message: "Intake must be linked to a patient before generating a consultation note" });
      }
      
      const patient = await storage.getPatient(intake.patientId);
      if (!patient) {
        return res.status(400).json({ message: "Linked patient not found" });
      }
      
      if (patient.userId !== userId) {
        return res.status(403).json({ message: "Access denied to this patient" });
      }

      const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
      
      const subjectiveParts: string[] = [];
      if (intake.chiefComplaint) subjectiveParts.push(`Chief Complaint: ${intake.chiefComplaint}`);
      if (intake.historyOfInjury) subjectiveParts.push(`History of Injury: ${intake.historyOfInjury}`);
      if (intake.currentSubjectiveComplaint) subjectiveParts.push(`Current Complaints: ${intake.currentSubjectiveComplaint}`);
      if (intake.activitiesOfDailyLiving) subjectiveParts.push(`Activities of Daily Living: ${intake.activitiesOfDailyLiving}`);
      if (intake.subsequentTreatment) subjectiveParts.push(`Subsequent Treatment: ${intake.subsequentTreatment}`);
      
      const subjective = subjectiveParts.join('\n\n');
      
      const hpiParts: string[] = [];
      if (intake.historyOfInjury) hpiParts.push(intake.historyOfInjury);
      if (intake.dateOfInjury) hpiParts.push(`Date of Injury: ${intake.dateOfInjury}`);
      if (intake.employer) hpiParts.push(`Employer: ${intake.employer}`);
      if (intake.occupation) hpiParts.push(`Occupation: ${intake.occupation}`);
      if (intake.jobDescription) hpiParts.push(`Job Description: ${intake.jobDescription}`);
      
      const hpi = hpiParts.join('\n');
      
      const pmhParts: string[] = [];
      if (intake.pastMedicalHistory) pmhParts.push(`Past Medical History: ${intake.pastMedicalHistory}`);
      if (intake.pastSurgicalHistory) pmhParts.push(`Past Surgical History: ${intake.pastSurgicalHistory}`);
      if (intake.medications) pmhParts.push(`Current Medications: ${intake.medications}`);
      if (intake.allergies) pmhParts.push(`Allergies: ${intake.allergies}`);
      
      const pastMedicalHistory = pmhParts.join('\n');

      const bodyParts = (patient as any).bodyPartsOnClaim || intake.chiefComplaint || '';

      const soapNote = await storage.createSoapNote({
        sessionId,
        patientId: intake.patientId,
        userId: userId.toString(),
        status: 'draft',
        title: `Initial Consultation - ${patient.name || patient.firstName + ' ' + patient.lastName}`,
        version: 1,
        subjective,
        objective: null,
        assessment: bodyParts ? `Initial evaluation for ${bodyParts}` : 'Initial consultation evaluation',
        plan: null,
        chiefComplaint: intake.chiefComplaint || null,
        historyOfPresentIllness: hpi || null,
        pastMedicalHistory: pastMedicalHistory || null,
        primaryDiagnosis: null,
        originalTranscript: intake.rawDocBody || null,
        confidence: 0.8,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      
      await storage.updatePatientHistoryIntake(id, { 
        status: 'used', 
        usedInSessionId: sessionId 
      });
      
      await auditLogger.logPhiAccess({
        userId,
        action: "CREATE",
        resourceType: "soap_note",
        resourceId: soapNote.id,
        details: { 
          source: "patient_history_intake",
          intakeId: id,
          patientId: intake.patientId 
        },
      });
      
      res.status(201).json({
        success: true,
        soapNote,
        message: "Initial consultation note created from intake data"
      });
    } catch (error) {
      console.error("Generate consultation from intake error:", error);
      res.status(500).json({ message: "Failed to generate consultation note from intake" });
    }
  });

  app.get("/api/patients/:patientId/latest-intake", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      
      const intakes = await storage.getPatientHistoryIntakesByPatient(patientId);
      
      const availableIntakes = intakes
        .filter((i: any) => i.status !== 'used')
        .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      if (availableIntakes.length === 0) {
        return res.json({ hasIntake: false });
      }
      
      const latest = availableIntakes[0];
      res.json({ 
        hasIntake: true, 
        intake: latest 
      });
    } catch (error) {
      console.error("Get latest intake error:", error);
      res.status(500).json({ message: "Failed to fetch latest intake" });
    }
  });

  // Structured transcription route
  app.post("/api/transcriptions/structured", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { rawTranscript, procedureType } = req.body;
      if (!rawTranscript) {
        return res.status(400).json({ message: "Raw transcript is required" });
      }
      
      const structuredNote = await transcriptionService.generateStructuredMedicalNote(rawTranscript, procedureType);
      res.json(structuredNote);
    } catch (error) {
      console.error("Structured transcription error:", error);
      res.status(500).json({ message: "Failed to generate structured transcription" });
    }
  });

  // Audio transcription route
  app.post("/api/transcriptions/audio", authenticateToken, requireSubscription, async (req, res) => {
    try {
      if (!req.body || !Buffer.isBuffer(req.body)) {
        return res.status(400).json({ message: "Audio data is required" });
      }
      
      const transcribedText = await transcriptionService.transcribeAudio(req.body);
      const enhanced = await transcriptionService.enhanceOrthopedicTranscription(transcribedText);
      
      res.json({
        transcribedText,
        ...enhanced
      });
    } catch (error) {
      console.error("Audio transcription error:", error);
      res.status(500).json({ message: "Failed to transcribe audio" });
    }
  });

  // Clinical Intelligence routes
  app.post("/api/clinical/insights", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { transcript, patientHistory, currentMedications } = req.body;
      if (!transcript) {
        return res.status(400).json({ message: "Transcript is required" });
      }
      
      const { clinicalIntelligenceService } = await import("./services/clinical-intelligence");
      const insights = await clinicalIntelligenceService.generateClinicalInsights(
        transcript, 
        patientHistory, 
        currentMedications
      );
      
      res.json({ insights });
    } catch (error) {
      console.error("Clinical insights error:", error);
      res.status(500).json({ message: "Failed to generate clinical insights" });
    }
  });

  app.post("/api/clinical/risk-assessment", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { transcript, patientAge, comorbidities, socialHistory } = req.body;
      if (!transcript) {
        return res.status(400).json({ message: "Transcript is required" });
      }
      
      const { clinicalIntelligenceService } = await import("./services/clinical-intelligence");
      const riskProfile = await clinicalIntelligenceService.assessPatientRisk(
        transcript,
        patientAge || 0,
        comorbidities || [],
        socialHistory || ""
      );
      
      res.json(riskProfile);
    } catch (error) {
      console.error("Risk assessment error:", error);
      res.status(500).json({ message: "Failed to assess patient risk" });
    }
  });

  app.post("/api/clinical/communication-analysis", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { doctorSegments, patientSegments } = req.body;
      if (!doctorSegments || !patientSegments) {
        return res.status(400).json({ message: "Doctor and patient segments are required" });
      }
      
      const { clinicalIntelligenceService } = await import("./services/clinical-intelligence");
      const analysis = await clinicalIntelligenceService.analyzeCommunication(
        doctorSegments,
        patientSegments
      );
      
      res.json(analysis);
    } catch (error) {
      console.error("Communication analysis error:", error);
      res.status(500).json({ message: "Failed to analyze communication" });
    }
  });

  app.post("/api/clinical/billing-optimization", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { transcript, procedureType, visitDuration } = req.body;
      if (!transcript) {
        return res.status(400).json({ message: "Transcript is required" });
      }
      
      const { clinicalIntelligenceService } = await import("./services/clinical-intelligence");
      const optimization = await clinicalIntelligenceService.optimizeBilling(
        transcript,
        procedureType || "General Consultation",
        visitDuration || 15
      );
      
      res.json(optimization);
    } catch (error) {
      console.error("Billing optimization error:", error);
      res.status(500).json({ message: "Failed to optimize billing" });
    }
  });

  // Live speaker analysis route
  app.post("/api/transcriptions/live-analysis", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { text, isLiveTranscription } = req.body;
      if (!text) {
        return res.status(400).json({ message: "Text is required" });
      }
      
      const { liveSpeakerAnalysisService } = await import("./services/live-speaker-analysis");
      const analysis = await liveSpeakerAnalysisService.analyzeIncomingText(text, isLiveTranscription);
      
      res.json(analysis);
    } catch (error) {
      console.error("Live speaker analysis error:", error);
      res.status(500).json({ message: "Failed to analyze speakers" });
    }
  });

  // Quick speaker detection route
  app.post("/api/transcriptions/quick-speaker", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { text } = req.body;
      if (!text) {
        return res.status(400).json({ message: "Text is required" });
      }
      
      const { liveSpeakerAnalysisService } = await import("./services/live-speaker-analysis");
      const speaker = liveSpeakerAnalysisService.quickSpeakerDetection(text);
      
      res.json({ speaker, timestamp: new Date().toLocaleTimeString() });
    } catch (error) {
      console.error("Quick speaker detection error:", error);
      res.status(500).json({ message: "Failed to detect speaker" });
    }
  });

  // Speaker diarization route
  app.post("/api/transcriptions/diarization", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { audioData, audioUrl, audioFilePath, audioFormat } = req.body;
      
      if (!audioData && !audioUrl && !audioFilePath) {
        return res.status(400).json({ message: "Audio data, URL, or file path is required" });
      }
      
      const fs = require('fs');
      const path = require('path');
      const { spawn } = require('child_process');
      
      let tempFilePath = '';
      
      // Handle base64 audio data
      if (audioData) {
        const buffer = Buffer.from(audioData, 'base64');
        const tempDir = path.join(__dirname, 'temp');
        
        // Ensure temp directory exists
        if (!fs.existsSync(tempDir)) {
          fs.mkdirSync(tempDir, { recursive: true });
        }
        
        tempFilePath = path.join(tempDir, `audio_${Date.now()}.${audioFormat || 'wav'}`);
        fs.writeFileSync(tempFilePath, buffer);
      }
      
      // Call Python script for speaker diarization
      const pythonScript = path.join(__dirname, 'services', 'speaker_diarization.py');
      const inputPath = tempFilePath || audioFilePath || audioUrl;
      
      const pythonProcess = spawn('python3', [pythonScript, inputPath], {
        env: { ...process.env, ASSEMBLYAI_API_KEY: process.env.ASSEMBLYAI_API_KEY }
      });
      
      let output = '';
      let errorOutput = '';
      
      pythonProcess.stdout.on('data', (data: any) => {
        output += data.toString();
      });
      
      pythonProcess.stderr.on('data', (data: any) => {
        errorOutput += data.toString();
      });
      
      pythonProcess.on('close', (code: any) => {
        // Clean up temp file
        if (tempFilePath && fs.existsSync(tempFilePath)) {
          fs.unlinkSync(tempFilePath);
        }
        
        if (code !== 0) {
          console.error("Python script error:", errorOutput);
          return res.status(500).json({ 
            message: "Failed to process audio with speaker diarization",
            error: errorOutput
          });
        }
        
        try {
          const result = JSON.parse(output);
          res.json(result);
        } catch (parseError) {
          console.error("Failed to parse Python output:", parseError);
          res.status(500).json({ message: "Failed to parse diarization results" });
        }
      });
      
    } catch (error) {
      console.error("Diarization error:", error);
      res.status(500).json({ message: "Failed to process speaker diarization" });
    }
  });

  // Stats route - Today's summary for authenticated user
  app.get("/api/stats/today", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id.toString();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Get user's recent sessions
      const allSessions = await storage.getRecentSessions(userId, 100);
      const todaySessions = allSessions.filter(session => 
        new Date(session.createdAt) >= today
      );
      
      // Count completed sessions (SOAP notes created)
      const completedSessions = todaySessions.filter(session => 
        session.status === 'completed'
      );
      
      // Calculate total duration in seconds
      const totalDuration = completedSessions.reduce((sum, session) => 
        sum + (session.duration || 0), 0
      );
      
      // Calculate average confidence
      const avgConfidence = completedSessions.length > 0 
        ? completedSessions.reduce((sum, session) => sum + (session.confidence || 90), 0) / completedSessions.length
        : 90;
      
      // Calculate time saved based on real session data:
      // - totalDuration is in seconds
      // - Convert to hours: totalDuration / 3600
      // - Industry standard: manual documentation takes 2-3x longer than the visit
      // - Using 2.5x multiplier: if a 10-min recording would take 25 minutes to type manually,
      //   then time saved = 25 - 10 = 15 minutes (1.5x the recording time)
      // - For sessions with no duration data, estimate 30 minutes per note
      const durationHours = totalDuration / 3600; // Convert seconds to hours
      const timeSavedFromDuration = durationHours * 1.5; // 1.5x recording time is time saved
      const notesWithoutDuration = completedSessions.filter(s => !s.duration || s.duration === 0).length;
      const estimatedTimeForMissingData = notesWithoutDuration * 0.5; // 30 minutes per note without duration
      const totalTimeSaved = timeSavedFromDuration + estimatedTimeForMissingData;
      
      const stats = {
        todayNotes: completedSessions.length,
        timeSaved: Math.round(totalTimeSaved * 10) / 10, // Round to 1 decimal place
        accuracy: Math.round(avgConfidence)
      };
      
      res.json(stats);
    } catch (error) {
      console.error("Failed to fetch today's stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // Advanced Sully AI-style features
  
  // Live Decision Support - Real-time clinical assistance
  app.post("/api/clinical/live-support", authenticateToken, requireSubscription, async (req, res) => {
    try {
      const { transcript, patientAge, chiefComplaint, vitalSigns } = req.body;
      if (!transcript) {
        return res.status(400).json({ message: "Transcript is required" });
      }
      
      const { liveDecisionSupportService } = await import("./services/live-decision-support");
      const support = await liveDecisionSupportService.provideLiveSupport(
        transcript,
        patientAge,
        chiefComplaint,
        vitalSigns
      );
      
      res.json(support);
    } catch (error) {
      console.error("Live decision support error:", error);
      res.status(500).json({ message: "Failed to provide live decision support" });
    }
  });

  // Pre-visit Screening - Patient intake analysis
  app.post("/api/pre-visit/analyze", async (req, res) => {
    try {
      const intakeData = req.body;
      if (!intakeData.symptoms) {
        return res.status(400).json({ message: "Patient symptoms are required" });
      }
      
      const { preVisitScreeningService } = await import("./services/pre-visit-screening");
      const assessment = await preVisitScreeningService.analyzePatientIntake(intakeData);
      
      res.json(assessment);
    } catch (error) {
      console.error("Pre-visit screening error:", error);
      res.status(500).json({ message: "Failed to analyze pre-visit data" });
    }
  });

  app.post("/api/pre-visit/symptom-analysis", async (req, res) => {
    try {
      const { symptoms, patientAge } = req.body;
      if (!symptoms) {
        return res.status(400).json({ message: "Symptoms are required" });
      }
      
      const { preVisitScreeningService } = await import("./services/pre-visit-screening");
      const analysis = await preVisitScreeningService.analyzeSymptoms(symptoms, patientAge);
      
      res.json(analysis);
    } catch (error) {
      console.error("Symptom analysis error:", error);
      res.status(500).json({ message: "Failed to analyze symptoms" });
    }
  });

  // EHR Integration - Advanced data export
  app.post("/api/ehr/export", async (req, res) => {
    try {
      const { patientId, sessionId, format = 'HL7_FHIR' } = req.body;
      if (!patientId || !sessionId) {
        return res.status(400).json({ message: "Patient ID and Session ID are required" });
      }
      
      // Get patient, session, and medical note data
      const patient = await storage.getPatient(patientId);
      const session = await storage.getSession(sessionId);
      const transcription = await storage.getTranscriptionBySession(sessionId);
      
      if (!patient || !session || !transcription) {
        return res.status(404).json({ message: "Required data not found" });
      }
      
      // Parse medical note if structured
      let medicalNote;
      try {
        medicalNote = JSON.parse(transcription.medicallyEnhanced || '{}');
      } catch {
        medicalNote = { structuredNote: transcription.content };
      }
      
      const { ehrIntegrationService } = await import("./services/ehr-integration");
      const ehrData = await ehrIntegrationService.exportToEHR(
        patient, 
        session, 
        medicalNote, 
        { format }
      );
      
      res.json(ehrData);
    } catch (error) {
      console.error("EHR export error:", error);
      res.status(500).json({ message: "Failed to export to EHR format" });
    }
  });

  // Advanced Voice Commands - Voice-to-action capabilities
  app.post("/api/voice/process-command", async (req, res) => {
    try {
      const { spokenText, context } = req.body;
      if (!spokenText) {
        return res.status(400).json({ message: "Spoken text is required" });
      }
      
      const { advancedVoiceCommandsService } = await import("./services/advanced-voice-commands");
      const result = await advancedVoiceCommandsService.processVoiceCommand(spokenText, context || {});
      
      res.json(result);
    } catch (error) {
      console.error("Voice command processing error:", error);
      res.status(500).json({ message: "Failed to process voice command" });
    }
  });

  app.get("/api/voice/commands", async (req, res) => {
    try {
      const { category } = req.query;
      const { advancedVoiceCommandsService } = await import("./services/advanced-voice-commands");
      
      if (category) {
        const commands = advancedVoiceCommandsService.getAvailableCommands(category as string);
        res.json(commands);
      } else {
        const commandsByCategory = advancedVoiceCommandsService.getCommandsByCategory();
        res.json(commandsByCategory);
      }
    } catch (error) {
      console.error("Voice commands error:", error);
      res.status(500).json({ message: "Failed to get voice commands" });
    }
  });

  app.get("/api/voice/help", async (req, res) => {
    try {
      const { advancedVoiceCommandsService } = await import("./services/advanced-voice-commands");
      const helpText = advancedVoiceCommandsService.getHelpText();
      
      res.json({ helpText });
    } catch (error) {
      console.error("Voice help error:", error);
      res.status(500).json({ message: "Failed to get voice help" });
    }
  });

  // AI Quality Assurance - Next-level documentation quality
  app.post("/api/quality/assess-note", async (req, res) => {
    try {
      const { transcript, structuredNote, patientInfo, procedure } = req.body;
      if (!transcript || !structuredNote) {
        return res.status(400).json({ message: "Transcript and structured note are required" });
      }
      
      const { aiQualityAssuranceService } = await import("./services/ai-quality-assurance");
      const assessment = await aiQualityAssuranceService.assessNoteQuality(
        transcript,
        structuredNote,
        patientInfo,
        procedure
      );
      
      res.json(assessment);
    } catch (error) {
      console.error("Quality assessment error:", error);
      res.status(500).json({ message: "Failed to assess note quality" });
    }
  });

  app.post("/api/quality/validate-accuracy", async (req, res) => {
    try {
      const { transcript, diagnoses, procedures } = req.body;
      if (!transcript) {
        return res.status(400).json({ message: "Transcript is required" });
      }
      
      const { aiQualityAssuranceService } = await import("./services/ai-quality-assurance");
      const validation = await aiQualityAssuranceService.validateMedicalAccuracy(
        transcript,
        diagnoses || [],
        procedures || []
      );
      
      res.json(validation);
    } catch (error) {
      console.error("Medical accuracy validation error:", error);
      res.status(500).json({ message: "Failed to validate medical accuracy" });
    }
  });

  // Advanced Analytics - Performance insights and predictive analytics
  app.get("/api/analytics/provider-performance", async (req, res) => {
    try {
      const { providerId, startDate, endDate } = req.query;
      const timeRange = {
        start: startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        end: endDate ? new Date(endDate as string) : new Date()
      };
      
      const { advancedAnalyticsService } = await import("./services/advanced-analytics");
      const metrics = await advancedAnalyticsService.generateProviderPerformanceReport(
        parseInt(providerId as string) || 1,
        timeRange
      );
      
      res.json(metrics);
    } catch (error) {
      console.error("Provider performance error:", error);
      res.status(500).json({ message: "Failed to generate performance metrics" });
    }
  });

  app.get("/api/analytics/clinical-insights", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const timeRange = {
        start: startDate ? new Date(startDate as string) : new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
        end: endDate ? new Date(endDate as string) : new Date()
      };
      
      const { advancedAnalyticsService } = await import("./services/advanced-analytics");
      const insights = await advancedAnalyticsService.generateClinicalInsightsReport(timeRange);
      
      res.json(insights);
    } catch (error) {
      console.error("Clinical insights error:", error);
      res.status(500).json({ message: "Failed to generate clinical insights" });
    }
  });

  app.post("/api/analytics/predictive", async (req, res) => {
    try {
      const { patientData, historicalOutcomes } = req.body;
      
      const { advancedAnalyticsService } = await import("./services/advanced-analytics");
      const predictions = await advancedAnalyticsService.generatePredictiveAnalytics(
        patientData || [],
        historicalOutcomes || []
      );
      
      res.json(predictions);
    } catch (error) {
      console.error("Predictive analytics error:", error);
      res.status(500).json({ message: "Failed to generate predictive analytics" });
    }
  });

  app.get("/api/analytics/compliance-report", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const timeRange = {
        start: startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        end: endDate ? new Date(endDate as string) : new Date()
      };
      
      const practiceData = { /* would fetch from database */ };
      
      const { advancedAnalyticsService } = await import("./services/advanced-analytics");
      const complianceReport = await advancedAnalyticsService.generateComplianceReport(
        practiceData,
        timeRange
      );
      
      res.json(complianceReport);
    } catch (error) {
      console.error("Compliance report error:", error);
      res.status(500).json({ message: "Failed to generate compliance report" });
    }
  });

  // AI Medical Coding - Advanced billing optimization
  app.post("/api/coding/generate-codes", async (req, res) => {
    try {
      const { transcript, procedure, diagnoses, patientAge } = req.body;
      if (!transcript || !procedure) {
        return res.status(400).json({ message: "Transcript and procedure are required" });
      }
      
      const { aiMedicalCodingService } = await import("./services/ai-medical-coding");
      const codes = await aiMedicalCodingService.generateMedicalCodes(
        transcript,
        procedure,
        diagnoses || [],
        patientAge || 45
      );
      
      res.json(codes);
    } catch (error) {
      console.error("Medical coding error:", error);
      res.status(500).json({ message: "Failed to generate medical codes" });
    }
  });

  app.post("/api/coding/optimize-billing", async (req, res) => {
    try {
      const { transcript, currentCodes, procedure, patientComorbidities } = req.body;
      if (!transcript || !currentCodes) {
        return res.status(400).json({ message: "Transcript and current codes are required" });
      }
      
      const { aiMedicalCodingService } = await import("./services/ai-medical-coding");
      const optimization = await aiMedicalCodingService.optimizeBilling(
        transcript,
        currentCodes,
        procedure || "General consultation",
        patientComorbidities || []
      );
      
      res.json(optimization);
    } catch (error) {
      console.error("Billing optimization error:", error);
      res.status(500).json({ message: "Failed to optimize billing" });
    }
  });

  app.post("/api/coding/validate-codes", async (req, res) => {
    try {
      const { codes, clinicalDocumentation } = req.body;
      if (!codes || !clinicalDocumentation) {
        return res.status(400).json({ message: "Codes and clinical documentation are required" });
      }
      
      const { aiMedicalCodingService } = await import("./services/ai-medical-coding");
      const validation = await aiMedicalCodingService.validateCodeAccuracy(
        codes,
        clinicalDocumentation
      );
      
      res.json(validation);
    } catch (error) {
      console.error("Code validation error:", error);
      res.status(500).json({ message: "Failed to validate codes" });
    }
  });

  app.get("/api/coding/quality-report", async (req, res) => {
    try {
      // In a real implementation, this would fetch recent coding data from the database
      const recentCoding = []; // Mock data for now
      
      const { aiMedicalCodingService } = await import("./services/ai-medical-coding");
      const qualityReport = await aiMedicalCodingService.generateCodingQualityReport(recentCoding);
      
      res.json(qualityReport);
    } catch (error) {
      console.error("Coding quality report error:", error);
      res.status(500).json({ message: "Failed to generate coding quality report" });
    }
  });

  // Real-time Collaboration - Team-based documentation
  app.post("/api/collaboration/create-session", async (req, res) => {
    try {
      const { patientId, initiatorName, initiatorRole } = req.body;
      if (!patientId || !initiatorName || !initiatorRole) {
        return res.status(400).json({ message: "Patient ID, initiator name, and role are required" });
      }
      
      const { realTimeCollaborationService } = await import("./services/real-time-collaboration");
      const session = await realTimeCollaborationService.createCollaborationSession(
        patientId,
        1, // Would use actual user ID from authentication
        initiatorName,
        initiatorRole
      );
      
      res.json(session);
    } catch (error) {
      console.error("Collaboration session creation error:", error);
      res.status(500).json({ message: "Failed to create collaboration session" });
    }
  });

  app.post("/api/collaboration/join-session", async (req, res) => {
    try {
      const { sessionId, userName, userRole } = req.body;
      if (!sessionId || !userName || !userRole) {
        return res.status(400).json({ message: "Session ID, user name, and role are required" });
      }
      
      const { realTimeCollaborationService } = await import("./services/real-time-collaboration");
      const session = await realTimeCollaborationService.joinSession(
        sessionId,
        1, // Would use actual user ID from authentication
        userName,
        userRole
      );
      
      if (session) {
        res.json(session);
      } else {
        res.status(404).json({ message: "Session not found" });
      }
    } catch (error) {
      console.error("Join collaboration session error:", error);
      res.status(500).json({ message: "Failed to join collaboration session" });
    }
  });

  app.get("/api/collaboration/session/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      
      const { realTimeCollaborationService } = await import("./services/real-time-collaboration");
      const session = await realTimeCollaborationService.getSessionState(sessionId);
      
      if (session) {
        res.json(session);
      } else {
        res.status(404).json({ message: "Session not found" });
      }
    } catch (error) {
      console.error("Get collaboration session error:", error);
      res.status(500).json({ message: "Failed to get collaboration session" });
    }
  });

  app.get("/api/collaboration/user-sessions", async (req, res) => {
    try {
      const userId = 1; // Would get from authentication
      
      const { realTimeCollaborationService } = await import("./services/real-time-collaboration");
      const sessions = await realTimeCollaborationService.getActiveSessionsForUser(userId);
      
      res.json(sessions);
    } catch (error) {
      console.error("Get user sessions error:", error);
      res.status(500).json({ message: "Failed to get user sessions" });
    }
  });

  app.post("/api/scholar/search", authenticateToken, async (req, res) => {
    try {
      const { diagnosis, treatment, bodyPart, context, maxResults } = req.body;
      if (!diagnosis || typeof diagnosis !== "string" || diagnosis.length > 500) {
        return res.status(400).json({ message: "Valid diagnosis is required (max 500 chars)" });
      }
      if (!treatment || typeof treatment !== "string" || treatment.length > 500) {
        return res.status(400).json({ message: "Valid treatment is required (max 500 chars)" });
      }
      const safeMaxResults = Math.min(Math.max(parseInt(String(maxResults)) || 8, 1), 15);

      const { searchMedicalLiterature } = await import("./services/scholar-search");
      const results = await searchMedicalLiterature({
        diagnosis: diagnosis.trim(),
        treatment: treatment.trim(),
        bodyPart: typeof bodyPart === "string" ? bodyPart.trim().slice(0, 200) : undefined,
        context: typeof context === "string" ? context.trim().slice(0, 1000) : undefined,
        maxResults: safeMaxResults,
      });

      res.json(results);
    } catch (error) {
      console.error("Scholar search error:", error);
      res.status(500).json({ message: "Failed to search medical literature" });
    }
  });

  app.post("/api/scholar/generate-support", authenticateToken, async (req, res) => {
    try {
      const { articles, diagnosis, treatment } = req.body;
      if (!diagnosis || typeof diagnosis !== "string" || diagnosis.length > 500) {
        return res.status(400).json({ message: "Valid diagnosis is required" });
      }
      if (!treatment || typeof treatment !== "string" || treatment.length > 500) {
        return res.status(400).json({ message: "Valid treatment is required" });
      }
      if (!Array.isArray(articles) || articles.length === 0 || articles.length > 15) {
        return res.status(400).json({ message: "1-15 articles are required" });
      }

      const { generateLiteratureSupportStatement } = await import("./services/scholar-search");
      const statement = await generateLiteratureSupportStatement(articles, diagnosis.trim(), treatment.trim());

      res.json({ statement });
    } catch (error) {
      console.error("Generate support statement error:", error);
      res.status(500).json({ message: "Failed to generate support statement" });
    }
  });

  // RFA Automation - Automated Request for Authorization
  app.post("/api/rfa/generate", async (req, res) => {
    try {
      const { patientData, sessionData, transcript, procedureType, insuranceCarrier, supportingDocuments } = req.body;
      if (!transcript || !procedureType) {
        return res.status(400).json({ message: "Transcript and procedure type are required" });
      }
      
      const { rfaAutomationService } = await import("./services/rfa-automation");
      const rfa = await rfaAutomationService.generateRFA(
        patientData,
        sessionData,
        transcript,
        procedureType,
        insuranceCarrier,
        supportingDocuments
      );
      
      res.json(rfa);
    } catch (error) {
      console.error("RFA generation error:", error);
      res.status(500).json({ message: "Failed to generate RFA" });
    }
  });

  app.post("/api/rfa/submit", async (req, res) => {
    try {
      const { rfaId } = req.body;
      if (!rfaId) {
        return res.status(400).json({ message: "RFA ID is required" });
      }
      
      const { rfaAutomationService } = await import("./services/rfa-automation");
      const result = await rfaAutomationService.submitRFA(rfaId);
      
      res.json(result);
    } catch (error) {
      console.error("RFA submission error:", error);
      res.status(500).json({ message: "Failed to submit RFA" });
    }
  });

  app.get("/api/rfa/status/:rfaId", async (req, res) => {
    try {
      const { rfaId } = req.params;
      
      const { rfaAutomationService } = await import("./services/rfa-automation");
      const status = await rfaAutomationService.trackRFAStatus(rfaId);
      
      res.json(status);
    } catch (error) {
      console.error("RFA status tracking error:", error);
      res.status(500).json({ message: "Failed to track RFA status" });
    }
  });

  app.post("/api/rfa/appeal", async (req, res) => {
    try {
      const { rfaId, denialReason, additionalEvidence } = req.body;
      if (!rfaId || !denialReason) {
        return res.status(400).json({ message: "RFA ID and denial reason are required" });
      }
      
      const { rfaAutomationService } = await import("./services/rfa-automation");
      const appealLetter = await rfaAutomationService.generateAppealLetter(
        rfaId,
        denialReason,
        additionalEvidence || []
      );
      
      res.json({ appealLetter });
    } catch (error) {
      console.error("RFA appeal generation error:", error);
      res.status(500).json({ message: "Failed to generate appeal letter" });
    }
  });

  app.get("/api/rfa/patient/:patientId", async (req, res) => {
    try {
      const { patientId } = req.params;
      
      const { rfaAutomationService } = await import("./services/rfa-automation");
      const rfas = rfaAutomationService.getRFAsByPatient(parseInt(patientId));
      
      res.json(rfas);
    } catch (error) {
      console.error("Patient RFAs error:", error);
      res.status(500).json({ message: "Failed to get patient RFAs" });
    }
  });

  app.get("/api/rfa/available-documents/:patientId", authenticateToken, async (req, res) => {
    try {
      const { patientId } = req.params;
      const userId = (req as any).user?.id;

      const documents: Array<{
        id: string;
        type: string;
        category: string;
        title: string;
        date: string;
        summary?: string;
        content?: string;
      }> = [];

      const soapNotes = await storage.getSoapNotesByPatient(patientId);
      if (soapNotes && Array.isArray(soapNotes)) {
        for (const note of soapNotes) {
          const noteContent = [
            note.subjective ? `SUBJECTIVE:\n${note.subjective}` : '',
            note.objective ? `OBJECTIVE:\n${note.objective}` : '',
            note.assessment ? `ASSESSMENT:\n${note.assessment}` : '',
            note.plan ? `PLAN:\n${note.plan}` : '',
            note.primaryDiagnosis ? `PRIMARY DIAGNOSIS: ${note.primaryDiagnosis}` : '',
            note.chiefComplaint ? `CHIEF COMPLAINT: ${note.chiefComplaint}` : '',
          ].filter(Boolean).join('\n\n');

          documents.push({
            id: `soap_${note.id}`,
            type: 'clinic_note',
            category: 'Clinic Notes',
            title: note.title || `SOAP Note - ${note.primaryDiagnosis || 'Visit Note'}`,
            date: note.createdAt ? new Date(note.createdAt).toLocaleDateString() : '',
            summary: note.primaryDiagnosis || note.chiefComplaint || '',
            content: noteContent
          });
        }
      }

      const medRecords = await storage.getPatientUploadedMedicalRecords(patientId);
      if (medRecords && Array.isArray(medRecords)) {
        for (const rec of medRecords) {
          const docTypeLabels: Record<string, string> = {
            'rfa': 'Previous RFA',
            'work_status': 'Work Status Report',
            'imaging': 'Imaging Report',
            'clinic_note': 'External Clinic Note',
            'denial': 'Denial Letter',
            'qme_report': 'QME Report',
            'ame_report': 'AME Report',
            'pqme_report': 'PQME Report',
            'deposition': 'Deposition',
            'medical_legal': 'Medical-Legal Report',
            'operative_report': 'Operative Report',
            'therapy_notes': 'Physical Therapy Notes',
            'other': 'Other Record',
          };

          const extractedText = rec.extractedData && typeof rec.extractedData === 'object' 
            ? (rec.extractedData as any).text || (rec.extractedData as any).content || ''
            : '';

          documents.push({
            id: `medrec_${rec.id}`,
            type: rec.documentType || rec.category || 'other',
            category: docTypeLabels[rec.documentType || ''] || docTypeLabels[rec.category || ''] || 'Medical Records',
            title: rec.fileName || `${docTypeLabels[rec.documentType || ''] || 'Medical Record'}`,
            date: rec.recordDate || (rec.uploadedAt ? new Date(rec.uploadedAt).toLocaleDateString() : ''),
            summary: rec.aiSummary || '',
            content: extractedText || rec.aiSummary || ''
          });
        }
      }

      documents.sort((a, b) => {
        if (!a.date || !b.date) return 0;
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      });

      res.json(documents);
    } catch (error) {
      console.error("Available documents error:", error);
      res.status(500).json({ message: "Failed to get available documents" });
    }
  });

  app.get("/api/rfa/templates", async (req, res) => {
    try {
      const { rfaAutomationService } = await import("./services/rfa-automation");
      const templates = rfaAutomationService.getRFATemplates();
      
      res.json(templates);
    } catch (error) {
      console.error("RFA templates error:", error);
      res.status(500).json({ message: "Failed to get RFA templates" });
    }
  });

  // Generate RFA from SOAP notes
  app.post("/api/rfa/generate-from-soap", authenticateToken, async (req, res) => {
    try {
      const { soapNotes, patientData, sessionData, currentFormData } = req.body;
      if (!soapNotes) {
        return res.status(400).json({ message: "SOAP notes are required" });
      }

      // Try to get saved SOAP note with medical codes from database
      let savedCodes = {
        icdCodes: [] as string[],
        cptCodes: [] as string[],
        primaryDiagnosis: undefined as string | undefined,
        secondaryDiagnoses: [] as string[],
        detectedProcedures: [] as any[]
      };

      if (sessionData?.id) {
        try {
          const soapNote = await storage.getSoapNoteBySession(sessionData.id);
          if (soapNote) {
            savedCodes = {
              icdCodes: [soapNote.primaryDiagnosis, ...(soapNote.secondaryDiagnoses || [])].filter(Boolean) as string[],
              cptCodes: soapNote.cptCodes || [],
              primaryDiagnosis: soapNote.primaryDiagnosis,
              secondaryDiagnoses: soapNote.secondaryDiagnoses || [],
              detectedProcedures: soapNote.detectedProcedures || []
            };
            console.log('Retrieved saved medical codes from SOAP note:', savedCodes);
          }
        } catch (error) {
          console.warn('Could not retrieve saved SOAP note, will use AI extraction:', error);
        }
      }

      // Use OpenAI to extract RFA-relevant information from SOAP notes
      const openai = new (await import('openai')).default({
        apiKey: process.env.OPENAI_API_KEY,
      });

      const prompt = `
You are a medical AI assistant specializing in workers' compensation RFA (Request for Authorization) generation. 
Based on the following SOAP note, extract and generate the required information for a California DWC Form RFA.

SOAP Note:
${soapNotes}

Patient Information (if available):
${JSON.stringify(patientData, null, 2)}

Session Information (if available):
${JSON.stringify(sessionData, null, 2)}

${savedCodes.icdCodes.length > 0 ? `\nPREVIOUSLY IDENTIFIED MEDICAL CODES (use these if appropriate):
ICD-10 Codes: ${savedCodes.icdCodes.join(', ')}
CPT Codes: ${savedCodes.cptCodes.join(', ')}
Detected Procedures: ${JSON.stringify(savedCodes.detectedProcedures, null, 2)}
` : ''}

Extract and return a JSON object with the following information:
{
  "dateOfInjury": "MM/DD/YYYY format if mentioned",
  "treatments": [
    {
      "diagnosis": "Primary diagnosis from assessment",
      "icdCode": "ICD-10 code ${savedCodes.primaryDiagnosis ? `(prefer: ${savedCodes.primaryDiagnosis})` : 'if identifiable'}",
      "serviceRequested": "Specific treatment or procedure requested",
      "cptCode": "CPT code ${savedCodes.cptCodes.length > 0 ? `(prefer from: ${savedCodes.cptCodes.join(', ')})` : 'if identifiable'}",
      "otherInfo": "Frequency, duration, medical necessity justification"
    }
  ],
  "medicalNecessity": "Summary of why treatment is medically necessary",
  "conservativeTreatmentHistory": "Previous treatments attempted",
  "clinicalFindings": "Key physical exam and assessment findings",
  "functionalLimitations": "Patient's current functional limitations"
}

Focus on orthopedic conditions and workers' compensation requirements. Be specific and professional.
${savedCodes.icdCodes.length > 0 ? 'IMPORTANT: Use the previously identified medical codes where applicable to ensure consistency.' : ''}
`;

      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a medical AI assistant specializing in workers' compensation documentation and RFA generation."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 1500
      });

      const rfaData = JSON.parse(completion.choices[0].message.content || '{}');
      
      // Ensure saved codes are used if AI didn't extract them properly
      if (rfaData.treatments && Array.isArray(rfaData.treatments)) {
        rfaData.treatments = rfaData.treatments.map((treatment: any, index: number) => ({
          ...treatment,
          icdCode: treatment.icdCode || savedCodes.icdCodes[index] || '',
          cptCode: treatment.cptCode || savedCodes.cptCodes[index] || '',
          diagnosis: treatment.diagnosis || savedCodes.primaryDiagnosis || ''
        }));
      }
      
      console.log('Generated RFA data with medical codes:', rfaData);
      res.json(rfaData);
    } catch (error) {
      console.error("RFA generation from SOAP error:", error);
      res.status(500).json({ message: "Failed to generate RFA from SOAP notes" });
    }
  });

  // Analyze RFA approval likelihood and provide recommendations
  app.post("/api/rfa/analyze-approval", authenticateToken, async (req, res) => {
    try {
      const { soapNote, procedure, icdCodes, cptCodes, patientAge, insuranceType } = req.body;
      
      if (!soapNote) {
        return res.status(400).json({ message: "SOAP note is required" });
      }

      const { rfaApprovalAnalyzer } = await import("./services/rfa-approval-analyzer");
      
      const analysis = await rfaApprovalAnalyzer.analyzeSOAPForRFAApproval(
        soapNote,
        procedure || 'Unknown procedure',
        icdCodes || [],
        cptCodes || [],
        patientAge || 0,
        insuranceType || 'workers_comp'
      );
      
      console.log('RFA approval analysis completed:', {
        overallScore: analysis.overallScore,
        approvalLikelihood: analysis.approvalLikelihood,
        riskFactors: analysis.denialRiskFactors.length
      });
      
      res.json(analysis);
    } catch (error) {
      console.error("RFA approval analysis error:", error);
      res.status(500).json({ message: "Failed to analyze RFA approval likelihood" });
    }
  });

  // Analyze PDF form fields
  app.get("/api/rfa/pdf-fields", async (req, res) => {
    try {
      const fs = await import('fs');
      const path = await import('path');
      const { PDFDocument } = await import('pdf-lib');

      // Read the official DWC Form RFA PDF file
      const pdfPath = path.join(process.cwd(), 'attached_assets', 'dwc_form_rfa_1769840761301.pdf');
      const pdfBytes = fs.readFileSync(pdfPath);
      
      // Load the PDF document
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const form = pdfDoc.getForm();
      
      // Get all form fields
      const fields = form.getFields();
      const fieldInfo = fields.map(field => ({
        name: field.getName(),
        type: field.constructor.name,
        isReadOnly: field.isReadOnly ? field.isReadOnly() : 'unknown'
      }));

      res.json({
        hasForm: true,
        fieldCount: fields.length,
        fields: fieldInfo
      });
    } catch (error) {
      console.error("PDF field analysis error:", error);
      res.status(500).json({ 
        hasForm: false, 
        message: "Failed to analyze PDF form fields",
        error: error.message 
      });
    }
  });

  // Custom Note Templates - Doctor-specific writing style learning
  app.post("/api/notes/learn-style", async (req, res) => {
    try {
      const { doctorId, doctorName, sampleNotes } = req.body;
      if (!doctorId || !doctorName || !sampleNotes || sampleNotes.length === 0) {
        return res.status(400).json({ message: "Doctor ID, name, and sample notes are required" });
      }
      
      const { customNoteTemplatesService } = await import("./services/custom-note-templates");
      const writingStyle = await customNoteTemplatesService.learnDoctorWritingStyle(
        doctorId,
        doctorName,
        sampleNotes
      );
      
      res.json(writingStyle);
    } catch (error) {
      console.error("Writing style learning error:", error);
      res.status(500).json({ message: "Failed to learn writing style" });
    }
  });

  app.post("/api/notes/generate-custom", async (req, res) => {
    try {
      const { transcript, doctorId, procedureType, patientInfo, sessionData, useCustomStyle, templateId } = req.body;
      if (!transcript || !doctorId) {
        return res.status(400).json({ message: "Transcript and doctor ID are required" });
      }
      
      const { customNoteTemplatesService } = await import("./services/custom-note-templates");
      const result = await customNoteTemplatesService.generateNoteInDoctorStyle({
        transcript,
        doctorId,
        procedureType: procedureType || 'General Consultation',
        patientInfo: patientInfo || {},
        sessionData: sessionData || {},
        useCustomStyle: useCustomStyle !== false,
        templateId
      });
      
      res.json(result);
    } catch (error) {
      console.error("Custom note generation error:", error);
      res.status(500).json({ message: "Failed to generate custom note" });
    }
  });

  app.post("/api/notes/create-template", async (req, res) => {
    try {
      const { doctorId, name, procedureType, sampleNote, preferences } = req.body;
      if (!doctorId || !name || !procedureType || !sampleNote) {
        return res.status(400).json({ message: "Doctor ID, name, procedure type, and sample note are required" });
      }
      
      const { customNoteTemplatesService } = await import("./services/custom-note-templates");
      const template = await customNoteTemplatesService.createCustomTemplate(
        doctorId,
        name,
        procedureType,
        sampleNote,
        preferences || {
          requiredSections: ['Chief Complaint', 'Assessment', 'Plan'],
          optionalSections: ['History', 'Physical Exam'],
          sectionOrder: ['Chief Complaint', 'History', 'Physical Exam', 'Assessment', 'Plan'],
          specialInstructions: 'Follow standard medical documentation format'
        }
      );
      
      res.json(template);
    } catch (error) {
      console.error("Custom template creation error:", error);
      res.status(500).json({ message: "Failed to create custom template" });
    }
  });

  app.post("/api/notes/refine-style", async (req, res) => {
    try {
      const { doctorId, feedback } = req.body;
      if (!doctorId || !feedback) {
        return res.status(400).json({ message: "Doctor ID and feedback are required" });
      }
      
      const { customNoteTemplatesService } = await import("./services/custom-note-templates");
      const refinedStyle = await customNoteTemplatesService.refineWritingStyle(doctorId, feedback);
      
      res.json(refinedStyle);
    } catch (error) {
      console.error("Style refinement error:", error);
      res.status(500).json({ message: "Failed to refine writing style" });
    }
  });

  app.get("/api/notes/doctor-style/:doctorId", async (req, res) => {
    try {
      const { doctorId } = req.params;
      
      const { customNoteTemplatesService } = await import("./services/custom-note-templates");
      const writingStyle = customNoteTemplatesService.getDoctorWritingStyle(parseInt(doctorId));
      
      res.json(writingStyle);
    } catch (error) {
      console.error("Get doctor style error:", error);
      res.status(500).json({ message: "Failed to get doctor writing style" });
    }
  });

  app.get("/api/notes/templates/:doctorId", async (req, res) => {
    try {
      const { doctorId } = req.params;
      
      const { customNoteTemplatesService } = await import("./services/custom-note-templates");
      const templates = customNoteTemplatesService.getCustomTemplates(parseInt(doctorId));
      
      res.json(templates);
    } catch (error) {
      console.error("Get doctor templates error:", error);
      res.status(500).json({ message: "Failed to get doctor templates" });
    }
  });

  app.get("/api/notes/template/:templateId", async (req, res) => {
    try {
      const { templateId } = req.params;
      
      const { customNoteTemplatesService } = await import("./services/custom-note-templates");
      const template = customNoteTemplatesService.getTemplateById(templateId);
      
      if (template) {
        res.json(template);
      } else {
        res.status(404).json({ message: "Template not found" });
      }
    } catch (error) {
      console.error("Get template error:", error);
      res.status(500).json({ message: "Failed to get template" });
    }
  });

  // EMR Integration routes
  app.use("/api/emr", emrRoutes);
  
  // HIPAA compliance routes
  app.use("/api/compliance", complianceRoutes);

  // Advanced AI Scribe API endpoints - Sully AI Level Features
  // Real-time AI Scribe Processing
  app.post("/api/scribe/process", authenticateToken, async (req, res) => {
    try {
      const { transcript, previousState } = req.body;
      const { extractClinicalFieldsStream } = await import("./services/realtime-extraction");
      
      const newState = await extractClinicalFieldsStream(transcript || "", previousState || {
        hpi: "", ros: "", physicalExam: "", assessment: "", plan: "", flags: []
      });
      
      res.json(newState);
    } catch (error) {
      console.error('Real-time scribe process error:', error);
      res.status(500).json({ error: 'Failed to process scribe text' });
    }
  });

  app.post("/api/transcriptions/advanced", authenticateToken, async (req, res) => {
    try {
      const { advancedAIScribe } = await import("./services/advanced-ai-scribe");
      
      let visitType = req.body.visitType;
      if (!visitType || (visitType !== 'personal_injury' && visitType !== 'PI')) {
        try {
          const patientId = req.body.patientId;
          if (patientId && patientId !== 'unknown') {
            const patient = await storage.getPatient(patientId);
            if (patient?.caseType === 'personal_injury') {
              visitType = 'personal_injury';
            }
          }
        } catch (e) {
          // non-critical
        }
      }

      const request = {
        rawTranscript: req.body.rawTranscript,
        patientId: req.body.patientId || "unknown",
        sessionId: req.body.sessionId,
        procedureType: req.body.procedureType,
        injuryMechanism: req.body.injuryMechanism,
        symptoms: req.body.symptoms,
        isWorkComp: req.body.isWorkComp,
        isAmbientMode: req.body.isAmbientMode,
        visitType
      };

      const result = await advancedAIScribe.processAdvancedTranscription(request, req.user.id.toString());
      
      let soapNoteId: string | undefined;
      
      // Update the session's transcription with the generated SOAP note
      if (result.soapNote) {
        const sessionId = req.body.sessionId;
        
        // Get existing transcription or create new one
        let transcription = await storage.getTranscriptionBySession(sessionId);
        
        if (transcription) {
          // Update existing transcription
          const updatedTranscription = await storage.updateTranscription(transcription.id, {
            content: result.soapNote,
            medicallyEnhanced: result.soapNote,
            isFinalized: true
          });
          console.log('Updated transcription with SOAP note for session:', sessionId);
          console.log('Updated transcription content length:', result.soapNote.length);
        } else {
          // Create new transcription
          transcription = await storage.createTranscription({
            sessionId: sessionId,
            content: result.soapNote,
            rawTranscript: req.body.rawTranscript || 'Generated from AI processing',
            medicallyEnhanced: result.soapNote,
            isFinalized: true
          });
          console.log('Created transcription with SOAP note for session:', sessionId);
          console.log('Created transcription content length:', result.soapNote.length);
        }
        
        // Create or update SOAP note record with medical codes
        const existingSoapNote = await storage.getSoapNoteBySession(sessionId);
        const soapNoteData = {
          sessionId: sessionId,
          patientId: req.body.patientId || 'unknown',
          userId: req.user.id.toString(),
          status: 'final' as const,
          structuredNote: result.soapNote,
          cptCodes: result.cptCodes || [],
          primaryDiagnosis: result.icdCodes?.[0] || undefined,
          secondaryDiagnoses: result.icdCodes?.slice(1) || [],
          pertinentNegatives: result.pertinentNegatives || [],
          originalTranscript: req.body.rawTranscript,
          detectedProcedures: result.contextualTranscription?.detectedProcedures || [],
          isFinalized: true,
        };

        if (existingSoapNote) {
          await storage.updateSoapNote(existingSoapNote.id, soapNoteData);
          soapNoteId = existingSoapNote.id;
          console.log('Updated SOAP note with medical codes for session:', sessionId);
        } else {
          const created = await storage.createSoapNote(soapNoteData);
          soapNoteId = created?.id;
          console.log('Created SOAP note with medical codes for session:', sessionId);
        }
        
        // AI Style Learning: Auto-retrain when user has enough notes
        try {
          const userId = req.user.id.toString();
          const user = await storage.getUser(userId);
          
          if (user?.enableAIStyleLearning) {
            // Count total SOAP notes for this user
            const allSoapNotes = await storage.getAllSoapNotes();
            const userNoteCount = allSoapNotes.filter(n => n.userId === userId).length;
            
            // Trigger retraining if user has at least 10 notes (every 5 notes after that)
            if (userNoteCount >= 10 && userNoteCount % 5 === 0) {
              const { backgroundJobService } = await import("./services/background-jobs");
              await backgroundJobService.scheduleStyleLearningJob(userId);
              console.log(`🎓 Auto-retraining AI style profile for user ${userId} (${userNoteCount} notes)`);
            }
          }
        } catch (error) {
          console.warn('Failed to trigger AI style auto-retrain:', error);
          // Non-critical - don't fail the request
        }
        
        // Update session to mark it as having structured content
        await storage.updateSession(sessionId, {
          status: 'completed',
          updatedAt: new Date().toISOString()
        });
      }
      
      console.log('Advanced AI SOAP note generated and saved with medical codes');
      res.json({ ...result, soapNoteId });
    } catch (error) {
      console.error('Advanced transcription error:', error);
      res.status(500).json({ error: 'Failed to process advanced transcription' });
    }
  });

  app.post("/api/transcriptions/ambient", authenticateToken, async (req, res) => {
    try {
      const { advancedAIScribe } = await import("./services/advanced-ai-scribe");
      
      const result = await advancedAIScribe.processAmbientListening(
        req.body.conversationTranscript,
        req.body.patientId
      );
      
      res.json(result);
    } catch (error) {
      console.error('Ambient listening error:', error);
      res.status(500).json({ error: 'Failed to process ambient listening' });
    }
  });

  app.post("/api/patients/:patientId/summarize-notes", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });

      const { patientId } = req.params;
      const patient = await storage.getPatient(patientId);
      if (!patient) return res.status(404).json({ message: "Patient not found" });
      if (patient.userId !== userId) return res.status(403).json({ message: "Access denied" });

      const soapNotes = await storage.getSoapNotesByPatient(patientId);
      if (!soapNotes || soapNotes.length === 0) {
        return res.status(400).json({ message: "No previous notes found for this patient" });
      }

      const sortedNotes = soapNotes
        .filter((n: any) => n.structuredNote || n.originalTranscript)
        .sort((a: any, b: any) => {
          const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return dateA - dateB;
        });

      if (sortedNotes.length === 0) {
        return res.status(400).json({ message: "No notes with content found for this patient" });
      }

      const notesText = sortedNotes.map((note: any, index: number) => {
        const date = note.createdAt ? new Date(note.createdAt).toLocaleDateString() : `Visit ${index + 1}`;
        const content = note.structuredNote || note.originalTranscript || '';
        const diagnosis = note.primaryDiagnosis || '';
        return `--- Visit ${index + 1} (${date}) ---\n${diagnosis ? `Diagnosis: ${diagnosis}\n` : ''}${content.substring(0, 3000)}`;
      }).join('\n\n');

      const OpenAI = (await import("openai")).default;
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a medical documentation assistant for an orthopedic practice. Summarize the patient's entire clinical story from their previous visit notes into a concise narrative summary.

Format your summary as:

**Patient Summary (${sortedNotes.length} Previous Visits)**

**Chief Complaint & History:** [Summarize the original presenting complaint, mechanism of injury, and how symptoms evolved across visits]

**Diagnosis:** [List confirmed diagnoses with ICD codes if available]

**Treatment Course:** [Summarize treatments provided, medications prescribed, injections given, therapies ordered, and any surgical interventions]

**Current Status:** [Based on the most recent note, summarize the patient's current condition, functional status, and any ongoing symptoms]

**Ongoing Plan:** [Summarize any pending treatments, follow-up plans, referrals, or work status from the most recent note]

Keep the summary clinical, concise, and factual. Use standard medical terminology. This will be prepended to a new clinic note to give the provider a complete patient story at a glance.`
          },
          {
            role: "user",
            content: `Summarize the following ${sortedNotes.length} clinical notes for patient ${patient.name}:\n\n${notesText}`
          }
        ],
        temperature: 0.3,
        max_tokens: 1500,
      });

      const summary = completion.choices[0]?.message?.content || '';
      
      res.json({ 
        summary, 
        noteCount: sortedNotes.length,
        patientName: patient.name 
      });
    } catch (error: any) {
      console.error('Note summarization error:', error);
      res.status(500).json({ message: "Failed to summarize notes" });
    }
  });

  app.post("/api/scribe/question", authenticateToken, async (req, res) => {
    try {
      const { advancedAIScribe } = await import("./services/advanced-ai-scribe");
      
      const result = await advancedAIScribe.answerScribeQuestion(
        req.body.question,
        req.body.patientId,
        req.body.sessionId
      );
      
      res.json(result);
    } catch (error) {
      console.error('Scribe Q&A error:', error);
      res.status(500).json({ error: 'Failed to answer scribe question' });
    }
  });

  // Context-Aware Transcription Engine
  app.post("/api/transcriptions/contextual", authenticateToken, async (req, res) => {
    try {
      const { contextAwareEngine } = await import("./services/context-aware-engine");
      
      const result = await contextAwareEngine.processContextualTranscription(req.body.rawTranscript);
      res.json(result);
    } catch (error) {
      console.error('Contextual transcription error:', error);
      res.status(500).json({ error: 'Failed to process contextual transcription' });
    }
  });

  // Ortho-Specific Enhancements
  app.post("/api/ortho/procedure-macro", authenticateToken, async (req, res) => {
    try {
      const { orthoEnhancements } = await import("./services/ortho-specific-enhancements");
      
      const result = await orthoEnhancements.generateProcedureDocumentation(
        req.body.trigger,
        req.body.additionalInfo
      );
      
      res.json(result);
    } catch (error) {
      console.error('Procedure macro error:', error);
      res.status(500).json({ error: 'Failed to generate procedure documentation' });
    }
  });

  app.post("/api/ortho/injury-analysis", authenticateToken, async (req, res) => {
    try {
      const { orthoEnhancements } = await import("./services/ortho-specific-enhancements");
      
      const result = await orthoEnhancements.interpretInjuryMechanism(
        req.body.mechanism,
        req.body.symptoms
      );
      
      res.json(result);
    } catch (error) {
      console.error('Injury analysis error:', error);
      res.status(500).json({ error: 'Failed to analyze injury mechanism' });
    }
  });

  // Workflow Superpowers
  app.get("/api/patients/:id/memory", authenticateToken, async (req, res) => {
    try {
      const { workflowSuperpowers } = await import("./services/workflow-superpowers");
      
      const memory = await workflowSuperpowers.getCrossVisitMemory(req.params.id);
      res.json(memory);
    } catch (error) {
      console.error('Cross-visit memory error:', error);
      res.status(500).json({ error: 'Failed to retrieve patient memory' });
    }
  });

  app.post("/api/education/generate", authenticateToken, async (req, res) => {
    try {
      const { workflowSuperpowers } = await import("./services/workflow-superpowers");
      
      const education = await workflowSuperpowers.generatePatientEducationNote(
        req.body.condition,
        req.body.patientLevel
      );
      
      res.json(education);
    } catch (error) {
      console.error('Patient education error:', error);
      res.status(500).json({ error: 'Failed to generate patient education' });
    }
  });

  app.post("/api/workflow/smart-shortcut", authenticateToken, async (req, res) => {
    try {
      const { workflowSuperpowers } = await import("./services/workflow-superpowers");
      
      const result = await workflowSuperpowers.processSmartShortcut(
        req.body.trigger,
        req.body.additionalContext
      );
      
      res.json(result);
    } catch (error) {
      console.error('Smart shortcut error:', error);
      res.status(500).json({ error: 'Failed to process smart shortcut' });
    }
  });

  // Clinic Settings routes
  app.get("/api/clinic-settings", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.user?.id);
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const clinicSettings = await storage.getClinicSettings(userId);
      
      if (clinicSettings) {
        res.json(clinicSettings);
      } else {
        // Return empty settings structure if none exist yet
        res.json({
          id: `clinic_${userId}`,
          userId: userId.toString(),
          clinicName: "",
          address: "",
          city: "",
          state: "",
          zipCode: "",
          phone: "",
          fax: "",
          email: "",
          website: "",
          providerName: "",
          providerTitle: "",
          providerSpecialty: "",
          providerNPI: "",
          providerLicense: "",
          providerDEA: "",
          letterhead: "",
          footerText: "",
          taxId: "",
          isDefault: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error("Error fetching clinic settings:", error);
      res.status(500).json({ message: "Failed to fetch clinic settings" });
    }
  });

  app.post("/api/clinic-settings", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.user?.id);
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const data = insertClinicSettingsSchema.parse(req.body);
      
      const settingsToCreate = {
        ...data,
        userId: userId.toString(),
        isDefault: true
      };

      const clinicSettings = await storage.createOrUpdateClinicSettings(settingsToCreate);
      
      console.log("Clinic settings saved:", clinicSettings);
      res.json(clinicSettings);
    } catch (error) {
      console.error("Error saving clinic settings:", error);
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid clinic settings data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to save clinic settings" });
      }
    }
  });

  app.put("/api/clinic-settings", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = parseInt(req.user?.id);
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const data = insertClinicSettingsSchema.parse(req.body);
      
      const settingsToUpdate = {
        ...data,
        userId: userId.toString(),
        isDefault: true
      };

      const clinicSettings = await storage.createOrUpdateClinicSettings(settingsToUpdate);
      
      console.log("Clinic settings updated:", clinicSettings);
      res.json(clinicSettings);
    } catch (error) {
      console.error("Error updating clinic settings:", error);
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid clinic settings data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to update clinic settings" });
      }
    }
  });

  // SOAP Notes Management API
  // Get SOAP notes for a patient
  app.get("/api/soap-notes", 
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('soap_note'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { patientId, limit = 50, includeVersions = false } = req.query;
        
        if (!patientId) {
          return res.status(400).json({ message: "Patient ID is required" });
        }

        // TODO: Update storage interface to support limit and includeVersions parameters
        const soapNotes = await storage.getSoapNotesByPatient(patientId as string);

        await auditLogger.logAction({
          userId: req.user.id.toString(),
          action: 'READ',
          resourceType: 'transcription',
          resourceId: patientId as string,
          details: { patient_id: patientId, notes_count: soapNotes.length }
        });

        res.json(soapNotes);
      } catch (error) {
        console.error("Get SOAP notes error:", error);
        res.status(500).json({ message: "Failed to fetch SOAP notes" });
      }
    }
  );

  // Create new SOAP note
  app.post("/api/soap-notes",
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('soap_note'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const soapNoteData = insertSoapNoteSchema.parse(req.body);
        
        const newSoapNote = await storage.createSoapNote({
          ...soapNoteData,
          authorId: req.user.id.toString(),
          createdAt: new Date(),
          updatedAt: new Date()
        });

        await auditLogger.logAction({
          userId: req.user.id.toString(),
          action: 'CREATE',
          resourceType: 'transcription',
          resourceId: newSoapNote.id,
          details: { 
            patient_id: soapNoteData.patientId,
            session_id: soapNoteData.sessionId,
            note_type: soapNoteData.noteType || 'standard'
          }
        });

        res.status(201).json(newSoapNote);
      } catch (error) {
        if (error instanceof ZodError) {
          return res.status(400).json({ message: "Invalid SOAP note data", errors: error.errors });
        }
        console.error("Create SOAP note error:", error);
        res.status(500).json({ message: "Failed to create SOAP note" });
      }
    }
  );

  // Update SOAP note with automatic versioning
  app.patch("/api/soap-notes/:id",
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('soap_note'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { id } = req.params;
        const updates = req.body;

        // Check if note exists and is not locked
        const existingNote = await storage.getSoapNote(id);
        if (!existingNote) {
          return res.status(404).json({ message: "SOAP note not found" });
        }

        if (existingNote.isLocked) {
          return res.status(403).json({ message: "Cannot update locked SOAP note" });
        }

        if (existingNote.isSigned) {
          return res.status(403).json({ message: "Cannot update signed SOAP note" });
        }

        const updatedNote = await storage.updateSoapNote(id, {
          ...updates,
          updatedAt: new Date()
        });

        await auditLogger.logAction({
          userId: req.user.id.toString(),
          action: 'UPDATE',
          resourceType: 'transcription',
          resourceId: id,
          details: { 
            note_id: id,
            version: updatedNote?.version || 1,
            sections_modified: Object.keys(updates).filter(key => key !== 'updatedAt')
          }
        });

        res.json(updatedNote);
      } catch (error) {
        console.error("Update SOAP note error:", error);
        res.status(500).json({ message: "Failed to update SOAP note" });
      }
    }
  );

  // Sign SOAP note
  app.post("/api/soap-notes/:id/sign",
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('soap_note'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { id } = req.params;

        // Check if note exists and is not already signed
        const existingNote = await storage.getSoapNote(id);
        if (!existingNote) {
          return res.status(404).json({ message: "SOAP note not found" });
        }

        if (existingNote.isSigned) {
          return res.status(400).json({ message: "SOAP note is already signed" });
        }

        // TODO: Implement signSoapNote in storage interface
        const signedNote = await storage.updateSoapNote(id, {
          isSigned: true,
          signedAt: new Date(),
          signatureHash: Date.now().toString()
        });

        await auditLogger.logAction({
          userId: req.user.id.toString(),
          action: 'UPDATE',
          resourceType: 'transcription',
          resourceId: id,
          details: { 
            note_id: id,
            signature_hash: signedNote?.signatureHash,
            signed_at: signedNote?.signedAt
          }
        });

        res.json(signedNote);
      } catch (error) {
        console.error("Sign SOAP note error:", error);
        res.status(500).json({ message: "Failed to sign SOAP note" });
      }
    }
  );

  // Billing Dashboard Endpoints
  app.get("/api/billing-analysis", authenticateToken, requireSubscription,
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('billing'),
    async (req: AuthenticatedRequest, res) => {
    try {
      const { patientId, sessionId, startDate, endDate } = req.query;
      const userId = req.user!.id;
      
      // Get user's authorized patients to enforce data scoping
      const authorizedPatients = await storage.getAllPatients(userId.toString());
      const authorizedPatientIds = authorizedPatients.map(p => String(p.id));
      
      // If specific patientId requested, verify user has access
      if (patientId && !authorizedPatientIds.includes(String(patientId))) {
        return res.status(403).json({ message: "Unauthorized access to patient data" });
      }
      
      // Get SOAP notes, limited to user's authorized patients
      let soapNotes: any[] = [];
      const targetPatientIds = patientId ? [String(patientId)] : authorizedPatientIds;
      
      for (const pid of targetPatientIds) {
        try {
          const patientNotes = await storage.getSoapNotesByPatient(pid);
          // Filter by date range and sessionId if specified
          const filteredNotes = patientNotes.filter(note => {
            if (sessionId && note.sessionId !== sessionId) return false;
            if (startDate && new Date(note.createdAt) < new Date(startDate as string)) return false;
            if (endDate && new Date(note.createdAt) > new Date(endDate as string)) return false;
            return true;
          });
          soapNotes.push(...filteredNotes);
        } catch (error) {
          // Skip patients with errors
          continue;
        }
      }
      
      // Limit results
      soapNotes = soapNotes.slice(0, 100);

      // Filter only notes that have billing analysis
      const billingAnalyses = [];
      for (const note of soapNotes) {
        try {
          const existingAnalysis = await storage.getBillingAnalysis(note.id);
          if (existingAnalysis) {
            billingAnalyses.push({
              id: existingAnalysis.id,
              noteId: note.id,
              patientId: note.patientId,
              sessionId: note.sessionId,
              cptCodes: existingAnalysis.recommendedCPT || [],
              icd10Codes: existingAnalysis.recommendedICD10 || [],
              eAndMLevel: existingAnalysis.recommendedEMLevel || "99214",
              revenueEstimate: existingAnalysis.revenueEstimate ? existingAnalysis.revenueEstimate / 100 : 0,
              complianceScore: existingAnalysis.complianceScore || 85,
              documentationGaps: existingAnalysis.documentationGaps || [],
              recommendations: existingAnalysis.recommendations || [],
              riskFactors: existingAnalysis.riskFactors || [],
              optimizationOpportunities: existingAnalysis.optimizationOpportunities || [],
              createdAt: existingAnalysis.createdAt,
              updatedAt: existingAnalysis.updatedAt
            });
          }
        } catch (error) {
          // Skip notes without billing analysis
          continue;
        }
      }

      res.json(billingAnalyses);
    } catch (error) {
      console.error("Failed to fetch billing analyses:", error);
      res.status(500).json({ message: "Failed to fetch billing analyses" });
    }
  });

  app.get("/api/billing-analysis/insights", authenticateToken, requireSubscription,
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('billing'),
    async (req: AuthenticatedRequest, res) => {
    try {
      const { patientId, sessionId, startDate, endDate } = req.query;
      const userId = req.user!.id;
      
      // Get user's authorized patients to enforce data scoping
      const authorizedPatients = await storage.getAllPatients(userId.toString());
      const authorizedPatientIds = authorizedPatients.map(p => String(p.id));
      
      // If specific patientId requested, verify user has access
      if (patientId && !authorizedPatientIds.includes(String(patientId))) {
        return res.status(403).json({ message: "Unauthorized access to patient data" });
      }
      
      // Get SOAP notes, limited to user's authorized patients
      let soapNotes: any[] = [];
      const targetPatientIds = patientId ? [String(patientId)] : authorizedPatientIds;
      
      for (const pid of targetPatientIds) {
        try {
          const patientNotes = await storage.getSoapNotesByPatient(pid);
          // Filter by date range and sessionId if specified
          const filteredNotes = patientNotes.filter(note => {
            if (sessionId && note.sessionId !== sessionId) return false;
            if (startDate && new Date(note.createdAt) < new Date(startDate as string)) return false;
            if (endDate && new Date(note.createdAt) > new Date(endDate as string)) return false;
            return true;
          });
          soapNotes.push(...filteredNotes);
        } catch (error) {
          // Skip patients with errors
          continue;
        }
      }
      
      // Limit results  
      soapNotes = soapNotes.slice(0, 100);

      const analyses = [];
      for (const note of soapNotes) {
        try {
          const existingAnalysis = await storage.getBillingAnalysis(note.id);
          if (existingAnalysis) {
            analyses.push({
              revenueEstimate: existingAnalysis.revenueEstimate ? existingAnalysis.revenueEstimate / 100 : 0,
              complianceScore: existingAnalysis.complianceScore || 85,
              documentationGaps: existingAnalysis.documentationGaps || [],
              recommendations: existingAnalysis.recommendations || []
            });
          }
        } catch (error) {
          continue;
        }
      }
      
      if (analyses.length === 0) {
        return res.json({
          totalRevenue: 0,
          averageCompliance: 0,
          totalNotes: 0,
          commonGaps: [],
          topRecommendations: [],
          monthlyTrend: 0,
          riskScore: 0,
          opportunityValue: 0
        });
      }

      // Calculate insights
      const totalRevenue = analyses.reduce((sum, a) => sum + (a.revenueEstimate || 0), 0);
      const averageCompliance = analyses.reduce((sum, a) => sum + (a.complianceScore || 0), 0) / analyses.length;
      const totalNotes = analyses.length;

      // Common gaps analysis
      const gapsMap = new Map<string, number>();
      analyses.forEach(a => {
        a.documentationGaps?.forEach((gap: string) => {
          gapsMap.set(gap, (gapsMap.get(gap) || 0) + 1);
        });
      });
      const commonGaps = Array.from(gapsMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([gap]) => gap);

      // Top recommendations analysis
      const recsMap = new Map<string, number>();
      analyses.forEach(a => {
        a.recommendations?.forEach((rec: string) => {
          recsMap.set(rec, (recsMap.get(rec) || 0) + 1);
        });
      });
      const topRecommendations = Array.from(recsMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([rec]) => rec);

      // Calculate opportunity value (simplified for now)
      const opportunityValue = analyses.reduce((sum, a) => {
        const currentValue = a.revenueEstimate || 0;
        const potentialIncrease = currentValue * 0.15; // Assume 15% potential increase
        return sum + potentialIncrease;
      }, 0);

      const insights = {
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        averageCompliance: Math.round(averageCompliance * 100) / 100,
        totalNotes,
        commonGaps,
        topRecommendations,
        monthlyTrend: 5.2, // Mock trend for now
        riskScore: Math.max(0, 100 - averageCompliance),
        opportunityValue: Math.round(opportunityValue * 100) / 100
      };

      res.json(insights);
    } catch (error) {
      console.error("Failed to generate billing insights:", error);
      res.status(500).json({ message: "Failed to generate billing insights" });
    }
  });

  app.post("/api/billing-analysis/bulk", authenticateToken, requireSubscription,
    authenticateToken,
    rbac.requirePermission(Permission.CREATE_PATIENTS),
    logPhiAccess('billing'),
    async (req: AuthenticatedRequest, res) => {
    try {
      const { patientId, analysisType = "comprehensive", timeRange = "30" } = req.body;
      const userId = req.user!.id;
      
      // Get user's authorized patients to enforce data scoping
      const authorizedPatients = await storage.getAllPatients(userId.toString());
      const authorizedPatientIds = authorizedPatients.map(p => String(p.id));
      
      // If specific patientId requested, verify user has access
      if (patientId && !authorizedPatientIds.includes(patientId)) {
        return res.status(403).json({ message: "Unauthorized access to patient data" });
      }
      
      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(endDate.getDate() - parseInt(timeRange));

      // Get SOAP notes, limited to user's authorized patients
      let soapNotes: any[] = [];
      const targetPatientIds = patientId ? [patientId] : authorizedPatientIds;
      
      for (const pid of targetPatientIds) {
        try {
          const patientNotes = await storage.getSoapNotesByPatient(pid);
          // Filter by date range
          const filteredNotes = patientNotes.filter(note => {
            const noteDate = new Date(note.createdAt);
            return noteDate >= startDate && noteDate <= endDate;
          });
          soapNotes.push(...filteredNotes);
        } catch (error) {
          // Skip patients with errors
          continue;
        }
      }
      
      // Limit results
      soapNotes = soapNotes.slice(0, 50);

      let analysisCount = 0;
      for (const note of soapNotes) {
        try {
          // Check if billing analysis already exists
          const existingAnalysis = await storage.getBillingAnalysis(note.id);
          if (existingAnalysis) {
            continue; // Skip if already analyzed
          }

          // Generate billing analysis using the medical coding engine
          const { medicalCodingEngine } = await import("./services/medical-coding-engine");
          const billingAnalysis = await medicalCodingEngine.analyzeBilling(note);
          
          // Store the analysis
          await storage.createBillingAnalysis({
            ...billingAnalysis,
            analysisType
          });

          analysisCount++;
        } catch (error) {
          console.error(`Failed to analyze note ${note.id}:`, error);
          // Continue with other notes
          continue;
        }
      }

      res.json({
        message: `Generated ${analysisCount} billing analyses`,
        analysisCount,
        totalNotesProcessed: soapNotes.length
      });
    } catch (error) {
      console.error("Bulk billing analysis error:", error);
      res.status(500).json({ message: "Failed to generate bulk billing analysis" });
    }
  });

  // Generate billing analysis for SOAP note
  app.post("/api/soap-notes/:id/billing-analysis", authenticateToken, requireSubscription,
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('soap_note'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { id } = req.params;
        const { analysisType = 'comprehensive' } = req.body;

        // Check if SOAP note exists
        const soapNote = await storage.getSoapNote(id);
        if (!soapNote) {
          return res.status(404).json({ message: "SOAP note not found" });
        }

        // TODO: Implement generateBillingAnalysis in FirebaseStorage
        const billingAnalysis = await storage.getBillingAnalysis(id) || {
          id: Date.now().toString(),
          cptCodes: [],
          revenueEstimate: 0,
          analysisType
        };

        await auditLogger.logAction({
          userId: req.user.id.toString(),
          action: 'CREATE',
          resourceType: 'system',
          resourceId: billingAnalysis.id,
          details: { 
            note_id: id,
            analysis_type: analysisType,
            cpt_codes_count: billingAnalysis.cptCodes?.length || 0,
            estimated_revenue: billingAnalysis.revenueEstimate
          }
        });

        res.json(billingAnalysis);
      } catch (error) {
        console.error("Generate billing analysis error:", error);
        res.status(500).json({ message: "Failed to generate billing analysis" });
      }
    }
  );

  // Proofread SOAP note
  app.post("/api/soap-notes/:id/proofread",
    authenticateToken,
    requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('soap_note'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { id } = req.params;
        const { proofreadSOAPNote } = await import("./services/soap-proofreader");

        const soapNote = await storage.getSoapNote(id);
        if (!soapNote) {
          return res.status(404).json({ message: "SOAP note not found" });
        }

        const result = await proofreadSOAPNote({
          subjective: soapNote.subjective,
          objective: soapNote.objective,
          assessment: soapNote.assessment,
          plan: soapNote.plan,
          imaging: soapNote.imaging
        });

        await auditLogger.logAction({
          userId: req.user.id.toString(),
          action: 'VIEW',
          resourceType: 'soap_note',
          resourceId: id,
          details: { 
            proofreading_performed: true,
            issues_found: result.issues.length,
            overall_quality: result.overallQuality
          }
        });

        res.json(result);
      } catch (error) {
        console.error("Proofreading error:", error);
        res.status(500).json({ message: "Failed to proofread SOAP note" });
      }
    }
  );

  // Clinic Note Analyzer - completeness check + billing optimization recommendations
  app.post("/api/soap-notes/:id/analyze", authenticateToken, requireSubscription,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('soap_note'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { id } = req.params;
        let soapNote = await storage.getSoapNote(id);
        if (!soapNote) {
          soapNote = await storage.getSoapNoteBySession(id);
        }
        if (!soapNote) {
          return res.status(404).json({ message: "SOAP note not found" });
        }

        const noteContent = soapNote.structuredNote || [
          soapNote.chiefComplaint ? `Chief Complaint: ${soapNote.chiefComplaint}` : '',
          soapNote.subjective ? `Subjective: ${soapNote.subjective}` : '',
          soapNote.objective ? `Objective: ${soapNote.objective}` : '',
          soapNote.assessment ? `Assessment: ${soapNote.assessment}` : '',
          soapNote.plan ? `Plan: ${soapNote.plan}` : '',
        ].filter(Boolean).join('\n\n');

        const currentCodes = {
          icd: [soapNote.primaryDiagnosis, ...(soapNote.secondaryDiagnoses || [])].filter(Boolean),
          cpt: soapNote.cptCodes || []
        };

        const OpenAI = (await import("openai")).default;
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

        const analysisResponse = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            {
              role: "system",
              content: `You are an expert orthopedic medical documentation auditor and billing optimization consultant. You review SOAP notes for completeness, clinical accuracy, and billing optimization opportunities.

Analyze the provided SOAP note and return a JSON response with:

1. **completenessScore** (0-100): Overall documentation completeness score
2. **missingSections**: Array of objects with { section, description, impact } for any missing or incomplete documentation areas
3. **strengths**: Array of strings highlighting what's done well
4. **billingRecommendations**: Array of objects with { currentCode, recommendedCode, rationale, additionalRevenue, documentationNeeded } for opportunities to code at a higher level
5. **additionalDiagnoses**: Array of objects with { code, description, rationale } for ICD codes that the documentation supports but aren't currently coded
6. **additionalProcedures**: Array of objects with { code, description, rationale } for CPT codes that could be justified with current or enhanced documentation
7. **documentationTips**: Array of strings with specific suggestions to improve the note
8. **mdmLevel**: The supported Medical Decision Making complexity level (Straightforward, Low, Moderate, High) based on the documentation
9. **suggestedEMLevel**: The E/M level (99202-99215) the documentation supports, with explanation

Focus on orthopedic workers' compensation documentation standards. Be specific with code numbers and descriptions.`
            },
            {
              role: "user",
              content: `Analyze this SOAP note for completeness and billing optimization:\n\n${noteContent}\n\nCurrent ICD codes: ${currentCodes.icd.join(', ') || 'None assigned'}\nCurrent CPT codes: ${currentCodes.cpt.join(', ') || 'None assigned'}`
            }
          ],
          response_format: { type: "json_object" },
          temperature: 0.3
        });

        const analysis = JSON.parse(analysisResponse.choices[0].message.content || '{}');

        await auditLogger.logAction({
          userId: req.user.id.toString(),
          action: 'VIEW',
          resourceType: 'soap_note',
          resourceId: id,
          details: {
            clinic_note_analysis: true,
            completeness_score: analysis.completenessScore,
            billing_recommendations_count: analysis.billingRecommendations?.length || 0
          }
        });

        res.json(analysis);
      } catch (error) {
        console.error("Clinic note analysis error:", error);
        res.status(500).json({ message: "Failed to analyze clinic note" });
      }
    }
  );

  // Generate billability enhancement suggestions
  app.post("/api/billing-analysis/enhance-suggestions", authenticateToken, requireSubscription,
    authenticateToken,
    rbac.requirePermission(Permission.READ_OWN_PATIENTS),
    logPhiAccess('billing'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const { sessionId, patientId, soapNoteId } = req.body;

        let soapNote;
        let sessionData;
        let patientData;

        // Get SOAP note data
        if (soapNoteId) {
          soapNote = await storage.getSoapNote(soapNoteId);
        } else if (sessionId) {
          const session = await storage.getSession(sessionId);
          if (session?.transcription?.content) {
            soapNote = {
              structuredNote: session.transcription.content,
              originalTranscript: session.transcription.rawTranscript || ''
            };
          }
        }

        if (!soapNote) {
          return res.status(404).json({ message: "SOAP note or session not found" });
        }

        // Get session data for duration if available
        if (sessionId) {
          sessionData = await storage.getSession(sessionId);
        }

        // Get patient data for age if available
        if (patientId) {
          patientData = await storage.getPatient(patientId);
        }

        // Generate enhancement suggestions using AI Medical Coding Service
        const { aiMedicalCodingService } = await import("./services/ai-medical-coding");
        const suggestions = await aiMedicalCodingService.generateBillabilityEnhancementSuggestions(
          soapNote.structuredNote || soapNote.originalTranscript || '',
          [], // Current codes - TODO: extract from existing billing analysis if available
          'General Consultation', // TODO: determine procedure type
          patientData?.dateOfBirth ? 
            new Date().getFullYear() - new Date(patientData.dateOfBirth).getFullYear() : 
            45, // Default age
          sessionData?.duration || undefined
        );

        await auditLogger.logAction({
          userId: req.user.id.toString(),
          action: 'READ',
          resourceType: 'system',
          resourceId: sessionId || soapNoteId,
          details: { 
            session_id: sessionId,
            patient_id: patientId,
            soap_note_id: soapNoteId,
            total_potential_increase: suggestions.totalPotentialIncrease
          }
        });

        res.json(suggestions);
      } catch (error) {
        console.error("Billability enhancement suggestions error:", error);
        res.status(500).json({ message: "Failed to generate enhancement suggestions" });
      }
    }
  );

  // Initialize default contract templates endpoint
  app.post("/api/admin/initialize-contracts", async (req, res) => {
    try {
      // Admin security check (basic)
      const adminKey = req.headers['x-admin-key'];
      if (adminKey !== 'orthomate-admin-2024') {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const contractsToCreate = [
        {
          name: "Terms of Service",
          type: "terms_of_service",
          version: "1.0",
          content: `**ORTHOMATE AI PRO TERMS OF SERVICE**

Effective Date: ${new Date().toLocaleDateString()}
Last Updated: ${new Date().toLocaleDateString()}

**1. ACCEPTANCE OF TERMS**
By accessing or using OrthoPal AI Pro ("Service"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree, do not use the Service.

**2. DESCRIPTION OF SERVICE**
OrthoPal AI Pro is a cloud-based medical transcription and clinical decision support platform designed for healthcare providers. The Service includes real-time speech-to-text, AI-powered SOAP note generation, clinical analytics, and billing optimization tools.

**3. LICENSE GRANT**
Subject to these Terms, we grant you a limited, non-exclusive, non-transferable, revocable license to access and use the Service for your internal healthcare operations.

**4. USER RESTRICTIONS**
You may not:
a) Reverse engineer, decompile, or disassemble the Service
b) Resell, sublicense, or distribute the Service
c) Use the Service for patient-facing diagnosis without independent clinical validation
d) Share login credentials or allow unauthorized access
e) Use the Service for any unlawful purpose
f) Attempt to circumvent usage limitations or security measures

**5. CLINICAL USE AND MEDICAL DISCLAIMER**
a) **CLINICAL DECISION SUPPORT**: The Service provides clinical decision support tools that require independent professional judgment
b) **NOT MEDICAL ADVICE**: The Service does not provide medical advice, diagnosis, or treatment recommendations
c) **PROFESSIONAL RESPONSIBILITY**: You remain solely responsible for all clinical decisions and patient care
d) **VALIDATION REQUIRED**: All AI-generated content must be reviewed and validated by qualified healthcare professionals
e) **NO PATIENT-FACING USE**: The Service is not intended for direct patient interaction without clinician oversight

**6. SUBSCRIPTION AND PAYMENT**
a) Subscriptions are billed monthly at $150 per provider
b) Payment processing is handled by Stripe
c) Fees are non-refundable except as required by law
d) We may suspend Service for non-payment after 15 days notice
e) You may cancel at any time; cancellation takes effect at end of current billing period

**7. PHI AND DATA HANDLING**
a) Use of Protected Health Information is governed by our Business Associate Agreement
b) Our Privacy Policy describes additional data collection and use practices
c) You are responsible for obtaining necessary patient consents
d) Data retention policies are specified in your Service Agreement

**8. INTELLECTUAL PROPERTY**
a) All rights in the Service remain with ATTUM MEDICAL INC.
b) You retain ownership of your input data and content
c) You grant us a license to use your data to provide and improve the Service
d) Feedback you provide becomes our intellectual property

**9. UPTIME AND AVAILABILITY**
a) We strive for 99.9% uptime but do not guarantee uninterrupted service
b) Scheduled maintenance will be announced in advance when possible
c) We are not liable for service interruptions or data loss

**10. WARRANTIES AND DISCLAIMERS**
a) THE SERVICE IS PROVIDED "AS IS" WITHOUT WARRANTY OF ANY KIND
b) WE DISCLAIM ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY AND FITNESS FOR PARTICULAR PURPOSE
c) WE DO NOT WARRANT CLINICAL ACCURACY, PATIENT SAFETY, OR REGULATORY COMPLIANCE
d) You are responsible for validating all outputs before clinical use

**11. LIMITATION OF LIABILITY**
a) Our total liability is limited to fees paid in the prior 12 months
b) WE ARE NOT LIABLE FOR INDIRECT, INCIDENTAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES
c) WE ARE NOT LIABLE FOR PATIENT HARM, MALPRACTICE CLAIMS, OR REGULATORY VIOLATIONS
d) Some jurisdictions do not allow liability limitations, so these may not apply to you

**12. INDEMNIFICATION**
You agree to indemnify and hold us harmless from claims arising from your use of the Service, violation of these Terms, or violation of applicable laws.

**13. TERMINATION**
a) Either party may terminate with 30 days written notice
b) We may terminate immediately for material breach
c) Upon termination, your access ceases and we may delete your data per our retention policy

**14. GOVERNING LAW AND DISPUTES**
a) These Terms are governed by California law
b) Disputes will be resolved through binding arbitration in California
c) Class action lawsuits are waived

**15. CHANGES TO TERMS**
We may modify these Terms with 30 days notice. Continued use constitutes acceptance of modified Terms.

**16. CONTACT INFORMATION**
For questions about these Terms, contact us at **drbasem@orthopal.care**.`,
          isActive: true,
          effectiveDate: new Date()
        },
        {
          name: "Business Associate Agreement",
          type: "business_associate_agreement",
          version: "1.0",
          content: `**BUSINESS ASSOCIATE AGREEMENT**

This Business Associate Agreement ("BAA") is entered into between the healthcare provider ("Covered Entity") and ATTUM MEDICAL INC. ("Business Associate") to ensure compliance with HIPAA Privacy and Security Rules.

**1. DEFINITIONS**
All capitalized terms have meanings set forth in 45 CFR §§ 160.103 and 164.501, including "PHI," "HIPAA Rules," "Required by Law," "Secretary," and "Security Incident."

**2. BUSINESS ASSOCIATE OBLIGATIONS**
Business Associate agrees to:
a) Use and disclose PHI only as permitted by this BAA or as required by law
b) Implement appropriate safeguards to prevent unauthorized use or disclosure of PHI
c) Report any Security Incidents or breaches to Covered Entity within 24 hours of discovery
d) Ensure any subcontractors that create, receive, maintain, or transmit PHI agree to the same restrictions
e) Return or destroy all PHI upon termination of this Agreement

**3. PERMITTED USES AND DISCLOSURES**
Business Associate may use and disclose PHI only to:
a) Provide the transcription and clinical decision support services as specified
b) Perform Business Associate's legal obligations under the Agreement
c) Provide Data Aggregation services if specified in the Service Agreement

**4. PROHIBITED USES AND DISCLOSURES**
Business Associate may not:
a) Use or disclose PHI for marketing purposes
b) Sell PHI or receive direct or indirect remuneration for PHI
c) Create de-identified datasets without express written authorization

**5. SECURITY SAFEGUARDS**
Business Associate will implement administrative, physical, and technical safeguards including:
a) Access controls and unique user identification
b) Encryption of PHI at rest and in transit (AES-256-GCM)
c) Audit controls and integrity protections
d) Transmission security and automatic logoff
e) Regular security risk assessments and staff training

**6. ACCESS AND AMENDMENT RIGHTS**
a) Business Associate will provide access to PHI in a Designated Record Set within 30 days of request
b) Business Associate will incorporate amendments to PHI as directed by Covered Entity
c) Business Associate will provide an accounting of PHI disclosures upon request

**7. BREACH NOTIFICATION**
Business Associate will:
a) Report any breach of unsecured PHI within 24 hours of discovery
b) Investigate the breach and provide detailed incident reports
c) Cooperate with breach notification requirements to individuals and HHS
d) Bear the cost of breach response unless caused by Covered Entity

**8. AUDIT AND COMPLIANCE**
a) Covered Entity may audit Business Associate's compliance with this BAA
b) Business Associate will provide documentation and access as requested
c) Business Associate will remedy any non-compliance within 30 days

**9. TERM AND TERMINATION**
a) This BAA remains in effect while Business Associate provides services
b) Either party may terminate for material breach with 30 days cure period
c) Upon termination, Business Associate will return or destroy all PHI

**10. DATA RETENTION AND DESTRUCTION**
a) PHI will be retained for the minimum period required for business purposes
b) Medical records are retained for 7 years per HIPAA requirements
c) All data is securely destroyed using NIST 800-88 standards

**11. LIMITATION OF LIABILITY**
Business Associate's total liability for HIPAA violations is limited to $1,000,000 per incident, except for willful violations or criminal conduct.

**12. GOVERNING LAW**
This BAA is governed by HIPAA regulations and California state law.

**13. CONTACT FOR HIPAA MATTERS**
For questions about this BAA or to report HIPAA concerns, contact our Privacy Officer at **drbasem@orthopal.care**.`,
          isActive: true,
          effectiveDate: new Date()
        },
        {
          name: "Pilot Agreement",
          type: "pilot_agreement",
          version: "1.0",
          content: `**ORTHOMATE AI PRO PILOT AGREEMENT**

This Pilot Agreement ("Agreement") is entered into between ATTUM MEDICAL INC. ("OrthoPal") and the healthcare provider ("Participant") for participation in the OrthoPal AI Pro Beta Program.

**1. PILOT PROGRAM OVERVIEW**
a) This is a limited pilot program to test OrthoPal AI Pro in real clinical settings
b) The pilot period is 90 days from account activation
c) Pilot participation is complimentary during the trial period
d) Features and functionality may change during the pilot

**2. PILOT OBJECTIVES**
a) Evaluate clinical workflow integration and usability
b) Test accuracy of AI-generated clinical documentation
c) Assess billing optimization and coding suggestions
d) Gather feedback for product improvement

**3. PARTICIPANT OBLIGATIONS**
Participant agrees to:
a) Use the Service for legitimate clinical documentation in orthopedic practice
b) Provide feedback on accuracy, usability, and clinical integration
c) Report any technical issues or concerns promptly
d) Participate in periodic surveys and interviews
e) Maintain strict patient confidentiality and HIPAA compliance

**4. PILOT FEATURES AND LIMITATIONS**
a) All features of OrthoPal AI Pro are available during the pilot
b) Service levels and uptime guarantees are reduced during testing
c) Data may be analyzed for product improvement (in de-identified form)
d) Features may be modified or removed based on pilot results

**5. CLINICAL VALIDATION REQUIRED**
a) All AI-generated content must be reviewed and validated by qualified physicians
b) Participant retains full responsibility for all clinical decisions
c) The Service provides clinical decision support only, not medical advice
d) Independent professional judgment is required for all patient care

**6. FEEDBACK AND INTELLECTUAL PROPERTY**
a) Feedback provided becomes property of OrthoPal for product improvement
b) Participant grants OrthoPal license to use feedback and suggestions
c) Aggregate usage data may be collected for product analytics
d) Individual patient data remains confidential and is not shared

**7. POST-PILOT TRANSITION**
a) At pilot completion, Participant may subscribe to the full service
b) Regular pricing ($150/month) applies after pilot period
c) 30-day notice will be provided before pilot termination
d) Data export options will be provided if Participant does not continue

**8. HIPAA AND DATA PROTECTION**
a) All pilot activities are governed by the Business Associate Agreement
b) Enhanced logging and monitoring may be in place during pilot
c) De-identified data may be used for product improvement and research
d) Individual patient data is never shared or used for non-clinical purposes

**9. PILOT TERMINATION**
Either party may terminate pilot participation with 7 days notice. Upon termination:
a) Access to the Service ceases immediately
b) Data export options are provided for 30 days
c) Confidentiality obligations survive termination

**10. NO WARRANTIES**
a) The Service is provided "AS IS" during the pilot period
b) No warranties of clinical accuracy or patient safety are provided
c) Enhanced support may be available but is not guaranteed
d) Participant assumes all risks of pilot participation

**11. LIMITATION OF LIABILITY**
a) OrthoPal's liability is limited to $10,000 during the pilot period
b) No liability for patient harm, clinical decisions, or data loss
c) Participant is responsible for maintaining adequate malpractice insurance

**12. PILOT COMPLIANCE**
a) Pilot activities must comply with all applicable laws and regulations
b) Professional licensing and credentialing requirements remain in effect
c) Institutional policies and procedures must be followed

**13. CONTACT INFORMATION**
For questions about pilot participation or to report issues, contact **drbasem@orthopal.care**.

**14. CONFIDENTIALITY**
Details of pilot participation, including performance metrics and feedback, are confidential between the parties.`,
          isActive: true,
          effectiveDate: new Date()
        }
      ];

      const createdContracts = [];
      for (const contractData of contractsToCreate) {
        // Check if contract already exists
        const existing = await storage.getActiveContractByType(contractData.type);
        if (!existing) {
          const contract = await storage.createContractTemplate(contractData);
          createdContracts.push(contract);
        } else {
          createdContracts.push(existing);
        }
      }

      res.json({
        success: true,
        message: "Contract templates initialized",
        contracts: createdContracts
      });
    } catch (error) {
      console.error("Contract initialization failed:", error);
      res.status(500).json({ error: "Failed to initialize contracts" });
    }
  });

  // ========== AI STYLE LEARNING ENDPOINTS ==========
  
  // Get user's writing style profile
  app.get("/api/style-profile", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const profileId = req.query.profileId as string | undefined;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      const styleProfile = await storage.getWritingStyleProfile(userId.toString(), profileId);
      
      if (!styleProfile) {
        return res.status(404).json({ error: "No style profile found" });
      }
      
      res.json(styleProfile);
    } catch (error) {
      console.error("Error fetching style profile:", error);
      res.status(500).json({ error: "Failed to fetch style profile" });
    }
  });
  
  // Trigger manual style learning (admin or when user enables AI learning)
  app.post("/api/style-profile/learn", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { profileId } = req.body;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      // Import here to avoid circular dependency
      const { backgroundJobService } = await import("./services/background-jobs");
      
      // Schedule learning job (async, doesn't block response)
      await backgroundJobService.scheduleStyleLearningJob(userId.toString(), profileId);
      
      res.json({ 
        success: true, 
        message: "Style learning job scheduled. This may take a few minutes." 
      });
    } catch (error) {
      console.error("Error scheduling style learning:", error);
      res.status(500).json({ error: "Failed to schedule style learning" });
    }
  });
  
  // Get job queue status (for monitoring/debugging)
  app.get("/api/style-profile/job-status", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { backgroundJobService } = await import("./services/background-jobs");
      const status = backgroundJobService.getQueueStatus();
      res.json(status);
    } catch (error) {
      console.error("Error fetching job status:", error);
      res.status(500).json({ error: "Failed to fetch job status" });
    }
  });

  // ========== COLLABORATIVE CARE NETWORK ENDPOINTS ==========

  // Get user's care team members
  app.get("/api/care-team", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const members = await storage.getCareTeamMembers(userId.toString());
      res.json(members);
    } catch (error) {
      console.error("Error fetching care team:", error);
      res.status(500).json({ error: "Failed to fetch care team" });
    }
  });

  // Add a care team member
  app.post("/api/care-team", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = addCareTeamMemberApiSchema.parse(req.body);
      
      // Verify member user exists
      const memberUser = await storage.getUser(validatedData.memberUserId);
      if (!memberUser) {
        return res.status(404).json({ error: "Member user not found" });
      }
      
      // Prevent adding self
      if (validatedData.memberUserId === userId.toString()) {
        return res.status(400).json({ error: "Cannot add yourself as a team member" });
      }
      
      const member = await storage.createCareTeamMember({
        id: `ctm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: userId.toString(),
        memberUserId: validatedData.memberUserId,
        memberName: validatedData.memberName,
        memberEmail: validatedData.memberEmail,
        specialization: validatedData.specialization,
        role: validatedData.role,
        permissions: validatedData.permissions,
        status: "active",
        addedAt: new Date()
      });

      res.json(member);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error adding care team member:", error);
      res.status(500).json({ error: "Failed to add care team member" });
    }
  });

  // Update care team member permissions
  app.patch("/api/care-team/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = updateCareTeamMemberApiSchema.parse(req.body);

      const member = await storage.getCareTeamMember(id);
      if (!member || member.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const updated = await storage.updateCareTeamMember(id, validatedData);
      res.json(updated);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error updating care team member:", error);
      res.status(500).json({ error: "Failed to update care team member" });
    }
  });

  // Remove a care team member
  app.delete("/api/care-team/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const member = await storage.getCareTeamMember(id);
      if (!member || member.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.removeCareTeamMember(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error removing care team member:", error);
      res.status(500).json({ error: "Failed to remove care team member" });
    }
  });

  // Get care team invitations sent by user
  app.get("/api/care-team/invitations/sent", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const invitations = await storage.getCareTeamInvitations(userId.toString());
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching invitations:", error);
      res.status(500).json({ error: "Failed to fetch invitations" });
    }
  });

  // Get pending invitations for current user's email
  app.get("/api/care-team/invitations/pending", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userEmail = req.user?.email;
      if (!userEmail) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const invitations = await storage.getPendingInvitations(userEmail);
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching pending invitations:", error);
      res.status(500).json({ error: "Failed to fetch pending invitations" });
    }
  });

  // Create a care team invitation
  app.post("/api/care-team/invitations", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const userName = req.user?.firstName && req.user?.lastName 
        ? `${req.user.firstName} ${req.user.lastName}` 
        : req.user?.email;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = createCareTeamInvitationApiSchema.parse(req.body);
      
      // Prevent self-invites
      if (validatedData.inviteeEmail === req.user?.email) {
        return res.status(400).json({ error: "Cannot invite yourself" });
      }
      
      const invitation = await storage.createCareTeamInvitation({
        id: `inv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        inviterId: userId.toString(),
        inviterName: userName || "",
        inviteeEmail: validatedData.inviteeEmail,
        inviteeName: validatedData.inviteeName,
        specialization: validatedData.specialization,
        role: validatedData.role,
        permissions: validatedData.permissions,
        message: validatedData.message,
        status: "pending",
        createdAt: new Date()
      });

      res.json(invitation);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error creating invitation:", error);
      res.status(500).json({ error: "Failed to create invitation" });
    }
  });

  // Accept a care team invitation
  app.post("/api/care-team/invitations/:id/accept", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const userEmail = req.user?.email;
      const { id } = req.params;
      
      if (!userId || !userEmail) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const invitation = await storage.acceptInvitation(id);
      
      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      if (invitation.inviteeEmail !== userEmail) {
        return res.status(403).json({ error: "This invitation is not for you" });
      }

      // Create the care team member relationship
      await storage.createCareTeamMember({
        id: `ctm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: invitation.inviterId,
        memberUserId: userId.toString(),
        memberName: invitation.inviteeName,
        memberEmail: invitation.inviteeEmail,
        specialization: invitation.specialization,
        role: invitation.role,
        permissions: invitation.permissions,
        status: "active",
        addedAt: new Date()
      });

      res.json({ success: true, invitation });
    } catch (error) {
      console.error("Error accepting invitation:", error);
      res.status(500).json({ error: "Failed to accept invitation" });
    }
  });

  // Reject a care team invitation
  app.post("/api/care-team/invitations/:id/reject", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userEmail = req.user?.email;
      const { id } = req.params;
      
      if (!userEmail) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const invitation = await storage.rejectInvitation(id);
      
      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      if (invitation.inviteeEmail !== userEmail) {
        return res.status(403).json({ error: "This invitation is not for you" });
      }

      res.json({ success: true, invitation });
    } catch (error) {
      console.error("Error rejecting invitation:", error);
      res.status(500).json({ error: "Failed to reject invitation" });
    }
  });

  // Get case comments for a session
  app.get("/api/sessions/:sessionId/comments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { sessionId } = req.params;
      const comments = await storage.getCaseComments(sessionId);
      res.json(comments);
    } catch (error) {
      console.error("Error fetching case comments:", error);
      res.status(500).json({ error: "Failed to fetch case comments" });
    }
  });

  // Get all case comments for a patient
  app.get("/api/patients/:patientId/comments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { patientId } = req.params;
      const comments = await storage.getPatientCaseComments(patientId);
      res.json(comments);
    } catch (error) {
      console.error("Error fetching patient comments:", error);
      res.status(500).json({ error: "Failed to fetch patient comments" });
    }
  });

  // Create a case comment
  app.post("/api/sessions/:sessionId/comments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const userName = req.user?.firstName && req.user?.lastName 
        ? `${req.user.firstName} ${req.user.lastName}` 
        : req.user?.email;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { sessionId } = req.params;
      
      // Validate request body
      const validatedData = createCaseCommentApiSchema.parse(req.body);
      
      // Verify patient exists and user has access
      const patient = await storage.getPatient(validatedData.patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      
      const newComment = await storage.createCaseComment({
        id: `cmt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        sessionId,
        patientId: validatedData.patientId,
        userId: userId.toString(),
        userName: userName || "",
        comment: validatedData.comment,
        isPrivate: validatedData.isPrivate || false,
        mentionedUserIds: validatedData.mentionedUserIds || [],
        createdAt: new Date()
      });

      res.json(newComment);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error creating comment:", error);
      res.status(500).json({ error: "Failed to create comment" });
    }
  });

  // Update a case comment
  app.patch("/api/comments/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = updateCaseCommentApiSchema.parse(req.body);

      const updated = await storage.updateCaseComment(id, validatedData);
      
      if (!updated || updated.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden: You can only update your own comments" });
      }
      
      res.json(updated);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error updating comment:", error);
      res.status(500).json({ error: "Failed to update comment" });
    }
  });

  // Delete a case comment
  app.delete("/api/comments/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.deleteCaseComment(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting comment:", error);
      res.status(500).json({ error: "Failed to delete comment" });
    }
  });

  // Get shared patient access for a patient
  app.get("/api/patients/:patientId/shared-access", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { patientId } = req.params;
      const sharedAccess = await storage.getSharedPatientAccess(patientId);
      res.json(sharedAccess);
    } catch (error) {
      console.error("Error fetching shared access:", error);
      res.status(500).json({ error: "Failed to fetch shared access" });
    }
  });

  // Get patients shared with current user
  app.get("/api/shared-patients", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const sharedPatients = await storage.getPatientsSharedWithUser(userId.toString());
      res.json(sharedPatients);
    } catch (error) {
      console.error("Error fetching shared patients:", error);
      res.status(500).json({ error: "Failed to fetch shared patients" });
    }
  });

  // Share a patient with another provider
  app.post("/api/patients/:patientId/share", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const userName = req.user?.firstName && req.user?.lastName 
        ? `${req.user.firstName} ${req.user.lastName}` 
        : req.user?.email;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { patientId } = req.params;
      
      // Validate request body
      const validatedData = sharePatientApiSchema.parse(req.body);
      
      // Verify patient exists and belongs to user
      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden: You can only share your own patients" });
      }
      
      // Verify sharedWithUser exists
      const sharedWithUser = await storage.getUser(validatedData.sharedWithUserId);
      if (!sharedWithUser) {
        return res.status(404).json({ error: "Shared user not found" });
      }
      
      const sharedAccess = await storage.createSharedPatientAccess({
        id: `spa_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        patientId,
        sharedByUserId: userId.toString(),
        sharedByName: userName || "",
        sharedWithUserId: validatedData.sharedWithUserId,
        sharedWithName: validatedData.sharedWithName,
        sharedWithEmail: validatedData.sharedWithEmail,
        accessLevel: validatedData.accessLevel,
        notes: validatedData.notes,
        sharedAt: new Date()
      });

      res.json(sharedAccess);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error sharing patient:", error);
      res.status(500).json({ error: "Failed to share patient" });
    }
  });

  // Update shared patient access
  app.patch("/api/shared-access/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = updateSharedPatientAccessApiSchema.parse(req.body);
      
      // Get existing shared access to verify ownership
      const existingAccess = await storage.getSharedPatientAccess("");
      const access = existingAccess.find(a => a.id === id);
      
      if (!access) {
        return res.status(404).json({ error: "Shared access not found" });
      }
      
      if (access.sharedByUserId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden: You can only modify access you created" });
      }

      const updated = await storage.updateSharedPatientAccess(id, validatedData);
      res.json(updated);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error updating shared access:", error);
      res.status(500).json({ error: "Failed to update shared access" });
    }
  });

  // Revoke shared patient access
  app.delete("/api/shared-access/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.revokeSharedPatientAccess(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error revoking shared access:", error);
      res.status(500).json({ error: "Failed to revoke shared access" });
    }
  });

  // Update last access time for shared patient
  app.post("/api/shared-access/:id/access", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { id } = req.params;
      await storage.updateLastAccessTime(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating access time:", error);
      res.status(500).json({ error: "Failed to update access time" });
    }
  });

  // ========== OUTCOME TRACKING & PHYSICIAN-SPECIFIC AI ENDPOINTS ==========

  // Get patient outcomes for a patient
  app.get("/api/patients/:patientId/outcomes", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Verify patient belongs to user or is shared with user
      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      
      if (patient.userId !== userId.toString()) {
        // Check if patient is shared with this user
        const sharedAccess = await storage.getPatientsSharedWithUser(userId.toString());
        const hasAccess = sharedAccess.some(access => access.patientId === patientId);
        if (!hasAccess) {
          return res.status(403).json({ error: "Forbidden: You do not have access to this patient" });
        }
      }

      const outcomes = await storage.getPatientOutcomesByPatient(patientId);
      res.json(outcomes);
    } catch (error) {
      console.error("Error fetching patient outcomes:", error);
      res.status(500).json({ error: "Failed to fetch patient outcomes" });
    }
  });

  // Get all outcomes for current user (for analytics)
  app.get("/api/outcomes", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const outcomes = await storage.getPatientOutcomesByUser(userId.toString());
      res.json(outcomes);
    } catch (error) {
      console.error("Error fetching outcomes:", error);
      res.status(500).json({ error: "Failed to fetch outcomes" });
    }
  });

  // Create a patient outcome
  app.post("/api/outcomes", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = createPatientOutcomeApiSchema.parse(req.body);

      // Verify patient exists and belongs to user
      const patient = await storage.getPatient(validatedData.patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden: Patient does not belong to you" });
      }

      const outcomeData = {
        ...validatedData,
        id: `out_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: userId.toString(),
        outcomeDate: new Date(validatedData.outcomeDate),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const outcome = await storage.createPatientOutcome(outcomeData);
      res.json(outcome);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error creating outcome:", error);
      res.status(500).json({ error: "Failed to create outcome" });
    }
  });

  // Update a patient outcome
  app.patch("/api/outcomes/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = updatePatientOutcomeApiSchema.parse(req.body);

      // Verify outcome exists and belongs to user
      const existingOutcome = await storage.getPatientOutcome(id);
      if (!existingOutcome) {
        return res.status(404).json({ error: "Outcome not found" });
      }
      if (existingOutcome.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden: You can only update your own outcomes" });
      }

      const outcome = await storage.updatePatientOutcome(id, validatedData);
      res.json(outcome);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error updating outcome:", error);
      res.status(500).json({ error: "Failed to update outcome" });
    }
  });

  // Get treatment protocols for a patient
  app.get("/api/patients/:patientId/protocols", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Verify patient belongs to user or is shared with user
      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      
      if (patient.userId !== userId.toString()) {
        // Check if patient is shared with this user
        const sharedAccess = await storage.getPatientsSharedWithUser(userId.toString());
        const hasAccess = sharedAccess.some(access => access.patientId === patientId);
        if (!hasAccess) {
          return res.status(403).json({ error: "Forbidden: You do not have access to this patient" });
        }
      }

      const protocols = await storage.getTreatmentProtocolsByPatient(patientId);
      res.json(protocols);
    } catch (error) {
      console.error("Error fetching treatment protocols:", error);
      res.status(500).json({ error: "Failed to fetch treatment protocols" });
    }
  });

  // Create a treatment protocol
  app.post("/api/protocols", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = createTreatmentProtocolApiSchema.parse(req.body);

      // Verify patient exists and belongs to user
      const patient = await storage.getPatient(validatedData.patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden: Patient does not belong to you" });
      }

      const protocolData = {
        ...validatedData,
        id: `prot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: userId.toString(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const protocol = await storage.createTreatmentProtocol(protocolData);
      res.json(protocol);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error creating protocol:", error);
      res.status(500).json({ error: "Failed to create protocol" });
    }
  });

  // Get physician decisions for current user
  app.get("/api/physician-decisions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { limit } = req.query;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const decisions = await storage.getPhysicianDecisionsByUser(
        userId.toString(),
        limit ? parseInt(limit as string) : undefined
      );
      res.json(decisions);
    } catch (error) {
      console.error("Error fetching physician decisions:", error);
      res.status(500).json({ error: "Failed to fetch physician decisions" });
    }
  });

  // Create a physician decision
  app.post("/api/physician-decisions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Validate request body
      const validatedData = createPhysicianDecisionApiSchema.parse(req.body);

      // Verify patient exists and belongs to user or is shared with user
      const patient = await storage.getPatient(validatedData.patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        // Check if patient is shared with this user
        const sharedAccess = await storage.getPatientsSharedWithUser(userId.toString());
        const hasAccess = sharedAccess.some(access => access.patientId === validatedData.patientId);
        if (!hasAccess) {
          return res.status(403).json({ error: "Forbidden: You do not have access to this patient" });
        }
      }

      const decisionData = {
        ...validatedData,
        id: `dec_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        userId: userId.toString(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const decision = await storage.createPhysicianDecision(decisionData);
      res.json(decision);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid input", details: error.errors });
      }
      console.error("Error creating decision:", error);
      res.status(500).json({ error: "Failed to create decision" });
    }
  });

  // Get anonymized outcome analytics
  app.get("/api/analytics/outcomes", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { treatmentType, diagnosis, minFollowUpWeeks } = req.query;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const filters: any = {};
      if (treatmentType) filters.treatmentType = treatmentType as string;
      if (diagnosis) filters.diagnosis = diagnosis as string;
      if (minFollowUpWeeks) filters.minFollowUpWeeks = parseInt(minFollowUpWeeks as string);

      const data = await storage.getAnonymizedOutcomeData(filters);
      res.json(data);
    } catch (error) {
      console.error("Error fetching analytics:", error);
      res.status(500).json({ error: "Failed to fetch analytics" });
    }
  });

  // Predict treatment outcome
  app.post("/api/predict/outcome", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { outcomePredictionService } = await import("./services/outcome-prediction");
      const prediction = await outcomePredictionService.predictOutcome({
        ...req.body,
        userId: userId.toString(),
      });

      res.json(prediction);
    } catch (error) {
      console.error("Error predicting outcome:", error);
      res.status(500).json({ error: "Failed to predict outcome" });
    }
  });

  // Compare treatment options
  app.post("/api/predict/compare-treatments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { outcomePredictionService } = await import("./services/outcome-prediction");
      const recommendations = await outcomePredictionService.compareTreatmentOptions({
        ...req.body,
        userId: userId.toString(),
      });

      res.json(recommendations);
    } catch (error) {
      console.error("Error comparing treatments:", error);
      res.status(500).json({ error: "Failed to compare treatments" });
    }
  });

  // Analyze physician decision patterns
  app.get("/api/analytics/physician-patterns", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { outcomePredictionService } = await import("./services/outcome-prediction");
      const analysis = await outcomePredictionService.analyzePhysicianPatterns(userId.toString());

      res.json(analysis);
    } catch (error) {
      console.error("Error analyzing physician patterns:", error);
      res.status(500).json({ error: "Failed to analyze physician patterns" });
    }
  });

  // ===== COMPREHENSIVE ANALYTICS DASHBOARD ENDPOINTS =====
  
  // Get provider performance metrics
  app.get("/api/analytics/provider-performance", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Parse time range from query params
      const startDate = req.query.start ? new Date(req.query.start as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const endDate = req.query.end ? new Date(req.query.end as string) : new Date();

      const { advancedAnalyticsService } = await import("./services/advanced-analytics");
      const metrics = await advancedAnalyticsService.generateProviderPerformanceReport(
        userId.toString(),
        { start: startDate, end: endDate }
      );

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'READ',
        resourceType: 'analytics',
        details: { type: 'provider_performance', timeRange: { start: startDate, end: endDate } },
      });

      res.json(metrics);
    } catch (error) {
      console.error("Error fetching provider performance:", error);
      res.status(500).json({ error: "Failed to fetch provider performance metrics" });
    }
  });

  // Get outcome analytics
  app.get("/api/analytics/outcome-analytics", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Parse time range from query params
      const startDate = req.query.start ? new Date(req.query.start as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const endDate = req.query.end ? new Date(req.query.end as string) : new Date();

      const { advancedAnalyticsService } = await import("./services/advanced-analytics");
      const analytics = await advancedAnalyticsService.generateOutcomeAnalytics(
        userId.toString(),
        { start: startDate, end: endDate }
      );

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'READ',
        resourceType: 'analytics',
        details: { type: 'outcome_analytics', timeRange: { start: startDate, end: endDate } },
      });

      res.json(analytics);
    } catch (error) {
      console.error("Error fetching outcome analytics:", error);
      res.status(500).json({ error: "Failed to fetch outcome analytics" });
    }
  });

  // Get collaboration statistics
  app.get("/api/analytics/collaboration-stats", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { advancedAnalyticsService } = await import("./services/advanced-analytics");
      const stats = await advancedAnalyticsService.generateCollaborationStats(userId.toString());

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'READ',
        resourceType: 'analytics',
        details: { type: 'collaboration_stats' },
      });

      res.json(stats);
    } catch (error) {
      console.error("Error fetching collaboration stats:", error);
      res.status(500).json({ error: "Failed to fetch collaboration statistics" });
    }
  });

  // Get clinical insights report
  app.get("/api/analytics/clinical-insights", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Parse time range from query params
      const startDate = req.query.start ? new Date(req.query.start as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const endDate = req.query.end ? new Date(req.query.end as string) : new Date();

      const { advancedAnalyticsService } = await import("./services/advanced-analytics");
      const insights = await advancedAnalyticsService.generateClinicalInsightsReport(
        userId.toString(),
        { start: startDate, end: endDate }
      );

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'READ',
        resourceType: 'analytics',
        details: { type: 'clinical_insights', timeRange: { start: startDate, end: endDate } },
      });

      res.json(insights);
    } catch (error) {
      console.error("Error fetching clinical insights:", error);
      res.status(500).json({ error: "Failed to fetch clinical insights" });
    }
  });

  // ======================
  // SCHEDULING SYSTEM ROUTES
  // ======================

  // Get all appointments for user
  app.get("/api/appointments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const userAppointments = await storage.getAppointmentsByUser(userId.toString());
      const systemAppointments = await storage.getAppointmentsByUser('system');
      const allAppointments = [...userAppointments, ...systemAppointments.filter(
        (sa: any) => !userAppointments.some((ua: any) => ua.id === sa.id)
      )];
      
      await auditLogger.logAction({
        userId: userId.toString(),
        action: 'READ',
        resourceType: 'appointments',
        details: { count: allAppointments.length },
      });

      res.json(allAppointments);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      res.status(500).json({ error: "Failed to fetch appointments" });
    }
  });

  // Get single appointment
  app.get("/api/appointments/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      if (appointment.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'READ',
        resourceType: 'appointment',
        resourceId: appointment.id,
      });

      res.json(appointment);
    } catch (error) {
      console.error("Error fetching appointment:", error);
      res.status(500).json({ error: "Failed to fetch appointment" });
    }
  });

  // Create appointment
  app.post("/api/appointments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createAppointmentApiSchema.parse(req.body);
      const profileId = req.body.profileId || null;

      const requestedDate = new Date(validatedData.appointmentDate);
      const duration = validatedData.duration || 30;
      const requestedEndTime = new Date(requestedDate.getTime() + duration * 60000);

      // Get user's profile settings for max bookings per slot (default: 1 = no double booking)
      const userProfiles = await storage.getUserProfiles(userId.toString());
      const userProfile = userProfiles.find(p => p.isDefault) || userProfiles[0];
      const profileSettings = (userProfile?.settings as any) || {};
      // Validate and constrain maxBookingsPerSlot to 1-3 range
      let maxBookingsPerSlot = parseInt(profileSettings.maxBookingsPerSlot) || 1;
      if (isNaN(maxBookingsPerSlot) || maxBookingsPerSlot < 1) maxBookingsPerSlot = 1;
      if (maxBookingsPerSlot > 3) maxBookingsPerSlot = 3;

      // CONFLICT DETECTION: Count overlapping appointments
      // Check ALL non-cancelled appointments (including scheduled, confirmed, completed)
      const existingAppointments = await storage.getAppointmentsByUser(userId.toString());
      const overlappingCount = existingAppointments.filter(apt => {
        // Only skip cancelled and no_show appointments
        if (apt.status === 'cancelled' || apt.status === 'no_show') {
          return false;
        }
        
        const aptStart = new Date(apt.appointmentDate);
        const aptEnd = new Date(aptStart.getTime() + (apt.duration || 30) * 60000);
        
        // Check for ANY time overlap (full or partial)
        return (
          (requestedDate >= aptStart && requestedDate < aptEnd) || // Starts during existing appointment
          (requestedEndTime > aptStart && requestedEndTime <= aptEnd) || // Ends during existing appointment
          (requestedDate < aptStart && requestedEndTime > aptEnd) // Completely overlaps existing appointment
        );
      }).length;

      // Only block if we've reached the maximum allowed bookings for this slot
      if (overlappingCount >= maxBookingsPerSlot) {
        const bookingType = maxBookingsPerSlot === 1 ? 'single' : maxBookingsPerSlot === 2 ? 'double' : 'triple';
        return res.status(409).json({ 
          error: `Schedule limit reached. You allow ${bookingType} booking (max ${maxBookingsPerSlot}) and ${overlappingCount} appointment(s) already exist at this time.`,
          code: "APPOINTMENT_CONFLICT",
          currentBookings: overlappingCount,
          maxAllowed: maxBookingsPerSlot
        });
      }

      // CONFLICT DETECTION: Check for blockouts (full/partial overlap)
      const blockouts = await storage.getBlockoutsByUser(userId.toString());
      const hasBlockout = blockouts.some(blockout => {
        const blockoutStart = new Date(blockout.startDateTime);
        const blockoutEnd = new Date(blockout.endDateTime);
        
        // Check for ANY time overlap with blockout period
        return (
          (requestedDate >= blockoutStart && requestedDate < blockoutEnd) || // Starts during blockout
          (requestedEndTime > blockoutStart && requestedEndTime <= blockoutEnd) || // Ends during blockout
          (requestedDate < blockoutStart && requestedEndTime > blockoutEnd) // Completely overlaps blockout
        );
      });

      if (hasBlockout) {
        return res.status(409).json({ 
          error: "Cannot schedule during blocked time (vacation, meeting, or surgery).",
          code: "BLOCKOUT_CONFLICT"
        });
      }

      // AI-scheduled appointments require staff review
      const scheduledBy = req.body.scheduledBy || 'manual';
      const requiresReview = scheduledBy === 'ai_agent' || scheduledBy === 'elevenlabs_agent';

      const appointment = await storage.createAppointment({
        ...validatedData,
        userId: userId.toString(),
        profileId,
        appointmentDate: requestedDate,
        duration,
        status: 'scheduled',
        scheduledBy,
        confirmationSent: false,
        reminderSent: false,
        staffReviewed: !requiresReview, // Auto-approve manual appointments
      });

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'CREATE',
        resourceType: 'appointment',
        resourceId: appointment.id,
        details: { patientName: appointment.patientName, appointmentType: appointment.appointmentType, scheduledBy },
      });

      res.status(201).json(appointment);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating appointment:", error);
      res.status(500).json({ error: "Failed to create appointment" });
    }
  });

  // Update appointment
  app.patch("/api/appointments/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      if (appointment.userId !== userId.toString() && appointment.userId !== 'system') {
        return res.status(403).json({ error: "Forbidden" });
      }

      const validatedData = updateAppointmentApiSchema.parse(req.body);
      
      // Staff review handling
      if (validatedData.staffReviewed && !appointment.staffReviewed) {
        (validatedData as any).staffReviewedBy = userId.toString();
        (validatedData as any).staffReviewedAt = new Date();
      }

      const updated = await storage.updateAppointment(req.params.id, validatedData);

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'UPDATE',
        resourceType: 'appointment',
        resourceId: req.params.id,
        details: { updates: Object.keys(validatedData) },
      });

      res.json(updated);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error updating appointment:", error);
      res.status(500).json({ error: "Failed to update appointment" });
    }
  });

  // Approve AI-scheduled appointment (dedicated staff review endpoint)
  app.post("/api/appointments/:id/approve", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      // Verify appointment belongs to this user
      if (appointment.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      if (appointment.scheduledBy !== 'ai_agent' && appointment.scheduledBy !== 'elevenlabs_agent') {
        return res.status(400).json({ error: "Only AI-scheduled appointments require approval" });
      }

      // Already reviewed
      if (appointment.staffReviewed) {
        return res.status(400).json({ error: "Appointment already reviewed" });
      }

      const updated = await storage.updateAppointment(req.params.id, {
        staffReviewed: true,
        staffReviewedBy: userId.toString(),
        staffReviewedAt: new Date(),
        status: 'confirmed',
      });

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'APPROVE',
        resourceType: 'appointment',
        resourceId: req.params.id,
        details: { action: 'staff_approved', previousStatus: appointment.status },
      });

      res.json(updated);
    } catch (error) {
      console.error("Error approving appointment:", error);
      res.status(500).json({ error: "Failed to approve appointment" });
    }
  });

  // Reject AI-scheduled appointment (dedicated staff review endpoint)
  app.post("/api/appointments/:id/reject", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      // Verify appointment belongs to this user
      if (appointment.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      if (appointment.scheduledBy !== 'ai_agent' && appointment.scheduledBy !== 'elevenlabs_agent') {
        return res.status(400).json({ error: "Only AI-scheduled appointments can be rejected" });
      }

      // Already reviewed
      if (appointment.staffReviewed) {
        return res.status(400).json({ error: "Appointment already reviewed" });
      }

      const updated = await storage.updateAppointment(req.params.id, {
        staffReviewed: true,
        staffReviewedBy: userId.toString(),
        staffReviewedAt: new Date(),
        status: 'cancelled',
      });

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'REJECT',
        resourceType: 'appointment',
        resourceId: req.params.id,
        details: { action: 'staff_rejected', previousStatus: appointment.status },
      });

      res.json(updated);
    } catch (error) {
      console.error("Error rejecting appointment:", error);
      res.status(500).json({ error: "Failed to reject appointment" });
    }
  });

  // Delete appointment
  app.delete("/api/appointments/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      if (appointment.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.deleteAppointment(req.params.id);

      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        action: 'DELETE',
        resourceType: 'appointment',
        resourceId: req.params.id,
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting appointment:", error);
      res.status(500).json({ error: "Failed to delete appointment" });
    }
  });

  // Get schedule availability
  app.get("/api/schedule/availability", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const availability = await storage.getScheduleAvailabilityByUser(userId.toString());
      res.json(availability);
    } catch (error) {
      console.error("Error fetching availability:", error);
      res.status(500).json({ error: "Failed to fetch availability" });
    }
  });

  // Create schedule availability
  app.post("/api/schedule/availability", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createScheduleAvailabilityApiSchema.parse(req.body);
      const profileId = req.body.profileId || null;

      const availability = await storage.createScheduleAvailability({
        ...validatedData,
        userId: userId.toString(),
        profileId,
        slotDuration: validatedData.slotDuration || 30,
        isActive: true,
        effectiveStartDate: validatedData.effectiveStartDate ? new Date(validatedData.effectiveStartDate) : null,
        effectiveEndDate: validatedData.effectiveEndDate ? new Date(validatedData.effectiveEndDate) : null,
      });

      res.status(201).json(availability);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating availability:", error);
      res.status(500).json({ error: "Failed to create availability" });
    }
  });

  // Update schedule availability
  app.patch("/api/schedule/availability/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const availability = await storage.getScheduleAvailability(req.params.id);
      if (!availability) {
        return res.status(404).json({ error: "Availability not found" });
      }

      if (availability.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const updated = await storage.updateScheduleAvailability(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating availability:", error);
      res.status(500).json({ error: "Failed to update availability" });
    }
  });

  // Delete schedule availability
  app.delete("/api/schedule/availability/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const availability = await storage.getScheduleAvailability(req.params.id);
      if (!availability) {
        return res.status(404).json({ error: "Availability not found" });
      }

      if (availability.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.deleteScheduleAvailability(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting availability:", error);
      res.status(500).json({ error: "Failed to delete availability" });
    }
  });

  // Get schedule blockouts
  app.get("/api/schedule/blockouts", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const blockouts = await storage.getScheduleBlockoutsByUser(userId.toString());
      res.json(blockouts);
    } catch (error) {
      console.error("Error fetching blockouts:", error);
      res.status(500).json({ error: "Failed to fetch blockouts" });
    }
  });

  // Create schedule blockout
  app.post("/api/schedule/blockouts", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createScheduleBlockoutApiSchema.parse(req.body);
      const profileId = req.body.profileId || null;

      const blockout = await storage.createScheduleBlockout({
        ...validatedData,
        userId: userId.toString(),
        profileId,
        startDateTime: new Date(validatedData.startDateTime),
        endDateTime: new Date(validatedData.endDateTime),
      });

      res.status(201).json(blockout);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating blockout:", error);
      res.status(500).json({ error: "Failed to create blockout" });
    }
  });

  // Delete schedule blockout
  app.delete("/api/schedule/blockouts/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const blockout = await storage.getScheduleBlockout(req.params.id);
      if (!blockout) {
        return res.status(404).json({ error: "Blockout not found" });
      }

      if (blockout.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.deleteScheduleBlockout(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting blockout:", error);
      res.status(500).json({ error: "Failed to delete blockout" });
    }
  });

  // Get voice call logs
  app.get("/api/voice-calls", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const userLogs = await storage.getVoiceCallLogsByUser(userId.toString(), limit);
      const systemLogs = await storage.getVoiceCallLogsByUser('system', limit);
      const allLogs = [...userLogs, ...systemLogs.filter(
        (sl: any) => !userLogs.some((ul: any) => ul.id === sl.id)
      )].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      await auditLogger.logAction({
        userId: userId.toString(),
        action: 'READ',
        resourceType: 'voice_call_logs',
        details: { count: allLogs.length },
      });

      res.json(limit ? allLogs.slice(0, limit) : allLogs);
    } catch (error) {
      console.error("Error fetching call logs:", error);
      res.status(500).json({ error: "Failed to fetch call logs" });
    }
  });

  // Create voice call log
  app.post("/api/voice-calls", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createVoiceCallLogApiSchema.parse(req.body);
      const profileId = req.body.profileId || null;

      const callLog = await storage.createVoiceCallLog({
        ...validatedData,
        userId: userId.toString(),
        profileId,
      });

      await auditLogger.logAction({
        userId: userId.toString(),
        action: 'CREATE',
        resourceType: 'voice_call_log',
        resourceId: callLog.id,
        details: { callerNumber: callLog.callerNumber, callStatus: callLog.callStatus },
      });

      res.status(201).json(callLog);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating call log:", error);
      res.status(500).json({ error: "Failed to create call log" });
    }
  });

  // CONEXEM Patient History Template Endpoints
  
  // Generate structured history from voice call transcript
  app.post("/api/patient-history/generate", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { transcript, patientName, patientGender, patientId } = req.body;
      
      if (!transcript || !patientName || !patientGender) {
        return res.status(400).json({ error: "Missing required fields: transcript, patientName, patientGender" });
      }

      const { conexemHistoryService } = await import("./services/conexem-history-template");
      
      const historyData = await conexemHistoryService.extractHistoryFromVoiceCall(
        transcript,
        patientName,
        patientGender as "male" | "female"
      );
      
      const formattedHistory = conexemHistoryService.generateConexemHistory(historyData);

      await auditLogger.logAction({
        userId: userId.toString(),
        action: 'CREATE',
        resourceType: 'patient_history',
        resourceId: patientId || 'new',
        details: { source: 'voice_call', patientName },
      });

      res.json({
        success: true,
        historyData,
        formattedHistory
      });
    } catch (error) {
      console.error("Error generating patient history:", error);
      res.status(500).json({ error: "Failed to generate patient history" });
    }
  });

  // Generate history from existing voice call log
  app.post("/api/patient-history/from-call/:callId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { callId } = req.params;
      const { patientGender } = req.body;
      
      const callLog = await storage.getVoiceCallLog(callId);
      if (!callLog) {
        return res.status(404).json({ error: "Voice call log not found" });
      }

      if (!callLog.transcript) {
        return res.status(400).json({ error: "No transcript available for this call" });
      }

      const patientName = callLog.patientName || "Unknown Patient";
      const gender = patientGender || "male";

      const { conexemHistoryService } = await import("./services/conexem-history-template");
      
      const historyData = await conexemHistoryService.extractHistoryFromVoiceCall(
        callLog.transcript,
        patientName,
        gender as "male" | "female"
      );
      
      const formattedHistory = conexemHistoryService.generateConexemHistory(historyData);

      await auditLogger.logAction({
        userId: userId.toString(),
        action: 'CREATE',
        resourceType: 'patient_history',
        resourceId: callId,
        details: { source: 'voice_call_log', callId, patientName },
      });

      res.json({
        success: true,
        callId,
        patientName,
        historyData,
        formattedHistory
      });
    } catch (error) {
      console.error("Error generating history from call:", error);
      res.status(500).json({ error: "Failed to generate history from call" });
    }
  });

  // Get appointment types
  app.get("/api/appointment-types", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const types = await storage.getAppointmentTypesByUser(userId.toString());
      res.json(types);
    } catch (error) {
      console.error("Error fetching appointment types:", error);
      res.status(500).json({ error: "Failed to fetch appointment types" });
    }
  });

  // Create appointment type
  app.post("/api/appointment-types", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createAppointmentTypeApiSchema.parse(req.body);
      const profileId = req.body.profileId || null;

      const appointmentType = await storage.createAppointmentType({
        ...validatedData,
        userId: userId.toString(),
        profileId,
        color: validatedData.color || '#4F46E5',
        requiresReview: validatedData.requiresReview || false,
        allowAIScheduling: validatedData.allowAIScheduling !== false,
        isDefault: false,
        isActive: true,
      });

      res.status(201).json(appointmentType);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating appointment type:", error);
      res.status(500).json({ error: "Failed to create appointment type" });
    }
  });

  // Update appointment type
  app.patch("/api/appointment-types/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appointmentType = await storage.getAppointmentType(req.params.id);
      if (!appointmentType) {
        return res.status(404).json({ error: "Appointment type not found" });
      }

      if (appointmentType.userId && appointmentType.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const updated = await storage.updateAppointmentType(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating appointment type:", error);
      res.status(500).json({ error: "Failed to update appointment type" });
    }
  });

  // Delete appointment type
  app.delete("/api/appointment-types/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appointmentType = await storage.getAppointmentType(req.params.id);
      if (!appointmentType) {
        return res.status(404).json({ error: "Appointment type not found" });
      }

      if (appointmentType.userId && appointmentType.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.deleteAppointmentType(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting appointment type:", error);
      res.status(500).json({ error: "Failed to delete appointment type" });
    }
  });

  // Seed default appointment types for orthopedic practice
  app.post("/api/appointment-types/seed", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Check if user already has appointment types
      const existing = await storage.getAppointmentTypesByUser(userId.toString());
      if (existing.length > 0) {
        return res.json({ message: "Appointment types already exist", count: existing.length });
      }

      const defaultTypes = [
        { name: 'new_patient', displayName: 'New Patient Evaluation', description: 'Initial evaluation for new patients', duration: 45, color: '#4F46E5', requiresReview: false, allowAIScheduling: true, isDefault: true },
        { name: 'follow_up', displayName: 'Follow-Up Visit', description: 'Routine follow-up appointment', duration: 15, color: '#8B5CF6', requiresReview: false, allowAIScheduling: true, isDefault: false },
        { name: 'post_op', displayName: 'Post-Op Check', description: 'Post-operative follow-up', duration: 20, color: '#84CC16', requiresReview: false, allowAIScheduling: true, isDefault: false },
        { name: 'injection', displayName: 'Injection Procedure', description: 'Cortisone or other injections', duration: 30, color: '#F59E0B', requiresReview: true, allowAIScheduling: true, isDefault: false },
        { name: 'qme', displayName: 'QME Evaluation', description: 'Qualified Medical Examination', duration: 120, color: '#EF4444', requiresReview: true, allowAIScheduling: false, isDefault: false },
        { name: 'ime', displayName: 'IME / AME', description: 'Independent or Agreed Medical Examination', duration: 90, color: '#DC2626', requiresReview: true, allowAIScheduling: false, isDefault: false },
        { name: 'ptp', displayName: 'PTP Review', description: 'Primary Treating Physician review', duration: 30, color: '#10B981', requiresReview: false, allowAIScheduling: true, isDefault: false },
        { name: 'work_status', displayName: 'Work Status Report', description: 'Work status evaluation and report', duration: 20, color: '#6366F1', requiresReview: false, allowAIScheduling: true, isDefault: false },
      ];

      let created = 0;
      for (const typeData of defaultTypes) {
        await storage.createAppointmentType({
          ...typeData,
          userId: userId.toString(),
          profileId: null,
          isActive: true,
        });
        created++;
      }

      res.json({ message: "Default appointment types created successfully", count: created });
    } catch (error) {
      console.error("Error seeding appointment types:", error);
      res.status(500).json({ error: "Failed to seed appointment types" });
    }
  });

  // Get note export templates
  app.get("/api/note-export-templates", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const templates = await storage.getNoteExportTemplatesByUser(userId.toString());
      res.json(templates);
    } catch (error) {
      console.error("Error fetching note export templates:", error);
      res.status(500).json({ error: "Failed to fetch note export templates" });
    }
  });

  // Create note export template
  app.post("/api/note-export-templates", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createNoteExportTemplateApiSchema.parse(req.body);
      const profileId = req.body.profileId || null;

      const template = await storage.createNoteExportTemplate({
        ...validatedData,
        userId: userId.toString(),
        profileId,
        isDefault: validatedData.isDefault || false,
      });

      res.status(201).json(template);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating note export template:", error);
      res.status(500).json({ error: "Failed to create note export template" });
    }
  });

  // Update note export template
  app.patch("/api/note-export-templates/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const template = await storage.getNoteExportTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Note export template not found" });
      }

      if (template.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const updated = await storage.updateNoteExportTemplate(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating note export template:", error);
      res.status(500).json({ error: "Failed to update note export template" });
    }
  });

  // Delete note export template
  app.delete("/api/note-export-templates/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const template = await storage.getNoteExportTemplate(req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Note export template not found" });
      }

      if (template.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.deleteNoteExportTemplate(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting note export template:", error);
      res.status(500).json({ error: "Failed to delete note export template" });
    }
  });

  // Generate DOCX export for SOAP note
  app.post("/api/soap-notes/:id/export/docx", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const soapNote = await storage.getSoapNoteById(req.params.id);
      if (!soapNote) {
        return res.status(404).json({ error: "SOAP note not found" });
      }

      if (soapNote.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const { headers } = req.body;
      if (!headers || !Array.isArray(headers)) {
        return res.status(400).json({ error: "Headers array required" });
      }

      const patient = await storage.getPatientById(soapNote.patientId);
      const { Document, Paragraph, TextRun, HeadingLevel, AlignmentType, Packer } = await import("docx");

      const sections: any[] = [];

      sections.push(
        new Paragraph({
          text: `SOAP Note - ${patient?.name || "Unknown Patient"}`,
          heading: HeadingLevel.TITLE,
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({
          text: `Date: ${new Date(soapNote.createdAt).toLocaleDateString()}`,
          alignment: AlignmentType.CENTER,
        }),
        new Paragraph({ text: "" })
      );

      const fieldLabelMap: Record<string, string> = {
        chiefComplaint: "Chief Complaint",
        historyOfPresentIllness: "History of Present Illness",
        pastMedicalHistory: "Past Medical History",
        subjective: "Subjective",
        objective: "Objective",
        physicalExamination: "Physical Examination",
        imaging: "Imaging",
        pertinentNegatives: "Pertinent Negatives",
        assessment: "Assessment",
        primaryDiagnosis: "Primary Diagnosis",
        secondaryDiagnoses: "Secondary Diagnoses",
        plan: "Plan",
        medications: "Medications",
        procedures: "Procedures",
        cptCodes: "CPT Codes",
        emLevel: "E&M Level",
      };

      headers.forEach((field: string) => {
        const value = (soapNote as any)[field];
        const label = fieldLabelMap[field] || field;

        if (value) {
          sections.push(
            new Paragraph({
              text: label,
              heading: HeadingLevel.HEADING_1,
            })
          );

          if (Array.isArray(value)) {
            value.forEach((item) => {
              sections.push(
                new Paragraph({
                  text: `• ${item}`,
                  bullet: { level: 0 },
                })
              );
            });
          } else {
            sections.push(
              new Paragraph({
                text: value.toString(),
              })
            );
          }

          sections.push(new Paragraph({ text: "" }));
        }
      });

      const doc = new Document({
        sections: [
          {
            properties: {},
            children: sections,
          },
        ],
      });

      const buffer = await Packer.toBuffer(doc);

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      res.setHeader("Content-Disposition", `attachment; filename="soap-note-${soapNote.id}.docx"`);
      res.send(Buffer.from(buffer));

      await auditLogger.logAction({
        userId: userId.toString(),
        action: 'EXPORT',
        resourceType: 'soap_note',
        resourceId: soapNote.id,
        details: { format: 'docx', headers: headers },
      });
    } catch (error) {
      console.error("Error generating DOCX export:", error);
      res.status(500).json({ error: "Failed to generate DOCX export" });
    }
  });

  // Generate PDF export for SOAP note
  app.post("/api/soap-notes/:id/export/pdf", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const soapNote = await storage.getSoapNoteById(req.params.id);
      if (!soapNote) {
        return res.status(404).json({ error: "SOAP note not found" });
      }

      if (soapNote.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const { headers } = req.body;
      if (!headers || !Array.isArray(headers)) {
        return res.status(400).json({ error: "Headers array required" });
      }

      const patient = await storage.getPatientById(soapNote.patientId);
      const { jsPDF } = await import("jspdf");

      const doc = new jsPDF();
      let yPos = 20;

      doc.setFontSize(18);
      doc.text(`SOAP Note - ${patient?.name || "Unknown Patient"}`, 105, yPos, { align: "center" });
      yPos += 10;
      doc.setFontSize(12);
      doc.text(`Date: ${new Date(soapNote.createdAt).toLocaleDateString()}`, 105, yPos, { align: "center" });
      yPos += 15;

      const fieldLabelMap: Record<string, string> = {
        chiefComplaint: "Chief Complaint",
        historyOfPresentIllness: "History of Present Illness",
        pastMedicalHistory: "Past Medical History",
        subjective: "Subjective",
        objective: "Objective",
        physicalExamination: "Physical Examination",
        imaging: "Imaging",
        pertinentNegatives: "Pertinent Negatives",
        assessment: "Assessment",
        primaryDiagnosis: "Primary Diagnosis",
        secondaryDiagnoses: "Secondary Diagnoses",
        plan: "Plan",
        medications: "Medications",
        procedures: "Procedures",
        cptCodes: "CPT Codes",
        emLevel: "E&M Level",
      };

      headers.forEach((field: string) => {
        const value = (soapNote as any)[field];
        const label = fieldLabelMap[field] || field;

        if (value) {
          if (yPos > 270) {
            doc.addPage();
            yPos = 20;
          }

          doc.setFontSize(14);
          doc.setFont("helvetica", "bold");
          doc.text(label, 20, yPos);
          yPos += 7;

          doc.setFontSize(11);
          doc.setFont("helvetica", "normal");

          if (Array.isArray(value)) {
            value.forEach((item) => {
              const lines = doc.splitTextToSize(`• ${item}`, 170);
              lines.forEach((line: string) => {
                if (yPos > 270) {
                  doc.addPage();
                  yPos = 20;
                }
                doc.text(line, 20, yPos);
                yPos += 5;
              });
            });
          } else {
            const lines = doc.splitTextToSize(value.toString(), 170);
            lines.forEach((line: string) => {
              if (yPos > 270) {
                doc.addPage();
                yPos = 20;
              }
              doc.text(line, 20, yPos);
              yPos += 5;
            });
          }

          yPos += 5;
        }
      });

      const pdfBuffer = Buffer.from(doc.output("arraybuffer"));

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="soap-note-${soapNote.id}.pdf"`);
      res.send(pdfBuffer);

      await auditLogger.logAction({
        userId: userId.toString(),
        action: 'EXPORT',
        resourceType: 'soap_note',
        resourceId: soapNote.id,
        details: { format: 'pdf', headers: headers },
      });
    } catch (error) {
      console.error("Error generating PDF export:", error);
      res.status(500).json({ error: "Failed to generate PDF export" });
    }
  });

  // ======================
  // BILLING AGENT ROUTES
  // ======================

  // Get billing dashboard stats
  app.get("/api/billing/stats", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const stats = await storage.getBillingStats(userId.toString());
      res.json(stats);
    } catch (error) {
      console.error("Error fetching billing stats:", error);
      res.status(500).json({ error: "Failed to fetch billing stats" });
    }
  });

  // Billing Payers
  app.get("/api/billing/payers", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const payers = await storage.getBillingPayersByUser(userId.toString());
      res.json(payers);
    } catch (error) {
      console.error("Error fetching billing payers:", error);
      res.status(500).json({ error: "Failed to fetch billing payers" });
    }
  });

  app.get("/api/billing/payers/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const payer = await storage.getBillingPayer(req.params.id);
      if (!payer || payer.userId !== userId.toString()) {
        return res.status(404).json({ error: "Payer not found" });
      }

      res.json(payer);
    } catch (error) {
      console.error("Error fetching billing payer:", error);
      res.status(500).json({ error: "Failed to fetch billing payer" });
    }
  });

  app.post("/api/billing/payers", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createBillingPayerApiSchema.parse(req.body);
      const payer = await storage.createBillingPayer({
        ...validatedData,
        userId: userId.toString(),
      });

      res.status(201).json(payer);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating billing payer:", error);
      res.status(500).json({ error: "Failed to create billing payer" });
    }
  });

  app.patch("/api/billing/payers/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const payer = await storage.getBillingPayer(req.params.id);
      if (!payer || payer.userId !== userId.toString()) {
        return res.status(404).json({ error: "Payer not found" });
      }

      const updated = await storage.updateBillingPayer(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating billing payer:", error);
      res.status(500).json({ error: "Failed to update billing payer" });
    }
  });

  app.delete("/api/billing/payers/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const payer = await storage.getBillingPayer(req.params.id);
      if (!payer || payer.userId !== userId.toString()) {
        return res.status(404).json({ error: "Payer not found" });
      }

      await storage.deleteBillingPayer(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting billing payer:", error);
      res.status(500).json({ error: "Failed to delete billing payer" });
    }
  });

  // Billing Bills
  app.get("/api/billing/bills", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const status = req.query.status as string | undefined;
      const patientId = req.query.patientId as string | undefined;

      let bills;
      if (status) {
        bills = await storage.getBillingBillsByStatus(userId.toString(), status);
      } else if (patientId) {
        bills = await storage.getBillingBillsByPatient(patientId);
        bills = bills.filter(b => b.userId === userId.toString());
      } else {
        bills = await storage.getBillingBillsByUser(userId.toString());
      }

      res.json(bills);
    } catch (error) {
      console.error("Error fetching billing bills:", error);
      res.status(500).json({ error: "Failed to fetch billing bills" });
    }
  });

  app.get("/api/billing/bills/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bill = await storage.getBillingBill(req.params.id);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      res.json(bill);
    } catch (error) {
      console.error("Error fetching billing bill:", error);
      res.status(500).json({ error: "Failed to fetch billing bill" });
    }
  });

  app.post("/api/billing/bills", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createBillingBillApiSchema.parse(req.body);
      
      const billNumber = `BILL-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      
      const cptCodes = validatedData.cptCodes || [];
      const totalCharged = cptCodes.reduce((sum, c) => sum + (c.chargeAmount * c.units), 0);
      const totalAllowed = cptCodes.reduce((sum, c) => sum + (c.allowedAmount * c.units), 0);

      const bill = await storage.createBillingBill({
        ...validatedData,
        userId: userId.toString(),
        billNumber,
        dateOfService: new Date(validatedData.dateOfService),
        totalCharged,
        totalAllowed,
        balanceDue: totalAllowed,
        status: 'draft',
      });

      res.status(201).json(bill);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating billing bill:", error);
      res.status(500).json({ error: "Failed to create billing bill" });
    }
  });

  app.patch("/api/billing/bills/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bill = await storage.getBillingBill(req.params.id);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      const validatedData = updateBillingBillApiSchema.parse(req.body);
      const updates: any = { ...validatedData };
      
      if (validatedData.dateSubmitted) {
        updates.dateSubmitted = new Date(validatedData.dateSubmitted);
      }

      const updated = await storage.updateBillingBill(req.params.id, updates);

      if (validatedData.status === 'denied' && bill.status !== 'denied') {
        try {
          const documents = await storage.getBillingDocuments(userId.toString(), req.params.id);
          const docTypes = documents.map((d: any) => (d.documentType || '').toLowerCase() + ' ' + (d.documentName || '').toLowerCase());

          const hasDenialLetter = docTypes.some((d: string) => d.includes('denial') && (d.includes('letter') || d.includes('correspondence') || d.includes('denial_letter')));
          const hasClaimNumber = !!(updated.claimNumber || bill.claimNumber);
          const hasAdjudication = docTypes.some((d: string) => d.includes('adjudication') || d.includes('eob') || d.includes('eor') || d.includes('explanation'));

          const missingDocs: string[] = [];
          if (!hasDenialLetter) missingDocs.push('Denial Letter');
          if (!hasClaimNumber) missingDocs.push('Claim Number');
          if (!hasAdjudication) missingDocs.push('Application of Adjudication (EOB/EOR)');

          if (missingDocs.length > 0) {
            const patient = await storage.getPatient(bill.patientId);
            const patientName = patient?.name || 'Unknown Patient';
            const referralEmail = patient?.claimsAdjusterContact || '';

            await storage.createNotification({
              userId: userId.toString(),
              type: 'criticalAlerts',
              title: `Missing Denial Documentation - ${patientName}`,
              message: `Bill ${updated.billNumber || bill.billNumber} was denied but is missing required documentation: ${missingDocs.join(', ')}. ${referralEmail ? `An alert has been sent to the referral source (${referralEmail}).` : 'No referral source email on file - please add claims adjuster contact to the patient record.'}`,
              isRead: false,
              priority: 'high',
              category: 'billing',
            });

            if (referralEmail && referralEmail.includes('@')) {
              const clinicSettings = await storage.getClinicSettingsByUser(userId.toString());
              const clinic = clinicSettings?.[0];
              const providerName = clinic?.providerName || 'Your Healthcare Provider';
              const clinicName = clinic?.clinicName || 'Medical Office';
              const clinicPhone = clinic?.phone || '';

              const emailPayload = {
                to: referralEmail,
                subject: `Action Required: Missing Documentation for Denied Claim - Bill #${updated.billNumber || bill.billNumber}`,
                body: `Dear Claims Adjuster,\n\nThis is an automated notification regarding a denied claim (Bill #${updated.billNumber || bill.billNumber}).\n\nThe claim has been marked as DENIED, however the following required documentation is missing from our records:\n\n${missingDocs.map(d => `  • ${d}`).join('\n')}\n\nPlease provide the missing documentation at your earliest convenience to allow us to proceed with the appeals process.\n\nClaim Reference:\n- Bill Number: ${updated.billNumber || bill.billNumber}\n- Claim Number: ${updated.claimNumber || bill.claimNumber || 'Not on file'}\n- Date of Service: ${bill.dateOfService ? new Date(bill.dateOfService).toLocaleDateString() : 'N/A'}\n\nPlease send the required documents to our office.\n\nThank you,\n${providerName}\n${clinicName}\n${clinicPhone}`,
                metadata: {
                  type: 'denial_missing_docs',
                  billId: bill.id,
                  patientId: bill.patientId,
                  missingDocs,
                }
              };

              try {
                const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
                if (n8nWebhookUrl) {
                  await fetch(n8nWebhookUrl, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'x-n8n-api-key': process.env.N8N_WEBHOOK_API_KEY || '',
                    },
                    body: JSON.stringify({ action: 'send_email', ...emailPayload }),
                  });
                  console.log(`[Billing] Denial documentation alert email sent to ${referralEmail}`);
                } else {
                  console.log(`[Billing] N8N webhook not configured - email to ${referralEmail} logged but not sent`);
                  console.log(`[Billing] Email payload:`, JSON.stringify(emailPayload, null, 2));
                }
              } catch (emailError) {
                console.error('[Billing] Failed to send denial alert email:', emailError);
              }
            }

            (updated as any).missingDenialDocs = missingDocs;
            (updated as any).denialAlertSent = !!referralEmail && referralEmail.includes('@');
          }
        } catch (denialCheckError) {
          console.error('[Billing] Error checking denial documentation:', denialCheckError);
        }
      }

      res.json(updated);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error updating billing bill:", error);
      res.status(500).json({ error: "Failed to update billing bill" });
    }
  });

  app.delete("/api/billing/bills/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bill = await storage.getBillingBill(req.params.id);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      await storage.deleteBillingBill(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting billing bill:", error);
      res.status(500).json({ error: "Failed to delete billing bill" });
    }
  });

  // Billing Payments
  app.get("/api/billing/payments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const billId = req.query.billId as string | undefined;
      
      let payments;
      if (billId) {
        payments = await storage.getBillingPaymentsByBill(billId);
        const bill = await storage.getBillingBill(billId);
        if (!bill || bill.userId !== userId.toString()) {
          return res.status(404).json({ error: "Bill not found" });
        }
      } else {
        payments = await storage.getBillingPaymentsByUser(userId.toString());
      }

      res.json(payments);
    } catch (error) {
      console.error("Error fetching billing payments:", error);
      res.status(500).json({ error: "Failed to fetch billing payments" });
    }
  });

  app.post("/api/billing/payments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createBillingPaymentApiSchema.parse(req.body);
      
      const bill = await storage.getBillingBill(validatedData.billId);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      const payment = await storage.createBillingPayment({
        ...validatedData,
        userId: userId.toString(),
        paymentDate: new Date(validatedData.paymentDate),
      });

      const newTotalPaid = (bill.totalPaid || 0) + validatedData.paymentAmount;
      const newBalanceDue = (bill.totalAllowed || 0) - newTotalPaid;
      const isUnderpayment = newBalanceDue > 0 && validatedData.paymentAmount > 0;
      
      // Calculate days to payment from date of service
      const dateOfService = bill.dateOfService ? new Date(bill.dateOfService) : new Date(bill.createdAt || new Date());
      const paymentDate = new Date(validatedData.paymentDate);
      const daysToPay = Math.max(0, Math.floor((paymentDate.getTime() - dateOfService.getTime()) / (1000 * 60 * 60 * 24)));
      
      await storage.updateBillingBill(bill.id, {
        totalPaid: newTotalPaid,
        balanceDue: Math.max(0, newBalanceDue),
        lastPaymentDate: new Date(),
        daysOutstanding: daysToPay,
        status: newBalanceDue <= 0 ? 'paid' : 'partial',
      });

      if (isUnderpayment) {
        await storage.updateBillingPayment(payment.id, {
          isUnderpayment: true,
          underpaymentAmount: newBalanceDue,
        });
      }

      res.status(201).json(payment);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating billing payment:", error);
      res.status(500).json({ error: "Failed to create billing payment" });
    }
  });

  // Billing Appeals
  app.get("/api/billing/appeals", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const status = req.query.status as string | undefined;
      const billId = req.query.billId as string | undefined;
      
      let appeals;
      if (status) {
        appeals = await storage.getBillingAppealsByStatus(userId.toString(), status);
      } else if (billId) {
        appeals = await storage.getBillingAppealsByBill(billId);
        appeals = appeals.filter(a => a.userId === userId.toString());
      } else {
        appeals = await storage.getBillingAppealsByUser(userId.toString());
      }

      res.json(appeals);
    } catch (error) {
      console.error("Error fetching billing appeals:", error);
      res.status(500).json({ error: "Failed to fetch billing appeals" });
    }
  });

  app.get("/api/billing/appeals/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appeal = await storage.getBillingAppeal(req.params.id);
      if (!appeal || appeal.userId !== userId.toString()) {
        return res.status(404).json({ error: "Appeal not found" });
      }

      res.json(appeal);
    } catch (error) {
      console.error("Error fetching billing appeal:", error);
      res.status(500).json({ error: "Failed to fetch billing appeal" });
    }
  });

  app.post("/api/billing/appeals", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createBillingAppealApiSchema.parse(req.body);
      
      const bill = await storage.getBillingBill(validatedData.billId);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      const appealDeadline = new Date();
      appealDeadline.setDate(appealDeadline.getDate() + 90);
      
      const ibrDeadline = new Date();
      ibrDeadline.setDate(ibrDeadline.getDate() + 180);

      const appeal = await storage.createBillingAppeal({
        ...validatedData,
        userId: userId.toString(),
        status: 'draft',
        appealDeadline,
        ibrDeadline,
      });

      await storage.updateBillingBill(bill.id, { status: 'appealed' });

      res.status(201).json(appeal);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating billing appeal:", error);
      res.status(500).json({ error: "Failed to create billing appeal" });
    }
  });

  app.patch("/api/billing/appeals/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const appeal = await storage.getBillingAppeal(req.params.id);
      if (!appeal || appeal.userId !== userId.toString()) {
        return res.status(404).json({ error: "Appeal not found" });
      }

      const validatedData = updateBillingAppealApiSchema.parse(req.body);
      const updates: any = { ...validatedData };
      
      // Validate submission date against deadlines
      if (validatedData.dateSubmitted) {
        const submissionDate = new Date(validatedData.dateSubmitted);
        updates.dateSubmitted = submissionDate;
        
        // Check appeal deadline (90 days)
        if (appeal.appealDeadline && submissionDate > new Date(appeal.appealDeadline)) {
          return res.status(400).json({ 
            error: "Appeal deadline exceeded", 
            details: "Cannot submit appeal after the 90-day appeal deadline" 
          });
        }
        
        // Check IBR deadline (180 days) for IBR submissions
        if (validatedData.status === 'ibr_filed' && appeal.ibrDeadline && submissionDate > new Date(appeal.ibrDeadline)) {
          return res.status(400).json({ 
            error: "IBR deadline exceeded", 
            details: "Cannot file IBR after the 180-day deadline" 
          });
        }
      }
      
      if (validatedData.dateResolved) {
        updates.dateResolved = new Date(validatedData.dateResolved);
      }

      const updated = await storage.updateBillingAppeal(req.params.id, updates);
      res.json(updated);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error updating billing appeal:", error);
      res.status(500).json({ error: "Failed to update billing appeal" });
    }
  });

  // Billing Tasks
  app.get("/api/billing/tasks", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const pending = req.query.pending === 'true';
      
      const tasks = pending 
        ? await storage.getPendingBillingTasks(userId.toString())
        : await storage.getBillingTasksByUser(userId.toString());

      res.json(tasks);
    } catch (error) {
      console.error("Error fetching billing tasks:", error);
      res.status(500).json({ error: "Failed to fetch billing tasks" });
    }
  });

  app.post("/api/billing/tasks", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createBillingTaskApiSchema.parse(req.body);
      
      const task = await storage.createBillingTask({
        ...validatedData,
        userId: userId.toString(),
        dueDate: new Date(validatedData.dueDate),
      });

      res.status(201).json(task);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating billing task:", error);
      res.status(500).json({ error: "Failed to create billing task" });
    }
  });

  app.patch("/api/billing/tasks/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const task = await storage.getBillingTask(req.params.id);
      if (!task || task.userId !== userId.toString()) {
        return res.status(404).json({ error: "Task not found" });
      }

      const updated = await storage.updateBillingTask(req.params.id, req.body);
      res.json(updated);
    } catch (error) {
      console.error("Error updating billing task:", error);
      res.status(500).json({ error: "Failed to update billing task" });
    }
  });

  app.delete("/api/billing/tasks/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const task = await storage.getBillingTask(req.params.id);
      if (!task || task.userId !== userId.toString()) {
        return res.status(404).json({ error: "Task not found" });
      }

      await storage.deleteBillingTask(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting billing task:", error);
      res.status(500).json({ error: "Failed to delete billing task" });
    }
  });

  // E-Billing Submission Routes
  app.post("/api/billing/submit", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = submitBillElectronicallyApiSchema.parse(req.body);
      
      // Get the bill
      const bill = await storage.getBillingBill(validatedData.billId);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      // Check if bill is in a submittable state
      if (!['draft', 'pending'].includes(bill.status || '')) {
        return res.status(400).json({ error: "Bill has already been submitted" });
      }

      // Get patient and payer info for EDI generation
      const patient = await storage.getPatient(bill.patientId);
      if (!patient) {
        return res.status(400).json({ error: "Patient not found" });
      }

      // Generate EDI control number
      const ediControlNumber = `EDI${Date.now()}`;
      const ediTransactionId = `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

      // Generate simulated EDI 837P content (Professional Claim)
      const edi837Content = generateEDI837P(bill, patient, ediControlNumber);

      // Create submission record
      const submission = await storage.createBillingSubmission({
        userId: userId.toString(),
        billId: bill.id,
        payerId: bill.payerId,
        submissionType: validatedData.submissionType,
        submissionMethod: 'electronic',
        clearinghouse: validatedData.clearinghouse,
        ediTransactionId,
        ediControlNumber,
        edi837Content,
        status: 'pending',
        statusMessage: 'Submitted to clearinghouse',
        submittedBy: userId.toString(),
      });

      // Update bill status
      await storage.updateBillingBill(bill.id, {
        status: 'submitted',
        submissionMethod: 'electronic',
        submissionReference: ediTransactionId,
        ediStatus: 'pending',
      });

      // Simulate clearinghouse acknowledgment (in real world, this would be async)
      setTimeout(async () => {
        await storage.updateBillingSubmission(submission.id, {
          status: 'accepted',
          statusMessage: 'Accepted by clearinghouse',
          acknowledgedAt: new Date(),
        });
        await storage.updateBillingBill(bill.id, {
          ediStatus: 'accepted',
        });
      }, 2000);

      res.status(201).json({
        success: true,
        submission,
        message: 'Bill submitted electronically',
        ediTransactionId,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error submitting bill electronically:", error);
      res.status(500).json({ error: "Failed to submit bill" });
    }
  });

  // Get submission history for a bill
  app.get("/api/billing/submissions/:billId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bill = await storage.getBillingBill(req.params.billId);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      const submissions = await storage.getBillingSubmissionsByBill(req.params.billId);
      res.json(submissions);
    } catch (error) {
      console.error("Error fetching submissions:", error);
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  // Get recent submissions for user
  app.get("/api/billing/submissions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const limit = parseInt(req.query.limit as string) || 20;
      const submissions = await storage.getRecentSubmissions(userId.toString(), limit);
      res.json(submissions);
    } catch (error) {
      console.error("Error fetching submissions:", error);
      res.status(500).json({ error: "Failed to fetch submissions" });
    }
  });

  // Fee Schedule lookup
  app.get("/api/billing/fee-schedule", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const cptCode = req.query.cptCode as string | undefined;
      const category = req.query.category as string | undefined;
      
      let items;
      if (cptCode) {
        const item = await storage.getFeeScheduleItem(cptCode);
        items = item ? [item] : [];
      } else if (category) {
        items = await storage.getFeeScheduleItemsByCategory(category);
      } else {
        items = await storage.getFeeScheduleItems();
      }

      res.json(items);
    } catch (error) {
      console.error("Error fetching fee schedule:", error);
      res.status(500).json({ error: "Failed to fetch fee schedule" });
    }
  });

  // Fee Schedule Calculator - Calculate allowed amount with modifiers
  app.post("/api/billing/fee-schedule/calculate", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { cptCode, units = 1, modifiers = [], facilityType = 'non-facility' } = req.body;
      
      if (!cptCode) {
        return res.status(400).json({ error: "CPT code is required" });
      }

      // Get the base fee schedule item
      const feeItem = await storage.getFeeScheduleItem(cptCode);
      
      if (!feeItem) {
        return res.status(404).json({ error: `CPT code ${cptCode} not found in fee schedule` });
      }

      // Start with base allowed amount
      let baseAmount = facilityType === 'facility' ? 
        (feeItem.facilityRate || feeItem.allowedAmount) : 
        (feeItem.nonFacilityRate || feeItem.allowedAmount);

      // Apply modifier adjustments (CA OMFS rules)
      let modifierMultiplier = 1.0;
      const modifierDetails: { modifier: string; description: string; multiplier: number }[] = [];

      for (const mod of modifiers as string[]) {
        switch (mod.toUpperCase()) {
          case '26': // Professional component only
            modifierMultiplier *= 0.4; // ~40% for professional component
            modifierDetails.push({ modifier: '26', description: 'Professional Component', multiplier: 0.4 });
            break;
          case 'TC': // Technical component only
            modifierMultiplier *= 0.6; // ~60% for technical component
            modifierDetails.push({ modifier: 'TC', description: 'Technical Component', multiplier: 0.6 });
            break;
          case '50': // Bilateral procedure
            modifierMultiplier *= 1.5; // 150% for bilateral
            modifierDetails.push({ modifier: '50', description: 'Bilateral Procedure', multiplier: 1.5 });
            break;
          case '51': // Multiple procedures
            modifierMultiplier *= 0.5; // 50% reduction for additional procedures
            modifierDetails.push({ modifier: '51', description: 'Multiple Procedure (50% reduction)', multiplier: 0.5 });
            break;
          case '59': // Distinct procedural service
            modifierMultiplier *= 1.0; // No change, just unbundles
            modifierDetails.push({ modifier: '59', description: 'Distinct Procedural Service', multiplier: 1.0 });
            break;
          case '25': // Significant, separately identifiable E/M
            modifierMultiplier *= 1.0; // No change
            modifierDetails.push({ modifier: '25', description: 'Significant E/M Service', multiplier: 1.0 });
            break;
          case 'GP': // Physical Therapy
          case 'GO': // Occupational Therapy
          case 'GN': // Speech Therapy
            modifierMultiplier *= 1.0; // Therapy modifier, no value change
            modifierDetails.push({ modifier: mod, description: `${mod === 'GP' ? 'Physical' : mod === 'GO' ? 'Occupational' : 'Speech'} Therapy`, multiplier: 1.0 });
            break;
          default:
            modifierDetails.push({ modifier: mod, description: 'Unknown modifier', multiplier: 1.0 });
        }
      }

      const calculatedAmount = baseAmount * modifierMultiplier * units;

      res.json({
        cptCode: feeItem.cptCode,
        description: feeItem.description,
        category: feeItem.category,
        baseRate: baseAmount,
        rvu: feeItem.rvu,
        units,
        modifiers: modifierDetails,
        modifierMultiplier,
        facilityType,
        conversionFactor: feeItem.conversionFactor,
        calculatedAmount: Math.round(calculatedAmount * 100) / 100,
        effectiveDate: feeItem.effectiveDate,
        note: "Based on California OMFS (Official Medical Fee Schedule) rates"
      });
    } catch (error) {
      console.error("Error calculating fee:", error);
      res.status(500).json({ error: "Failed to calculate fee" });
    }
  });

  // Seed Fee Schedule with common orthopedic CPT codes
  app.post("/api/billing/fee-schedule/seed", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Check if already seeded
      const existing = await storage.getFeeScheduleItems();
      if (existing.length > 0) {
        return res.json({ message: "Fee schedule already populated", count: existing.length });
      }

      // Common orthopedic CPT codes with 2024 CA OMFS rates (approximations)
      const omfsRates = [
        // E&M Codes
        { cptCode: "99213", description: "Office visit, established patient, low complexity", category: "E&M", baseRate: 89.34, allowedAmount: 107.21, rvu: 1.30, nonFacilityRate: 107.21, facilityRate: 70.52 },
        { cptCode: "99214", description: "Office visit, established patient, moderate complexity", category: "E&M", baseRate: 130.68, allowedAmount: 156.82, rvu: 1.92, nonFacilityRate: 156.82, facilityRate: 103.71 },
        { cptCode: "99215", description: "Office visit, established patient, high complexity", category: "E&M", baseRate: 175.44, allowedAmount: 210.53, rvu: 2.80, nonFacilityRate: 210.53, facilityRate: 148.29 },
        { cptCode: "99203", description: "Office visit, new patient, low complexity", category: "E&M", baseRate: 112.35, allowedAmount: 134.82, rvu: 1.60, nonFacilityRate: 134.82, facilityRate: 88.14 },
        { cptCode: "99204", description: "Office visit, new patient, moderate complexity", category: "E&M", baseRate: 172.81, allowedAmount: 207.37, rvu: 2.60, nonFacilityRate: 207.37, facilityRate: 145.81 },
        { cptCode: "99205", description: "Office visit, new patient, high complexity", category: "E&M", baseRate: 218.42, allowedAmount: 262.10, rvu: 3.50, nonFacilityRate: 262.10, facilityRate: 185.94 },
        // Physical Medicine
        { cptCode: "97110", description: "Therapeutic exercises, each 15 min", category: "Physical Medicine", baseRate: 31.87, allowedAmount: 38.24, rvu: 0.45, nonFacilityRate: 38.24, facilityRate: 26.12 },
        { cptCode: "97140", description: "Manual therapy, each 15 min", category: "Physical Medicine", baseRate: 33.91, allowedAmount: 40.69, rvu: 0.48, nonFacilityRate: 40.69, facilityRate: 27.84 },
        { cptCode: "97530", description: "Therapeutic activities, each 15 min", category: "Physical Medicine", baseRate: 38.14, allowedAmount: 45.77, rvu: 0.54, nonFacilityRate: 45.77, facilityRate: 32.18 },
        { cptCode: "97161", description: "PT evaluation, low complexity", category: "Physical Medicine", baseRate: 85.24, allowedAmount: 102.29, rvu: 1.20, nonFacilityRate: 102.29, facilityRate: 72.81 },
        { cptCode: "97162", description: "PT evaluation, moderate complexity", category: "Physical Medicine", baseRate: 99.84, allowedAmount: 119.81, rvu: 1.40, nonFacilityRate: 119.81, facilityRate: 85.64 },
        // Injections
        { cptCode: "20610", description: "Arthrocentesis, major joint", category: "Injections", baseRate: 89.41, allowedAmount: 107.29, rvu: 1.20, nonFacilityRate: 107.29, facilityRate: 65.82 },
        { cptCode: "20605", description: "Arthrocentesis, intermediate joint", category: "Injections", baseRate: 71.54, allowedAmount: 85.85, rvu: 0.95, nonFacilityRate: 85.85, facilityRate: 52.41 },
        { cptCode: "64483", description: "Transforaminal epidural, lumbar/sacral", category: "Injections", baseRate: 285.62, allowedAmount: 342.74, rvu: 4.85, nonFacilityRate: 342.74, facilityRate: 162.18 },
        { cptCode: "64493", description: "Paravertebral facet joint, lumbar/sacral L1-L2", category: "Injections", baseRate: 182.45, allowedAmount: 218.94, rvu: 2.90, nonFacilityRate: 218.94, facilityRate: 94.82 },
        // Imaging
        { cptCode: "73030", description: "X-ray, shoulder, minimum 2 views", category: "Radiology", baseRate: 28.42, allowedAmount: 34.10, rvu: 0.18, nonFacilityRate: 34.10, facilityRate: 34.10 },
        { cptCode: "73060", description: "X-ray, humerus, minimum 2 views", category: "Radiology", baseRate: 25.14, allowedAmount: 30.17, rvu: 0.16, nonFacilityRate: 30.17, facilityRate: 30.17 },
        { cptCode: "73130", description: "X-ray, hand, minimum 3 views", category: "Radiology", baseRate: 26.42, allowedAmount: 31.70, rvu: 0.17, nonFacilityRate: 31.70, facilityRate: 31.70 },
        { cptCode: "72148", description: "MRI, lumbar spine without contrast", category: "Radiology", baseRate: 285.14, allowedAmount: 342.17, rvu: 1.54, nonFacilityRate: 342.17, facilityRate: 342.17 },
        { cptCode: "73221", description: "MRI, upper extremity joint without contrast", category: "Radiology", baseRate: 312.45, allowedAmount: 374.94, rvu: 1.68, nonFacilityRate: 374.94, facilityRate: 374.94 },
        // Orthopedic Surgery
        { cptCode: "23412", description: "Repair of ruptured rotator cuff, open", category: "Surgery", baseRate: 985.42, allowedAmount: 1182.50, rvu: 14.21, nonFacilityRate: 1182.50, facilityRate: 1182.50 },
        { cptCode: "29881", description: "Arthroscopy, knee, surgical, meniscectomy", category: "Surgery", baseRate: 612.84, allowedAmount: 735.41, rvu: 8.42, nonFacilityRate: 735.41, facilityRate: 735.41 },
        { cptCode: "27447", description: "Total knee arthroplasty", category: "Surgery", baseRate: 1842.15, allowedAmount: 2210.58, rvu: 26.12, nonFacilityRate: 2210.58, facilityRate: 2210.58 },
        { cptCode: "27130", description: "Total hip arthroplasty", category: "Surgery", baseRate: 1756.84, allowedAmount: 2108.21, rvu: 24.81, nonFacilityRate: 2108.21, facilityRate: 2108.21 },
        { cptCode: "22612", description: "Lumbar spine fusion, posterior approach", category: "Surgery", baseRate: 2145.62, allowedAmount: 2574.74, rvu: 30.42, nonFacilityRate: 2574.74, facilityRate: 2574.74 },
      ];

      let created = 0;
      for (const rate of omfsRates) {
        await storage.createFeeScheduleItem({
          ...rate,
          conversionFactor: 1.2, // CA WC is 120% of Medicare
          effectiveDate: new Date('2024-01-01'),
          isActive: true,
        });
        created++;
      }

      res.json({ message: "Fee schedule seeded successfully", count: created });
    } catch (error) {
      console.error("Error seeding fee schedule:", error);
      res.status(500).json({ error: "Failed to seed fee schedule" });
    }
  });

  // ===============================
  // ERA/EOB Import Routes
  // ===============================

  // Get all ERA imports
  app.get("/api/billing/era-imports", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const imports = await storage.getEraImports(userId);
      res.json(imports);
    } catch (error) {
      console.error("Error fetching ERA imports:", error);
      res.status(500).json({ error: "Failed to fetch ERA imports" });
    }
  });

  // Get ERA line items for a specific import
  app.get("/api/billing/era-imports/:importId/line-items", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { importId } = req.params;
      const lineItems = await storage.getEraLineItems(importId);
      res.json(lineItems);
    } catch (error) {
      console.error("Error fetching ERA line items:", error);
      res.status(500).json({ error: "Failed to fetch ERA line items" });
    }
  });

  // Parse ERA 835 content helper function
  function parseERA835(content: string): any[] {
    const claims: any[] = [];
    const lines = content.split('\n').map(l => l.trim()).filter(l => l);
    
    let currentPayer = '';
    let currentCheck = '';
    let currentClaim: any = null;

    for (const line of lines) {
      const segments = line.split('*');
      const segmentId = segments[0];

      if (segmentId === 'N1' && segments[1] === 'PR') {
        currentPayer = segments[2] || 'Unknown Payer';
      } else if (segmentId === 'BPR') {
        currentCheck = segments[2] || '';
      } else if (segmentId === 'CLP') {
        if (currentClaim) claims.push(currentClaim);
        currentClaim = {
          payerName: currentPayer,
          checkNumber: currentCheck,
          patientAccountNumber: segments[1] || '',
          claimNumber: segments[7] || segments[1] || '',
          billedAmount: parseFloat(segments[3]) || 0,
          paidAmount: parseFloat(segments[4]) || 0,
          patientResponsibility: parseFloat(segments[5]) || 0,
          patientName: '',
          serviceDate: null,
          cptCode: '',
          modifiers: '',
          allowedAmount: 0,
          adjustmentAmount: 0,
          adjustmentReasonCode: '',
          adjustmentDescription: '',
          remarkCodes: '',
          remarkDescriptions: '',
        };
      } else if (segmentId === 'NM1' && segments[1] === 'QC' && currentClaim) {
        currentClaim.patientName = `${segments[4] || ''} ${segments[3] || ''}`.trim();
      } else if (segmentId === 'DTM' && segments[1] === '232' && currentClaim) {
        const dateStr = segments[2] || '';
        if (dateStr.length === 8) {
          currentClaim.serviceDate = new Date(`${dateStr.slice(0,4)}-${dateStr.slice(4,6)}-${dateStr.slice(6,8)}`);
        }
      } else if (segmentId === 'SVC' && currentClaim) {
        const svcInfo = (segments[1] || '').split(':');
        currentClaim.cptCode = svcInfo[1] || svcInfo[0] || '';
        currentClaim.modifiers = svcInfo.slice(2).join(',');
        currentClaim.allowedAmount = parseFloat(segments[3]) || currentClaim.paidAmount;
      } else if (segmentId === 'CAS' && currentClaim) {
        const reasonCode = `${segments[1]}-${segments[2]}`;
        const adjustAmt = parseFloat(segments[3]) || 0;
        currentClaim.adjustmentReasonCode = reasonCode;
        currentClaim.adjustmentAmount += adjustAmt;
        currentClaim.adjustmentDescription = getAdjustmentDescription(segments[1], segments[2]);
      } else if (segmentId === 'LQ' && currentClaim) {
        currentClaim.remarkCodes = segments[2] || '';
        currentClaim.remarkDescriptions = getRemarkDescription(segments[2]);
      }
    }
    
    if (currentClaim) claims.push(currentClaim);
    return claims;
  }

  function getAdjustmentDescription(group: string, code: string): string {
    const descriptions: Record<string, string> = {
      'CO-45': 'Charges exceed fee schedule/maximum allowable',
      'CO-4': 'Procedure code inconsistent with modifier',
      'CO-97': 'Payment adjusted based on benefit limit',
      'PR-1': 'Deductible amount',
      'PR-2': 'Coinsurance amount',
      'PR-3': 'Copay amount',
      'OA-23': 'Payment adjusted - claim not received timely',
    };
    return descriptions[`${group}-${code}`] || `${group}-${code}`;
  }

  function getRemarkDescription(code: string): string {
    const descriptions: Record<string, string> = {
      'N130': 'Claim includes physician quality reporting',
      'M144': 'Pre-payment/postpayment review performed',
      'N381': 'Alert: This service may be subject to recovery based on review',
    };
    return descriptions[code] || code;
  }

  // Import ERA 835 file (electronic remittance advice)
  app.post("/api/billing/era-imports/parse", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { fileName, fileContent, fileType = 'era_835' } = req.body;
      
      if (!fileName || !fileContent) {
        return res.status(400).json({ error: "File name and content are required" });
      }

      // Create the ERA import record
      const eraImport = await storage.createEraImport({
        userId,
        fileName,
        fileType,
        rawContent: fileContent,
        status: 'processing',
      });

      // Parse the ERA 835 content
      const parsedClaims = parseERA835(fileContent);
      
      // Create line items for each parsed claim
      let matchedCount = 0;
      let totalPaid = 0;
      let totalAdjusted = 0;

      for (const claim of parsedClaims) {
        // Try to match with existing bills
        const matchedBill = await storage.findBillByClaimNumber(userId, claim.claimNumber);
        
        await storage.createEraLineItem({
          eraImportId: eraImport.id,
          billId: matchedBill?.id || null,
          patientName: claim.patientName,
          patientAccountNumber: claim.patientAccountNumber,
          claimNumber: claim.claimNumber,
          serviceDate: claim.serviceDate,
          cptCode: claim.cptCode,
          modifiers: claim.modifiers,
          billedAmount: claim.billedAmount,
          allowedAmount: claim.allowedAmount,
          paidAmount: claim.paidAmount,
          adjustmentAmount: claim.adjustmentAmount,
          adjustmentReasonCode: claim.adjustmentReasonCode,
          adjustmentDescription: claim.adjustmentDescription,
          patientResponsibility: claim.patientResponsibility || 0,
          remarkCodes: claim.remarkCodes,
          remarkDescriptions: claim.remarkDescriptions,
          matchStatus: matchedBill ? 'matched' : 'unmatched',
        });

        if (matchedBill) matchedCount++;
        totalPaid += claim.paidAmount || 0;
        totalAdjusted += claim.adjustmentAmount || 0;
      }

      // Update the import record with parsed data
      await storage.updateEraImport(eraImport.id, {
        payerName: parsedClaims[0]?.payerName || 'Unknown',
        checkNumber: parsedClaims[0]?.checkNumber,
        checkAmount: totalPaid,
        totalClaimsCount: parsedClaims.length,
        matchedClaimsCount: matchedCount,
        totalPaidAmount: totalPaid,
        totalAdjustedAmount: totalAdjusted,
        status: 'completed',
        processedAt: new Date(),
      });

      res.json({ 
        message: "ERA file parsed successfully",
        importId: eraImport.id,
        totalClaims: parsedClaims.length,
        matchedClaims: matchedCount,
        totalPaid,
        totalAdjusted,
      });
    } catch (error) {
      console.error("Error parsing ERA file:", error);
      res.status(500).json({ error: "Failed to parse ERA file" });
    }
  });

  // Manual EOB entry
  app.post("/api/billing/era-imports/manual", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { payerName, checkNumber, checkDate, checkAmount, lineItems } = req.body;
      
      if (!payerName || !lineItems || !Array.isArray(lineItems)) {
        return res.status(400).json({ error: "Payer name and line items are required" });
      }

      // Create the ERA import record for manual entry
      const eraImport = await storage.createEraImport({
        userId,
        fileName: `Manual EOB - ${checkNumber || 'No Check #'}`,
        fileType: 'eob_manual',
        payerName,
        checkNumber,
        checkDate: checkDate ? new Date(checkDate) : null,
        checkAmount: parseFloat(checkAmount) || 0,
        status: 'completed',
        processedAt: new Date(),
      });

      let matchedCount = 0;
      let totalPaid = 0;
      let totalAdjusted = 0;

      // Create line items
      for (const item of lineItems) {
        const matchedBill = item.billId ? await storage.getBillingBill(item.billId) : null;
        
        await storage.createEraLineItem({
          eraImportId: eraImport.id,
          billId: item.billId || null,
          patientName: item.patientName,
          claimNumber: item.claimNumber,
          serviceDate: item.serviceDate ? new Date(item.serviceDate) : null,
          cptCode: item.cptCode,
          billedAmount: parseFloat(item.billedAmount) || 0,
          allowedAmount: parseFloat(item.allowedAmount) || 0,
          paidAmount: parseFloat(item.paidAmount) || 0,
          adjustmentAmount: parseFloat(item.adjustmentAmount) || 0,
          adjustmentReasonCode: item.adjustmentReasonCode,
          patientResponsibility: parseFloat(item.patientResponsibility) || 0,
          matchStatus: item.billId ? 'matched' : 'unmatched',
        });

        if (item.billId) matchedCount++;
        totalPaid += parseFloat(item.paidAmount) || 0;
        totalAdjusted += parseFloat(item.adjustmentAmount) || 0;
      }

      // Update totals
      await storage.updateEraImport(eraImport.id, {
        totalClaimsCount: lineItems.length,
        matchedClaimsCount: matchedCount,
        totalPaidAmount: totalPaid,
        totalAdjustedAmount: totalAdjusted,
      });

      res.json({
        message: "Manual EOB created successfully",
        importId: eraImport.id,
        totalClaims: lineItems.length,
        matchedClaims: matchedCount,
      });
    } catch (error) {
      console.error("Error creating manual EOB:", error);
      res.status(500).json({ error: "Failed to create manual EOB" });
    }
  });

  // Post payments from ERA line items to bills
  app.post("/api/billing/era-imports/:importId/post-payments", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { importId } = req.params;
      const { lineItemIds } = req.body;

      const lineItems = await storage.getEraLineItems(importId);
      const itemsToPost = lineItemIds 
        ? lineItems.filter(item => lineItemIds.includes(item.id))
        : lineItems.filter(item => item.matchStatus === 'matched' && !item.isPosted);

      let postedCount = 0;
      for (const item of itemsToPost) {
        if (item.billId && !item.isPosted) {
          // Update the bill with payment info
          const bill = await storage.getBillingBill(item.billId);
          if (bill) {
            const currentPaidAmount = bill.totalPaid || 0;
            const newPaidAmount = currentPaidAmount + (item.paidAmount || 0);
            const newStatus = newPaidAmount >= (bill.totalCharged || 0) ? 'paid' : 
                              newPaidAmount > 0 ? 'partial' : bill.status;

            await storage.updateBillingBill(item.billId, {
              totalPaid: newPaidAmount,
              status: newStatus,
            });
          }

          // Mark line item as posted
          await storage.updateEraLineItem(item.id, {
            isPosted: true,
            postedAt: new Date(),
          });
          postedCount++;
        }
      }

      res.json({
        message: `Posted ${postedCount} payments successfully`,
        postedCount,
      });
    } catch (error) {
      console.error("Error posting payments:", error);
      res.status(500).json({ error: "Failed to post payments" });
    }
  });

  // ===============================
  // Denial Pattern Analysis Routes
  // ===============================

  // Analyze denial patterns with AI
  app.get("/api/billing/denial-analysis", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Get all bills with denial info
      const bills = await storage.getBillingBillsByUser(userId);
      const deniedBills = bills.filter(b => b.status === 'denied' || (b.denialReasonCode && b.denialReasonCode !== ''));
      const eraImports = await storage.getEraImports(userId);
      
      // Gather all ERA line items with adjustments
      const allAdjustments: any[] = [];
      for (const eraImport of eraImports) {
        const lineItems = await storage.getEraLineItems(eraImport.id);
        allAdjustments.push(...lineItems.filter(item => item.adjustmentReasonCode));
      }

      // Build denial statistics
      const denialsByReason: Record<string, { count: number; totalAmount: number; descriptions: string[] }> = {};
      const denialsByPayer: Record<string, { count: number; totalAmount: number }> = {};
      const denialsByCPT: Record<string, { count: number; totalAmount: number }> = {};

      // Process denied bills
      for (const bill of deniedBills) {
        const reason = bill.denialReasonCode || 'UNKNOWN';
        if (!denialsByReason[reason]) {
          denialsByReason[reason] = { count: 0, totalAmount: 0, descriptions: [] };
        }
        denialsByReason[reason].count++;
        denialsByReason[reason].totalAmount += bill.totalCharged || 0;
        if (bill.denialReasonDescription) {
          denialsByReason[reason].descriptions.push(bill.denialReasonDescription);
        }

        const payer = bill.payerName || 'Unknown Payer';
        if (!denialsByPayer[payer]) {
          denialsByPayer[payer] = { count: 0, totalAmount: 0 };
        }
        denialsByPayer[payer].count++;
        denialsByPayer[payer].totalAmount += bill.totalCharged || 0;

        // Parse CPT codes from bill
        const cptCodes = bill.cptCodes as any[];
        if (cptCodes && Array.isArray(cptCodes)) {
          for (const cpt of cptCodes) {
            const code = cpt.code || cpt.cptCode || 'UNKNOWN';
            if (!denialsByCPT[code]) {
              denialsByCPT[code] = { count: 0, totalAmount: 0 };
            }
            denialsByCPT[code].count++;
            denialsByCPT[code].totalAmount += cpt.chargeAmount || 0;
          }
        }
      }

      // Process ERA adjustments (denials/reductions)
      for (const adj of allAdjustments) {
        const reason = adj.adjustmentReasonCode || 'UNKNOWN';
        if (!denialsByReason[reason]) {
          denialsByReason[reason] = { count: 0, totalAmount: 0, descriptions: [] };
        }
        denialsByReason[reason].count++;
        denialsByReason[reason].totalAmount += adj.adjustmentAmount || 0;
        if (adj.adjustmentDescription) {
          denialsByReason[reason].descriptions.push(adj.adjustmentDescription);
        }

        if (adj.cptCode) {
          if (!denialsByCPT[adj.cptCode]) {
            denialsByCPT[adj.cptCode] = { count: 0, totalAmount: 0 };
          }
          denialsByCPT[adj.cptCode].count++;
          denialsByCPT[adj.cptCode].totalAmount += adj.adjustmentAmount || 0;
        }
      }

      // Sort and get top issues
      const topReasons = Object.entries(denialsByReason)
        .map(([code, data]) => ({ code, ...data }))
        .sort((a, b) => b.totalAmount - a.totalAmount)
        .slice(0, 10);

      const topPayers = Object.entries(denialsByPayer)
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.totalAmount - a.totalAmount)
        .slice(0, 5);

      const topCPTs = Object.entries(denialsByCPT)
        .map(([code, data]) => ({ code, ...data }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      // Calculate summary stats
      const totalDenialAmount = Object.values(denialsByReason).reduce((sum, d) => sum + d.totalAmount, 0);
      const totalDenialCount = Object.values(denialsByReason).reduce((sum, d) => sum + d.count, 0);
      const totalBilledAmount = bills.reduce((sum, b) => sum + (b.totalCharged || 0), 0);
      const denialRate = totalBilledAmount > 0 ? (totalDenialAmount / totalBilledAmount * 100) : 0;

      res.json({
        summary: {
          totalDenialCount,
          totalDenialAmount,
          totalBilledAmount,
          denialRate: denialRate.toFixed(1),
          analyzedBills: bills.length,
          analyzedERAImports: eraImports.length,
        },
        topReasons,
        topPayers,
        topCPTs,
        lastUpdated: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error analyzing denial patterns:", error);
      res.status(500).json({ error: "Failed to analyze denial patterns" });
    }
  });

  // AI-powered denial trend insights
  app.post("/api/billing/denial-analysis/ai-insights", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Get denial data
      const bills = await storage.getBillingBillsByUser(userId);
      const deniedBills = bills.filter(b => b.status === 'denied' || b.denialReasonCode);
      const eraImports = await storage.getEraImports(userId);
      
      const allAdjustments: any[] = [];
      for (const eraImport of eraImports) {
        const lineItems = await storage.getEraLineItems(eraImport.id);
        allAdjustments.push(...lineItems.filter(item => item.adjustmentReasonCode));
      }

      // Build context for AI
      const denialSummary = deniedBills.map(b => ({
        payer: b.payerName,
        reason: b.denialReasonCode,
        description: b.denialReasonDescription,
        amount: b.totalCharged,
        cptCodes: b.cptCodes,
      }));

      const adjustmentSummary = allAdjustments.map(a => ({
        reason: a.adjustmentReasonCode,
        description: a.adjustmentDescription,
        amount: a.adjustmentAmount,
        cptCode: a.cptCode,
      }));

      if (denialSummary.length === 0 && adjustmentSummary.length === 0) {
        return res.json({
          insights: "No denial or adjustment data available yet. Import ERA files or wait for bill denials to generate AI insights.",
          recommendations: [],
          lastGenerated: new Date().toISOString(),
        });
      }

      const prompt = `Analyze the following Workers' Compensation billing denial patterns for an orthopedic practice and provide actionable insights.

DENIAL DATA:
${JSON.stringify(denialSummary.slice(0, 20), null, 2)}

ADJUSTMENT DATA FROM ERA FILES:
${JSON.stringify(adjustmentSummary.slice(0, 30), null, 2)}

Based on this data, provide:
1. KEY PATTERNS: Identify the top 3 denial patterns and their likely causes
2. ROOT CAUSES: Explain the most common reasons for these denials (CO-45 = fee schedule, CO-4 = modifier issues, PR codes = patient responsibility, etc.)
3. ACTIONABLE RECOMMENDATIONS: Provide 3-5 specific steps the practice can take to reduce denials
4. ESTIMATED IMPACT: Estimate potential revenue recovery if recommendations are implemented

Format your response as JSON with these fields:
{
  "keyPatterns": [{ "pattern": "", "frequency": "", "cause": "" }],
  "rootCauses": [{ "code": "", "description": "", "preventionTip": "" }],
  "recommendations": [{ "priority": 1, "action": "", "expectedImpact": "" }],
  "estimatedRecovery": "",
  "summary": ""
}`;

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          messages: [
            { role: 'system', content: 'You are an expert medical billing analyst specializing in Workers Compensation claims and denial management for orthopedic practices. Provide actionable, data-driven insights.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get AI insights');
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';
      
      // Try to parse as JSON, fall back to raw text
      let insights;
      try {
        // Remove markdown code blocks if present
        const cleanContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
        insights = JSON.parse(cleanContent);
      } catch {
        insights = {
          summary: content,
          keyPatterns: [],
          rootCauses: [],
          recommendations: [],
          estimatedRecovery: 'Unable to calculate',
        };
      }

      res.json({
        ...insights,
        lastGenerated: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error generating AI denial insights:", error);
      res.status(500).json({ error: "Failed to generate AI insights" });
    }
  });

  // ===============================
  // Auto-Generated Follow-up Tasks
  // ===============================

  // Generate follow-up tasks for aging bills
  app.post("/api/billing/tasks/generate-followups", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bills = await storage.getBillingBillsByUser(userId);
      const now = new Date();
      let tasksCreated = 0;
      const createdTasks: any[] = [];

      // Filter to outstanding bills (not paid, not cancelled)
      const outstandingBills = bills.filter(b => 
        !['paid', 'cancelled', 'void'].includes(b.status || '') && 
        (b.balanceDue || 0) > 0
      );

      for (const bill of outstandingBills) {
        const serviceDate = bill.dateOfService ? new Date(bill.dateOfService) : new Date(bill.createdAt);
        const daysSinceService = Math.floor((now.getTime() - serviceDate.getTime()) / (1000 * 60 * 60 * 24));

        // Check for existing tasks for this bill
        const existingTasks = await storage.getBillingTasksByBill(bill.id);
        const existingTaskTypes = new Set(existingTasks.filter(t => t.status !== 'completed').map(t => t.taskType));

        // 30-day follow-up
        if (daysSinceService >= 30 && daysSinceService < 60 && !existingTaskTypes.has('follow_up_30')) {
          const task = await storage.createBillingTask({
            userId,
            billId: bill.id,
            patientId: bill.patientId,
            taskType: 'follow_up_30',
            title: `30-Day Follow-up: ${bill.billNumber}`,
            description: `Bill ${bill.billNumber} is 30+ days old. Contact payer to verify claim status. Balance: $${(bill.balanceDue || 0).toFixed(2)}`,
            dueDate: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
            priority: 'normal',
            status: 'pending',
          });
          createdTasks.push(task);
          tasksCreated++;
        }

        // 45-day follow-up (urgent)
        if (daysSinceService >= 45 && daysSinceService < 60 && !existingTaskTypes.has('follow_up_45')) {
          const task = await storage.createBillingTask({
            userId,
            billId: bill.id,
            patientId: bill.patientId,
            taskType: 'follow_up_45',
            title: `45-Day Urgent Follow-up: ${bill.billNumber}`,
            description: `Bill ${bill.billNumber} approaching 60-day mark. Request claim status update. Balance: $${(bill.balanceDue || 0).toFixed(2)}`,
            dueDate: new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000), // 2 days from now
            priority: 'high',
            status: 'pending',
          });
          createdTasks.push(task);
          tasksCreated++;
        }

        // 60-day follow-up (high priority)
        if (daysSinceService >= 60 && daysSinceService < 90 && !existingTaskTypes.has('follow_up_60')) {
          const task = await storage.createBillingTask({
            userId,
            billId: bill.id,
            patientId: bill.patientId,
            taskType: 'follow_up_60',
            title: `60-Day Action Required: ${bill.billNumber}`,
            description: `Bill ${bill.billNumber} is 60+ days old. Escalate to supervisor if no response. Consider second bill. Balance: $${(bill.balanceDue || 0).toFixed(2)}`,
            dueDate: now, // Due immediately
            priority: 'urgent',
            status: 'pending',
          });
          createdTasks.push(task);
          tasksCreated++;
        }

        // 90-day follow-up (critical - appeal deadline approaching)
        if (daysSinceService >= 90 && !existingTaskTypes.has('follow_up_90')) {
          const task = await storage.createBillingTask({
            userId,
            billId: bill.id,
            patientId: bill.patientId,
            taskType: 'follow_up_90',
            title: `90-Day CRITICAL: ${bill.billNumber}`,
            description: `Bill ${bill.billNumber} is 90+ days old! Appeal deadline may be approaching. File Second Review or IBR immediately. Balance: $${(bill.balanceDue || 0).toFixed(2)}`,
            dueDate: now, // Due immediately
            priority: 'urgent',
            status: 'pending',
          });
          createdTasks.push(task);
          tasksCreated++;
        }

        // Denied bill follow-up
        if (bill.status === 'denied' && !existingTaskTypes.has('denial_response')) {
          const task = await storage.createBillingTask({
            userId,
            billId: bill.id,
            patientId: bill.patientId,
            taskType: 'denial_response',
            title: `Denial Response Required: ${bill.billNumber}`,
            description: `Bill ${bill.billNumber} was denied. Reason: ${bill.denialReasonDescription || bill.denialReasonCode || 'Unknown'}. Review and file appeal or Second Review within deadline.`,
            dueDate: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000), // 7 days
            priority: 'urgent',
            status: 'pending',
          });
          createdTasks.push(task);
          tasksCreated++;
        }

        // Partial payment follow-up
        if (bill.status === 'partial' && !existingTaskTypes.has('partial_payment')) {
          const task = await storage.createBillingTask({
            userId,
            billId: bill.id,
            patientId: bill.patientId,
            taskType: 'partial_payment',
            title: `Partial Payment Review: ${bill.billNumber}`,
            description: `Bill ${bill.billNumber} has partial payment. Paid: $${(bill.totalPaid || 0).toFixed(2)}, Remaining: $${(bill.balanceDue || 0).toFixed(2)}. Review EOB and consider Second Review for underpayment.`,
            dueDate: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000), // 5 days
            priority: 'high',
            status: 'pending',
          });
          createdTasks.push(task);
          tasksCreated++;
        }
      }

      res.json({
        message: `Generated ${tasksCreated} follow-up tasks`,
        tasksCreated,
        tasks: createdTasks.map(t => ({ id: t.id, title: t.title, priority: t.priority })),
      });
    } catch (error) {
      console.error("Error generating follow-up tasks:", error);
      res.status(500).json({ error: "Failed to generate follow-up tasks" });
    }
  });

  // Get aging summary for task generation preview
  app.get("/api/billing/aging-summary", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bills = await storage.getBillingBillsByUser(userId);
      const now = new Date();

      const agingSummary = {
        current: { count: 0, amount: 0 },
        over30: { count: 0, amount: 0 },
        over45: { count: 0, amount: 0 },
        over60: { count: 0, amount: 0 },
        over90: { count: 0, amount: 0 },
        denied: { count: 0, amount: 0 },
        partial: { count: 0, amount: 0 },
      };

      const outstandingBills = bills.filter(b => 
        !['paid', 'cancelled', 'void'].includes(b.status || '') && 
        (b.balanceDue || 0) > 0
      );

      for (const bill of outstandingBills) {
        const serviceDate = bill.dateOfService ? new Date(bill.dateOfService) : new Date(bill.createdAt);
        const daysSinceService = Math.floor((now.getTime() - serviceDate.getTime()) / (1000 * 60 * 60 * 24));
        const balance = bill.balanceDue || 0;

        if (daysSinceService >= 90) {
          agingSummary.over90.count++;
          agingSummary.over90.amount += balance;
        } else if (daysSinceService >= 60) {
          agingSummary.over60.count++;
          agingSummary.over60.amount += balance;
        } else if (daysSinceService >= 45) {
          agingSummary.over45.count++;
          agingSummary.over45.amount += balance;
        } else if (daysSinceService >= 30) {
          agingSummary.over30.count++;
          agingSummary.over30.amount += balance;
        } else {
          agingSummary.current.count++;
          agingSummary.current.amount += balance;
        }

        if (bill.status === 'denied') {
          agingSummary.denied.count++;
          agingSummary.denied.amount += balance;
        } else if (bill.status === 'partial') {
          agingSummary.partial.count++;
          agingSummary.partial.amount += balance;
        }
      }

      res.json(agingSummary);
    } catch (error) {
      console.error("Error getting aging summary:", error);
      res.status(500).json({ error: "Failed to get aging summary" });
    }
  });

  // ===============================
  // Batch Bill Submission
  // ===============================

  // Submit multiple bills at once
  app.post("/api/billing/bills/batch-submit", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { billIds } = req.body;
      if (!billIds || !Array.isArray(billIds) || billIds.length === 0) {
        return res.status(400).json({ error: "Bill IDs array is required" });
      }

      const results = {
        submitted: [] as any[],
        failed: [] as any[],
        skipped: [] as any[],
      };

      for (const billId of billIds) {
        try {
          const bill = await storage.getBillingBill(billId);
          
          if (!bill || bill.userId !== userId.toString()) {
            results.failed.push({ billId, error: 'Bill not found' });
            continue;
          }

          // Skip bills that are already submitted or not in draft/pending status
          if (!['draft', 'pending', 'rejected'].includes(bill.status || '')) {
            results.skipped.push({ billId, reason: `Already in ${bill.status} status` });
            continue;
          }

          // Generate EDI 837P for this bill
          const patient = await storage.getPatient(bill.patientId);
          const clinicSettings = await storage.getClinicSettingsByUser(userId);
          const clinic = clinicSettings[0];

          const edi837 = generateEDI837P(bill, patient, clinic);

          // Create submission record
          const submission = await storage.createBillingSubmission({
            userId,
            billId: bill.id,
            submissionType: 'electronic',
            clearinghouse: 'Simulated WC Clearinghouse',
            ediContent: edi837,
            status: 'pending',
          });

          // Update bill status
          await storage.updateBillingBill(bill.id, {
            status: 'submitted',
            submissionDate: new Date().toISOString(),
          });

          // Simulate clearinghouse acknowledgment (would be async in production)
          setTimeout(async () => {
            const ackStatus = Math.random() > 0.1 ? 'accepted' : 'rejected';
            await storage.updateBillingSubmission(submission.id, {
              status: ackStatus,
              responseMessage: ackStatus === 'accepted' 
                ? 'Claim accepted by clearinghouse'
                : 'Claim rejected: Missing required field',
              responseDate: new Date(),
            });
          }, 2000);

          results.submitted.push({ 
            billId: bill.id, 
            billNumber: bill.billNumber,
            submissionId: submission.id,
          });
        } catch (error: any) {
          results.failed.push({ billId, error: error.message || 'Unknown error' });
        }
      }

      res.json({
        message: `Batch submission complete: ${results.submitted.length} submitted, ${results.failed.length} failed, ${results.skipped.length} skipped`,
        ...results,
      });
    } catch (error) {
      console.error("Error in batch submission:", error);
      res.status(500).json({ error: "Failed to process batch submission" });
    }
  });

  // Get bills ready for batch submission
  app.get("/api/billing/bills/batch-ready", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bills = await storage.getBillingBillsByUser(userId);
      const readyBills = bills.filter(b => 
        ['draft', 'pending', 'rejected'].includes(b.status || '') &&
        (b.totalCharged || 0) > 0
      );

      res.json(readyBills);
    } catch (error) {
      console.error("Error getting batch-ready bills:", error);
      res.status(500).json({ error: "Failed to get batch-ready bills" });
    }
  });

  // ===============================
  // Document Attachment Routes
  // ===============================

  // Get documents for a bill
  app.get("/api/billing/bills/:billId/documents", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const documents = await storage.getBillingDocuments(userId, req.params.billId);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  // Add document metadata (file upload would be separate)
  app.post("/api/billing/documents", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { billId, appealId, secondReviewId, patientId, documentType, documentName, fileName, fileSize, mimeType, storageKey, description } = req.body;

      // Validate required fields
      if (!documentType || !documentName || !fileName) {
        return res.status(400).json({ error: "Document type, name, and file name are required" });
      }

      // Validate ownership of linked resources
      if (billId) {
        const bill = await storage.getBillingBill(billId);
        if (!bill || bill.userId !== userId) {
          return res.status(403).json({ error: "Not authorized to attach document to this bill" });
        }
      }

      if (appealId) {
        const appeal = await storage.getBillingAppeal(appealId);
        if (!appeal || appeal.userId !== userId) {
          return res.status(403).json({ error: "Not authorized to attach document to this appeal" });
        }
      }

      if (secondReviewId) {
        const review = await storage.getBillingSecondReview(secondReviewId);
        if (!review || review.userId !== userId) {
          return res.status(403).json({ error: "Not authorized to attach document to this second review" });
        }
      }

      if (patientId) {
        const patient = await storage.getPatient(patientId);
        if (!patient || patient.userId !== userId.toString()) {
          return res.status(403).json({ error: "Not authorized to attach document to this patient" });
        }
      }

      const document = await storage.createBillingDocument({
        userId,
        billId,
        appealId,
        secondReviewId,
        patientId,
        documentType,
        documentName,
        fileName,
        fileSize,
        mimeType,
        storageKey,
        description,
        uploadedBy: userId,
      });

      res.status(201).json(document);
    } catch (error) {
      console.error("Error creating document:", error);
      res.status(500).json({ error: "Failed to create document" });
    }
  });

  // Delete document with ownership verification
  app.delete("/api/billing/documents/:documentId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Verify ownership before deletion
      const document = await storage.getBillingDocument(req.params.documentId);
      if (!document) {
        return res.status(404).json({ error: "Document not found" });
      }
      if (document.userId !== userId) {
        return res.status(403).json({ error: "Not authorized to delete this document" });
      }

      await storage.deleteBillingDocument(req.params.documentId);
      res.json({ message: "Document deleted" });
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ error: "Failed to delete document" });
    }
  });

  // ===============================
  // Collection Rate by Payer Analytics
  // ===============================

  app.get("/api/billing/analytics/payer-performance", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bills = await storage.getBillingBillsByUser(userId);
      const payers = await storage.getBillingPayersByUser(userId);

      // Build payer performance metrics
      const payerMetrics: Record<string, {
        payerName: string;
        totalBilled: number;
        totalPaid: number;
        totalDenied: number;
        billCount: number;
        paidCount: number;
        deniedCount: number;
        avgDaysToPay: number;
        collectionRate: number;
        denialRate: number;
      }> = {};

      for (const bill of bills) {
        const payerName = bill.payerName || 'Unknown Payer';
        
        if (!payerMetrics[payerName]) {
          payerMetrics[payerName] = {
            payerName,
            totalBilled: 0,
            totalPaid: 0,
            totalDenied: 0,
            billCount: 0,
            paidCount: 0,
            deniedCount: 0,
            avgDaysToPay: 0,
            collectionRate: 0,
            denialRate: 0,
          };
        }

        payerMetrics[payerName].totalBilled += bill.totalCharged || 0;
        payerMetrics[payerName].billCount++;

        if (bill.status === 'paid' || bill.status === 'partial') {
          payerMetrics[payerName].totalPaid += bill.totalPaid || 0;
          payerMetrics[payerName].paidCount++;
          if (bill.daysOutstanding) {
            payerMetrics[payerName].avgDaysToPay += bill.daysOutstanding;
          }
        }

        if (bill.status === 'denied') {
          payerMetrics[payerName].totalDenied += bill.totalCharged || 0;
          payerMetrics[payerName].deniedCount++;
        }
      }

      // Calculate rates
      const payerPerformance = Object.values(payerMetrics).map(p => ({
        ...p,
        collectionRate: p.totalBilled > 0 ? ((p.totalPaid / p.totalBilled) * 100) : 0,
        denialRate: p.billCount > 0 ? ((p.deniedCount / p.billCount) * 100) : 0,
        avgDaysToPay: p.paidCount > 0 ? Math.round(p.avgDaysToPay / p.paidCount) : 0,
      })).sort((a, b) => b.totalBilled - a.totalBilled);

      res.json({
        payerPerformance,
        summary: {
          totalPayers: payerPerformance.length,
          avgCollectionRate: payerPerformance.length > 0 
            ? (payerPerformance.reduce((sum, p) => sum + p.collectionRate, 0) / payerPerformance.length).toFixed(1)
            : 0,
          avgDenialRate: payerPerformance.length > 0
            ? (payerPerformance.reduce((sum, p) => sum + p.denialRate, 0) / payerPerformance.length).toFixed(1)
            : 0,
        },
      });
    } catch (error) {
      console.error("Error getting payer performance:", error);
      res.status(500).json({ error: "Failed to get payer performance" });
    }
  });

  // ===============================
  // Revenue Forecasting
  // ===============================

  app.get("/api/billing/analytics/revenue-forecast", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bills = await storage.getBillingBillsByUser(userId);
      const now = new Date();

      // Calculate historical collection metrics
      const paidBills = bills.filter(b => b.status === 'paid' || b.status === 'partial');
      const totalPaid = paidBills.reduce((sum, b) => sum + (b.totalPaid || 0), 0);
      const avgCollectionRate = paidBills.length > 0 
        ? paidBills.reduce((sum, b) => sum + ((b.totalPaid || 0) / (b.totalCharged || 1)), 0) / paidBills.length
        : 0.85; // Default 85% if no data

      // Get outstanding bills for forecasting
      const outstandingBills = bills.filter(b => 
        ['submitted', 'pending', 'partial'].includes(b.status || '') &&
        (b.balanceDue || 0) > 0
      );

      // Group by age buckets and apply collection probability
      const forecast = {
        current: { amount: 0, expectedCollection: 0, probability: 0.95 },
        days30_60: { amount: 0, expectedCollection: 0, probability: 0.85 },
        days60_90: { amount: 0, expectedCollection: 0, probability: 0.70 },
        over90: { amount: 0, expectedCollection: 0, probability: 0.40 },
      };

      for (const bill of outstandingBills) {
        const serviceDate = bill.dateOfService ? new Date(bill.dateOfService) : new Date(bill.createdAt);
        const daysOld = Math.floor((now.getTime() - serviceDate.getTime()) / (1000 * 60 * 60 * 24));
        const balance = bill.balanceDue || 0;

        if (daysOld < 30) {
          forecast.current.amount += balance;
          forecast.current.expectedCollection += balance * forecast.current.probability;
        } else if (daysOld < 60) {
          forecast.days30_60.amount += balance;
          forecast.days30_60.expectedCollection += balance * forecast.days30_60.probability;
        } else if (daysOld < 90) {
          forecast.days60_90.amount += balance;
          forecast.days60_90.expectedCollection += balance * forecast.days60_90.probability;
        } else {
          forecast.over90.amount += balance;
          forecast.over90.expectedCollection += balance * forecast.over90.probability;
        }
      }

      const totalOutstanding = Object.values(forecast).reduce((sum, f) => sum + f.amount, 0);
      const totalExpectedCollection = Object.values(forecast).reduce((sum, f) => sum + f.expectedCollection, 0);

      // Monthly forecast based on historical patterns
      const last90Days = bills.filter(b => {
        const date = new Date(b.createdAt);
        return (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24) <= 90;
      });
      const avgMonthlyBilled = (last90Days.reduce((sum, b) => sum + (b.totalCharged || 0), 0) / 3) || 0;
      const avgMonthlyCollected = avgMonthlyBilled * avgCollectionRate;

      res.json({
        currentOutstanding: {
          total: totalOutstanding,
          expectedCollection: totalExpectedCollection,
          overallProbability: totalOutstanding > 0 ? ((totalExpectedCollection / totalOutstanding) * 100).toFixed(1) : 0,
        },
        agingForecast: forecast,
        monthlyProjection: {
          avgMonthlyBilled: Math.round(avgMonthlyBilled),
          avgMonthlyCollected: Math.round(avgMonthlyCollected),
          historicalCollectionRate: (avgCollectionRate * 100).toFixed(1),
          projectedNext30Days: Math.round(forecast.current.expectedCollection + avgMonthlyCollected * 0.3),
          projectedNext60Days: Math.round(forecast.current.expectedCollection + forecast.days30_60.expectedCollection + avgMonthlyCollected * 0.6),
          projectedNext90Days: Math.round(totalExpectedCollection + avgMonthlyCollected),
        },
        historicalMetrics: {
          totalPaidLast90Days: totalPaid,
          billsPaidCount: paidBills.length,
          avgPaymentAmount: paidBills.length > 0 ? Math.round(totalPaid / paidBills.length) : 0,
        },
      });
    } catch (error) {
      console.error("Error getting revenue forecast:", error);
      res.status(500).json({ error: "Failed to get revenue forecast" });
    }
  });

  // Generate bill from SOAP note
  app.post("/api/billing/bills/from-soap-note/:soapNoteId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const soapNote = await storage.getSoapNote(req.params.soapNoteId);
      if (!soapNote || soapNote.userId !== userId.toString()) {
        return res.status(404).json({ error: "SOAP note not found" });
      }

      const patient = await storage.getPatient(soapNote.patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }

      const existingBills = await storage.getBillingBillsBySoapNote(soapNote.id);
      if (existingBills.length > 0) {
        return res.status(400).json({ error: "Bill already exists for this SOAP note", existingBillId: existingBills[0].id });
      }

      const billingCodes = soapNote.billingCodes as any;
      const cptCodes = billingCodes?.cptCodes || [];
      const icdCodes = billingCodes?.icdCodes || [];

      const billNumber = `BILL-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const totalCharged = cptCodes.reduce((sum: number, c: any) => sum + (c.chargeAmount || 0) * (c.units || 1), 0);
      const totalAllowed = cptCodes.reduce((sum: number, c: any) => sum + (c.allowedAmount || 0) * (c.units || 1), 0);

      const bill = await storage.createBillingBill({
        userId: userId.toString(),
        patientId: soapNote.patientId,
        soapNoteId: soapNote.id,
        claimNumber: patient.claimNumber || undefined,
        billNumber,
        dateOfService: soapNote.createdAt,
        status: 'draft',
        cptCodes: cptCodes.length > 0 ? cptCodes : null,
        icdCodes: icdCodes.length > 0 ? icdCodes : null,
        totalCharged,
        totalAllowed,
        balanceDue: totalAllowed,
      });

      res.status(201).json(bill);
    } catch (error) {
      console.error("Error creating bill from SOAP note:", error);
      res.status(500).json({ error: "Failed to create bill from SOAP note" });
    }
  });

  // ========== SECOND REVIEW REQUESTS ==========
  // Create a Second Review Request for an underpaid bill
  app.post("/api/billing/second-reviews", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const validatedData = createSecondReviewApiSchema.parse(req.body);
      
      // Get the bill
      const bill = await storage.getBillingBill(validatedData.billId);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      // Calculate disputed amount (difference between billed and paid)
      const amountDisputed = (bill.totalCharged || 0) - (bill.totalPaid || 0);
      if (amountDisputed <= 0) {
        return res.status(400).json({ error: "Bill has no underpayment to dispute" });
      }

      // Calculate deadline (90 days from EOR date or from submission)
      const eorDate = validatedData.originalEorDate ? new Date(validatedData.originalEorDate) : bill.dateSubmitted ? new Date(bill.dateSubmitted) : new Date();
      const deadlineDate = new Date(eorDate);
      deadlineDate.setDate(deadlineDate.getDate() + 90);

      // Check if deadline has passed
      if (new Date() > deadlineDate) {
        return res.status(400).json({ 
          error: "Second Review deadline has passed",
          deadlineDate: deadlineDate.toISOString(),
          message: "Second Review must be filed within 90 days of the Explanation of Review"
        });
      }

      const secondReview = await storage.createSecondReview({
        userId: userId.toString(),
        billId: bill.id,
        payerId: bill.payerId,
        originalAmountBilled: bill.totalCharged || 0,
        originalAmountPaid: bill.totalPaid || 0,
        amountDisputed,
        disputedCptCodes: validatedData.disputedCptCodes,
        reviewReason: validatedData.reviewReason,
        reasonDescription: validatedData.reasonDescription,
        feeScheduleYear: validatedData.feeScheduleYear,
        feeScheduleReference: validatedData.feeScheduleReference,
        calculatedCorrectAmount: validatedData.calculatedCorrectAmount,
        originalEorDate: eorDate,
        deadlineDate,
        status: 'draft',
      });

      // Audit log
      auditLogger.logResourceAccess(userId.toString(), 'create', 'second_review', secondReview.id, req.ip || '');

      res.status(201).json(secondReview);
    } catch (error: any) {
      if (error.errors) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Error creating second review:", error);
      res.status(500).json({ error: "Failed to create second review" });
    }
  });

  // Get all second reviews for user
  app.get("/api/billing/second-reviews", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const reviews = await storage.getSecondReviewsByUser(userId.toString());
      res.json(reviews);
    } catch (error) {
      console.error("Error fetching second reviews:", error);
      res.status(500).json({ error: "Failed to fetch second reviews" });
    }
  });

  // Get second review by ID
  app.get("/api/billing/second-reviews/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const review = await storage.getSecondReview(req.params.id);
      if (!review || review.userId !== userId.toString()) {
        return res.status(404).json({ error: "Second review not found" });
      }

      res.json(review);
    } catch (error) {
      console.error("Error fetching second review:", error);
      res.status(500).json({ error: "Failed to fetch second review" });
    }
  });

  // Update second review (submit, add response, etc.)
  app.patch("/api/billing/second-reviews/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const review = await storage.getSecondReview(req.params.id);
      if (!review || review.userId !== userId.toString()) {
        return res.status(404).json({ error: "Second review not found" });
      }

      // Validate updates with Zod schema
      const validatedUpdates = updateSecondReviewApiSchema.parse(req.body);
      
      // If submitting, set the submitted date and validate deadline
      if (validatedUpdates.status === 'submitted' && review.status === 'draft') {
        if (review.deadlineDate && new Date() > new Date(review.deadlineDate)) {
          return res.status(400).json({ 
            error: "Second Review deadline has passed",
            message: "Cannot submit after the 90-day deadline"
          });
        }
        (validatedUpdates as any).submittedDate = new Date();
      }

      const updatedReview = await storage.updateSecondReview(req.params.id, validatedUpdates);
      
      auditLogger.logResourceAccess(userId.toString(), 'update', 'second_review', req.params.id, req.ip || '');

      res.json(updatedReview);
    } catch (error) {
      console.error("Error updating second review:", error);
      res.status(500).json({ error: "Failed to update second review" });
    }
  });

  // Get second reviews for a specific bill
  app.get("/api/billing/bills/:billId/second-reviews", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const bill = await storage.getBillingBill(req.params.billId);
      if (!bill || bill.userId !== userId.toString()) {
        return res.status(404).json({ error: "Bill not found" });
      }

      const reviews = await storage.getSecondReviewsByBill(req.params.billId);
      res.json(reviews);
    } catch (error) {
      console.error("Error fetching second reviews for bill:", error);
      res.status(500).json({ error: "Failed to fetch second reviews" });
    }
  });

  // Twilio Voice Webhook for incoming calls
  app.post("/voice", async (req, res) => {
    try {
      console.log("📞 [Twilio Webhook] Incoming call received");
      
      const VoiceResponse = twilio.twiml.VoiceResponse;
      const response = new VoiceResponse();
      
      // Get the websocket URL for this deployment
      const protocol = req.headers['x-forwarded-proto'] || 'https';
      const host = req.headers.host;
      const wsProtocol = protocol === 'https' ? 'wss' : 'ws';
      const websocketUrl = `${wsProtocol}://${host}/media-stream`;
      
      console.log(`📞 [Twilio] Connecting to WebSocket: ${websocketUrl}`);
      
      // Connect the call to our media stream WebSocket
      const connect = response.connect();
      connect.stream({
        url: websocketUrl
      });
      
      res.type('text/xml');
      res.send(response.toString());
      
      console.log("📞 [Twilio] TwiML response sent");
    } catch (error) {
      console.error("❌ [Twilio Webhook] Error:", error);
      res.status(500).send("Error processing call");
    }
  });

  // Twilio Voice status callback (optional - for call completion tracking)
  app.post("/voice/status", async (req, res) => {
    try {
      console.log("📞 [Twilio Status Callback]", {
        CallSid: req.body.CallSid,
        CallStatus: req.body.CallStatus,
        CallDuration: req.body.CallDuration
      });
      
      // Acknowledge receipt
      res.status(200).send("OK");
    } catch (error) {
      console.error("❌ [Twilio Status Callback] Error:", error);
      res.status(500).send("Error");
    }
  });

  // ===== PRESCRIPTIONS ROUTES =====
  
  // Get patient prescriptions
  app.get("/api/patients/:patientId/prescriptions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient || patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const prescriptions = await storage.getPatientPrescriptions(patientId);
      res.json(prescriptions);
    } catch (error) {
      console.error("Error fetching prescriptions:", error);
      res.status(500).json({ error: "Failed to fetch prescriptions" });
    }
  });

  // Create prescription
  app.post("/api/patients/:patientId/prescriptions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient || patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const prescriptionData = {
        ...req.body,
        userId: userId.toString(),
        patientId,
        prescribedDate: req.body.prescribedDate || new Date().toISOString().split('T')[0],
      };

      const prescription = await storage.createPrescription(prescriptionData);
      res.json(prescription);
    } catch (error) {
      console.error("Error creating prescription:", error);
      res.status(500).json({ error: "Failed to create prescription" });
    }
  });

  // Update prescription
  app.patch("/api/prescriptions/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const prescription = await storage.updatePrescription(id, req.body);
      res.json(prescription);
    } catch (error) {
      console.error("Error updating prescription:", error);
      res.status(500).json({ error: "Failed to update prescription" });
    }
  });

  // Delete prescription
  app.delete("/api/prescriptions/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.deletePrescription(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting prescription:", error);
      res.status(500).json({ error: "Failed to delete prescription" });
    }
  });

  // ===== WORK STATUS FORMS ROUTES =====
  
  // Get patient work status forms
  app.get("/api/patients/:patientId/work-status-forms", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient || patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const forms = await storage.getPatientWorkStatusForms(patientId);
      res.json(forms);
    } catch (error) {
      console.error("Error fetching work status forms:", error);
      res.status(500).json({ error: "Failed to fetch work status forms" });
    }
  });

  // Create work status form
  app.post("/api/patients/:patientId/work-status-forms", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient || patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const formData = {
        ...req.body,
        userId: userId.toString(),
        patientId,
        formDate: req.body.formDate || new Date().toISOString().split('T')[0],
      };

      const form = await storage.createWorkStatusForm(formData);
      res.json(form);
    } catch (error) {
      console.error("Error creating work status form:", error);
      res.status(500).json({ error: "Failed to create work status form" });
    }
  });

  // Delete work status form
  app.delete("/api/work-status-forms/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.deleteWorkStatusForm(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting work status form:", error);
      res.status(500).json({ error: "Failed to delete work status form" });
    }
  });

  // ===== RFA FORMS ROUTES =====
  
  // Get patient RFA forms
  app.get("/api/patients/:patientId/rfa-forms", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient || patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const forms = await storage.getPatientRfaForms(patientId);
      res.json(forms);
    } catch (error) {
      console.error("Error fetching RFA forms:", error);
      res.status(500).json({ error: "Failed to fetch RFA forms" });
    }
  });

  // ===== PATIENT ALERTS ROUTES =====
  
  // Get patient alerts
  app.get("/api/patients/:patientId/alerts", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      const { active } = req.query;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Verify patient belongs to user
      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const alerts = active === 'true' 
        ? await storage.getActivePatientAlerts(patientId)
        : await storage.getPatientAlerts(patientId);
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching patient alerts:", error);
      res.status(500).json({ error: "Failed to fetch patient alerts" });
    }
  });

  // Create patient alert
  app.post("/api/patients/:patientId/alerts", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Verify patient belongs to user
      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const alertData = {
        ...req.body,
        userId: userId.toString(),
        patientId,
      };

      const alert = await storage.createPatientAlert(alertData);
      res.json(alert);
    } catch (error) {
      console.error("Error creating patient alert:", error);
      res.status(500).json({ error: "Failed to create patient alert" });
    }
  });

  // Update patient alert
  app.patch("/api/alerts/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const alert = await storage.updatePatientAlert(id, req.body);
      if (!alert) {
        return res.status(404).json({ error: "Alert not found" });
      }
      res.json(alert);
    } catch (error) {
      console.error("Error updating patient alert:", error);
      res.status(500).json({ error: "Failed to update patient alert" });
    }
  });

  // Delete patient alert
  app.delete("/api/alerts/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.deletePatientAlert(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting patient alert:", error);
      res.status(500).json({ error: "Failed to delete patient alert" });
    }
  });

  // ===== PATIENT VITALS ROUTES =====
  
  // Get patient vitals
  app.get("/api/patients/:patientId/vitals", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      // Verify patient belongs to user
      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const vitals = await storage.getPatientVitals(patientId);
      res.json(vitals);
    } catch (error) {
      console.error("Error fetching patient vitals:", error);
      res.status(500).json({ error: "Failed to fetch patient vitals" });
    }
  });

  // Get latest vitals
  app.get("/api/patients/:patientId/vitals/latest", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient || patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const vitals = await storage.getLatestPatientVitals(patientId);
      res.json(vitals || null);
    } catch (error) {
      console.error("Error fetching latest vitals:", error);
      res.status(500).json({ error: "Failed to fetch latest vitals" });
    }
  });

  // Create patient vitals
  app.post("/api/patients/:patientId/vitals", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      // Calculate BMI if height and weight provided
      let bmi = req.body.bmi;
      if (!bmi && req.body.height && req.body.weight) {
        const heightInM = req.body.heightUnit === 'cm' 
          ? req.body.height / 100 
          : req.body.height * 0.0254;
        const weightInKg = req.body.weightUnit === 'kg' 
          ? req.body.weight 
          : req.body.weight * 0.453592;
        bmi = parseFloat((weightInKg / (heightInM * heightInM)).toFixed(1));
      }

      const vitalData = {
        ...req.body,
        userId: userId.toString(),
        patientId,
        bmi,
        recordedAt: new Date(),
      };

      const vital = await storage.createPatientVital(vitalData);
      res.json(vital);
    } catch (error) {
      console.error("Error creating patient vitals:", error);
      res.status(500).json({ error: "Failed to create patient vitals" });
    }
  });

  // Delete patient vitals
  app.delete("/api/vitals/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.deletePatientVital(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting patient vitals:", error);
      res.status(500).json({ error: "Failed to delete patient vitals" });
    }
  });

  // ===== PATIENT REFERRALS ROUTES =====
  
  // Get patient referrals
  app.get("/api/patients/:patientId/referrals", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const referrals = await storage.getPatientReferrals(patientId);
      res.json(referrals);
    } catch (error) {
      console.error("Error fetching patient referrals:", error);
      res.status(500).json({ error: "Failed to fetch patient referrals" });
    }
  });

  // Create patient referral
  app.post("/api/patients/:patientId/referrals", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const referralData = {
        ...req.body,
        userId: userId.toString(),
        patientId,
      };

      const referral = await storage.createPatientReferral(referralData);
      res.json(referral);
    } catch (error) {
      console.error("Error creating patient referral:", error);
      res.status(500).json({ error: "Failed to create patient referral" });
    }
  });

  // Update patient referral
  app.patch("/api/referrals/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const referral = await storage.updatePatientReferral(id, req.body);
      if (!referral) {
        return res.status(404).json({ error: "Referral not found" });
      }
      res.json(referral);
    } catch (error) {
      console.error("Error updating patient referral:", error);
      res.status(500).json({ error: "Failed to update patient referral" });
    }
  });

  // Delete patient referral
  app.delete("/api/referrals/:id", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.deletePatientReferral(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting patient referral:", error);
      res.status(500).json({ error: "Failed to delete patient referral" });
    }
  });

  // Get pending referrals for user (for dashboard)
  app.get("/api/referrals/pending", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const referrals = await storage.getPendingReferrals(userId.toString());
      res.json(referrals);
    } catch (error) {
      console.error("Error fetching pending referrals:", error);
      res.status(500).json({ error: "Failed to fetch pending referrals" });
    }
  });

  // ==========================================
  // DICOM Medical Imaging Routes
  // ==========================================

  // Get all DICOM studies for a patient
  app.get("/api/patients/:patientId/dicom-studies", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const studies = await storage.getPatientDicomStudies(patientId);
      res.json(studies);
    } catch (error) {
      console.error("Error fetching DICOM studies:", error);
      res.status(500).json({ error: "Failed to fetch DICOM studies" });
    }
  });

  // Upload DICOM files - creates study and stores images
  app.post("/api/patients/:patientId/dicom-studies", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { patientId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const patient = await storage.getPatient(patientId);
      if (!patient) {
        return res.status(404).json({ error: "Patient not found" });
      }
      if (patient.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const { 
        studyDescription, 
        modality, 
        bodyPart, 
        laterality, 
        studyDate,
        institutionName,
        referringPhysician,
        notes,
        images // Array of { fileName, imageData (base64), metadata }
      } = req.body;

      if (!modality) {
        return res.status(400).json({ error: "Modality is required" });
      }

      if (!images || !Array.isArray(images) || images.length === 0) {
        return res.status(400).json({ error: "At least one image is required" });
      }

      // Create the study
      const study = await storage.createDicomStudy({
        userId: userId.toString(),
        patientId,
        studyDescription: studyDescription || `${modality} - ${bodyPart || 'Unknown'}`,
        modality,
        bodyPart,
        laterality,
        studyDate: studyDate || new Date().toISOString().split('T')[0],
        institutionName,
        referringPhysician,
        numberOfImages: images.length,
        patientName: patient.name,
        notes,
        status: 'uploaded',
      });

      // Create images for the study
      let instanceNumber = 1;
      for (const img of images) {
        await storage.createDicomImage({
          studyId: study.id,
          imageData: img.imageData,
          fileName: img.fileName,
          fileSize: img.imageData?.length || 0,
          instanceNumber: instanceNumber++,
          rows: img.metadata?.rows,
          columns: img.metadata?.columns,
          windowCenter: img.metadata?.windowCenter,
          windowWidth: img.metadata?.windowWidth,
          bitsAllocated: img.metadata?.bitsAllocated,
          photometricInterpretation: img.metadata?.photometricInterpretation,
        });
      }

      // Update the study with the actual image count
      await storage.updateDicomStudy(study.id, { numberOfImages: instanceNumber - 1 });

      console.log(`DICOM study created: ${study.id} with ${instanceNumber - 1} images for patient ${patientId}`);
      res.json(study);
    } catch (error) {
      console.error("Error creating DICOM study:", error);
      res.status(500).json({ error: "Failed to create DICOM study" });
    }
  });

  // Get a specific DICOM study with all its images
  app.get("/api/dicom-studies/:studyId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { studyId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const result = await storage.getDicomStudyWithImages(studyId);
      if (!result) {
        return res.status(404).json({ error: "DICOM study not found" });
      }

      if (result.study.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      res.json(result);
    } catch (error) {
      console.error("Error fetching DICOM study:", error);
      res.status(500).json({ error: "Failed to fetch DICOM study" });
    }
  });

  // Get just the study metadata (without images for listing)
  app.get("/api/dicom-studies/:studyId/metadata", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { studyId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const study = await storage.getDicomStudy(studyId);
      if (!study) {
        return res.status(404).json({ error: "DICOM study not found" });
      }

      if (study.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      res.json(study);
    } catch (error) {
      console.error("Error fetching DICOM study metadata:", error);
      res.status(500).json({ error: "Failed to fetch DICOM study metadata" });
    }
  });

  // Update a DICOM study (e.g., mark as reviewed, add notes)
  app.patch("/api/dicom-studies/:studyId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { studyId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const study = await storage.getDicomStudy(studyId);
      if (!study) {
        return res.status(404).json({ error: "DICOM study not found" });
      }

      if (study.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const updates = req.body;
      if (updates.status === 'reviewed') {
        updates.reviewedAt = new Date();
        updates.reviewedBy = userId.toString();
      }

      const updated = await storage.updateDicomStudy(studyId, updates);
      res.json(updated);
    } catch (error) {
      console.error("Error updating DICOM study:", error);
      res.status(500).json({ error: "Failed to update DICOM study" });
    }
  });

  // Delete a DICOM study and all its images
  app.delete("/api/dicom-studies/:studyId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { studyId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const study = await storage.getDicomStudy(studyId);
      if (!study) {
        return res.status(404).json({ error: "DICOM study not found" });
      }

      if (study.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      await storage.deleteDicomStudy(studyId);
      console.log(`DICOM study deleted: ${studyId}`);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting DICOM study:", error);
      res.status(500).json({ error: "Failed to delete DICOM study" });
    }
  });

  // Get a single DICOM image by ID
  app.get("/api/dicom-images/:imageId", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      const { imageId } = req.params;
      
      if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const image = await storage.getDicomImage(imageId);
      if (!image) {
        return res.status(404).json({ error: "DICOM image not found" });
      }

      // Verify user owns the study
      const study = await storage.getDicomStudy(image.studyId);
      if (!study || study.userId !== userId.toString()) {
        return res.status(403).json({ error: "Forbidden" });
      }

      res.json(image);
    } catch (error) {
      console.error("Error fetching DICOM image:", error);
      res.status(500).json({ error: "Failed to fetch DICOM image" });
    }
  });

  // ======================
  // AI ASSISTANT ENDPOINT
  // ======================
  
  app.post("/api/ai-assistant", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });

      const { message, context } = req.body;
      if (!message) return res.status(400).json({ error: "Message is required" });

      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      const soapNoteContext = context?.soapNote ? `
CURRENT SOAP NOTE (ID: ${context.soapNote.id}):
- Patient: ${context.soapNote.patientName || 'Unknown'}
- Chief Complaint: ${context.soapNote.chiefComplaint || 'N/A'}
- Subjective: ${context.soapNote.subjective || 'N/A'}
- Objective: ${context.soapNote.objective || 'N/A'}
- Assessment: ${context.soapNote.assessment || 'N/A'}
- Plan: ${context.soapNote.plan || 'N/A'}
- Primary Diagnosis: ${context.soapNote.primaryDiagnosis || 'N/A'}
- Secondary Diagnoses: ${JSON.stringify(context.soapNote.secondaryDiagnoses || [])}
- CPT Codes: ${JSON.stringify(context.soapNote.cptCodes || [])}
- E/M Level: ${context.soapNote.emLevel || 'N/A'}
- Physical Examination: ${context.soapNote.physicalExamination || 'N/A'}
- History of Present Illness: ${context.soapNote.historyOfPresentIllness || 'N/A'}
- Past Medical History: ${context.soapNote.pastMedicalHistory || 'N/A'}
- Imaging: ${context.soapNote.imaging || 'N/A'}
- Medications: ${JSON.stringify(context.soapNote.medications || [])}
- Procedures: ${JSON.stringify(context.soapNote.procedures || [])}
- Pertinent Negatives: ${JSON.stringify(context.soapNote.pertinentNegatives || [])}
- Structured Note: ${context.soapNote.structuredNote || 'N/A'}
` : '';

      const patientContext = context?.patient ? `
CURRENT PATIENT:
- Name: ${context.patient.name || 'Unknown'}
- DOB: ${context.patient.dateOfBirth || 'N/A'}
- Case Type: ${context.patient.caseType || 'N/A'}
- Insurance: ${context.patient.insuranceProvider || 'N/A'}
` : '';

      const systemPrompt = `You are an AI clinical assistant for OrthoPal AI Pro, a medical transcription and documentation platform for orthopedic practices. You help physicians with their clinical documentation.

YOUR CAPABILITIES:
1. **Edit SOAP Notes**: When the user asks to change, update, or modify any part of a clinical note, respond with the specific changes in a structured JSON format.
2. **ICD Code Conversion**: Convert between ICD-9 and ICD-10 codes. When asked to switch code versions, provide the converted codes.
3. **Medical Coding Assistance**: Suggest appropriate ICD-10, ICD-9, and CPT codes based on the clinical documentation.
4. **Documentation Enhancement**: Improve clinical language, add pertinent negatives, enhance physical exam findings.
5. **Clinical Questions**: Answer orthopedic and workers' compensation documentation questions.

RESPONSE FORMAT:
- When the user asks to EDIT a note, you MUST include a JSON block with the changes. Use this exact format:
\`\`\`json:noteUpdate
{
  "field": "field_name",
  "value": "new value",
  "explanation": "why this change was made"
}
\`\`\`

- For multiple changes, return multiple JSON blocks.
- Valid fields: subjective, objective, assessment, plan, chiefComplaint, historyOfPresentIllness, pastMedicalHistory, physicalExamination, imaging, primaryDiagnosis, secondaryDiagnoses (array), cptCodes (array), emLevel, medications (array), procedures (array), pertinentNegatives (array), structuredNote

- For ICD code conversions, include them in the assessment or as a noteUpdate to the relevant diagnosis fields.

- When NOT editing a note (just answering questions), respond in plain conversational text.

${soapNoteContext}
${patientContext}

IMPORTANT RULES:
- Be concise but thorough in clinical documentation
- Use standard medical terminology
- For Workers' Comp cases, ensure MTUS/ACOEM compliance
- Always explain your changes briefly
- If no SOAP note context is provided and the user asks to edit a note, ask them to open a note first`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          ...(context?.conversationHistory || []).slice(-10),
          { role: "user", content: message }
        ],
        temperature: 0.3,
        max_tokens: 2000,
      });

      const assistantMessage = response.choices[0]?.message?.content || "I'm sorry, I couldn't process that request.";

      const noteUpdates: any[] = [];
      const updateRegex = /```json:noteUpdate\s*\n([\s\S]*?)```/g;
      let match;
      while ((match = updateRegex.exec(assistantMessage)) !== null) {
        try {
          noteUpdates.push(JSON.parse(match[1]));
        } catch (e) {
          // skip malformed json
        }
      }

      const ALLOWED_NOTE_FIELDS = new Set([
        'subjective', 'objective', 'assessment', 'plan',
        'chiefComplaint', 'historyOfPresentIllness', 'pastMedicalHistory',
        'physicalExamination', 'imaging', 'primaryDiagnosis',
        'secondaryDiagnoses', 'cptCodes', 'emLevel',
        'medications', 'procedures', 'pertinentNegatives', 'structuredNote'
      ]);

      let applied = false;
      if (noteUpdates.length > 0 && context?.soapNote?.id) {
        const noteId = context.soapNote.id;
        const existingNote = await storage.getSoapNote(noteId);
        if (existingNote && existingNote.userId === userId.toString()) {
          const updates: any = {};
          for (const update of noteUpdates) {
            if (update.field && ALLOWED_NOTE_FIELDS.has(update.field) && update.value !== undefined) {
              updates[update.field] = update.value;
            }
          }
          if (Object.keys(updates).length > 0) {
            updates.updatedAt = new Date();
            await storage.updateSoapNote(noteId, updates);
            applied = true;
          }
        }
      }

      res.json({
        message: assistantMessage,
        noteUpdates: noteUpdates.filter((u: any) => ALLOWED_NOTE_FIELDS.has(u.field)),
        applied,
      });
    } catch (error) {
      console.error("AI Assistant error:", error);
      res.status(500).json({ error: "Failed to process AI assistant request" });
    }
  });

  app.post("/api/ai-assistant/analyze-note", authenticateToken, requireSubscription, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });

      const { soapNote, patient } = req.body;
      if (!soapNote) return res.status(400).json({ error: "SOAP note is required" });

      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      const rawText = soapNote.soapNote || soapNote.content || soapNote.structuredNote || '';
      const hasStructuredFields = soapNote.subjective || soapNote.objective || soapNote.assessment || soapNote.plan;

      let noteContent = '';
      if (hasStructuredFields) {
        noteContent = `
SOAP NOTE TO ANALYZE:
- Chief Complaint: ${soapNote.chiefComplaint || 'N/A'}
- Subjective: ${soapNote.subjective || 'N/A'}
- Objective: ${soapNote.objective || 'N/A'}
- Assessment: ${soapNote.assessment || 'N/A'}
- Plan: ${soapNote.plan || 'N/A'}
- Primary Diagnosis: ${soapNote.primaryDiagnosis || 'N/A'}
- Secondary Diagnoses: ${JSON.stringify(soapNote.secondaryDiagnoses || [])}
- CPT Codes: ${JSON.stringify(soapNote.cptCodes || [])}
- E/M Level: ${soapNote.emLevel || 'N/A'}
- Physical Examination: ${soapNote.physicalExamination || 'N/A'}
- History of Present Illness: ${soapNote.historyOfPresentIllness || 'N/A'}
- Past Medical History: ${soapNote.pastMedicalHistory || 'N/A'}
- Imaging: ${soapNote.imaging || 'N/A'}
- Medications: ${JSON.stringify(soapNote.medications || [])}
- Procedures: ${JSON.stringify(soapNote.procedures || [])}
- Pertinent Negatives: ${JSON.stringify(soapNote.pertinentNegatives || [])}
`;
      } else if (rawText) {
        noteContent = `
SOAP NOTE TO ANALYZE (raw text):
${rawText}
`;
      } else {
        noteContent = `
SOAP NOTE TO ANALYZE:
${JSON.stringify(soapNote, null, 2)}
`;
      }

      const patientInfo = patient ? `
PATIENT INFO:
- Name: ${patient.name || 'Unknown'}
- DOB: ${patient.dateOfBirth || 'N/A'}
- Case Type: ${patient.caseType || 'N/A'}
- Insurance: ${patient.insuranceProvider || 'N/A'}
` : '';

      const isPI = patient?.caseType === 'personal_injury' || soapNote.visitType === 'personal_injury' || soapNote.visitType === 'PI';

      const piAnalysisSection = isPI ? `
PERSONAL INJURY FORMAT COMPLIANCE - CRITICAL:
This is a Personal Injury case. The note MUST follow the 20-section PI format. Check for ALL of these required sections:
1. Document Header (clinic info, provider credentials)
2. Visit Metadata (date, patient name, DOB, case number, date of injury, referral, attorney, interpreter)
3. Note Title (Initial or Follow-Up PI Evaluation)
4. Chief Complaint
5. History of Present Illness (must be physician-authored, narrative, causation-aware)
6. Mechanism of Injury (SEPARATE section from HPI - critical for PI)
7. Prior / Immediate Post-Injury Treatment
8. Review of Systems (structured with positive and negative findings)
9. Past Medical History (must distinguish pre-existing from post-injury worsening)
10. Past Surgical History
11. Medications
12. Allergies
13. Social / Functional History (critical for establishing impairment in PI)
14. Physical Examination (region-based with ROM, provocative tests, neurologic, vascular)
15. Diagnostic Data / Imaging Review
16. Assessment (numbered diagnoses with optional causation language)
17. Medical Decision Making / Causation Narrative (CRITICAL - establishes injury-symptom relationship)
18. Plan (modular, specialty-specific recommendations)
19. Follow-Up
20. Signature Block

Flag ANY missing sections as critical findings. The Mechanism of Injury and Medical Decision Making / Causation Narrative are the most important PI-specific sections.
` : '';

      const analysisPrompt = `You are an expert orthopedic clinical documentation reviewer for California Workers' Compensation and Personal Injury cases. You have just reviewed a SOAP note that was created or saved. Your job is to PROACTIVELY analyze it and provide feedback.

${noteContent}
${patientInfo}

Analyze this note thoroughly and respond with a JSON object containing your findings. Be specific and actionable.
${piAnalysisSection}
ANALYSIS CHECKLIST:
1. **Missing Elements**: Are there sections that are empty or too brief? (e.g., missing pertinent negatives, incomplete physical exam, no ROM measurements, missing imaging review)
2. **Clinical Concerns**: Are there red flags, inconsistencies, or clinical findings that need attention? (e.g., diagnosis doesn't match exam findings, treatment plan inconsistent with assessment)
3. **Coding Issues**: Are the ICD/CPT codes appropriate? Is the E/M level justified by documentation? Are there missing codes?
4. **Workers' Comp / PI Compliance**: For WC/PI cases, is MTUS/ACOEM compliance documented? Is causation addressed? Is apportionment noted if relevant? Are work restrictions documented?${isPI ? '\n5. **PI Format Compliance**: Does the note follow the required 20-section Personal Injury format? Are Mechanism of Injury and Medical Decision Making / Causation Narrative sections present and properly written?' : ''}
5. **Documentation Quality**: Is the note detailed enough to withstand audit? Are there vague terms that should be more specific?
6. **Suggested Additions**: What should be added to make this a complete, high-quality clinical note?

Respond ONLY with a valid JSON object in this format:
{
  "overallQuality": "good" | "needs-attention" | "critical",
  "score": <number 1-10>,
  "findings": [
    {
      "type": "missing" | "concern" | "coding" | "compliance" | "quality" | "suggestion",
      "severity": "info" | "warning" | "critical",
      "title": "Brief title",
      "detail": "Specific explanation of the issue and what should be done",
      "field": "optional field name this relates to (subjective, objective, assessment, plan, etc.)"
    }
  ],
  "summary": "A 1-2 sentence overall summary of the note quality and most important action items"
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: "You are a clinical documentation analysis engine. Respond ONLY with valid JSON, no markdown fences." },
          { role: "user", content: analysisPrompt }
        ],
        temperature: 0.2,
        max_tokens: 2000,
      });

      const rawResponse = response.choices[0]?.message?.content || '{}';
      let analysis;
      try {
        const cleaned = rawResponse.replace(/```json\s*/g, '').replace(/```\s*/g, '').trim();
        analysis = JSON.parse(cleaned);
      } catch {
        analysis = {
          overallQuality: "good",
          score: 7,
          findings: [],
          summary: "Note analysis completed but could not parse detailed findings."
        };
      }

      res.json(analysis);
    } catch (error) {
      console.error("AI Note Analysis error:", error);
      res.status(500).json({ error: "Failed to analyze note" });
    }
  });

  // =====================
  // PUBLIC CHECK-IN SYSTEM
  // =====================

  app.post("/api/public/checkin/lookup", async (req, res) => {
    try {
      const schema = z.object({
        lastName: z.string().min(1),
        dateOfBirth: z.string().min(1),
      });
      const { lastName, dateOfBirth } = schema.parse(req.body);
      const results = await storage.lookupAppointmentsForCheckin(lastName, dateOfBirth);
      const safeResults = results.map((a: any) => ({
        id: a.id,
        patientName: a.patientName,
        appointmentType: a.appointmentType,
        appointmentDate: a.appointmentDate,
        duration: a.duration,
        status: a.status,
        caseType: a.caseType,
        checkedInAt: a.checkedInAt,
      }));
      res.json(safeResults);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Please provide your last name and date of birth" });
      }
      console.error("Check-in lookup error:", error);
      res.status(500).json({ error: "Unable to look up appointment. Please ask the front desk for assistance." });
    }
  });

  app.post("/api/public/checkin/submit", async (req, res) => {
    try {
      const schema = z.object({
        appointmentId: z.string().min(1),
        lastName: z.string().min(1),
        dateOfBirth: z.string().min(1),
        documents: z.array(z.object({
          documentType: z.enum(["government_id", "insurance_front", "insurance_back"]),
          fileName: z.string().min(1),
          mimeType: z.string().min(1),
          fileData: z.string().min(1),
        })).optional().default([]),
      });
      const { appointmentId, lastName, dateOfBirth, documents } = schema.parse(req.body);

      const appointment = await storage.getAppointment(appointmentId);
      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }
      if (!appointment.patientName.toLowerCase().includes(lastName.toLowerCase()) ||
          appointment.dateOfBirth !== dateOfBirth) {
        return res.status(403).json({ error: "Verification failed" });
      }
      const apptDate = new Date(appointment.appointmentDate);
      const now = new Date();
      if (apptDate.toDateString() !== now.toDateString()) {
        return res.status(400).json({ error: "Check-in is only available on the day of your appointment" });
      }
      if (appointment.checkedInAt) {
        return res.status(400).json({ error: "Already checked in" });
      }

      for (const doc of documents) {
        const sizeBytes = Math.ceil(doc.fileData.length * 0.75);
        if (sizeBytes > 10 * 1024 * 1024) {
          return res.status(400).json({ error: `File ${doc.fileName} exceeds 10MB limit` });
        }
        await storage.createCheckinDocument({
          appointmentId,
          documentType: doc.documentType,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          fileData: doc.fileData,
        });
      }

      await storage.updateAppointment(appointmentId, {
        checkedInAt: new Date(),
        status: 'confirmed',
      });

      await auditLogger.logAction({
        userId: 'patient-self-service',
        action: 'UPDATE',
        resourceType: 'appointment',
        resourceId: appointmentId,
        details: { action: 'patient_checkin', documentsUploaded: documents.length },
      });

      res.json({ success: true, message: "You're checked in! Please have a seat and we'll be with you shortly." });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ error: "Invalid check-in data", details: error.errors });
      }
      console.error("Check-in submit error:", error);
      res.status(500).json({ error: "Check-in failed. Please ask the front desk for assistance." });
    }
  });

  app.get("/api/appointments/:id/checkin-documents", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user?.id;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });

      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) return res.status(404).json({ error: "Appointment not found" });
      if (appointment.userId !== userId.toString() && appointment.userId !== 'system') {
        return res.status(403).json({ error: "Forbidden" });
      }

      const docs = await storage.getCheckinDocumentsByAppointment(req.params.id);
      res.json(docs);
    } catch (error) {
      console.error("Error fetching checkin documents:", error);
      res.status(500).json({ error: "Failed to fetch documents" });
    }
  });

  // Mount additional route modules
  app.use("/api/contracts", contractsRouter);
  
  // Register N8N integration routes
  registerN8nRoutes(app);
  app.use("/api/emr", emrRoutes);
  app.use("/api/compliance", complianceRoutes);

  const httpServer = createServer(app);
  return httpServer;
}
