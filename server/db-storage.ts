import { db } from "./db";
import { eq, and, or, desc, isNull, gte, lte, sql } from "drizzle-orm";
import session from "express-session";
import createMemoryStore from "memorystore";
import {
  users,
  userProfiles,
  patients,
  procedureTemplates,
  clinicNoteHeaders,
  transcriptionSessions,
  transcriptions,
  soapNotes,
  writingStyleProfiles,
  contractTemplates,
  contractAcceptances,
  contractVersions,
  clinicSettings,
  notifications,
  notificationPreferences,
  careTeamMembers,
  careTeamInvitations,
  caseComments,
  sharedPatientAccess,
  patientOutcomes,
  treatmentProtocols,
  physicianDecisions,
  appointments,
  scheduleAvailability,
  scheduleBlockouts,
  voiceCallLogs,
  checkinDocuments,
  appointmentTypes,
  noteExportTemplates,
  patientComments,
  treatmentRecommendations,
  patientHistoryIntakes,
  billingPayers,
  billingBills,
  billingPayments,
  billingAppeals,
  billingFeeSchedule,
  billingTasks,
  billingSubmissions,
  billingSecondReviews,
  billingEraImports,
  billingEraLineItems,
  billingDocuments,
  patientAlerts,
  patientVitals,
  patientReferrals,
  prescriptions,
  workStatusForms,
  rfaForms,
  type User,
  type InsertUser,
  type UserProfile,
  type InsertUserProfile,
  type Patient,
  type InsertPatient,
  type ProcedureTemplate,
  type InsertProcedureTemplate,
  type ClinicNoteHeader,
  type InsertClinicNoteHeader,
  type TranscriptionSession,
  type InsertTranscriptionSession,
  type Transcription,
  type InsertTranscription,
  type SoapNote,
  type InsertSoapNote,
  type WritingStyleProfile,
  type InsertWritingStyleProfile,
  type ContractTemplate,
  type InsertContractTemplate,
  type ContractAcceptance,
  type InsertContractAcceptance,
  type ContractVersion,
  type InsertContractVersion,
  type ClinicSettings,
  type InsertClinicSettings,
  type Notification,
  type InsertNotification,
  type NotificationPreferences,
  type InsertNotificationPreferences,
  type CareTeamMember,
  type InsertCareTeamMember,
  type CareTeamInvitation,
  type InsertCareTeamInvitation,
  type CaseComment,
  type InsertCaseComment,
  type SharedPatientAccess,
  type InsertSharedPatientAccess,
  type PatientOutcome,
  type InsertPatientOutcome,
  type TreatmentProtocol,
  type InsertTreatmentProtocol,
  type PhysicianDecision,
  type InsertPhysicianDecision,
  type PatientComment,
  type InsertPatientComment,
  type Appointment,
  type InsertAppointment,
  type CheckinDocument,
  type InsertCheckinDocument,
  type ScheduleAvailability,
  type InsertScheduleAvailability,
  type ScheduleBlockout,
  type InsertScheduleBlockout,
  type VoiceCallLog,
  type InsertVoiceCallLog,
  type AppointmentType,
  type InsertAppointmentType,
  type NoteExportTemplate,
  type InsertNoteExportTemplate,
  type TreatmentRecommendation,
  type InsertTreatmentRecommendation,
  type PatientHistoryIntake,
  type InsertPatientHistoryIntake,
  type BillingPayer,
  type InsertBillingPayer,
  type BillingBill,
  type InsertBillingBill,
  type BillingPayment,
  type InsertBillingPayment,
  type BillingAppeal,
  type InsertBillingAppeal,
  type BillingFeeScheduleItem,
  type InsertBillingFeeScheduleItem,
  type BillingTask,
  type BillingSubmission,
  type InsertBillingSubmission,
  type InsertBillingTask,
  type BillingSecondReview,
  type InsertBillingSecondReview,
  type PatientAlert,
  type InsertPatientAlert,
  type PatientVital,
  type InsertPatientVital,
  type PatientReferral,
  type InsertPatientReferral,
  dicomStudies,
  dicomSeries,
  dicomImages,
  type DicomStudy,
  type InsertDicomStudy,
  type DicomSeriesRecord,
  type InsertDicomSeries,
  type DicomImage,
  type InsertDicomImage,
  trainingBatches,
  trainingNotes,
  telehealthSessions,
  type TrainingBatch,
  type InsertTrainingBatch,
  type TelehealthSession,
  type InsertTelehealthSession,
  type TrainingNote,
  type InsertTrainingNote,
} from "@shared/schema";
export interface IStorage {
  sessionStore: session.Store;
  
  // User management
  getUser(id: number | string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number | string, updates: Partial<User>): Promise<User | undefined>;
  deleteUser(id: number | string): Promise<boolean>;
  
  // Contract management
  getActiveContractByType(type: string): Promise<ContractTemplate | undefined>;
  getRequiredContractsForUser(userId: string): Promise<ContractTemplate[]>;
  recordContractAcceptance(acceptance: InsertContractAcceptance): Promise<ContractAcceptance>;
  getUserContractAcceptances(userId: string): Promise<ContractAcceptance[]>;
  hasUserAcceptedContract(userId: string, contractType: string, requiredVersion?: string): Promise<boolean>;
  createContractTemplate(template: InsertContractTemplate): Promise<ContractTemplate>;
  updateContractTemplate(id: string, updates: Partial<InsertContractTemplate>): Promise<ContractTemplate | undefined>;
  
  // Patient management
  getPatient(id: number): Promise<Patient | undefined>;
  createPatient(patient: InsertPatient): Promise<Patient>;
  updatePatient(id: number, updates: Partial<Patient>): Promise<Patient | undefined>;
  deletePatient(id: number): Promise<boolean>;
  getAllPatients(): Promise<Patient[]>;
  getUserPatients(userId: string): Promise<Patient[]>;
  
  // Templates
  getTemplate(id: number): Promise<ProcedureTemplate | undefined>;
  createTemplate(template: InsertProcedureTemplate): Promise<ProcedureTemplate>;
  updateTemplate(id: number, updates: Partial<ProcedureTemplate>): Promise<ProcedureTemplate | undefined>;
  deleteTemplate(id: number): Promise<boolean>;
  getAllTemplates(): Promise<ProcedureTemplate[]>;
  getUserTemplates(userId: string): Promise<ProcedureTemplate[]>;
  
  // Sessions
  getSession(id: number): Promise<TranscriptionSession | undefined>;
  createSession(session: InsertTranscriptionSession): Promise<TranscriptionSession>;
  updateSession(id: number, updates: Partial<TranscriptionSession>): Promise<TranscriptionSession | undefined>;
  deleteSession(id: number): Promise<boolean>;
  getAllSessions(): Promise<TranscriptionSession[]>;
  getUserSessions(userId: string): Promise<TranscriptionSession[]>;
  
  // Transcriptions
  getTranscription(id: number): Promise<Transcription | undefined>;
  createTranscription(transcription: InsertTranscription): Promise<Transcription>;
  updateTranscription(id: number, updates: Partial<Transcription>): Promise<Transcription | undefined>;
  deleteTranscription(id: number): Promise<boolean>;
  getAllTranscriptions(): Promise<Transcription[]>;
  getSessionTranscriptions(sessionId: number): Promise<Transcription[]>;
  
  // Writing Style Profiles (AI Learning)
  getWritingStyleProfile(userId: string, profileId?: string): Promise<WritingStyleProfile | undefined>;
  createWritingStyleProfile(profile: InsertWritingStyleProfile): Promise<WritingStyleProfile>;
  updateWritingStyleProfile(id: string, updates: Partial<WritingStyleProfile>): Promise<WritingStyleProfile | undefined>;
  deactivateWritingStyleProfile(userId: string, profileId?: string): Promise<boolean>;
  
  // Clinic Settings
  getClinicSettings(userId: number | string): Promise<ClinicSettings | undefined>;
  
  // Appointments (for reminder system)
  getAppointmentsNeedingReminders?(windowStart: Date, windowEnd: Date): Promise<any[]>;
  updateAppointment?(id: string, updates: Partial<any>): Promise<any | undefined>;
}

const MemoryStore = createMemoryStore(session);

export class DatabaseStorage implements IStorage {
  public sessionStore: session.Store;

  constructor() {
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
  }

  // User management
  async getUser(id: number | string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id.toString()));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.resetToken, token));
    return user || undefined;
  }

  async getUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.stripeCustomerId, stripeCustomerId));
    return user || undefined;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }

  async updateUser(id: number | string, updates: Partial<User>): Promise<User | undefined> {
    const [updated] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, id.toString()))
      .returning();
    return updated || undefined;
  }

  async deleteUser(id: number | string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id.toString()));
    return true;
  }

  // User Profiles
  async getUserProfile(id: number | string): Promise<UserProfile | undefined> {
    const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.id, id.toString()));
    return profile || undefined;
  }

  async getUserProfiles(userId: number | string): Promise<UserProfile[]> {
    return await db.select().from(userProfiles).where(eq(userProfiles.userId, userId.toString()));
  }

  async getUserProfilesByUserId(userId: number | string): Promise<UserProfile[]> {
    return this.getUserProfiles(userId);
  }

  async createUserProfile(profile: InsertUserProfile): Promise<UserProfile> {
    const [newProfile] = await db.insert(userProfiles).values(profile).returning();
    return newProfile;
  }

  async updateUserProfile(id: number | string, updates: Partial<UserProfile>): Promise<UserProfile | undefined> {
    const [updated] = await db
      .update(userProfiles)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(userProfiles.id, id.toString()))
      .returning();
    return updated || undefined;
  }

  async deleteUserProfile(id: number | string): Promise<boolean> {
    await db.delete(userProfiles).where(eq(userProfiles.id, id.toString()));
    return true;
  }

  async getDefaultProfile(userId: number | string): Promise<UserProfile | undefined> {
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(and(eq(userProfiles.userId, userId.toString()), eq(userProfiles.isDefault, true)));
    return profile || undefined;
  }

  // Clinic Settings
  async getClinicSettings(userId: number | string): Promise<ClinicSettings | undefined> {
    const [settings] = await db.select().from(clinicSettings).where(eq(clinicSettings.userId, userId.toString()));
    return settings || undefined;
  }

  async createClinicSettings(settings: InsertClinicSettings & { userId: string }): Promise<ClinicSettings> {
    const [newSettings] = await db.insert(clinicSettings).values(settings).returning();
    return newSettings;
  }

  async updateClinicSettings(userId: string | number, updates: Partial<ClinicSettings>): Promise<ClinicSettings | undefined> {
    const [updated] = await db
      .update(clinicSettings)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(clinicSettings.userId, userId.toString()))
      .returning();
    return updated || undefined;
  }

  // Contract management
  async getActiveContractByType(type: string): Promise<ContractTemplate | undefined> {
    const [contract] = await db
      .select()
      .from(contractTemplates)
      .where(and(eq(contractTemplates.type, type as any), eq(contractTemplates.isActive, true)))
      .orderBy(desc(contractTemplates.effectiveDate));
    return contract || undefined;
  }

  async getRequiredContractsForUser(userId: string): Promise<ContractTemplate[]> {
    return await db.select().from(contractTemplates).where(eq(contractTemplates.isActive, true));
  }

  async recordContractAcceptance(acceptance: InsertContractAcceptance): Promise<ContractAcceptance> {
    const [newAcceptance] = await db.insert(contractAcceptances).values(acceptance).returning();
    return newAcceptance;
  }

  async getUserContractAcceptances(userId: string): Promise<ContractAcceptance[]> {
    return await db.select().from(contractAcceptances).where(eq(contractAcceptances.userId, userId));
  }

  async hasUserAcceptedContract(userId: string, contractType: string, requiredVersion?: string): Promise<boolean> {
    const acceptances = await db
      .select()
      .from(contractAcceptances)
      .where(
        and(
          eq(contractAcceptances.userId, userId),
          eq(contractAcceptances.contractType, contractType as any),
          eq(contractAcceptances.isValid, true)
        )
      );
    
    if (acceptances.length === 0) return false;
    if (!requiredVersion) return true;
    
    return acceptances.some(a => a.contractVersion === requiredVersion);
  }

  async createContractTemplate(template: InsertContractTemplate): Promise<ContractTemplate> {
    const [newTemplate] = await db.insert(contractTemplates).values(template).returning();
    return newTemplate;
  }

  async updateContractTemplate(id: string, updates: Partial<InsertContractTemplate>): Promise<ContractTemplate | undefined> {
    const [updated] = await db
      .update(contractTemplates)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(contractTemplates.id, id))
      .returning();
    return updated || undefined;
  }

  // Patient management
  async getPatient(id: number | string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.id, id.toString()));
    return patient || undefined;
  }

  async getPatientByMrn(mrn: string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.mrn, mrn));
    return patient || undefined;
  }

  async createPatient(patient: InsertPatient): Promise<Patient> {
    const [newPatient] = await db.insert(patients).values(patient).returning();
    return newPatient;
  }

  async updatePatient(id: number | string, updates: Partial<Patient>): Promise<Patient | undefined> {
    console.log("[DB] updatePatient called with id:", id, "updates:", JSON.stringify(updates, null, 2));
    const [updated] = await db
      .update(patients)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(patients.id, id.toString()))
      .returning();
    console.log("[DB] updatePatient result:", updated ? "Patient updated successfully" : "No patient found", updated?.adjusterNumber, updated?.claimsAdjusterContact);
    return updated || undefined;
  }

  async deletePatient(id: number | string): Promise<boolean> {
    await db.delete(patients).where(eq(patients.id, id.toString()));
    return true;
  }

  async getAllPatients(userId?: string): Promise<Patient[]> {
    if (userId) {
      return await db.select().from(patients).where(eq(patients.userId, userId));
    }
    return await db.select().from(patients);
  }

  async getUserPatients(userId: string): Promise<Patient[]> {
    return await db.select().from(patients).where(eq(patients.userId, userId));
  }

  async getPatientSessions(patientId: string): Promise<TranscriptionSession[]> {
    return await db
      .select()
      .from(transcriptionSessions)
      .where(eq(transcriptionSessions.patientId, patientId))
      .orderBy(desc(transcriptionSessions.createdAt));
  }

  async getPatientSOAPNotes(patientId: string): Promise<SoapNote[]> {
    return await db
      .select()
      .from(soapNotes)
      .where(eq(soapNotes.patientId, patientId))
      .orderBy(desc(soapNotes.createdAt));
  }

  async getPatients(userId: number | string): Promise<Patient[]> {
    return this.getUserPatients(userId.toString());
  }

  // Patient Comments management
  async createPatientComment(comment: InsertPatientComment): Promise<PatientComment> {
    const [newComment] = await db.insert(patientComments).values(comment).returning();
    return newComment;
  }

  async getPatientComments(patientId: string): Promise<PatientComment[]> {
    return await db
      .select()
      .from(patientComments)
      .where(eq(patientComments.patientId, patientId))
      .orderBy(desc(patientComments.createdAt));
  }

  async deletePatientComment(id: string): Promise<boolean> {
    await db.delete(patientComments).where(eq(patientComments.id, id));
    return true;
  }

  // Lab Results management
  async createLabResult(labResult: any): Promise<any> {
    const { labResults } = await import("@shared/schema");
    const [newLabResult] = await db.insert(labResults).values(labResult).returning();
    return newLabResult;
  }

  async getLabResult(id: string): Promise<any> {
    const { labResults } = await import("@shared/schema");
    const [labResult] = await db.select().from(labResults).where(eq(labResults.id, id));
    return labResult || undefined;
  }

  async getPatientLabResults(patientId: string): Promise<any[]> {
    const { labResults } = await import("@shared/schema");
    return await db
      .select()
      .from(labResults)
      .where(eq(labResults.patientId, patientId))
      .orderBy(desc(labResults.resultedAt));
  }

  async updateLabResult(id: string, updates: any): Promise<any> {
    const { labResults } = await import("@shared/schema");
    const [updated] = await db
      .update(labResults)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(labResults.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteLabResult(id: string): Promise<boolean> {
    const { labResults } = await import("@shared/schema");
    await db.delete(labResults).where(eq(labResults.id, id));
    return true;
  }

  // Medical Records upload management
  async createUploadedMedicalRecord(record: any): Promise<any> {
    const { uploadedMedicalRecords } = await import("@shared/schema");
    const [newRecord] = await db.insert(uploadedMedicalRecords).values(record).returning();
    return newRecord;
  }

  async getUploadedMedicalRecord(id: string): Promise<any> {
    const { uploadedMedicalRecords } = await import("@shared/schema");
    const [record] = await db.select().from(uploadedMedicalRecords).where(eq(uploadedMedicalRecords.id, id));
    return record || undefined;
  }

  async getPatientUploadedMedicalRecords(patientId: string): Promise<any[]> {
    const { uploadedMedicalRecords } = await import("@shared/schema");
    return await db
      .select()
      .from(uploadedMedicalRecords)
      .where(eq(uploadedMedicalRecords.patientId, patientId))
      .orderBy(desc(uploadedMedicalRecords.uploadedAt));
  }

  async updateUploadedMedicalRecord(id: string, updates: any): Promise<any> {
    const { uploadedMedicalRecords } = await import("@shared/schema");
    const [updated] = await db
      .update(uploadedMedicalRecords)
      .set(updates)
      .where(eq(uploadedMedicalRecords.id, id))
      .returning();
    return updated || undefined;
  }

  async getPatientsByProfile(profileId: number | string): Promise<Patient[]> {
    return await db.select().from(patients).where(eq(patients.profileId, profileId.toString()));
  }

  // Templates
  async getTemplate(id: number | string): Promise<ProcedureTemplate | undefined> {
    const [template] = await db.select().from(procedureTemplates).where(eq(procedureTemplates.id, id.toString()));
    return template || undefined;
  }

  async createTemplate(template: InsertProcedureTemplate): Promise<ProcedureTemplate> {
    const [newTemplate] = await db.insert(procedureTemplates).values(template).returning();
    return newTemplate;
  }

  async updateTemplate(id: number | string, updates: Partial<ProcedureTemplate>): Promise<ProcedureTemplate | undefined> {
    const [updated] = await db
      .update(procedureTemplates)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(procedureTemplates.id, id.toString()))
      .returning();
    return updated || undefined;
  }

  async deleteTemplate(id: number | string): Promise<boolean> {
    await db.delete(procedureTemplates).where(eq(procedureTemplates.id, id.toString()));
    return true;
  }

  async getAllTemplates(userId?: number | string): Promise<ProcedureTemplate[]> {
    if (userId) {
      return await db
        .select()
        .from(procedureTemplates)
        .where(or(eq(procedureTemplates.userId, userId.toString()), eq(procedureTemplates.userId, null as any)));
    }
    return await db.select().from(procedureTemplates);
  }

  async getTemplates(userId?: number | string): Promise<ProcedureTemplate[]> {
    return this.getAllTemplates(userId);
  }

  async getUserTemplates(userId: number | string, profileId?: number | string): Promise<ProcedureTemplate[]> {
    if (profileId) {
      return await db
        .select()
        .from(procedureTemplates)
        .where(
          and(
            eq(procedureTemplates.userId, userId.toString()),
            eq(procedureTemplates.profileId, profileId.toString())
          )
        );
    }
    return await db.select().from(procedureTemplates).where(eq(procedureTemplates.userId, userId.toString()));
  }

  async getSystemTemplates(): Promise<ProcedureTemplate[]> {
    return await db.select().from(procedureTemplates).where(eq(procedureTemplates.userId, null as any));
  }

  async initializeSystemTemplates(forceReinitialize: boolean = false): Promise<void> {
    if (!forceReinitialize) {
      const existing = await this.getSystemTemplates();
      if (existing.length > 0) return;
    }

    const systemTemplates = [
      {
        name: "Knee Arthroscopy",
        description: "Standard knee arthroscopy procedure",
        category: "Orthopedic Surgery",
        content: "Procedure: Knee Arthroscopy\n\nIndication: [INDICATION]\n\nProcedure Details:\n- Patient positioned supine\n- Standard arthroscopic portals established\n- Systematic examination of joint\n\nFindings:\n[FINDINGS]\n\nProcedure:\n[PROCEDURE_DETAILS]\n\nComplications: None\n\nDisposition: [DISPOSITION]",
        userId: null,
        profileId: null,
        isDefault: true,
        isCustom: false,
      },
      {
        name: "Hip Replacement",
        description: "Total hip arthroplasty procedure",
        category: "Orthopedic Surgery",
        content: "Procedure: Total Hip Arthroplasty\n\nIndication: [INDICATION]\n\nApproach: [APPROACH]\n\nImplants Used:\n- Acetabular component: [ACETABULAR]\n- Femoral component: [FEMORAL]\n\nComplications: None\n\nEstimated Blood Loss: [EBL]\n\nDisposition: [DISPOSITION]",
        userId: null,
        profileId: null,
        isDefault: true,
        isCustom: false,
      }
    ];

    if (forceReinitialize) {
      await db.delete(procedureTemplates).where(eq(procedureTemplates.userId, null as any));
    }

    for (const template of systemTemplates) {
      await db.insert(procedureTemplates).values(template);
    }
  }

  async clearSystemTemplates(): Promise<void> {
    await db.delete(procedureTemplates).where(eq(procedureTemplates.userId, null as any));
  }

  // Clinic Note Headers management
  async getClinicNoteHeaders(userId: string, profileId?: string): Promise<ClinicNoteHeader[]> {
    if (profileId) {
      return await db
        .select()
        .from(clinicNoteHeaders)
        .where(and(
          eq(clinicNoteHeaders.userId, userId),
          or(eq(clinicNoteHeaders.profileId, profileId), isNull(clinicNoteHeaders.profileId))
        ))
        .orderBy(clinicNoteHeaders.displayOrder);
    }
    return await db
      .select()
      .from(clinicNoteHeaders)
      .where(eq(clinicNoteHeaders.userId, userId))
      .orderBy(clinicNoteHeaders.displayOrder);
  }

  async getClinicNoteHeader(id: string): Promise<ClinicNoteHeader | undefined> {
    const [header] = await db.select().from(clinicNoteHeaders).where(eq(clinicNoteHeaders.id, id));
    return header || undefined;
  }

  async createClinicNoteHeader(header: InsertClinicNoteHeader): Promise<ClinicNoteHeader> {
    const [newHeader] = await db.insert(clinicNoteHeaders).values(header).returning();
    return newHeader;
  }

  async updateClinicNoteHeader(id: string, updates: Partial<ClinicNoteHeader>): Promise<ClinicNoteHeader | undefined> {
    const [updated] = await db
      .update(clinicNoteHeaders)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(clinicNoteHeaders.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteClinicNoteHeader(id: string): Promise<boolean> {
    await db.delete(clinicNoteHeaders).where(eq(clinicNoteHeaders.id, id));
    return true;
  }

  async initializeDefaultHeaders(userId: string): Promise<ClinicNoteHeader[]> {
    const defaultHeaders = [
      { name: "Chief Complaint", displayOrder: 1, isDefault: true },
      { name: "History of Present Illness", displayOrder: 2, isDefault: true },
      { name: "Past Medical History", displayOrder: 3, isDefault: true },
      { name: "Physical Examination", displayOrder: 4, isDefault: true },
      { name: "Assessment", displayOrder: 5, isDefault: true },
      { name: "Plan", displayOrder: 6, isDefault: true },
      { name: "Imaging Review", displayOrder: 7, isDefault: true },
      { name: "Work Status", displayOrder: 8, isDefault: true },
      { name: "Follow-up", displayOrder: 9, isDefault: true },
    ];

    const created: ClinicNoteHeader[] = [];
    for (const header of defaultHeaders) {
      const [newHeader] = await db.insert(clinicNoteHeaders).values({
        ...header,
        userId,
        isActive: true,
      }).returning();
      created.push(newHeader);
    }
    return created;
  }

  // Sessions
  async getSession(id: number | string): Promise<TranscriptionSession | undefined> {
    const [session] = await db.select().from(transcriptionSessions).where(eq(transcriptionSessions.id, id.toString()));
    return session || undefined;
  }

  async createSession(sessionData: InsertTranscriptionSession): Promise<TranscriptionSession> {
    const [newSession] = await db.insert(transcriptionSessions).values(sessionData).returning();
    return newSession;
  }

  async updateSession(id: number | string, updates: Partial<TranscriptionSession>): Promise<TranscriptionSession | undefined> {
    const [updated] = await db
      .update(transcriptionSessions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(transcriptionSessions.id, id.toString()))
      .returning();
    return updated || undefined;
  }

  async deleteSession(id: number | string): Promise<boolean> {
    await db.delete(transcriptionSessions).where(eq(transcriptionSessions.id, id.toString()));
    return true;
  }

  async getAllSessions(limit: number = 20): Promise<TranscriptionSession[]> {
    return await db.select().from(transcriptionSessions).orderBy(desc(transcriptionSessions.createdAt)).limit(limit);
  }

  async getUserSessions(userId: string, profileId?: string): Promise<TranscriptionSession[]> {
    if (profileId) {
      return await db
        .select()
        .from(transcriptionSessions)
        .where(and(eq(transcriptionSessions.userId, userId), eq(transcriptionSessions.profileId, profileId)))
        .orderBy(desc(transcriptionSessions.createdAt));
    }
    return await db
      .select()
      .from(transcriptionSessions)
      .where(eq(transcriptionSessions.userId, userId))
      .orderBy(desc(transcriptionSessions.createdAt));
  }

  async getSessions(userId: number | string): Promise<TranscriptionSession[]> {
    return this.getUserSessions(userId.toString());
  }

  async getRecentSessions(userIdOrLimit: number | string, limit?: number): Promise<TranscriptionSession[]> {
    if (typeof userIdOrLimit === 'number' && limit === undefined) {
      return this.getAllSessions(userIdOrLimit);
    }
    return this.getUserSessions(userIdOrLimit.toString()).then(sessions => sessions.slice(0, limit || 20));
  }

  // Transcriptions
  async getTranscription(id: number | string): Promise<Transcription | undefined> {
    const [transcription] = await db.select().from(transcriptions).where(eq(transcriptions.id, id.toString()));
    return transcription || undefined;
  }

  async createTranscription(transcription: InsertTranscription): Promise<Transcription> {
    const [newTranscription] = await db.insert(transcriptions).values(transcription).returning();
    return newTranscription;
  }

  async updateTranscription(id: number | string, updates: Partial<Transcription>): Promise<Transcription | undefined> {
    const [updated] = await db
      .update(transcriptions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(transcriptions.id, id.toString()))
      .returning();
    return updated || undefined;
  }

  async deleteTranscription(id: number | string): Promise<boolean> {
    await db.delete(transcriptions).where(eq(transcriptions.id, id.toString()));
    return true;
  }

  async getAllTranscriptions(): Promise<Transcription[]> {
    return await db.select().from(transcriptions);
  }

  async getSessionTranscriptions(sessionId: number | string): Promise<Transcription[]> {
    return await db.select().from(transcriptions).where(eq(transcriptions.sessionId, sessionId.toString()));
  }

  async getTranscriptions(sessionId: number | string): Promise<Transcription[]> {
    return this.getSessionTranscriptions(sessionId);
  }

  async getTranscriptionBySession(sessionId: string | number): Promise<Transcription | undefined> {
    const [transcription] = await db.select().from(transcriptions).where(eq(transcriptions.sessionId, sessionId.toString()));
    return transcription || undefined;
  }

  // SOAP Notes
  async getSoapNote(id: string): Promise<SoapNote | undefined> {
    const [note] = await db.select().from(soapNotes).where(eq(soapNotes.id, id));
    return note || undefined;
  }

  async getSoapNoteBySession(sessionId: string): Promise<SoapNote | undefined> {
    const [note] = await db.select().from(soapNotes).where(eq(soapNotes.sessionId, sessionId));
    return note || undefined;
  }

  async getSoapNotesByPatient(patientId: string): Promise<SoapNote[]> {
    return await db.select().from(soapNotes).where(eq(soapNotes.patientId, patientId));
  }

  async getSoapNotesByUser(userId: string): Promise<SoapNote[]> {
    return await db.select().from(soapNotes).where(eq(soapNotes.userId, userId));
  }

  async createSoapNote(soapNote: InsertSoapNote): Promise<SoapNote> {
    const [newNote] = await db.insert(soapNotes).values(soapNote).returning();
    return newNote;
  }

  async updateSoapNote(id: string, updates: Partial<SoapNote>): Promise<SoapNote | undefined> {
    const [updated] = await db
      .update(soapNotes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(soapNotes.id, id))
      .returning();
    return updated || undefined;
  }

  async signSoapNote(noteId: string, userId: string, signature: string): Promise<SoapNote | undefined> {
    return this.updateSoapNote(noteId, {
      signedBy: userId,
      signature,
      signedAt: new Date(),
      status: 'signed' as any,
    });
  }

  async lockSoapNote(noteId: string): Promise<SoapNote | undefined> {
    return this.updateSoapNote(noteId, {
      lockedAt: new Date(),
    });
  }

  // Writing Style Profiles (AI Learning)
  async getWritingStyleProfile(userId: string, profileId?: string): Promise<WritingStyleProfile | undefined> {
    if (profileId) {
      const [profile] = await db
        .select()
        .from(writingStyleProfiles)
        .where(
          and(
            eq(writingStyleProfiles.userId, userId),
            eq(writingStyleProfiles.profileId, profileId),
            eq(writingStyleProfiles.isActive, true)
          )
        );
      return profile || undefined;
    }
    
    const [profile] = await db
      .select()
      .from(writingStyleProfiles)
      .where(and(eq(writingStyleProfiles.userId, userId), eq(writingStyleProfiles.isActive, true)));
    return profile || undefined;
  }

  async createWritingStyleProfile(profile: InsertWritingStyleProfile): Promise<WritingStyleProfile> {
    const [newProfile] = await db.insert(writingStyleProfiles).values(profile).returning();
    return newProfile;
  }

  async updateWritingStyleProfile(id: string, updates: Partial<WritingStyleProfile>): Promise<WritingStyleProfile | undefined> {
    const [updated] = await db
      .update(writingStyleProfiles)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(writingStyleProfiles.id, id))
      .returning();
    return updated || undefined;
  }

  async deactivateWritingStyleProfile(userId: string, profileId?: string): Promise<boolean> {
    if (profileId) {
      await db
        .update(writingStyleProfiles)
        .set({ isActive: false, updatedAt: new Date() })
        .where(and(eq(writingStyleProfiles.userId, userId), eq(writingStyleProfiles.profileId, profileId)));
    } else {
      await db
        .update(writingStyleProfiles)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(writingStyleProfiles.userId, userId));
    }
    return true;
  }

  // Stub implementations for additional methods that may be needed
  async getDoctorPreferences(userId: number | string, profileId: number | string): Promise<any> {
    return undefined;
  }

  async createDoctorPreferences(preferences: any): Promise<any> {
    return undefined;
  }

  async updateDoctorPreferences(id: string, updates: any): Promise<any> {
    return undefined;
  }

  async createOrUpdateDoctorPreferences(preferences: any): Promise<any> {
    return undefined;
  }

  async getCustomTemplate(id: number | string): Promise<any> {
    return undefined;
  }

  async getUserCustomTemplates(userId: number | string, profileId?: number | string): Promise<any[]> {
    return [];
  }

  async createCustomTemplate(template: any): Promise<any> {
    return undefined;
  }

  async updateCustomTemplate(id: number | string, updates: any): Promise<any> {
    return undefined;
  }

  async deleteCustomTemplate(id: number | string): Promise<boolean> {
    return false;
  }

  async getSoapNoteVersions(noteId: string): Promise<any[]> {
    return [];
  }

  async createSoapNoteVersion(version: any): Promise<any> {
    return undefined;
  }

  async getSoapNoteVersion(noteId: string, version: number): Promise<any> {
    return undefined;
  }

  async getBillingAnalysis(noteId: string): Promise<any> {
    return undefined;
  }

  async getBillingAnalysesByPatient(patientId: string): Promise<any[]> {
    return [];
  }

  async createBillingAnalysis(analysis: any): Promise<any> {
    return undefined;
  }

  async updateBillingAnalysis(id: string, updates: any): Promise<any> {
    return undefined;
  }

  async generateBillingAnalysis(noteId: string, patientId: string, content: string): Promise<any> {
    return undefined;
  }

  async getCptCode(code: string): Promise<any> {
    return undefined;
  }

  async getIcd10Code(code: string): Promise<any> {
    return undefined;
  }

  async searchCptCodes(query: string): Promise<any[]> {
    return [];
  }

  async searchIcd10Codes(query: string): Promise<any[]> {
    return [];
  }

  async getCaseHistory(userId: string, profileId?: string): Promise<any> {
    return undefined;
  }

  async createCaseHistory(history: any): Promise<any> {
    return undefined;
  }

  async updateCaseHistory(id: string, updates: any): Promise<any> {
    return undefined;
  }

  async getWritingStyleHistory(userId: string, profileId?: string): Promise<any[]> {
    return [];
  }

  async createWritingStyleHistory(history: any): Promise<any> {
    return undefined;
  }

  async getPatientVisitHistory(patientId: string): Promise<any[]> {
    return [];
  }

  async createPatientVisitHistory(history: any): Promise<any> {
    return undefined;
  }

  // Notification management
  async getNotifications(userId: string, limit: number = 50): Promise<Notification[]> {
    const notifs = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(limit);
    return notifs;
  }

  async getUnreadNotifications(userId: string): Promise<Notification[]> {
    const notifs = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)))
      .orderBy(desc(notifications.createdAt));
    return notifs;
  }

  async getUnreadNotificationCount(userId: string): Promise<number> {
    const notifs = await this.getUnreadNotifications(userId);
    return notifs.length;
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await db.insert(notifications).values(notification).returning();
    return newNotification;
  }

  async markNotificationAsRead(id: string): Promise<Notification | undefined> {
    const [updatedNotification] = await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(eq(notifications.id, id))
      .returning();
    return updatedNotification || undefined;
  }

  async markAllNotificationsAsRead(userId: string): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  }

  async deleteNotification(id: string): Promise<void> {
    await db.delete(notifications).where(eq(notifications.id, id));
  }

  async deleteAllNotifications(userId: string): Promise<void> {
    await db.delete(notifications).where(eq(notifications.userId, userId));
  }

  // Notification preferences management
  async getNotificationPreferences(userId: string): Promise<NotificationPreferences | undefined> {
    const [prefs] = await db
      .select()
      .from(notificationPreferences)
      .where(eq(notificationPreferences.userId, userId));
    return prefs || undefined;
  }

  async createNotificationPreferences(prefs: InsertNotificationPreferences): Promise<NotificationPreferences> {
    const [newPrefs] = await db.insert(notificationPreferences).values(prefs).returning();
    return newPrefs;
  }

  async updateNotificationPreferences(userId: string, updates: Partial<NotificationPreferences>): Promise<NotificationPreferences | undefined> {
    const [updatedPrefs] = await db
      .update(notificationPreferences)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(notificationPreferences.userId, userId))
      .returning();
    return updatedPrefs || undefined;
  }

  // Collaborative Care Network - Team Management
  async getCareTeamMembers(userId: string): Promise<CareTeamMember[]> {
    return await db
      .select()
      .from(careTeamMembers)
      .where(and(eq(careTeamMembers.userId, userId), eq(careTeamMembers.status, "active")))
      .orderBy(desc(careTeamMembers.addedAt));
  }

  async getCareTeamMember(id: string): Promise<CareTeamMember | undefined> {
    const [member] = await db.select().from(careTeamMembers).where(eq(careTeamMembers.id, id));
    return member || undefined;
  }

  async createCareTeamMember(member: InsertCareTeamMember): Promise<CareTeamMember> {
    const [newMember] = await db.insert(careTeamMembers).values(member).returning();
    return newMember;
  }

  async updateCareTeamMember(id: string, updates: Partial<CareTeamMember>): Promise<CareTeamMember | undefined> {
    const [updated] = await db
      .update(careTeamMembers)
      .set(updates)
      .where(eq(careTeamMembers.id, id))
      .returning();
    return updated || undefined;
  }

  async removeCareTeamMember(id: string): Promise<void> {
    await db.update(careTeamMembers)
      .set({ status: "inactive" })
      .where(eq(careTeamMembers.id, id));
  }

  // Care Team Invitations
  async getCareTeamInvitations(userId: string): Promise<CareTeamInvitation[]> {
    return await db
      .select()
      .from(careTeamInvitations)
      .where(eq(careTeamInvitations.inviterId, userId))
      .orderBy(desc(careTeamInvitations.createdAt));
  }

  async getPendingInvitations(email: string): Promise<CareTeamInvitation[]> {
    return await db
      .select()
      .from(careTeamInvitations)
      .where(and(
        eq(careTeamInvitations.inviteeEmail, email),
        eq(careTeamInvitations.status, "pending")
      ))
      .orderBy(desc(careTeamInvitations.createdAt));
  }

  async createCareTeamInvitation(invitation: InsertCareTeamInvitation): Promise<CareTeamInvitation> {
    const [newInvitation] = await db.insert(careTeamInvitations).values(invitation).returning();
    return newInvitation;
  }

  async updateCareTeamInvitation(id: string, updates: Partial<CareTeamInvitation>): Promise<CareTeamInvitation | undefined> {
    const [updated] = await db
      .update(careTeamInvitations)
      .set(updates)
      .where(eq(careTeamInvitations.id, id))
      .returning();
    return updated || undefined;
  }

  async acceptInvitation(id: string): Promise<CareTeamInvitation | undefined> {
    return await this.updateCareTeamInvitation(id, {
      status: "accepted",
      acceptedAt: new Date()
    });
  }

  async rejectInvitation(id: string): Promise<CareTeamInvitation | undefined> {
    return await this.updateCareTeamInvitation(id, {
      status: "rejected",
      rejectedAt: new Date()
    });
  }

  // Case Comments
  async getCaseComments(sessionId: string): Promise<CaseComment[]> {
    return await db
      .select()
      .from(caseComments)
      .where(eq(caseComments.sessionId, sessionId))
      .orderBy(desc(caseComments.createdAt));
  }

  async getPatientCaseComments(patientId: string): Promise<CaseComment[]> {
    return await db
      .select()
      .from(caseComments)
      .where(eq(caseComments.patientId, patientId))
      .orderBy(desc(caseComments.createdAt));
  }

  async createCaseComment(comment: InsertCaseComment): Promise<CaseComment> {
    const [newComment] = await db.insert(caseComments).values(comment).returning();
    return newComment;
  }

  async updateCaseComment(id: string, updates: Partial<CaseComment>): Promise<CaseComment | undefined> {
    const [updated] = await db
      .update(caseComments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(caseComments.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteCaseComment(id: string): Promise<void> {
    await db.delete(caseComments).where(eq(caseComments.id, id));
  }

  // Shared Patient Access
  async getSharedPatientAccess(patientId: string): Promise<SharedPatientAccess[]> {
    return await db
      .select()
      .from(sharedPatientAccess)
      .where(and(
        eq(sharedPatientAccess.patientId, patientId),
        isNull(sharedPatientAccess.revokedAt)
      ))
      .orderBy(desc(sharedPatientAccess.sharedAt));
  }

  async getPatientsSharedWithUser(userId: string): Promise<SharedPatientAccess[]> {
    return await db
      .select()
      .from(sharedPatientAccess)
      .where(and(
        eq(sharedPatientAccess.sharedWithUserId, userId),
        isNull(sharedPatientAccess.revokedAt)
      ))
      .orderBy(desc(sharedPatientAccess.sharedAt));
  }

  async createSharedPatientAccess(access: InsertSharedPatientAccess): Promise<SharedPatientAccess> {
    const [newAccess] = await db.insert(sharedPatientAccess).values(access).returning();
    return newAccess;
  }

  async updateSharedPatientAccess(id: string, updates: Partial<SharedPatientAccess>): Promise<SharedPatientAccess | undefined> {
    const [updated] = await db
      .update(sharedPatientAccess)
      .set(updates)
      .where(eq(sharedPatientAccess.id, id))
      .returning();
    return updated || undefined;
  }

  async revokeSharedPatientAccess(id: string): Promise<void> {
    await db
      .update(sharedPatientAccess)
      .set({ revokedAt: new Date() })
      .where(eq(sharedPatientAccess.id, id));
  }

  async updateLastAccessTime(id: string): Promise<void> {
    await db
      .update(sharedPatientAccess)
      .set({ lastAccessedAt: new Date() })
      .where(eq(sharedPatientAccess.id, id));
  }

  // ========== OUTCOME TRACKING & PHYSICIAN-SPECIFIC AI ==========

  // Patient Outcomes
  async getPatientOutcome(id: string): Promise<PatientOutcome | undefined> {
    const [outcome] = await db.select().from(patientOutcomes).where(eq(patientOutcomes.id, id));
    return outcome || undefined;
  }

  async getPatientOutcomesByPatient(patientId: string): Promise<PatientOutcome[]> {
    return await db
      .select()
      .from(patientOutcomes)
      .where(eq(patientOutcomes.patientId, patientId))
      .orderBy(desc(patientOutcomes.outcomeDate));
  }

  async getPatientOutcomesByUser(userId: string): Promise<PatientOutcome[]> {
    return await db
      .select()
      .from(patientOutcomes)
      .where(eq(patientOutcomes.userId, userId))
      .orderBy(desc(patientOutcomes.outcomeDate));
  }

  async getPatientOutcomesByTreatment(treatmentType: string, userId?: string): Promise<PatientOutcome[]> {
    if (userId) {
      return await db
        .select()
        .from(patientOutcomes)
        .where(and(
          eq(patientOutcomes.treatmentType, treatmentType),
          eq(patientOutcomes.userId, userId)
        ))
        .orderBy(desc(patientOutcomes.outcomeDate));
    }
    return await db
      .select()
      .from(patientOutcomes)
      .where(eq(patientOutcomes.treatmentType, treatmentType))
      .orderBy(desc(patientOutcomes.outcomeDate));
  }

  async createPatientOutcome(outcome: InsertPatientOutcome): Promise<PatientOutcome> {
    const [newOutcome] = await db.insert(patientOutcomes).values(outcome).returning();
    return newOutcome;
  }

  async updatePatientOutcome(id: string, updates: Partial<PatientOutcome>): Promise<PatientOutcome | undefined> {
    const [updated] = await db
      .update(patientOutcomes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(patientOutcomes.id, id))
      .returning();
    return updated || undefined;
  }

  async deletePatientOutcome(id: string): Promise<void> {
    await db.delete(patientOutcomes).where(eq(patientOutcomes.id, id));
  }

  // Treatment Protocols
  async getTreatmentProtocol(id: string): Promise<TreatmentProtocol | undefined> {
    const [protocol] = await db.select().from(treatmentProtocols).where(eq(treatmentProtocols.id, id));
    return protocol || undefined;
  }

  async getTreatmentProtocolsByPatient(patientId: string): Promise<TreatmentProtocol[]> {
    return await db
      .select()
      .from(treatmentProtocols)
      .where(eq(treatmentProtocols.patientId, patientId))
      .orderBy(desc(treatmentProtocols.createdAt));
  }

  async getTreatmentProtocolsBySession(sessionId: string): Promise<TreatmentProtocol | undefined> {
    const [protocol] = await db
      .select()
      .from(treatmentProtocols)
      .where(eq(treatmentProtocols.sessionId, sessionId));
    return protocol || undefined;
  }

  async createTreatmentProtocol(protocol: InsertTreatmentProtocol): Promise<TreatmentProtocol> {
    const [newProtocol] = await db.insert(treatmentProtocols).values(protocol).returning();
    return newProtocol;
  }

  async updateTreatmentProtocol(id: string, updates: Partial<TreatmentProtocol>): Promise<TreatmentProtocol | undefined> {
    const [updated] = await db
      .update(treatmentProtocols)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(treatmentProtocols.id, id))
      .returning();
    return updated || undefined;
  }

  // Physician Decisions
  async getPhysicianDecision(id: string): Promise<PhysicianDecision | undefined> {
    const [decision] = await db.select().from(physicianDecisions).where(eq(physicianDecisions.id, id));
    return decision || undefined;
  }

  async getPhysicianDecisionsByUser(userId: string, limit?: number): Promise<PhysicianDecision[]> {
    let query = db
      .select()
      .from(physicianDecisions)
      .where(eq(physicianDecisions.userId, userId))
      .orderBy(desc(physicianDecisions.createdAt));
    
    if (limit) {
      query = query.limit(limit) as any;
    }
    
    return await query;
  }

  async getPhysicianDecisionsByType(userId: string, decisionType: string): Promise<PhysicianDecision[]> {
    return await db
      .select()
      .from(physicianDecisions)
      .where(and(
        eq(physicianDecisions.userId, userId),
        eq(physicianDecisions.decisionType, decisionType)
      ))
      .orderBy(desc(physicianDecisions.createdAt));
  }

  async createPhysicianDecision(decision: InsertPhysicianDecision): Promise<PhysicianDecision> {
    const [newDecision] = await db.insert(physicianDecisions).values(decision).returning();
    return newDecision;
  }

  async updatePhysicianDecision(id: string, updates: Partial<PhysicianDecision>): Promise<PhysicianDecision | undefined> {
    const [updated] = await db
      .update(physicianDecisions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(physicianDecisions.id, id))
      .returning();
    return updated || undefined;
  }

  // Analytics and AI Methods
  async getAnonymizedOutcomeData(filters?: {
    treatmentType?: string;
    diagnosis?: string;
    minFollowUpWeeks?: number;
  }): Promise<any[]> {
    let query = db
      .select({
        treatmentType: patientOutcomes.treatmentType,
        diagnosis: patientOutcomes.diagnosis,
        followUpWeeks: patientOutcomes.followUpWeeks,
        painReduction: patientOutcomes.painLevelAfter,
        functionalStatus: patientOutcomes.functionalStatus,
        returnedToWork: patientOutcomes.returnedToWork,
        patientSatisfaction: patientOutcomes.patientSatisfaction,
        complications: patientOutcomes.complications,
        reoperation: patientOutcomes.reoperation,
      })
      .from(patientOutcomes);

    const conditions: any[] = [];
    if (filters?.treatmentType) {
      conditions.push(eq(patientOutcomes.treatmentType, filters.treatmentType));
    }
    if (filters?.diagnosis) {
      conditions.push(eq(patientOutcomes.diagnosis, filters.diagnosis));
    }
    if (filters?.minFollowUpWeeks) {
      conditions.push(eq(patientOutcomes.followUpWeeks, filters.minFollowUpWeeks));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    return await query;
  }

  // Scheduling System Methods

  // Appointments
  async getAppointment(id: string): Promise<Appointment | undefined> {
    const [appointment] = await db.select().from(appointments).where(eq(appointments.id, id));
    return appointment || undefined;
  }

  async getAppointmentsByUser(userId: string, limit?: number): Promise<Appointment[]> {
    let query = db
      .select()
      .from(appointments)
      .where(eq(appointments.userId, userId))
      .orderBy(desc(appointments.appointmentDate));
    
    if (limit) {
      query = query.limit(limit) as any;
    }
    
    return await query;
  }

  async getAppointmentsByDateRange(userId: string, startDate: Date, endDate: Date): Promise<Appointment[]> {
    return await db
      .select()
      .from(appointments)
      .where(and(
        eq(appointments.userId, userId),
        gte(appointments.appointmentDate, startDate),
        lte(appointments.appointmentDate, endDate)
      ))
      .orderBy(appointments.appointmentDate);
  }

  async getAppointmentsByStatus(userId: string, status: string): Promise<Appointment[]> {
    return await db
      .select()
      .from(appointments)
      .where(and(
        eq(appointments.userId, userId),
        eq(appointments.status, status)
      ))
      .orderBy(desc(appointments.appointmentDate));
  }

  async createAppointment(appointment: InsertAppointment): Promise<Appointment> {
    const [newAppointment] = await db.insert(appointments).values(appointment).returning();
    return newAppointment;
  }

  async updateAppointment(id: string, updates: Partial<Appointment>): Promise<Appointment | undefined> {
    const [updated] = await db
      .update(appointments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(appointments.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteAppointment(id: string): Promise<boolean> {
    await db.delete(appointments).where(eq(appointments.id, id));
    return true;
  }

  async createCheckinDocument(doc: InsertCheckinDocument): Promise<CheckinDocument> {
    const [newDoc] = await db.insert(checkinDocuments).values(doc).returning();
    return newDoc;
  }

  async getCheckinDocumentsByAppointment(appointmentId: string): Promise<CheckinDocument[]> {
    return await db.select().from(checkinDocuments).where(eq(checkinDocuments.appointmentId, appointmentId));
  }

  async deleteCheckinDocument(id: string): Promise<boolean> {
    await db.delete(checkinDocuments).where(eq(checkinDocuments.id, id));
    return true;
  }

  async lookupAppointmentsForCheckin(lastName: string, dateOfBirth: string): Promise<Appointment[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return await db.select().from(appointments).where(and(
      sql`LOWER(${appointments.patientName}) LIKE ${'%' + lastName.toLowerCase() + '%'}`,
      eq(appointments.dateOfBirth, dateOfBirth),
      gte(appointments.appointmentDate, today),
      lte(appointments.appointmentDate, tomorrow),
      or(
        eq(appointments.status, 'scheduled'),
        eq(appointments.status, 'confirmed')
      )
    ));
  }

  async getAppointmentsNeedingReminders(windowStart: Date, windowEnd: Date): Promise<Appointment[]> {
    return await db
      .select()
      .from(appointments)
      .where(and(
        eq(appointments.reminderSent, false),
        // Appointment date is between windowStart and windowEnd
        sql`${appointments.appointmentDate} >= ${windowStart.toISOString()}`,
        sql`${appointments.appointmentDate} <= ${windowEnd.toISOString()}`,
        // Only send reminders for scheduled and confirmed appointments
        or(
          eq(appointments.status, 'scheduled'),
          eq(appointments.status, 'confirmed')
        )
      ))
      .orderBy(appointments.appointmentDate);
  }

  // Schedule Availability
  async getScheduleAvailability(id: string): Promise<ScheduleAvailability | undefined> {
    const [availability] = await db.select().from(scheduleAvailability).where(eq(scheduleAvailability.id, id));
    return availability || undefined;
  }

  async getScheduleAvailabilityByUser(userId: string): Promise<ScheduleAvailability[]> {
    return await db
      .select()
      .from(scheduleAvailability)
      .where(and(
        eq(scheduleAvailability.userId, userId),
        eq(scheduleAvailability.isActive, true)
      ))
      .orderBy(scheduleAvailability.dayOfWeek);
  }

  async createScheduleAvailability(availability: InsertScheduleAvailability): Promise<ScheduleAvailability> {
    const [newAvailability] = await db.insert(scheduleAvailability).values(availability).returning();
    return newAvailability;
  }

  async updateScheduleAvailability(id: string, updates: Partial<ScheduleAvailability>): Promise<ScheduleAvailability | undefined> {
    const [updated] = await db
      .update(scheduleAvailability)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(scheduleAvailability.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteScheduleAvailability(id: string): Promise<boolean> {
    await db.delete(scheduleAvailability).where(eq(scheduleAvailability.id, id));
    return true;
  }

  // Schedule Blockouts
  async getScheduleBlockout(id: string): Promise<ScheduleBlockout | undefined> {
    const [blockout] = await db.select().from(scheduleBlockouts).where(eq(scheduleBlockouts.id, id));
    return blockout || undefined;
  }

  async getScheduleBlockoutsByUser(userId: string): Promise<ScheduleBlockout[]> {
    return await db
      .select()
      .from(scheduleBlockouts)
      .where(eq(scheduleBlockouts.userId, userId))
      .orderBy(scheduleBlockouts.startDateTime);
  }

  async createScheduleBlockout(blockout: InsertScheduleBlockout): Promise<ScheduleBlockout> {
    const [newBlockout] = await db.insert(scheduleBlockouts).values(blockout).returning();
    return newBlockout;
  }

  async deleteScheduleBlockout(id: string): Promise<boolean> {
    await db.delete(scheduleBlockouts).where(eq(scheduleBlockouts.id, id));
    return true;
  }

  // Voice Call Logs
  async getVoiceCallLog(id: string): Promise<VoiceCallLog | undefined> {
    const [callLog] = await db.select().from(voiceCallLogs).where(eq(voiceCallLogs.id, id));
    return callLog || undefined;
  }

  async getVoiceCallLogsByUser(userId: string, limit?: number): Promise<VoiceCallLog[]> {
    let query = db
      .select()
      .from(voiceCallLogs)
      .where(eq(voiceCallLogs.userId, userId))
      .orderBy(desc(voiceCallLogs.createdAt));
    
    if (limit) {
      query = query.limit(limit) as any;
    }
    
    return await query;
  }

  async createVoiceCallLog(callLog: InsertVoiceCallLog): Promise<VoiceCallLog> {
    const [newCallLog] = await db.insert(voiceCallLogs).values(callLog).returning();
    return newCallLog;
  }

  // Appointment Types
  async getAppointmentType(id: string): Promise<AppointmentType | undefined> {
    const [appointmentType] = await db.select().from(appointmentTypes).where(eq(appointmentTypes.id, id));
    return appointmentType || undefined;
  }

  async getAppointmentTypesByUser(userId: string): Promise<AppointmentType[]> {
    return await db
      .select()
      .from(appointmentTypes)
      .where(and(
        or(
          eq(appointmentTypes.userId, userId),
          isNull(appointmentTypes.userId)
        ),
        eq(appointmentTypes.isActive, true)
      ))
      .orderBy(appointmentTypes.name);
  }

  async createAppointmentType(appointmentType: InsertAppointmentType): Promise<AppointmentType> {
    const [newType] = await db.insert(appointmentTypes).values(appointmentType).returning();
    return newType;
  }

  async updateAppointmentType(id: string, updates: Partial<AppointmentType>): Promise<AppointmentType | undefined> {
    const [updated] = await db
      .update(appointmentTypes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(appointmentTypes.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteAppointmentType(id: string): Promise<boolean> {
    await db.delete(appointmentTypes).where(eq(appointmentTypes.id, id));
    return true;
  }

  async getNoteExportTemplate(id: string): Promise<NoteExportTemplate | undefined> {
    const [template] = await db.select().from(noteExportTemplates).where(eq(noteExportTemplates.id, id));
    return template || undefined;
  }

  async getNoteExportTemplatesByUser(userId: string): Promise<NoteExportTemplate[]> {
    return await db
      .select()
      .from(noteExportTemplates)
      .where(eq(noteExportTemplates.userId, userId))
      .orderBy(desc(noteExportTemplates.isDefault), noteExportTemplates.name);
  }

  async createNoteExportTemplate(template: InsertNoteExportTemplate): Promise<NoteExportTemplate> {
    const [newTemplate] = await db.insert(noteExportTemplates).values(template).returning();
    return newTemplate;
  }

  async updateNoteExportTemplate(id: string, updates: Partial<NoteExportTemplate>): Promise<NoteExportTemplate | undefined> {
    const [updated] = await db
      .update(noteExportTemplates)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(noteExportTemplates.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteNoteExportTemplate(id: string): Promise<boolean> {
    await db.delete(noteExportTemplates).where(eq(noteExportTemplates.id, id));
    return true;
  }

  // Treatment Recommendations
  async createTreatmentRecommendation(recommendation: InsertTreatmentRecommendation): Promise<TreatmentRecommendation> {
    const [newRecommendation] = await db.insert(treatmentRecommendations).values(recommendation).returning();
    return newRecommendation;
  }

  async getTreatmentRecommendation(id: string): Promise<TreatmentRecommendation | undefined> {
    const [recommendation] = await db.select().from(treatmentRecommendations).where(eq(treatmentRecommendations.id, id));
    return recommendation || undefined;
  }

  async getTreatmentRecommendationBySoapNote(soapNoteId: string): Promise<TreatmentRecommendation | undefined> {
    const [recommendation] = await db.select().from(treatmentRecommendations).where(eq(treatmentRecommendations.soapNoteId, soapNoteId));
    return recommendation || undefined;
  }

  async getTreatmentRecommendationsByPatient(patientId: string): Promise<TreatmentRecommendation[]> {
    return await db
      .select()
      .from(treatmentRecommendations)
      .where(eq(treatmentRecommendations.patientId, patientId))
      .orderBy(desc(treatmentRecommendations.createdAt));
  }

  async updateTreatmentRecommendation(id: string, updates: Partial<TreatmentRecommendation>): Promise<TreatmentRecommendation | undefined> {
    const [updated] = await db
      .update(treatmentRecommendations)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(treatmentRecommendations.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteTreatmentRecommendation(id: string): Promise<boolean> {
    await db.delete(treatmentRecommendations).where(eq(treatmentRecommendations.id, id));
    return true;
  }

  // Patient History Intake Methods (for ElevenLabs/n8n integration)
  async createPatientHistoryIntake(intake: InsertPatientHistoryIntake): Promise<PatientHistoryIntake> {
    const [newIntake] = await db.insert(patientHistoryIntakes).values(intake as any).returning();
    return newIntake as unknown as PatientHistoryIntake;
  }

  async getPatientHistoryIntake(id: string): Promise<PatientHistoryIntake | undefined> {
    const [intake] = await db.select().from(patientHistoryIntakes).where(eq(patientHistoryIntakes.id, id));
    return intake ? (intake as unknown as PatientHistoryIntake) : undefined;
  }

  async getPatientHistoryIntakesByUser(userId: string): Promise<PatientHistoryIntake[]> {
    const results = await db
      .select()
      .from(patientHistoryIntakes)
      .where(eq(patientHistoryIntakes.userId, userId))
      .orderBy(desc(patientHistoryIntakes.createdAt));
    return results as unknown as PatientHistoryIntake[];
  }

  async getPatientHistoryIntakesByPatient(patientId: string): Promise<PatientHistoryIntake[]> {
    const results = await db
      .select()
      .from(patientHistoryIntakes)
      .where(eq(patientHistoryIntakes.patientId, patientId))
      .orderBy(desc(patientHistoryIntakes.createdAt));
    return results as unknown as PatientHistoryIntake[];
  }

  async getPatientHistoryIntakeByPhone(userId: string, phone: string): Promise<PatientHistoryIntake | undefined> {
    const [intake] = await db
      .select()
      .from(patientHistoryIntakes)
      .where(and(
        eq(patientHistoryIntakes.userId, userId),
        eq(patientHistoryIntakes.patientPhone, phone)
      ))
      .orderBy(desc(patientHistoryIntakes.createdAt));
    return intake ? (intake as unknown as PatientHistoryIntake) : undefined;
  }

  async getPendingPatientHistoryIntakes(userId: string): Promise<PatientHistoryIntake[]> {
    const results = await db
      .select()
      .from(patientHistoryIntakes)
      .where(and(
        eq(patientHistoryIntakes.userId, userId),
        eq(patientHistoryIntakes.status, "pending")
      ))
      .orderBy(desc(patientHistoryIntakes.createdAt));
    return results as unknown as PatientHistoryIntake[];
  }

  async updatePatientHistoryIntake(id: string, updates: Partial<PatientHistoryIntake>): Promise<PatientHistoryIntake | undefined> {
    const [updated] = await db
      .update(patientHistoryIntakes)
      .set(updates as any)
      .where(eq(patientHistoryIntakes.id, id))
      .returning();
    return updated ? (updated as unknown as PatientHistoryIntake) : undefined;
  }

  async deletePatientHistoryIntake(id: string): Promise<boolean> {
    await db.delete(patientHistoryIntakes).where(eq(patientHistoryIntakes.id, id));
    return true;
  }

  // ======================
  // BILLING AGENT METHODS
  // ======================

  // Billing Payers
  async getBillingPayer(id: string): Promise<BillingPayer | undefined> {
    const [payer] = await db.select().from(billingPayers).where(eq(billingPayers.id, id));
    return payer || undefined;
  }

  async getBillingPayersByUser(userId: string): Promise<BillingPayer[]> {
    return await db
      .select()
      .from(billingPayers)
      .where(and(eq(billingPayers.userId, userId), eq(billingPayers.isActive, true)))
      .orderBy(billingPayers.name);
  }

  async createBillingPayer(payer: InsertBillingPayer): Promise<BillingPayer> {
    const [newPayer] = await db.insert(billingPayers).values(payer).returning();
    return newPayer;
  }

  async updateBillingPayer(id: string, updates: Partial<BillingPayer>): Promise<BillingPayer | undefined> {
    const [updated] = await db
      .update(billingPayers)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(billingPayers.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteBillingPayer(id: string): Promise<boolean> {
    await db.update(billingPayers).set({ isActive: false, updatedAt: new Date() }).where(eq(billingPayers.id, id));
    return true;
  }

  // Billing Bills
  async getBillingBill(id: string): Promise<BillingBill | undefined> {
    const [bill] = await db.select().from(billingBills).where(eq(billingBills.id, id));
    return bill || undefined;
  }

  async getBillingBillsByUser(userId: string, limit?: number): Promise<BillingBill[]> {
    let query = db
      .select()
      .from(billingBills)
      .where(eq(billingBills.userId, userId))
      .orderBy(desc(billingBills.dateOfService));
    
    if (limit) {
      query = query.limit(limit) as any;
    }
    
    return await query;
  }

  async getBillingBillsByPatient(patientId: string): Promise<BillingBill[]> {
    return await db
      .select()
      .from(billingBills)
      .where(eq(billingBills.patientId, patientId))
      .orderBy(desc(billingBills.dateOfService));
  }

  async getBillingBillsByStatus(userId: string, status: string): Promise<BillingBill[]> {
    return await db
      .select()
      .from(billingBills)
      .where(and(eq(billingBills.userId, userId), eq(billingBills.status, status)))
      .orderBy(desc(billingBills.dateOfService));
  }

  async getBillingBillsBySoapNote(soapNoteId: string): Promise<BillingBill[]> {
    return await db
      .select()
      .from(billingBills)
      .where(eq(billingBills.soapNoteId, soapNoteId))
      .orderBy(desc(billingBills.createdAt));
  }

  async createBillingBill(bill: InsertBillingBill): Promise<BillingBill> {
    const [newBill] = await db.insert(billingBills).values(bill).returning();
    return newBill;
  }

  async updateBillingBill(id: string, updates: Partial<BillingBill>): Promise<BillingBill | undefined> {
    const [updated] = await db
      .update(billingBills)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(billingBills.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteBillingBill(id: string): Promise<boolean> {
    await db.delete(billingBills).where(eq(billingBills.id, id));
    return true;
  }

  async getOutstandingBills(userId: string): Promise<BillingBill[]> {
    return await db
      .select()
      .from(billingBills)
      .where(and(
        eq(billingBills.userId, userId),
        or(
          eq(billingBills.status, 'submitted'),
          eq(billingBills.status, 'pending'),
          eq(billingBills.status, 'partial')
        )
      ))
      .orderBy(billingBills.dateOfService);
  }

  // Billing Payments
  async getBillingPayment(id: string): Promise<BillingPayment | undefined> {
    const [payment] = await db.select().from(billingPayments).where(eq(billingPayments.id, id));
    return payment || undefined;
  }

  async getBillingPaymentsByBill(billId: string): Promise<BillingPayment[]> {
    return await db
      .select()
      .from(billingPayments)
      .where(eq(billingPayments.billId, billId))
      .orderBy(desc(billingPayments.paymentDate));
  }

  async getBillingPaymentsByUser(userId: string, limit?: number): Promise<BillingPayment[]> {
    let query = db
      .select()
      .from(billingPayments)
      .where(eq(billingPayments.userId, userId))
      .orderBy(desc(billingPayments.paymentDate));
    
    if (limit) {
      query = query.limit(limit) as any;
    }
    
    return await query;
  }

  async createBillingPayment(payment: InsertBillingPayment): Promise<BillingPayment> {
    const [newPayment] = await db.insert(billingPayments).values(payment).returning();
    return newPayment;
  }

  async updateBillingPayment(id: string, updates: Partial<BillingPayment>): Promise<BillingPayment | undefined> {
    const [updated] = await db
      .update(billingPayments)
      .set(updates)
      .where(eq(billingPayments.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteBillingPayment(id: string): Promise<boolean> {
    await db.delete(billingPayments).where(eq(billingPayments.id, id));
    return true;
  }

  // Billing Appeals
  async getBillingAppeal(id: string): Promise<BillingAppeal | undefined> {
    const [appeal] = await db.select().from(billingAppeals).where(eq(billingAppeals.id, id));
    return appeal || undefined;
  }

  async getBillingAppealsByUser(userId: string): Promise<BillingAppeal[]> {
    return await db
      .select()
      .from(billingAppeals)
      .where(eq(billingAppeals.userId, userId))
      .orderBy(desc(billingAppeals.createdAt));
  }

  async getBillingAppealsByBill(billId: string): Promise<BillingAppeal[]> {
    return await db
      .select()
      .from(billingAppeals)
      .where(eq(billingAppeals.billId, billId))
      .orderBy(desc(billingAppeals.createdAt));
  }

  async getBillingAppealsByStatus(userId: string, status: string): Promise<BillingAppeal[]> {
    return await db
      .select()
      .from(billingAppeals)
      .where(and(eq(billingAppeals.userId, userId), eq(billingAppeals.status, status)))
      .orderBy(desc(billingAppeals.createdAt));
  }

  async getOpenBillingAppeals(userId: string): Promise<BillingAppeal[]> {
    return await db
      .select()
      .from(billingAppeals)
      .where(and(
        eq(billingAppeals.userId, userId),
        or(
          eq(billingAppeals.status, 'draft'),
          eq(billingAppeals.status, 'submitted'),
          eq(billingAppeals.status, 'pending')
        )
      ))
      .orderBy(billingAppeals.appealDeadline);
  }

  async createBillingAppeal(appeal: InsertBillingAppeal): Promise<BillingAppeal> {
    const [newAppeal] = await db.insert(billingAppeals).values(appeal).returning();
    return newAppeal;
  }

  async updateBillingAppeal(id: string, updates: Partial<BillingAppeal>): Promise<BillingAppeal | undefined> {
    const [updated] = await db
      .update(billingAppeals)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(billingAppeals.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteBillingAppeal(id: string): Promise<boolean> {
    await db.delete(billingAppeals).where(eq(billingAppeals.id, id));
    return true;
  }

  // Billing Fee Schedule
  async getFeeScheduleItem(cptCode: string): Promise<BillingFeeScheduleItem | undefined> {
    const [item] = await db
      .select()
      .from(billingFeeSchedule)
      .where(and(eq(billingFeeSchedule.cptCode, cptCode), eq(billingFeeSchedule.isActive, true)));
    return item || undefined;
  }

  async getFeeScheduleItems(): Promise<BillingFeeScheduleItem[]> {
    return await db
      .select()
      .from(billingFeeSchedule)
      .where(eq(billingFeeSchedule.isActive, true))
      .orderBy(billingFeeSchedule.cptCode);
  }

  async getFeeScheduleItemsByCategory(category: string): Promise<BillingFeeScheduleItem[]> {
    return await db
      .select()
      .from(billingFeeSchedule)
      .where(and(eq(billingFeeSchedule.category, category), eq(billingFeeSchedule.isActive, true)))
      .orderBy(billingFeeSchedule.cptCode);
  }

  async createFeeScheduleItem(item: InsertBillingFeeScheduleItem): Promise<BillingFeeScheduleItem> {
    const [newItem] = await db.insert(billingFeeSchedule).values(item).returning();
    return newItem;
  }

  async updateFeeScheduleItem(id: string, updates: Partial<BillingFeeScheduleItem>): Promise<BillingFeeScheduleItem | undefined> {
    const [updated] = await db
      .update(billingFeeSchedule)
      .set(updates)
      .where(eq(billingFeeSchedule.id, id))
      .returning();
    return updated || undefined;
  }

  // ERA/EOB Import Methods
  async getEraImports(userId: string): Promise<any[]> {
    return await db
      .select()
      .from(billingEraImports)
      .where(eq(billingEraImports.userId, userId))
      .orderBy(desc(billingEraImports.createdAt));
  }

  async getEraImport(id: string): Promise<any> {
    const [eraImport] = await db.select().from(billingEraImports).where(eq(billingEraImports.id, id));
    return eraImport || undefined;
  }

  async createEraImport(data: any): Promise<any> {
    const [newImport] = await db.insert(billingEraImports).values(data).returning();
    return newImport;
  }

  async updateEraImport(id: string, updates: any): Promise<any> {
    const [updated] = await db
      .update(billingEraImports)
      .set(updates)
      .where(eq(billingEraImports.id, id))
      .returning();
    return updated || undefined;
  }

  async getEraLineItems(eraImportId: string): Promise<any[]> {
    return await db
      .select()
      .from(billingEraLineItems)
      .where(eq(billingEraLineItems.eraImportId, eraImportId))
      .orderBy(billingEraLineItems.createdAt);
  }

  async createEraLineItem(data: any): Promise<any> {
    const [newItem] = await db.insert(billingEraLineItems).values(data).returning();
    return newItem;
  }

  async updateEraLineItem(id: string, updates: any): Promise<any> {
    const [updated] = await db
      .update(billingEraLineItems)
      .set(updates)
      .where(eq(billingEraLineItems.id, id))
      .returning();
    return updated || undefined;
  }

  async findBillByClaimNumber(userId: string, claimNumber: string): Promise<any> {
    if (!claimNumber) return undefined;
    const [bill] = await db
      .select()
      .from(billingBills)
      .where(and(
        eq(billingBills.userId, userId),
        eq(billingBills.claimNumber, claimNumber)
      ));
    return bill || undefined;
  }

  // Billing Document Methods
  async getBillingDocuments(userId: string, billId?: string): Promise<any[]> {
    if (billId) {
      return await db
        .select()
        .from(billingDocuments)
        .where(and(
          eq(billingDocuments.userId, userId),
          eq(billingDocuments.billId, billId)
        ))
        .orderBy(desc(billingDocuments.uploadedAt));
    }
    return await db
      .select()
      .from(billingDocuments)
      .where(eq(billingDocuments.userId, userId))
      .orderBy(desc(billingDocuments.uploadedAt));
  }

  async getBillingDocument(id: string): Promise<any | undefined> {
    const [doc] = await db.select().from(billingDocuments).where(eq(billingDocuments.id, id));
    return doc || undefined;
  }

  async createBillingDocument(data: any): Promise<any> {
    const [newDoc] = await db.insert(billingDocuments).values(data).returning();
    return newDoc;
  }

  async deleteBillingDocument(id: string): Promise<void> {
    await db.delete(billingDocuments).where(eq(billingDocuments.id, id));
  }

  // Billing Tasks
  async getBillingTask(id: string): Promise<BillingTask | undefined> {
    const [task] = await db.select().from(billingTasks).where(eq(billingTasks.id, id));
    return task || undefined;
  }

  async getBillingTasksByUser(userId: string): Promise<BillingTask[]> {
    return await db
      .select()
      .from(billingTasks)
      .where(eq(billingTasks.userId, userId))
      .orderBy(billingTasks.dueDate);
  }

  async getPendingBillingTasks(userId: string): Promise<BillingTask[]> {
    return await db
      .select()
      .from(billingTasks)
      .where(and(
        eq(billingTasks.userId, userId),
        or(eq(billingTasks.status, 'pending'), eq(billingTasks.status, 'in_progress'))
      ))
      .orderBy(billingTasks.dueDate);
  }

  async getBillingTasksByBill(billId: string): Promise<BillingTask[]> {
    return await db
      .select()
      .from(billingTasks)
      .where(eq(billingTasks.billId, billId))
      .orderBy(billingTasks.createdAt);
  }

  async createBillingTask(task: InsertBillingTask): Promise<BillingTask> {
    const [newTask] = await db.insert(billingTasks).values(task).returning();
    return newTask;
  }

  async updateBillingTask(id: string, updates: Partial<BillingTask>): Promise<BillingTask | undefined> {
    const [updated] = await db
      .update(billingTasks)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(billingTasks.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteBillingTask(id: string): Promise<boolean> {
    await db.delete(billingTasks).where(eq(billingTasks.id, id));
    return true;
  }

  // Billing Analytics
  async getBillingStats(userId: string): Promise<{
    totalBilled: number;
    totalPaid: number;
    totalOutstanding: number;
    totalDenied: number;
    avgDaysToPay: number;
    avgDaysOutstanding: number;
    openAppeals: number;
    pendingTasks: number;
    aging: { current: number; over30: number; over60: number; over90: number };
  }> {
    const bills = await this.getBillingBillsByUser(userId);
    const appeals = await this.getOpenBillingAppeals(userId);
    const tasks = await this.getPendingBillingTasks(userId);
    
    const totalBilled = bills.reduce((sum, b) => sum + (b.totalCharged || 0), 0);
    const totalPaid = bills.reduce((sum, b) => sum + (b.totalPaid || 0), 0);
    const outstandingBills = bills.filter(b => ['submitted', 'pending', 'partial'].includes(b.status || ''));
    const totalOutstanding = outstandingBills.reduce((sum, b) => sum + (b.balanceDue || 0), 0);
    const totalDenied = bills.filter(b => b.status === 'denied').reduce((sum, b) => sum + (b.totalCharged || 0), 0);
    
    // Calculate days to pay for paid bills
    const paidBills = bills.filter(b => b.status === 'paid' && b.daysOutstanding);
    const avgDaysToPay = paidBills.length > 0 
      ? paidBills.reduce((sum, b) => sum + (b.daysOutstanding || 0), 0) / paidBills.length 
      : 0;
    
    // Calculate aging for outstanding bills
    const today = new Date();
    let current = 0, over30 = 0, over60 = 0, over90 = 0;
    let totalDaysOutstanding = 0;
    
    for (const bill of outstandingBills) {
      const dateOfService = bill.dateOfService ? new Date(bill.dateOfService) : new Date(bill.createdAt || today);
      const daysAging = Math.max(0, Math.floor((today.getTime() - dateOfService.getTime()) / (1000 * 60 * 60 * 24)));
      const balance = bill.balanceDue || 0;
      totalDaysOutstanding += daysAging;
      
      if (daysAging > 90) over90 += balance;
      else if (daysAging > 60) over60 += balance;
      else if (daysAging > 30) over30 += balance;
      else current += balance;
    }
    
    const avgDaysOutstanding = outstandingBills.length > 0 
      ? totalDaysOutstanding / outstandingBills.length 
      : 0;
    
    return {
      totalBilled,
      totalPaid,
      totalOutstanding,
      totalDenied,
      avgDaysToPay: Math.round(avgDaysToPay),
      avgDaysOutstanding: Math.round(avgDaysOutstanding),
      openAppeals: appeals.length,
      pendingTasks: tasks.length,
      aging: { current, over30, over60, over90 },
    };
  }

  // Billing Submissions (E-Billing)
  async createBillingSubmission(data: InsertBillingSubmission): Promise<BillingSubmission> {
    const [submission] = await db.insert(billingSubmissions).values(data).returning();
    return submission;
  }

  async getBillingSubmission(id: string): Promise<BillingSubmission | undefined> {
    const [submission] = await db.select().from(billingSubmissions).where(eq(billingSubmissions.id, id));
    return submission;
  }

  async getBillingSubmissionsByBill(billId: string): Promise<BillingSubmission[]> {
    return db.select().from(billingSubmissions)
      .where(eq(billingSubmissions.billId, billId))
      .orderBy(desc(billingSubmissions.submittedAt));
  }

  async getBillingSubmissionsByUser(userId: string): Promise<BillingSubmission[]> {
    return db.select().from(billingSubmissions)
      .where(eq(billingSubmissions.userId, userId))
      .orderBy(desc(billingSubmissions.submittedAt));
  }

  async updateBillingSubmission(id: string, updates: Partial<BillingSubmission>): Promise<BillingSubmission | undefined> {
    const [submission] = await db.update(billingSubmissions)
      .set(updates)
      .where(eq(billingSubmissions.id, id))
      .returning();
    return submission;
  }

  async getRecentSubmissions(userId: string, limit: number = 10): Promise<BillingSubmission[]> {
    return db.select().from(billingSubmissions)
      .where(eq(billingSubmissions.userId, userId))
      .orderBy(desc(billingSubmissions.submittedAt))
      .limit(limit);
  }

  // Second Review Request Methods
  async createSecondReview(data: InsertBillingSecondReview): Promise<BillingSecondReview> {
    const [review] = await db.insert(billingSecondReviews).values(data).returning();
    return review;
  }

  async getSecondReview(id: string): Promise<BillingSecondReview | undefined> {
    const [review] = await db.select().from(billingSecondReviews).where(eq(billingSecondReviews.id, id));
    return review;
  }

  async getSecondReviewsByBill(billId: string): Promise<BillingSecondReview[]> {
    return db.select().from(billingSecondReviews)
      .where(eq(billingSecondReviews.billId, billId))
      .orderBy(desc(billingSecondReviews.createdAt));
  }

  async getSecondReviewsByUser(userId: string): Promise<BillingSecondReview[]> {
    return db.select().from(billingSecondReviews)
      .where(eq(billingSecondReviews.userId, userId))
      .orderBy(desc(billingSecondReviews.createdAt));
  }

  async updateSecondReview(id: string, updates: Partial<BillingSecondReview>): Promise<BillingSecondReview | undefined> {
    const [review] = await db.update(billingSecondReviews)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(billingSecondReviews.id, id))
      .returning();
    return review;
  }

  async getPendingSecondReviews(userId: string): Promise<BillingSecondReview[]> {
    return db.select().from(billingSecondReviews)
      .where(and(
        eq(billingSecondReviews.userId, userId),
        or(
          eq(billingSecondReviews.status, 'draft'),
          eq(billingSecondReviews.status, 'submitted'),
          eq(billingSecondReviews.status, 'under_review')
        )
      ))
      .orderBy(desc(billingSecondReviews.createdAt));
  }

  // Patient Alerts
  async createPatientAlert(alert: InsertPatientAlert): Promise<PatientAlert> {
    const [result] = await db.insert(patientAlerts).values(alert).returning();
    return result;
  }

  async getPatientAlerts(patientId: string): Promise<PatientAlert[]> {
    return db.select().from(patientAlerts)
      .where(eq(patientAlerts.patientId, patientId))
      .orderBy(desc(patientAlerts.createdAt));
  }

  async getActivePatientAlerts(patientId: string): Promise<PatientAlert[]> {
    return db.select().from(patientAlerts)
      .where(and(
        eq(patientAlerts.patientId, patientId),
        eq(patientAlerts.isActive, true)
      ))
      .orderBy(desc(patientAlerts.severity));
  }

  async updatePatientAlert(id: string, updates: Partial<PatientAlert>): Promise<PatientAlert | undefined> {
    const [alert] = await db.update(patientAlerts)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(patientAlerts.id, id))
      .returning();
    return alert;
  }

  async deletePatientAlert(id: string): Promise<boolean> {
    const result = await db.delete(patientAlerts).where(eq(patientAlerts.id, id));
    return true;
  }

  // Patient Vitals
  async createPatientVital(vital: InsertPatientVital): Promise<PatientVital> {
    const [result] = await db.insert(patientVitals).values(vital).returning();
    return result;
  }

  async getPatientVitals(patientId: string): Promise<PatientVital[]> {
    return db.select().from(patientVitals)
      .where(eq(patientVitals.patientId, patientId))
      .orderBy(desc(patientVitals.recordedAt));
  }

  async getPatientVitalsByDateRange(patientId: string, startDate: Date, endDate: Date): Promise<PatientVital[]> {
    return db.select().from(patientVitals)
      .where(and(
        eq(patientVitals.patientId, patientId),
        gte(patientVitals.recordedAt, startDate),
        lte(patientVitals.recordedAt, endDate)
      ))
      .orderBy(desc(patientVitals.recordedAt));
  }

  async getLatestPatientVitals(patientId: string): Promise<PatientVital | undefined> {
    const [vital] = await db.select().from(patientVitals)
      .where(eq(patientVitals.patientId, patientId))
      .orderBy(desc(patientVitals.recordedAt))
      .limit(1);
    return vital;
  }

  async deletePatientVital(id: string): Promise<boolean> {
    await db.delete(patientVitals).where(eq(patientVitals.id, id));
    return true;
  }

  // Patient Referrals
  async createPatientReferral(referral: InsertPatientReferral): Promise<PatientReferral> {
    const [result] = await db.insert(patientReferrals).values(referral).returning();
    return result;
  }

  async getPatientReferrals(patientId: string): Promise<PatientReferral[]> {
    return db.select().from(patientReferrals)
      .where(eq(patientReferrals.patientId, patientId))
      .orderBy(desc(patientReferrals.createdAt));
  }

  async getPatientReferral(id: string): Promise<PatientReferral | undefined> {
    const [referral] = await db.select().from(patientReferrals)
      .where(eq(patientReferrals.id, id));
    return referral;
  }

  async updatePatientReferral(id: string, updates: Partial<PatientReferral>): Promise<PatientReferral | undefined> {
    const [referral] = await db.update(patientReferrals)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(patientReferrals.id, id))
      .returning();
    return referral;
  }

  async deletePatientReferral(id: string): Promise<boolean> {
    await db.delete(patientReferrals).where(eq(patientReferrals.id, id));
    return true;
  }

  async getPendingReferrals(userId: string): Promise<PatientReferral[]> {
    return db.select().from(patientReferrals)
      .where(and(
        eq(patientReferrals.userId, userId),
        eq(patientReferrals.status, 'pending')
      ))
      .orderBy(desc(patientReferrals.createdAt));
  }

  // Prescriptions
  async createPrescription(prescription: any): Promise<any> {
    const [result] = await db.insert(prescriptions).values(prescription).returning();
    return result;
  }

  async getPatientPrescriptions(patientId: string): Promise<any[]> {
    return db.select().from(prescriptions)
      .where(eq(prescriptions.patientId, patientId))
      .orderBy(desc(prescriptions.createdAt));
  }

  async updatePrescription(id: string, updates: any): Promise<any> {
    const [result] = await db.update(prescriptions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(prescriptions.id, id))
      .returning();
    return result;
  }

  async deletePrescription(id: string): Promise<boolean> {
    await db.delete(prescriptions).where(eq(prescriptions.id, id));
    return true;
  }

  // Work Status Forms
  async createWorkStatusForm(form: any): Promise<any> {
    const [result] = await db.insert(workStatusForms).values(form).returning();
    return result;
  }

  async getPatientWorkStatusForms(patientId: string): Promise<any[]> {
    return db.select().from(workStatusForms)
      .where(eq(workStatusForms.patientId, patientId))
      .orderBy(desc(workStatusForms.createdAt));
  }

  async updateWorkStatusForm(id: string, updates: any): Promise<any> {
    const [result] = await db.update(workStatusForms)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(workStatusForms.id, id))
      .returning();
    return result;
  }

  async deleteWorkStatusForm(id: string): Promise<boolean> {
    await db.delete(workStatusForms).where(eq(workStatusForms.id, id));
    return true;
  }

  // RFA Forms
  async getPatientRfaForms(patientId: string): Promise<any[]> {
    return db.select().from(rfaForms)
      .where(eq(rfaForms.patientId, patientId))
      .orderBy(desc(rfaForms.createdAt));
  }

  // DICOM Studies
  async createDicomStudy(study: InsertDicomStudy): Promise<DicomStudy> {
    const [result] = await db.insert(dicomStudies).values(study).returning();
    return result;
  }

  async getDicomStudy(id: string): Promise<DicomStudy | undefined> {
    const [study] = await db.select().from(dicomStudies).where(eq(dicomStudies.id, id));
    return study;
  }

  async getPatientDicomStudies(patientId: string): Promise<DicomStudy[]> {
    return db.select().from(dicomStudies)
      .where(eq(dicomStudies.patientId, patientId))
      .orderBy(desc(dicomStudies.uploadedAt));
  }

  async getUserDicomStudies(userId: string): Promise<DicomStudy[]> {
    return db.select().from(dicomStudies)
      .where(eq(dicomStudies.userId, userId))
      .orderBy(desc(dicomStudies.uploadedAt));
  }

  async updateDicomStudy(id: string, updates: Partial<DicomStudy>): Promise<DicomStudy | undefined> {
    const [result] = await db.update(dicomStudies)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(dicomStudies.id, id))
      .returning();
    return result;
  }

  async deleteDicomStudy(id: string): Promise<boolean> {
    await db.delete(dicomImages).where(eq(dicomImages.studyId, id));
    await db.delete(dicomSeries).where(eq(dicomSeries.studyId, id));
    await db.delete(dicomStudies).where(eq(dicomStudies.id, id));
    return true;
  }

  // DICOM Series
  async createDicomSeries(series: InsertDicomSeries): Promise<DicomSeriesRecord> {
    const [result] = await db.insert(dicomSeries).values(series).returning();
    return result;
  }

  async getDicomSeriesForStudy(studyId: string): Promise<DicomSeriesRecord[]> {
    return db.select().from(dicomSeries)
      .where(eq(dicomSeries.studyId, studyId))
      .orderBy(dicomSeries.seriesNumber);
  }

  async deleteDicomSeries(id: string): Promise<boolean> {
    await db.delete(dicomImages).where(eq(dicomImages.seriesId, id));
    await db.delete(dicomSeries).where(eq(dicomSeries.id, id));
    return true;
  }

  // DICOM Images
  async createDicomImage(image: InsertDicomImage): Promise<DicomImage> {
    const [result] = await db.insert(dicomImages).values(image).returning();
    return result;
  }

  async getDicomImage(id: string): Promise<DicomImage | undefined> {
    const [image] = await db.select().from(dicomImages).where(eq(dicomImages.id, id));
    return image;
  }

  async getDicomImagesForStudy(studyId: string): Promise<DicomImage[]> {
    return db.select().from(dicomImages)
      .where(eq(dicomImages.studyId, studyId))
      .orderBy(dicomImages.instanceNumber);
  }

  async getDicomImagesForSeries(seriesId: string): Promise<DicomImage[]> {
    return db.select().from(dicomImages)
      .where(eq(dicomImages.seriesId, seriesId))
      .orderBy(dicomImages.instanceNumber);
  }

  async deleteDicomImage(id: string): Promise<boolean> {
    await db.delete(dicomImages).where(eq(dicomImages.id, id));
    return true;
  }

  async getDicomStudyWithImages(studyId: string): Promise<{ study: DicomStudy; images: DicomImage[] } | undefined> {
    const study = await this.getDicomStudy(studyId);
    if (!study) return undefined;
    const images = await this.getDicomImagesForStudy(studyId);
    return { study, images };
  }

  async createTrainingBatch(batch: InsertTrainingBatch): Promise<TrainingBatch> {
    const [newBatch] = await db.insert(trainingBatches).values(batch).returning();
    return newBatch;
  }

  async getTrainingBatch(id: string): Promise<TrainingBatch | undefined> {
    const [batch] = await db.select().from(trainingBatches).where(eq(trainingBatches.id, id));
    return batch || undefined;
  }

  async getTrainingBatchesByUser(userId: string): Promise<TrainingBatch[]> {
    return db.select().from(trainingBatches).where(eq(trainingBatches.userId, userId)).orderBy(desc(trainingBatches.createdAt));
  }

  async updateTrainingBatch(id: string, updates: Partial<TrainingBatch>): Promise<TrainingBatch | undefined> {
    const [updated] = await db.update(trainingBatches).set(updates).where(eq(trainingBatches.id, id)).returning();
    return updated || undefined;
  }

  async createTrainingNote(note: InsertTrainingNote): Promise<TrainingNote> {
    const [newNote] = await db.insert(trainingNotes).values(note).returning();
    return newNote;
  }

  async getTrainingNotesByBatch(batchId: string): Promise<TrainingNote[]> {
    return db.select().from(trainingNotes).where(eq(trainingNotes.batchId, batchId));
  }

  async getValidTrainingNotesByUser(userId: string): Promise<TrainingNote[]> {
    return db.select().from(trainingNotes).where(and(eq(trainingNotes.userId, userId), eq(trainingNotes.isValid, true)));
  }

  async deleteTrainingBatch(id: string): Promise<boolean> {
    await db.delete(trainingNotes).where(eq(trainingNotes.batchId, id));
    await db.delete(trainingBatches).where(eq(trainingBatches.id, id));
    return true;
  }

  async createTelehealthSession(session: InsertTelehealthSession): Promise<TelehealthSession> {
    const [newSession] = await db.insert(telehealthSessions).values(session).returning();
    return newSession;
  }

  async getTelehealthSession(id: string): Promise<TelehealthSession | undefined> {
    const [session] = await db.select().from(telehealthSessions).where(eq(telehealthSessions.id, id));
    return session || undefined;
  }

  async getTelehealthSessionByRoom(roomCode: string): Promise<TelehealthSession | undefined> {
    const [session] = await db.select().from(telehealthSessions)
      .where(eq(telehealthSessions.roomCode, roomCode))
      .orderBy(desc(telehealthSessions.createdAt))
      .limit(1);
    return session || undefined;
  }

  async getTelehealthSessionsByDoctor(doctorId: string): Promise<TelehealthSession[]> {
    return db.select().from(telehealthSessions)
      .where(eq(telehealthSessions.doctorId, doctorId))
      .orderBy(desc(telehealthSessions.createdAt));
  }

  async updateTelehealthSession(id: string, updates: Partial<TelehealthSession>): Promise<TelehealthSession | undefined> {
    const [updated] = await db.update(telehealthSessions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(telehealthSessions.id, id))
      .returning();
    return updated || undefined;
  }
}

export const storage = new DatabaseStorage();
