import { z } from "zod";
import { pgTable, text, boolean, timestamp, integer, real, jsonb, varchar } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";

// Drizzle Table Definitions (for database)

export const users = pgTable("users", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  isEmailVerified: boolean("is_email_verified").default(false).notNull(),
  resetToken: text("reset_token"),
  resetTokenExpiry: timestamp("reset_token_expiry"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  subscriptionStatus: text("subscription_status").default("free").notNull(),
  subscriptionId: text("subscription_id"),
  enableAIStyleLearning: boolean("enable_ai_style_learning").default(false).notNull(),
});

export const userProfiles = pgTable("user_profiles", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileName: text("profile_name").notNull(),
  specialty: text("specialty").notNull(),
  licenseNumber: text("license_number"),
  npiNumber: text("npi_number"),
  hospitalAffiliation: text("hospital_affiliation"),
  isDefault: boolean("is_default").default(false).notNull(),
  settings: jsonb("settings"),
  aiStyleLearningEnabled: boolean("ai_style_learning_enabled").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const clinicSettings = pgTable("clinic_settings", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  clinicName: text("clinic_name").notNull(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  zipCode: text("zip_code").notNull(),
  phone: text("phone").notNull(),
  fax: text("fax"),
  email: text("email"),
  website: text("website"),
  providerName: text("provider_name").notNull(),
  providerTitle: text("provider_title"),
  providerSpecialty: text("provider_specialty"),
  providerNPI: text("provider_npi"),
  providerLicense: text("provider_license"),
  providerDEA: text("provider_dea"),
  logoUrl: text("logo_url"),
  letterhead: text("letterhead"),
  footerText: text("footer_text"),
  taxId: text("tax_id"),
  isDefault: boolean("is_default").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const patients = pgTable("patients", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  name: text("name").notNull(),
  mrn: text("mrn").notNull(),
  dateOfBirth: text("date_of_birth").notNull(),
  caseType: text("case_type").default("private_insurance"),
  claimsAdjusterContact: text("claims_adjuster_contact"),
  adjusterNumber: text("adjuster_number"),
  claimNumber: text("claim_number"),
  dateOfInjury: text("date_of_injury"),
  urNumber: text("ur_number"),
  bodyPartsOnClaim: text("body_parts_on_claim"),
  caseStatus: text("case_status").default("pending"),
  settlementAmount: text("settlement_amount"),
  settlementDate: text("settlement_date"),
  surgeryNeeded: text("surgery_needed").default("unknown"),
  surgeryStatus: text("surgery_status"),
  surgeryDenialReason: text("surgery_denial_reason"),
  surgeryApprovalDate: text("surgery_approval_date"),
  insuranceProvider: text("insurance_provider"),
  insurancePolicyNumber: text("insurance_policy_number"),
  insuranceGroupNumber: text("insurance_group_number"),
  mpnName: text("mpn_name"),
  mpnContactInfo: text("mpn_contact_info"),
  defaultProcedure: text("default_procedure"),
  preferredVisitTypes: text("preferred_visit_types"),
  primaryAnatomicalCategory: text("primary_anatomical_category"),
  commonChiefComplaints: text("common_chief_complaints"),
  lastVisitType: text("last_visit_type"),
  lastVisitCategory: text("last_visit_category"),
  lastChiefComplaint: text("last_chief_complaint"),
  emrSystemId: text("emr_system_id"),
  fhirId: text("fhir_id"),
  lastSyncAt: timestamp("last_sync_at"),
  // Pre-visit Summary fields
  socialSummary: text("social_summary"),
  surgicalSummary: text("surgical_summary"),
  pastMedicalSummary: text("past_medical_summary"),
  habitsSummary: text("habits_summary"),
  careParticipationSummary: text("care_participation_summary"),
  supportsToCareSummary: text("supports_to_care_summary"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const procedureTemplates = pgTable("procedure_templates", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id"),
  profileId: text("profile_id"),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  content: text("content").notNull(),
  isDefault: boolean("is_default").default(false).notNull(),
  isCustom: boolean("is_custom").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Clinic note headers for customizing SOAP note sections
export const clinicNoteHeaders = pgTable("clinic_note_headers", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  name: text("name").notNull(),
  displayOrder: integer("display_order").default(0).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  isDefault: boolean("is_default").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const transcriptionSessions = pgTable("transcription_sessions", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id"),
  profileId: text("profile_id"),
  patientId: text("patient_id"),
  templateId: text("template_id"),
  procedure: text("procedure").notNull(),
  visitType: text("visit_type").default("initial_consultation").notNull(),
  visitCategory: text("visit_category").default("general").notNull(),
  chiefComplaint: text("chief_complaint"),
  clinicalSummary: text("clinical_summary"),
  selectedHeaders: text("selected_headers").array(),
  status: text("status").notNull(),
  duration: integer("duration").default(0).notNull(),
  wordCount: integer("word_count").default(0).notNull(),
  confidence: real("confidence").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const transcriptions = pgTable("transcriptions", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  sessionId: text("session_id").notNull(),
  content: text("content").notNull(),
  rawTranscript: text("raw_transcript"),
  medicallyEnhanced: text("medically_enhanced"),
  isFinalized: boolean("is_finalized").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const soapNotes = pgTable("soap_notes", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  sessionId: text("session_id").notNull(),
  patientId: text("patient_id").notNull(),
  userId: text("user_id").notNull(),
  status: text("status").default("draft").notNull(),
  title: text("title"),
  version: integer("version").default(1).notNull(),
  subjective: text("subjective"),
  objective: text("objective"),
  assessment: text("assessment"),
  plan: text("plan"),
  structuredData: jsonb("structured_data"),
  problems: jsonb("problems").$type<string[]>(),
  examFindings: jsonb("exam_findings").$type<string[]>(),
  orders: jsonb("orders").$type<string[]>(),
  procedures: jsonb("procedures").$type<string[]>(),
  medications: jsonb("medications").$type<string[]>(),
  vitals: jsonb("vitals"),
  riskFactors: jsonb("risk_factors").$type<string[]>(),
  primaryDiagnosis: text("primary_diagnosis"),
  secondaryDiagnoses: jsonb("secondary_diagnoses").$type<string[]>(),
  cptCodes: jsonb("cpt_codes").$type<string[]>(),
  modifiers: jsonb("modifiers").$type<string[]>(),
  emLevel: text("em_level"),
  chiefComplaint: text("chief_complaint"),
  historyOfPresentIllness: text("history_of_present_illness"),
  pastMedicalHistory: text("past_medical_history"),
  physicalExamination: text("physical_examination"),
  imaging: text("imaging"),
  pertinentNegatives: jsonb("pertinent_negatives").$type<string[]>(),
  medicalTermsUsed: jsonb("medical_terms_used").$type<string[]>(),
  confidence: real("confidence").default(0).notNull(),
  codingRationale: jsonb("coding_rationale"),
  originalTranscript: text("original_transcript"),
  lockedAt: timestamp("locked_at"),
  signedAt: timestamp("signed_at"),
  signedBy: text("signed_by"),
  signature: text("signature"),
  structuredNote: text("structured_note"),
  detectedProcedures: jsonb("detected_procedures"),
  rfaGenerated: boolean("rfa_generated").default(false).notNull(),
  isFinalized: boolean("is_finalized").default(false).notNull(),
  qualityRating: integer("quality_rating"),
  wasStyleLearned: boolean("was_style_learned").default(false).notNull(),
  styleProfileVersion: integer("style_profile_version"),
  styleProfileId: text("style_profile_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const writingStyleProfiles = pgTable("writing_style_profiles", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  formality: text("formality").default("moderate").notNull(),
  verbosity: text("verbosity").default("detailed").notNull(),
  terminology: jsonb("terminology"),
  sectionOrder: jsonb("section_order").$type<string[]>(),
  commonPhrases: jsonb("common_phrases").$type<string[]>(),
  sentencePatterns: jsonb("sentence_patterns").$type<string[]>(),
  sectionPreferences: jsonb("section_preferences"),
  confidence: real("confidence").default(0).notNull(),
  lastTrainedAt: timestamp("last_trained_at"),
  sourceNoteCount: integer("source_note_count").default(0).notNull(),
  sourceNoteIds: jsonb("source_note_ids").$type<string[]>(),
  isActive: boolean("is_active").default(true).notNull(),
  version: integer("version").default(1).notNull(),
  qualityScore: real("quality_score"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const trainingBatches = pgTable("training_batches", {
  id: varchar("id").primaryKey().$defaultFn(() => `tb-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  status: text("status").default("pending").notNull(),
  totalNotes: integer("total_notes").default(0).notNull(),
  processedNotes: integer("processed_notes").default(0).notNull(),
  validNotes: integer("valid_notes").default(0).notNull(),
  errorMessage: text("error_message"),
  stylePreview: jsonb("style_preview"),
  analyzedProfile: jsonb("analyzed_profile"),
  resultProfileId: text("result_profile_id"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const trainingNotes = pgTable("training_notes", {
  id: varchar("id").primaryKey().$defaultFn(() => `tn-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  batchId: text("batch_id").notNull(),
  userId: text("user_id").notNull(),
  sourceType: text("source_type").notNull(),
  fileName: text("file_name"),
  rawText: text("raw_text").notNull(),
  wordCount: integer("word_count").default(0).notNull(),
  isValid: boolean("is_valid").default(true).notNull(),
  validationError: text("validation_error"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertTrainingBatchSchema = createInsertSchema(trainingBatches).omit({ id: true, createdAt: true });
export const insertTrainingNoteSchema = createInsertSchema(trainingNotes).omit({ id: true, createdAt: true });
export type TrainingBatch = typeof trainingBatches.$inferSelect;
export type InsertTrainingBatch = typeof trainingBatches.$inferInsert;
export type TrainingNote = typeof trainingNotes.$inferSelect;
export type InsertTrainingNote = typeof trainingNotes.$inferInsert;

export const telehealthSessions = pgTable("telehealth_sessions", {
  id: varchar("id").primaryKey().$defaultFn(() => `th-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  patientId: text("patient_id").notNull(),
  doctorId: text("doctor_id").notNull(),
  status: text("status").default("waiting").notNull(),
  roomCode: text("room_code").notNull(),
  startedAt: timestamp("started_at"),
  endedAt: timestamp("ended_at"),
  duration: integer("duration"),
  transcriptionSessionId: text("transcription_session_id"),
  soapNoteId: text("soap_note_id"),
  signalingData: jsonb("signaling_data"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertTelehealthSessionSchema = createInsertSchema(telehealthSessions).omit({ id: true, createdAt: true, updatedAt: true });
export type TelehealthSession = typeof telehealthSessions.$inferSelect;
export type InsertTelehealthSession = typeof telehealthSessions.$inferInsert;

export const contractTemplates = pgTable("contract_templates", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  name: text("name").notNull(),
  type: text("type").notNull(),
  version: text("version").default("1.0").notNull(),
  content: text("content").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  effectiveDate: timestamp("effective_date").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const contractAcceptances = pgTable("contract_acceptances", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  contractTemplateId: text("contract_template_id").notNull(),
  contractType: text("contract_type").notNull(),
  contractVersion: text("contract_version").notNull(),
  acceptedAt: timestamp("accepted_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  digitalSignature: text("digital_signature"),
  isValid: boolean("is_valid").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const contractVersions = pgTable("contract_versions", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  contractTemplateId: text("contract_template_id").notNull(),
  version: text("version").notNull(),
  changes: text("changes").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Document type categories for medical records
export const MEDICAL_RECORD_DOCUMENT_TYPES = [
  "rfa",           // Request for Authorization
  "work_status",   // Work status reports
  "imaging",       // Imaging reports (MRI, X-ray, CT, etc.)
  "clinic_note",   // Previous clinic notes from other providers
  "denial",        // Denial letters
  "other",         // Other medical records
] as const;

export type MedicalRecordDocumentType = typeof MEDICAL_RECORD_DOCUMENT_TYPES[number];

export const uploadedMedicalRecords = pgTable("uploaded_medical_records", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  patientId: text("patient_id").notNull(),
  userId: text("user_id").notNull(),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(),
  fileSize: integer("file_size").notNull(),
  fileUrl: text("file_url").notNull(),
  category: text("category").notNull(),
  documentType: text("document_type").default("other").notNull(), // rfa, work_status, imaging, clinic_note, denial, other
  providerName: text("provider_name"),
  recordDate: text("record_date"),
  extractionStatus: text("extraction_status").default("pending").notNull(),
  extractedData: jsonb("extracted_data"),
  aiSummary: text("ai_summary"),
  keyFindings: text("key_findings").array(),
  metadata: jsonb("metadata"), // Type-specific metadata (e.g., RFA status, work status dates, imaging modality)
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
});

export const labResults = pgTable("lab_results", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  patientId: text("patient_id").notNull(),
  userId: text("user_id").notNull(),
  uploadedRecordId: text("uploaded_record_id"),
  testName: text("test_name").notNull(),
  testCode: text("test_code"),
  value: text("value").notNull(),
  unit: text("unit"),
  normalRangeLow: text("normal_range_low"),
  normalRangeHigh: text("normal_range_high"),
  status: text("status").notNull(),
  category: text("category"),
  orderedBy: text("ordered_by"),
  labName: text("lab_name"),
  specimenType: text("specimen_type"),
  collectedAt: timestamp("collected_at"),
  resultedAt: timestamp("resulted_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  type: text("type").notNull(),
  priority: text("priority").notNull().default("normal"),
  title: text("title").notNull(),
  message: text("message").notNull(),
  actionUrl: text("action_url"),
  relatedEntityId: text("related_entity_id"),
  relatedEntityType: text("related_entity_type"),
  isRead: boolean("is_read").default(false).notNull(),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const notificationPreferences = pgTable("notification_preferences", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull().unique(),
  appointmentReminders: boolean("appointment_reminders").default(true).notNull(),
  reminderTimeBefore: integer("reminder_time_before").default(24).notNull(),
  criticalAlerts: boolean("critical_alerts").default(true).notNull(),
  abnormalLabResults: boolean("abnormal_lab_results").default(true).notNull(),
  sessionCompleted: boolean("session_completed").default(true).notNull(),
  soapNoteGenerated: boolean("soap_note_generated").default(true).notNull(),
  systemUpdates: boolean("system_updates").default(false).notNull(),
  emailNotifications: boolean("email_notifications").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Workers' Comp Treatment Recommendations
export const treatmentRecommendations = pgTable("treatment_recommendations", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  patientId: text("patient_id").notNull(),
  userId: text("user_id").notNull(),
  soapNoteId: text("soap_note_id").notNull(),
  caseType: text("case_type").notNull(),
  nextStepRecommendation: text("next_step_recommendation").notNull(),
  mtusGuidelines: jsonb("mtus_guidelines").$type<string[]>(),
  odgGuidelines: jsonb("odg_guidelines").$type<string[]>(),
  aecomGuidelines: jsonb("aecom_guidelines").$type<string[]>(),
  clinicalReasoning: text("clinical_reasoning").notNull(),
  alternativeOptions: jsonb("alternative_options").$type<string[]>(),
  estimatedDuration: text("estimated_duration"),
  requiredAuthorizations: jsonb("required_authorizations").$type<string[]>(),
  contraindicationsChecked: boolean("contraindications_checked").default(true).notNull(),
  confidence: real("confidence").default(0).notNull(),
  reviewedByPhysician: boolean("reviewed_by_physician").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Patient History Intake from External Agents (ElevenLabs/n8n)
export const patientHistoryIntakes = pgTable("patient_history_intakes", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id"),
  patientPhone: text("patient_phone").notNull(),
  patientName: text("patient_name"),
  rawDocBody: text("raw_doc_body").notNull(),
  chiefComplaint: text("chief_complaint"),
  historyOfInjury: text("history_of_injury"),
  subsequentTreatment: text("subsequent_treatment"),
  currentSubjectiveComplaint: text("current_subjective_complaint"),
  pastMedicalHistory: text("past_medical_history"),
  pastSurgicalHistory: text("past_surgical_history"),
  medications: text("medications"),
  allergies: text("allergies"),
  socialHistory: jsonb("social_history").$type<{
    tobacco?: string;
    alcohol?: string;
    recreationalDrugs?: string;
  }>(),
  activitiesOfDailyLiving: text("activities_of_daily_living"),
  jobDescription: text("job_description"),
  dateOfInjury: text("date_of_injury"),
  employer: text("employer"),
  occupation: text("occupation"),
  claimNumber: text("claim_number"),
  insuranceCarrier: text("insurance_carrier"),
  status: text("status").default("pending").notNull(),
  usedInSessionId: text("used_in_session_id"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Collaborative Care Network Tables
export const careTeamMembers = pgTable("care_team_members", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  memberUserId: text("member_user_id").notNull(),
  memberEmail: text("member_email").notNull(),
  memberName: text("member_name").notNull(),
  memberSpecialty: text("member_specialty"),
  memberRole: text("member_role").notNull(),
  permissionLevel: text("permission_level").default("view_only").notNull(),
  canComment: boolean("can_comment").default(true).notNull(),
  canEditNotes: boolean("can_edit_notes").default(false).notNull(),
  canViewBilling: boolean("can_view_billing").default(false).notNull(),
  status: text("status").default("active").notNull(),
  addedAt: timestamp("added_at").defaultNow().notNull(),
  lastAccessAt: timestamp("last_access_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const careTeamInvitations = pgTable("care_team_invitations", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  inviterId: text("inviter_id").notNull(),
  inviterName: text("inviter_name").notNull(),
  inviterEmail: text("inviter_email").notNull(),
  inviteeEmail: text("invitee_email").notNull(),
  inviteeName: text("invitee_name"),
  role: text("role").notNull(),
  permissionLevel: text("permission_level").default("view_only").notNull(),
  message: text("message"),
  status: text("status").default("pending").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  rejectedAt: timestamp("rejected_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const caseComments = pgTable("case_comments", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  sessionId: text("session_id").notNull(),
  patientId: text("patient_id").notNull(),
  userId: text("user_id").notNull(),
  userEmail: text("user_email").notNull(),
  userName: text("user_name").notNull(),
  userSpecialty: text("user_specialty"),
  comment: text("comment").notNull(),
  commentType: text("comment_type").default("general").notNull(),
  isPrivate: boolean("is_private").default(false).notNull(),
  parentCommentId: text("parent_comment_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const sharedPatientAccess = pgTable("shared_patient_access", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  patientId: text("patient_id").notNull(),
  ownerId: text("owner_id").notNull(),
  sharedWithUserId: text("shared_with_user_id").notNull(),
  sharedWithEmail: text("shared_with_email").notNull(),
  permissionLevel: text("permission_level").default("view_only").notNull(),
  canComment: boolean("can_comment").default(true).notNull(),
  canViewAllSessions: boolean("can_view_all_sessions").default(true).notNull(),
  specificSessionIds: jsonb("specific_session_ids").$type<string[]>(),
  expiresAt: timestamp("expires_at"),
  sharedAt: timestamp("shared_at").defaultNow().notNull(),
  lastAccessedAt: timestamp("last_accessed_at"),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Outcome Tracking & Physician-Specific AI Tables
export const patientOutcomes = pgTable("patient_outcomes", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id").notNull(),
  sessionId: text("session_id"),
  treatmentType: text("treatment_type").notNull(),
  diagnosis: text("diagnosis").notNull(),
  diagnosisICD: text("diagnosis_icd"),
  procedure: text("procedure"),
  procedureCPT: text("procedure_cpt"),
  outcomeDate: timestamp("outcome_date").notNull(),
  followUpWeeks: integer("follow_up_weeks").notNull(),
  painLevelBefore: integer("pain_level_before"),
  painLevelAfter: integer("pain_level_after").notNull(),
  functionalStatus: text("functional_status").notNull(),
  returnedToWork: boolean("returned_to_work"),
  patientSatisfaction: integer("patient_satisfaction"),
  complications: text("complications"),
  reoperation: boolean("reoperation").default(false),
  notes: text("notes"),
  anonymizedData: jsonb("anonymized_data"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const treatmentProtocols = pgTable("treatment_protocols", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id").notNull(),
  sessionId: text("session_id").notNull(),
  diagnosis: text("diagnosis").notNull(),
  diagnosisICD: text("diagnosis_icd"),
  treatmentPlan: text("treatment_plan").notNull(),
  treatmentType: text("treatment_type").notNull(),
  mtusCompliant: boolean("mtus_compliant").default(true),
  rationale: text("rationale"),
  expectedOutcome: text("expected_outcome"),
  alternativesConsidered: jsonb("alternatives_considered").$type<string[]>(),
  outcomeId: text("outcome_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const physicianDecisions = pgTable("physician_decisions", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id").notNull(),
  sessionId: text("session_id").notNull(),
  clinicalScenario: jsonb("clinical_scenario").notNull(),
  decisionType: text("decision_type").notNull(),
  decisionMade: text("decision_made").notNull(),
  influencingFactors: jsonb("influencing_factors").$type<string[]>(),
  patientAge: integer("patient_age"),
  patientGender: text("patient_gender"),
  injuryDuration: text("injury_duration"),
  priorTreatments: jsonb("prior_treatments").$type<string[]>(),
  comorbidities: jsonb("comorbidities").$type<string[]>(),
  outcomeId: text("outcome_id"),
  decisionQuality: text("decision_quality"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Scheduling System Tables
export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  patientId: text("patient_id"),
  patientName: text("patient_name").notNull(),
  patientPhone: text("patient_phone").notNull(),
  patientEmail: text("patient_email"),
  dateOfBirth: text("date_of_birth"),
  appointmentType: text("appointment_type").notNull(),
  appointmentDate: timestamp("appointment_date").notNull(),
  duration: integer("duration").default(30).notNull(),
  status: text("status").default("scheduled").notNull(),
  chiefComplaint: text("chief_complaint"),
  notes: text("notes"),
  patientAddress: text("patient_address"),
  caseType: text("case_type"),
  attorneyName: text("attorney_name"),
  attorneyPhone: text("attorney_phone"),
  attorneyFirm: text("attorney_firm"),
  caseManagerName: text("case_manager_name"),
  caseManagerPhone: text("case_manager_phone"),
  claimNumber: text("claim_number"),
  insuranceProvider: text("insurance_provider"),
  scheduledBy: text("scheduled_by").default("ai_agent").notNull(),
  callLogId: text("call_log_id"),
  confirmationSent: boolean("confirmation_sent").default(false).notNull(),
  reminderSent: boolean("reminder_sent").default(false).notNull(),
  staffReviewed: boolean("staff_reviewed").default(false).notNull(),
  staffReviewedBy: text("staff_reviewed_by"),
  staffReviewedAt: timestamp("staff_reviewed_at"),
  staffNotes: text("staff_notes"),
  cancellationReason: text("cancellation_reason"),
  checkedInAt: timestamp("checked_in_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const checkinDocuments = pgTable("checkin_documents", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  appointmentId: text("appointment_id").notNull(),
  documentType: text("document_type").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type").notNull(),
  fileData: text("file_data").notNull(),
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
});

export const scheduleAvailability = pgTable("schedule_availability", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  dayOfWeek: integer("day_of_week").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  slotDuration: integer("slot_duration").default(30).notNull(),
  appointmentTypes: jsonb("appointment_types").$type<string[]>(),
  isActive: boolean("is_active").default(true).notNull(),
  specificDate: text("specific_date"),
  effectiveStartDate: timestamp("effective_start_date"),
  effectiveEndDate: timestamp("effective_end_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const scheduleBlockouts = pgTable("schedule_blockouts", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  startDateTime: timestamp("start_date_time").notNull(),
  endDateTime: timestamp("end_date_time").notNull(),
  reason: text("reason"),
  blockType: text("block_type").default("other").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const voiceCallLogs = pgTable("voice_call_logs", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  callSid: text("call_sid"),
  callerNumber: text("caller_number").notNull(),
  callerName: text("caller_name"),
  callDuration: integer("call_duration").default(0).notNull(),
  callStatus: text("call_status").notNull(),
  callTranscript: text("call_transcript"),
  callSummary: text("call_summary"),
  appointmentScheduled: boolean("appointment_scheduled").default(false).notNull(),
  appointmentId: text("appointment_id"),
  escalatedToStaff: boolean("escalated_to_staff").default(false).notNull(),
  escalationReason: text("escalation_reason"),
  aiConfidence: real("ai_confidence"),
  errorOccurred: boolean("error_occurred").default(false).notNull(),
  errorMessage: text("error_message"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const appointmentTypes = pgTable("appointment_types", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id"),
  profileId: text("profile_id"),
  name: text("name").notNull(),
  displayName: text("display_name").notNull(),
  description: text("description"),
  duration: integer("duration").default(30).notNull(),
  color: text("color").default("#4F46E5").notNull(),
  requiresReview: boolean("requires_review").default(false).notNull(),
  allowAIScheduling: boolean("allow_ai_scheduling").default(true).notNull(),
  isDefault: boolean("is_default").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const noteExportTemplates = pgTable("note_export_templates", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  name: text("name").notNull(),
  description: text("description"),
  headers: jsonb("headers").$type<Array<{
    field: string;
    label: string;
    included: boolean;
    order: number;
  }>>().notNull(),
  isDefault: boolean("is_default").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const rfaForms = pgTable("rfa_forms", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  patientId: text("patient_id").notNull(),
  soapNoteId: text("soap_note_id"),
  formNumber: text("form_number").notNull(),
  dateCreated: text("date_created").notNull(),
  treatmentRequested: text("treatment_requested").notNull(),
  diagnosis: text("diagnosis").notNull(),
  physicianName: text("physician_name").notNull(),
  status: text("status").default("pending").notNull(),
  pdfUrl: text("pdf_url"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const prescriptions = pgTable("prescriptions", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  patientId: text("patient_id").notNull(),
  soapNoteId: text("soap_note_id"),
  medicationName: text("medication_name").notNull(),
  dosage: text("dosage").notNull(),
  frequency: text("frequency").notNull(),
  duration: text("duration"),
  quantity: text("quantity"),
  refills: integer("refills").default(0),
  prescribedDate: text("prescribed_date").notNull(),
  prescribingPhysician: text("prescribing_physician").notNull(),
  status: text("status").default("active").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const workStatusForms = pgTable("work_status_forms", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  patientId: text("patient_id").notNull(),
  soapNoteId: text("soap_note_id"),
  formDate: text("form_date").notNull(),
  workStatus: text("work_status").notNull(),
  restrictions: text("restrictions"),
  returnToWorkDate: text("return_to_work_date"),
  physicianName: text("physician_name").notNull(),
  duration: text("duration"),
  status: text("status").default("active").notNull(),
  pdfUrl: text("pdf_url"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const patientComments = pgTable("patient_comments", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  profileId: text("profile_id"),
  patientId: text("patient_id").notNull(),
  comment: text("comment").notNull(),
  commentType: text("comment_type").default("general").notNull(),
  authorName: text("author_name").notNull(),
  isInternal: boolean("is_internal").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Zod Validation Schemas (keep for runtime validation)

export const userSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  passwordHash: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  isEmailVerified: z.boolean().default(false),
  resetToken: z.string().optional(),
  resetTokenExpiry: z.date().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
  stripeCustomerId: z.string().optional(),
  subscriptionStatus: z.string().default("free"),
  subscriptionId: z.string().optional(),
  enableAIStyleLearning: z.boolean().default(false),
});

export const userProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileName: z.string(),
  specialty: z.string(),
  licenseNumber: z.string().optional(),
  npiNumber: z.string().optional(),
  hospitalAffiliation: z.string().optional(),
  isDefault: z.boolean().default(false),
  settings: z.any().optional(),
  aiStyleLearningEnabled: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const clinicSettingsSchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileId: z.string().optional(),
  clinicName: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  zipCode: z.string(),
  phone: z.string(),
  fax: z.string().optional(),
  email: z.string().optional(),
  website: z.string().optional(),
  providerName: z.string(),
  providerTitle: z.string().optional(),
  providerSpecialty: z.string().optional(),
  providerNPI: z.string().optional(),
  providerLicense: z.string().optional(),
  providerDEA: z.string().optional(),
  logoUrl: z.string().optional(),
  letterhead: z.string().optional(),
  footerText: z.string().optional(),
  taxId: z.string().optional(),
  isDefault: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const sessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  token: z.string(),
  expiresAt: z.date(),
  createdAt: z.date(),
});

export const patientSchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileId: z.string().nullish(),
  name: z.string().min(1, "Patient name is required"),
  mrn: z.string().min(1, "MRN is required"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  defaultProcedure: z.string().nullish(),
  preferredVisitTypes: z.string().nullish(),
  primaryAnatomicalCategory: z.string().nullish(),
  commonChiefComplaints: z.string().nullish(),
  lastVisitType: z.string().nullish(),
  lastVisitCategory: z.string().nullish(),
  lastChiefComplaint: z.string().nullish(),
  emrSystemId: z.string().nullish(),
  fhirId: z.string().nullish(),
  lastSyncAt: z.date().nullish(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const procedureTemplateSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  profileId: z.string().optional(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  content: z.string(),
  isDefault: z.boolean().default(false),
  isCustom: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const transcriptionSessionSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  profileId: z.string().optional(),
  patientId: z.string().optional(),
  templateId: z.string().optional(),
  procedure: z.string(),
  visitType: z.string().default("initial_consultation"),
  visitCategory: z.string().default("general"),
  chiefComplaint: z.string().optional(),
  clinicalSummary: z.string().optional(),
  status: z.string(),
  duration: z.number().default(0),
  wordCount: z.number().default(0),
  confidence: z.number().default(0),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const transcriptionSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  content: z.string(),
  rawTranscript: z.string().optional(),
  medicallyEnhanced: z.string().optional(),
  isFinalized: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const soapNoteSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  patientId: z.string(),
  userId: z.string(),
  status: z.enum(["draft", "final", "signed", "amended"]).default("draft"),
  title: z.string().optional(),
  version: z.number().default(1),
  subjective: z.string().optional(),
  objective: z.string().optional(),
  assessment: z.string().optional(),
  plan: z.string().optional(),
  structuredData: z.any().optional(),
  problems: z.array(z.string()).optional(),
  examFindings: z.array(z.string()).optional(),
  orders: z.array(z.string()).optional(),
  procedures: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),
  vitals: z.any().optional(),
  riskFactors: z.array(z.string()).optional(),
  primaryDiagnosis: z.string().optional(),
  secondaryDiagnoses: z.array(z.string()).optional(),
  cptCodes: z.array(z.string()).optional(),
  modifiers: z.array(z.string()).optional(),
  emLevel: z.string().optional(),
  chiefComplaint: z.string().optional(),
  historyOfPresentIllness: z.string().optional(),
  pastMedicalHistory: z.string().optional(),
  physicalExamination: z.string().optional(),
  imaging: z.string().optional(),
  pertinentNegatives: z.array(z.string()).optional(),
  medicalTermsUsed: z.array(z.string()).optional(),
  confidence: z.number().default(0),
  codingRationale: z.any().optional(),
  originalTranscript: z.string().optional(),
  lockedAt: z.date().optional(),
  signedAt: z.date().optional(),
  signedBy: z.string().optional(),
  signature: z.string().optional(),
  structuredNote: z.string().optional(),
  detectedProcedures: z.any().optional(),
  rfaGenerated: z.boolean().default(false),
  isFinalized: z.boolean().default(false),
  qualityRating: z.number().min(1).max(5).optional(),
  wasStyleLearned: z.boolean().default(false),
  styleProfileVersion: z.number().optional(),
  styleProfileId: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const writingStyleProfileSchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileId: z.string().optional(),
  formality: z.enum(["formal", "casual", "moderate"]).default("moderate"),
  verbosity: z.enum(["concise", "detailed", "comprehensive"]).default("detailed"),
  terminology: z.object({
    preferredTerms: z.record(z.string(), z.string()).optional(),
    abbreviations: z.record(z.string(), z.string()).optional(),
    avoidedPhrases: z.array(z.string()).optional(),
  }).optional(),
  sectionOrder: z.array(z.string()).optional(),
  commonPhrases: z.array(z.string()).optional(),
  sentencePatterns: z.array(z.string()).optional(),
  sectionPreferences: z.object({
    includeImaging: z.boolean().optional(),
    separateAssessmentAndPlan: z.boolean().optional(),
    pertinentNegativesDetail: z.enum(["minimal", "standard", "comprehensive"]).optional(),
  }).optional(),
  confidence: z.number().min(0).max(1).default(0),
  lastTrainedAt: z.date().optional(),
  sourceNoteCount: z.number().default(0),
  sourceNoteIds: z.array(z.string()).optional(),
  isActive: z.boolean().default(true),
  version: z.number().default(1),
  qualityScore: z.number().min(0).max(100).optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const contractTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["terms_of_service", "business_associate_agreement", "pilot_agreement"]),
  version: z.string().default("1.0"),
  content: z.string(),
  isActive: z.boolean().default(true),
  effectiveDate: z.date(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const contractAcceptanceSchema = z.object({
  id: z.string(),
  userId: z.string(),
  contractTemplateId: z.string(),
  contractType: z.enum(["terms_of_service", "business_associate_agreement", "pilot_agreement"]),
  contractVersion: z.string(),
  acceptedAt: z.date(),
  ipAddress: z.string().optional(),
  userAgent: z.string().optional(),
  digitalSignature: z.string().optional(),
  isValid: z.boolean().default(true),
  createdAt: z.date(),
});

export const contractVersionSchema = z.object({
  id: z.string(),
  contractTemplateId: z.string(),
  version: z.string(),
  changes: z.string(),
  createdBy: z.string(),
  createdAt: z.date(),
});

export const authSessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  token: z.string(),
  expiresAt: z.date(),
  createdAt: z.date(),
});

export const uploadedMedicalRecordSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  userId: z.string(),
  fileName: z.string(),
  fileType: z.string(),
  fileSize: z.number(),
  fileUrl: z.string(),
  category: z.enum(["lab_results", "imaging", "consultation_notes", "other"]),
  extractionStatus: z.enum(["pending", "processing", "completed", "failed"]).default("pending"),
  extractedData: z.any().optional(),
  uploadedAt: z.date(),
  processedAt: z.date().optional(),
});

export const labResultSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  userId: z.string(),
  uploadedRecordId: z.string().optional(),
  testName: z.string(),
  testCode: z.string().optional(),
  value: z.string(),
  unit: z.string().optional(),
  normalRangeLow: z.string().optional(),
  normalRangeHigh: z.string().optional(),
  status: z.enum(["normal", "abnormal", "critical", "pending"]),
  category: z.string().optional(),
  orderedBy: z.string().optional(),
  labName: z.string().optional(),
  specimenType: z.string().optional(),
  collectedAt: z.date().optional(),
  resultedAt: z.date().optional(),
  notes: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const notificationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  type: z.enum(["appointment_reminder", "critical_alert", "abnormal_lab", "session_completed", "soap_note_ready", "system_update"]),
  priority: z.enum(["low", "normal", "high", "critical"]).default("normal"),
  title: z.string(),
  message: z.string(),
  actionUrl: z.string().optional(),
  relatedEntityId: z.string().optional(),
  relatedEntityType: z.string().optional(),
  isRead: z.boolean().default(false),
  readAt: z.date().optional(),
  createdAt: z.date(),
});

export const notificationPreferencesSchema = z.object({
  id: z.string(),
  userId: z.string(),
  appointmentReminders: z.boolean().default(true),
  reminderTimeBefore: z.number().default(24),
  criticalAlerts: z.boolean().default(true),
  abnormalLabResults: z.boolean().default(true),
  sessionCompleted: z.boolean().default(true),
  soapNoteGenerated: z.boolean().default(true),
  systemUpdates: z.boolean().default(false),
  emailNotifications: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const patientHistoryIntakeSchema = z.object({
  id: z.string(),
  userId: z.string(),
  patientId: z.string().nullable().optional(),
  patientPhone: z.string(),
  patientName: z.string().nullable().optional(),
  rawDocBody: z.string(),
  chiefComplaint: z.string().nullable().optional(),
  historyOfInjury: z.string().nullable().optional(),
  subsequentTreatment: z.string().nullable().optional(),
  currentSubjectiveComplaint: z.string().nullable().optional(),
  pastMedicalHistory: z.string().nullable().optional(),
  pastSurgicalHistory: z.string().nullable().optional(),
  medications: z.string().nullable().optional(),
  allergies: z.string().nullable().optional(),
  socialHistory: z.object({
    tobacco: z.string().optional(),
    alcohol: z.string().optional(),
    recreationalDrugs: z.string().optional(),
  }).nullable().optional(),
  activitiesOfDailyLiving: z.string().nullable().optional(),
  jobDescription: z.string().nullable().optional(),
  dateOfInjury: z.string().nullable().optional(),
  employer: z.string().nullable().optional(),
  occupation: z.string().nullable().optional(),
  claimNumber: z.string().nullable().optional(),
  insuranceCarrier: z.string().nullable().optional(),
  status: z.string().default("pending"),
  usedInSessionId: z.string().nullable().optional(),
  reviewedAt: z.date().nullable().optional(),
  createdAt: z.date(),
});

export type PatientHistoryIntake = z.infer<typeof patientHistoryIntakeSchema>;
export type InsertPatientHistoryIntake = Omit<PatientHistoryIntake, "id" | "createdAt">;

export const careTeamMemberSchema = z.object({
  id: z.string(),
  userId: z.string(),
  memberUserId: z.string(),
  memberEmail: z.string().email(),
  memberName: z.string(),
  memberSpecialty: z.string().optional(),
  memberRole: z.string(),
  permissionLevel: z.enum(["view_only", "comment", "edit", "full_access"]).default("view_only"),
  canComment: z.boolean().default(true),
  canEditNotes: z.boolean().default(false),
  canViewBilling: z.boolean().default(false),
  status: z.enum(["active", "inactive", "suspended"]).default("active"),
  addedAt: z.date(),
  lastAccessAt: z.date().optional(),
  createdAt: z.date(),
});

export const careTeamInvitationSchema = z.object({
  id: z.string(),
  inviterId: z.string(),
  inviterName: z.string(),
  inviterEmail: z.string().email(),
  inviteeEmail: z.string().email(),
  inviteeName: z.string().optional(),
  role: z.string(),
  permissionLevel: z.enum(["view_only", "comment", "edit", "full_access"]).default("view_only"),
  message: z.string().optional(),
  status: z.enum(["pending", "accepted", "rejected", "expired"]).default("pending"),
  expiresAt: z.date(),
  acceptedAt: z.date().optional(),
  rejectedAt: z.date().optional(),
  createdAt: z.date(),
});

export const caseCommentSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  patientId: z.string(),
  userId: z.string(),
  userEmail: z.string().email(),
  userName: z.string(),
  userSpecialty: z.string().optional(),
  comment: z.string().min(1, "Comment cannot be empty"),
  commentType: z.enum(["general", "clinical", "billing", "question", "recommendation"]).default("general"),
  isPrivate: z.boolean().default(false),
  parentCommentId: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const sharedPatientAccessSchema = z.object({
  id: z.string(),
  patientId: z.string(),
  ownerId: z.string(),
  sharedWithUserId: z.string(),
  sharedWithEmail: z.string().email(),
  permissionLevel: z.enum(["view_only", "comment", "edit"]).default("view_only"),
  canComment: z.boolean().default(true),
  canViewAllSessions: z.boolean().default(true),
  specificSessionIds: z.array(z.string()).optional(),
  expiresAt: z.date().optional(),
  sharedAt: z.date(),
  lastAccessedAt: z.date().optional(),
  revokedAt: z.date().optional(),
  createdAt: z.date(),
});

export const patientOutcomeSchema = z.object({
  id: z.string(),
  userId: z.string(),
  patientId: z.string(),
  sessionId: z.string().optional(),
  treatmentType: z.string(),
  diagnosis: z.string(),
  diagnosisICD: z.string().optional(),
  procedure: z.string().optional(),
  procedureCPT: z.string().optional(),
  outcomeDate: z.date(),
  followUpWeeks: z.number(),
  painLevelBefore: z.number().optional(),
  painLevelAfter: z.number(),
  functionalStatus: z.enum(["excellent", "good", "fair", "poor", "declined"]),
  returnedToWork: z.boolean().optional(),
  patientSatisfaction: z.number().min(1).max(5).optional(),
  complications: z.string().optional(),
  reoperation: z.boolean().default(false),
  notes: z.string().optional(),
  anonymizedData: z.any().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const treatmentProtocolSchema = z.object({
  id: z.string(),
  userId: z.string(),
  patientId: z.string(),
  sessionId: z.string(),
  diagnosis: z.string(),
  diagnosisICD: z.string().optional(),
  treatmentPlan: z.string(),
  treatmentType: z.string(),
  mtusCompliant: z.boolean().default(true),
  rationale: z.string().optional(),
  expectedOutcome: z.string().optional(),
  alternativesConsidered: z.array(z.string()).optional(),
  outcomeId: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const physicianDecisionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  patientId: z.string(),
  sessionId: z.string(),
  clinicalScenario: z.any(),
  decisionType: z.string(),
  decisionMade: z.string(),
  influencingFactors: z.array(z.string()).optional(),
  patientAge: z.number().optional(),
  patientGender: z.string().optional(),
  injuryDuration: z.string().optional(),
  priorTreatments: z.array(z.string()).optional(),
  comorbidities: z.array(z.string()).optional(),
  outcomeId: z.string().optional(),
  decisionQuality: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const appointmentSchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileId: z.string().optional(),
  patientId: z.string().optional(),
  patientName: z.string(),
  patientPhone: z.string(),
  patientEmail: z.string().optional(),
  dateOfBirth: z.string().optional(),
  appointmentType: z.string(),
  appointmentDate: z.date(),
  duration: z.number(),
  status: z.string(),
  chiefComplaint: z.string().optional(),
  notes: z.string().optional(),
  patientAddress: z.string().optional(),
  caseType: z.string().optional(),
  attorneyName: z.string().optional(),
  attorneyPhone: z.string().optional(),
  attorneyFirm: z.string().optional(),
  caseManagerName: z.string().optional(),
  caseManagerPhone: z.string().optional(),
  claimNumber: z.string().optional(),
  insuranceProvider: z.string().optional(),
  scheduledBy: z.string(),
  callLogId: z.string().optional(),
  confirmationSent: z.boolean(),
  reminderSent: z.boolean(),
  staffReviewed: z.boolean(),
  staffReviewedBy: z.string().optional(),
  staffReviewedAt: z.date().optional(),
  staffNotes: z.string().optional(),
  cancellationReason: z.string().optional(),
  checkedInAt: z.date().optional().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const checkinDocumentSchema = z.object({
  id: z.string(),
  appointmentId: z.string(),
  documentType: z.string(),
  fileName: z.string(),
  mimeType: z.string(),
  fileData: z.string(),
  uploadedAt: z.date(),
});

export const scheduleAvailabilitySchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileId: z.string().optional(),
  dayOfWeek: z.number(),
  startTime: z.string(),
  endTime: z.string(),
  slotDuration: z.number(),
  appointmentTypes: z.array(z.string()).optional(),
  isActive: z.boolean(),
  specificDate: z.string().nullable().optional(),
  effectiveStartDate: z.date().optional(),
  effectiveEndDate: z.date().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const scheduleBlockoutSchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileId: z.string().optional(),
  startDateTime: z.date(),
  endDateTime: z.date(),
  reason: z.string().optional(),
  blockType: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const voiceCallLogSchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileId: z.string().optional(),
  callSid: z.string().optional(),
  callerNumber: z.string(),
  callerName: z.string().optional(),
  callDuration: z.number(),
  callStatus: z.string(),
  callTranscript: z.string().optional(),
  callSummary: z.string().optional(),
  appointmentScheduled: z.boolean(),
  appointmentId: z.string().optional(),
  escalatedToStaff: z.boolean(),
  escalationReason: z.string().optional(),
  aiConfidence: z.number().optional(),
  errorOccurred: z.boolean(),
  errorMessage: z.string().optional(),
  metadata: z.any().optional(),
  createdAt: z.date(),
});

export const appointmentTypeSchema = z.object({
  id: z.string(),
  userId: z.string().optional(),
  profileId: z.string().optional(),
  name: z.string(),
  displayName: z.string(),
  description: z.string().optional(),
  duration: z.number(),
  color: z.string(),
  requiresReview: z.boolean(),
  allowAIScheduling: z.boolean(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const noteExportTemplateHeaderSchema = z.object({
  field: z.string(),
  label: z.string(),
  included: z.boolean(),
  order: z.number(),
});

export const noteExportTemplateSchema = z.object({
  id: z.string(),
  userId: z.string(),
  profileId: z.string().optional(),
  name: z.string(),
  description: z.string().optional(),
  headers: z.array(noteExportTemplateHeaderSchema),
  isDefault: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const signupSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

// Type exports from Drizzle tables
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type UserProfile = typeof userProfiles.$inferSelect;
export type InsertUserProfile = typeof userProfiles.$inferInsert;
export type ClinicSettings = typeof clinicSettings.$inferSelect;
export type InsertClinicSettings = typeof clinicSettings.$inferInsert;
export type Patient = typeof patients.$inferSelect;
export type InsertPatient = typeof patients.$inferInsert;
export type ProcedureTemplate = typeof procedureTemplates.$inferSelect;
export type InsertProcedureTemplate = typeof procedureTemplates.$inferInsert;
export type ClinicNoteHeader = typeof clinicNoteHeaders.$inferSelect;
export type InsertClinicNoteHeader = typeof clinicNoteHeaders.$inferInsert;
export type TranscriptionSession = typeof transcriptionSessions.$inferSelect;
export type InsertTranscriptionSession = typeof transcriptionSessions.$inferInsert;
export type Transcription = typeof transcriptions.$inferSelect;
export type InsertTranscription = typeof transcriptions.$inferInsert;
export type SoapNote = typeof soapNotes.$inferSelect;
export type InsertSoapNote = typeof soapNotes.$inferInsert;
export type WritingStyleProfile = typeof writingStyleProfiles.$inferSelect;
export type InsertWritingStyleProfile = typeof writingStyleProfiles.$inferInsert;
export type ContractTemplate = typeof contractTemplates.$inferSelect;
export type InsertContractTemplate = typeof contractTemplates.$inferInsert;
export type ContractAcceptance = typeof contractAcceptances.$inferSelect;
export type InsertContractAcceptance = typeof contractAcceptances.$inferInsert;
export type ContractVersion = typeof contractVersions.$inferSelect;
export type InsertContractVersion = typeof contractVersions.$inferInsert;
export type AuthSession = z.infer<typeof authSessionSchema>;
export type UploadedMedicalRecord = typeof uploadedMedicalRecords.$inferSelect;
export type InsertUploadedMedicalRecord = typeof uploadedMedicalRecords.$inferInsert;
export type LabResult = typeof labResults.$inferSelect;
export type InsertLabResult = typeof labResults.$inferInsert;
export type Notification = typeof notifications.$inferSelect;
export type InsertNotification = typeof notifications.$inferInsert;
export type NotificationPreferences = typeof notificationPreferences.$inferSelect;
export type InsertNotificationPreferences = typeof notificationPreferences.$inferInsert;
export type TreatmentRecommendation = typeof treatmentRecommendations.$inferSelect;
export type InsertTreatmentRecommendation = typeof treatmentRecommendations.$inferInsert;
export type CareTeamMember = typeof careTeamMembers.$inferSelect;
export type InsertCareTeamMember = typeof careTeamMembers.$inferInsert;
export type CareTeamInvitation = typeof careTeamInvitations.$inferSelect;
export type InsertCareTeamInvitation = typeof careTeamInvitations.$inferInsert;
export type CaseComment = typeof caseComments.$inferSelect;
export type InsertCaseComment = typeof caseComments.$inferInsert;
export type SharedPatientAccess = typeof sharedPatientAccess.$inferSelect;
export type InsertSharedPatientAccess = typeof sharedPatientAccess.$inferInsert;
export type PatientOutcome = typeof patientOutcomes.$inferSelect;
export type InsertPatientOutcome = typeof patientOutcomes.$inferInsert;
export type TreatmentProtocol = typeof treatmentProtocols.$inferSelect;
export type InsertTreatmentProtocol = typeof treatmentProtocols.$inferInsert;
export type PhysicianDecision = typeof physicianDecisions.$inferSelect;
export type InsertPhysicianDecision = typeof physicianDecisions.$inferInsert;
export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = typeof appointments.$inferInsert;
export type CheckinDocument = typeof checkinDocuments.$inferSelect;
export type InsertCheckinDocument = typeof checkinDocuments.$inferInsert;
export type ScheduleAvailability = typeof scheduleAvailability.$inferSelect;
export type InsertScheduleAvailability = typeof scheduleAvailability.$inferInsert;
export type ScheduleBlockout = typeof scheduleBlockouts.$inferSelect;
export type InsertScheduleBlockout = typeof scheduleBlockouts.$inferInsert;
export type VoiceCallLog = typeof voiceCallLogs.$inferSelect;
export type InsertVoiceCallLog = typeof voiceCallLogs.$inferInsert;
export type AppointmentType = typeof appointmentTypes.$inferSelect;
export type InsertAppointmentType = typeof appointmentTypes.$inferInsert;
export type NoteExportTemplate = typeof noteExportTemplates.$inferSelect;
export type InsertNoteExportTemplate = typeof noteExportTemplates.$inferInsert;
export type NoteExportTemplateHeader = z.infer<typeof noteExportTemplateHeaderSchema>;
export type PatientComment = typeof patientComments.$inferSelect;
export type InsertPatientComment = typeof patientComments.$inferInsert;

// Additional Zod insert schemas for backward compatibility
export const insertPatientSchema = patientSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertSessionSchema = transcriptionSessionSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSession = z.infer<typeof insertSessionSchema>;
export const insertTranscriptionSchema = transcriptionSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertSoapNoteSchema = soapNoteSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertWritingStyleProfileSchema = writingStyleProfileSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertUserProfileSchema = userProfileSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertClinicSettingsSchema = clinicSettingsSchema.omit({ id: true, userId: true, createdAt: true, updatedAt: true });
export const insertContractTemplateSchema = contractTemplateSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertContractAcceptanceSchema = contractAcceptanceSchema.omit({ id: true, createdAt: true });
export const insertContractVersionSchema = contractVersionSchema.omit({ id: true, createdAt: true });
export const insertTemplateSchema = z.object({
  userId: z.string().optional(),
  profileId: z.string().optional(),
  name: z.string(),
  description: z.string(),
  category: z.string(),
  content: z.string(),
  isDefault: z.boolean().default(false),
  isCustom: z.boolean().default(false),
});

export const insertUploadedMedicalRecordSchema = uploadedMedicalRecordSchema.omit({ id: true });
export const insertLabResultSchema = labResultSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertNotificationSchema = notificationSchema.omit({ id: true, createdAt: true });
export const insertNotificationPreferencesSchema = notificationPreferencesSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertCareTeamMemberSchema = careTeamMemberSchema.omit({ id: true, createdAt: true, addedAt: true });
export const insertCareTeamInvitationSchema = careTeamInvitationSchema.omit({ id: true, createdAt: true });
export const insertCaseCommentSchema = caseCommentSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertSharedPatientAccessSchema = sharedPatientAccessSchema.omit({ id: true, createdAt: true, sharedAt: true });
export const insertPatientOutcomeSchema = patientOutcomeSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertTreatmentProtocolSchema = treatmentProtocolSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertPhysicianDecisionSchema = physicianDecisionSchema.omit({ id: true, createdAt: true, updatedAt: true });

// API validation schemas (restrict what users can send in requests)
export const createCareTeamInvitationApiSchema = z.object({
  inviteeEmail: z.string().email(),
  inviteeName: z.string().min(1),
  specialization: z.string().optional(),
  role: z.enum(["primary_care", "specialist", "consultant", "resident"]),
  permissions: z.array(z.string()).min(1),
  message: z.string().optional()
});

export const updateCareTeamMemberApiSchema = z.object({
  permissions: z.array(z.string()).optional(),
  specialization: z.string().optional(),
  role: z.enum(["primary_care", "specialist", "consultant", "resident"]).optional()
});

export const createCaseCommentApiSchema = z.object({
  patientId: z.string(),
  comment: z.string().min(1),
  isPrivate: z.boolean().optional(),
  mentionedUserIds: z.array(z.string()).optional()
});

export const updateCaseCommentApiSchema = z.object({
  comment: z.string().min(1).optional()
});

export const sharePatientApiSchema = z.object({
  sharedWithUserId: z.string(),
  sharedWithName: z.string().min(1),
  sharedWithEmail: z.string().email(),
  accessLevel: z.enum(["view", "comment", "edit"]),
  notes: z.string().optional()
});

export const updateSharedPatientAccessApiSchema = z.object({
  accessLevel: z.enum(["view", "comment", "edit"]).optional(),
  notes: z.string().optional()
});

export const addCareTeamMemberApiSchema = z.object({
  memberUserId: z.string(),
  memberName: z.string().min(1),
  memberEmail: z.string().email(),
  specialization: z.string().optional(),
  role: z.enum(["primary_care", "specialist", "consultant", "resident"]),
  permissions: z.array(z.string()).min(1)
});

// Outcome Tracking API Schemas
export const createPatientOutcomeApiSchema = z.object({
  patientId: z.string(),
  sessionId: z.string().optional(),
  treatmentType: z.string().min(1),
  diagnosis: z.string().min(1),
  diagnosisICD: z.string().optional(),
  procedure: z.string().optional(),
  procedureCPT: z.string().optional(),
  outcomeDate: z.string(),
  followUpWeeks: z.number().min(0),
  painLevelBefore: z.number().min(0).max(10).optional(),
  painLevelAfter: z.number().min(0).max(10),
  functionalStatus: z.enum(["excellent", "good", "fair", "poor", "declined"]),
  returnedToWork: z.boolean().optional(),
  patientSatisfaction: z.number().min(1).max(5).optional(),
  complications: z.string().optional(),
  reoperation: z.boolean().optional(),
  notes: z.string().optional(),
});

export const updatePatientOutcomeApiSchema = createPatientOutcomeApiSchema.partial();

export const createTreatmentProtocolApiSchema = z.object({
  patientId: z.string(),
  sessionId: z.string(),
  diagnosis: z.string().min(1),
  diagnosisICD: z.string().optional(),
  treatmentPlan: z.string().min(1),
  treatmentType: z.string().min(1),
  mtusCompliant: z.boolean().optional(),
  rationale: z.string().optional(),
  expectedOutcome: z.string().optional(),
  alternativesConsidered: z.array(z.string()).optional(),
  outcomeId: z.string().optional(),
});

export const createPhysicianDecisionApiSchema = z.object({
  patientId: z.string(),
  sessionId: z.string(),
  clinicalScenario: z.any(),
  decisionType: z.string().min(1),
  decisionMade: z.string().min(1),
  influencingFactors: z.array(z.string()).optional(),
  patientAge: z.number().optional(),
  patientGender: z.string().optional(),
  injuryDuration: z.string().optional(),
  priorTreatments: z.array(z.string()).optional(),
  comorbidities: z.array(z.string()).optional(),
  outcomeId: z.string().optional(),
  decisionQuality: z.string().optional(),
});

// Scheduling API Schemas
export const createAppointmentApiSchema = z.object({
  patientId: z.string().optional(),
  patientName: z.string().min(1),
  patientPhone: z.string().min(1),
  patientEmail: z.string().email().optional(),
  dateOfBirth: z.string().optional(),
  appointmentType: z.string().min(1),
  appointmentDate: z.string(),
  duration: z.number().min(15).optional(),
  chiefComplaint: z.string().optional(),
  notes: z.string().optional(),
  patientAddress: z.string().optional(),
  caseType: z.string().optional(),
  attorneyName: z.string().optional(),
  attorneyPhone: z.string().optional(),
  attorneyFirm: z.string().optional(),
  caseManagerName: z.string().optional(),
  caseManagerPhone: z.string().optional(),
  claimNumber: z.string().optional(),
  insuranceProvider: z.string().optional(),
  callLogId: z.string().optional(),
});

export const updateAppointmentApiSchema = z.object({
  status: z.enum(["scheduled", "confirmed", "completed", "cancelled", "no_show"]).optional(),
  appointmentDate: z.string().optional(),
  chiefComplaint: z.string().optional(),
  notes: z.string().optional(),
  patientAddress: z.string().optional(),
  caseType: z.string().optional(),
  attorneyName: z.string().optional(),
  attorneyPhone: z.string().optional(),
  attorneyFirm: z.string().optional(),
  caseManagerName: z.string().optional(),
  caseManagerPhone: z.string().optional(),
  claimNumber: z.string().optional(),
  insuranceProvider: z.string().optional(),
  staffReviewed: z.boolean().optional(),
  staffNotes: z.string().optional(),
  cancellationReason: z.string().optional(),
  confirmationSent: z.boolean().optional(),
  reminderSent: z.boolean().optional(),
  checkedInAt: z.string().optional().nullable(),
});

export const createScheduleAvailabilityApiSchema = z.object({
  dayOfWeek: z.number().min(0).max(6),
  startTime: z.string(),
  endTime: z.string(),
  slotDuration: z.number().min(15).optional(),
  appointmentTypes: z.array(z.string()).optional(),
  effectiveStartDate: z.string().optional(),
  effectiveEndDate: z.string().optional(),
});

export const createScheduleBlockoutApiSchema = z.object({
  startDateTime: z.string(),
  endDateTime: z.string(),
  reason: z.string().optional(),
  blockType: z.enum(["vacation", "meeting", "surgery", "other"]),
});

export const createVoiceCallLogApiSchema = z.object({
  callSid: z.string().optional(),
  callerNumber: z.string().min(1),
  callerName: z.string().optional(),
  callDuration: z.number().min(0),
  callStatus: z.enum(["completed", "no_answer", "busy", "failed", "cancelled"]),
  callTranscript: z.string().optional(),
  callSummary: z.string().optional(),
  appointmentScheduled: z.boolean().optional(),
  appointmentId: z.string().optional(),
  escalatedToStaff: z.boolean().optional(),
  escalationReason: z.string().optional(),
  aiConfidence: z.number().min(0).max(1).optional(),
  errorOccurred: z.boolean().optional(),
  errorMessage: z.string().optional(),
  metadata: z.any().optional(),
});

export const createAppointmentTypeApiSchema = z.object({
  name: z.string().min(1),
  displayName: z.string().min(1),
  description: z.string().optional(),
  duration: z.number().min(15),
  color: z.string().optional(),
  requiresReview: z.boolean().optional(),
  allowAIScheduling: z.boolean().optional(),
});

export const createNoteExportTemplateApiSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  headers: z.array(noteExportTemplateHeaderSchema),
  isDefault: z.boolean().optional(),
});

export const insertAppointmentSchema = appointmentSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertCheckinDocumentSchema = checkinDocumentSchema.omit({ id: true, uploadedAt: true });
export const insertScheduleAvailabilitySchema = scheduleAvailabilitySchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertScheduleBlockoutSchema = scheduleBlockoutSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertVoiceCallLogSchema = voiceCallLogSchema.omit({ id: true, createdAt: true });
export const insertAppointmentTypeSchema = appointmentTypeSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertNoteExportTemplateSchema = noteExportTemplateSchema.omit({ id: true, createdAt: true, updatedAt: true });

// ======================
// BILLING AGENT SYSTEM
// ======================

// Billing Payers (Insurance carriers, claims administrators)
export const billingPayers = pgTable("billing_payers", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  type: text("type").default("claims_administrator"), // claims_administrator, insurance, self_insured
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),
  phone: text("phone"),
  fax: text("fax"),
  email: text("email"),
  ediPayerId: text("edi_payer_id"), // Electronic Data Interchange payer ID
  avgDaysToPay: integer("avg_days_to_pay"),
  paymentRating: text("payment_rating"), // A, B, C, D, F based on performance
  totalBilled: real("total_billed").default(0),
  totalPaid: real("total_paid").default(0),
  totalDenied: real("total_denied").default(0),
  notes: text("notes"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Billing Bills
export const billingBills = pgTable("billing_bills", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id").notNull(),
  soapNoteId: text("soap_note_id"),
  payerId: text("payer_id"),
  claimNumber: text("claim_number"),
  billNumber: text("bill_number").notNull(), // Auto-generated unique bill number
  dateOfService: timestamp("date_of_service").notNull(),
  dateSubmitted: timestamp("date_submitted"),
  status: text("status").default("draft"), // draft, pending, submitted, paid, partial, denied, appealed
  // Procedure codes and charges
  cptCodes: jsonb("cpt_codes").$type<Array<{code: string, description: string, units: number, chargeAmount: number, allowedAmount: number}>>(),
  icdCodes: jsonb("icd_codes").$type<string[]>(),
  totalCharged: real("total_charged").default(0),
  totalAllowed: real("total_allowed").default(0),
  totalPaid: real("total_paid").default(0),
  adjustmentAmount: real("adjustment_amount").default(0),
  balanceDue: real("balance_due").default(0),
  // Submission tracking
  submissionMethod: text("submission_method"), // electronic, paper, fax
  submissionReference: text("submission_reference"),
  ediStatus: text("edi_status"), // accepted, rejected, pending
  // Payment tracking
  paymentDueDate: timestamp("payment_due_date"),
  daysOutstanding: integer("days_outstanding").default(0),
  lastPaymentDate: timestamp("last_payment_date"),
  // Denial info
  denialReason: text("denial_reason"),
  denialCode: text("denial_code"),
  denialDate: timestamp("denial_date"),
  // Provider info
  renderingProviderNpi: text("rendering_provider_npi"),
  billingProviderNpi: text("billing_provider_npi"),
  placeOfService: text("place_of_service").default("11"), // 11 = Office
  // Additional fields
  notes: text("notes"),
  attachments: jsonb("attachments").$type<string[]>(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Billing Payments
export const billingPayments = pgTable("billing_payments", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  billId: text("bill_id").notNull(),
  payerId: text("payer_id"),
  paymentDate: timestamp("payment_date").notNull(),
  paymentAmount: real("payment_amount").notNull(),
  paymentMethod: text("payment_method"), // check, eft, credit_card
  checkNumber: text("check_number"),
  eftReference: text("eft_reference"),
  eobReference: text("eob_reference"), // Explanation of Benefits reference
  // Payment breakdown by CPT code
  paymentDetails: jsonb("payment_details").$type<Array<{cptCode: string, chargedAmount: number, allowedAmount: number, paidAmount: number, adjustmentReason: string}>>(),
  adjustmentCodes: jsonb("adjustment_codes").$type<Array<{code: string, amount: number, description: string}>>(),
  // Status
  status: text("status").default("posted"), // pending, posted, voided
  isUnderpayment: boolean("is_underpayment").default(false),
  underpaymentAmount: real("underpayment_amount").default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Billing Appeals
export const billingAppeals = pgTable("billing_appeals", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  billId: text("bill_id").notNull(),
  paymentId: text("payment_id"), // If appealing a specific payment
  appealType: text("appeal_type").notNull(), // denial, underpayment, late_payment
  appealReason: text("appeal_reason").notNull(),
  appealAmount: real("appeal_amount").notNull(), // Amount being disputed
  originalAmount: real("original_amount").notNull(),
  status: text("status").default("draft"), // draft, submitted, pending, won, lost, partial
  // Submission tracking
  dateSubmitted: timestamp("date_submitted"),
  submissionMethod: text("submission_method"), // electronic, paper, fax, ibr
  submissionReference: text("submission_reference"),
  // Deadlines
  appealDeadline: timestamp("appeal_deadline"),
  ibrDeadline: timestamp("ibr_deadline"), // Independent Bill Review deadline
  // Resolution
  dateResolved: timestamp("date_resolved"),
  resolutionAmount: real("resolution_amount"),
  resolutionNotes: text("resolution_notes"),
  // Supporting documentation
  supportingDocuments: jsonb("supporting_documents").$type<string[]>(),
  argumentText: text("argument_text"), // The actual appeal letter content
  // CA Workers' Comp specific
  ibrFiled: boolean("ibr_filed").default(false),
  ibrCaseNumber: text("ibr_case_number"),
  ibrDecision: text("ibr_decision"),
  // Tracking
  daysOpen: integer("days_open").default(0),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// California Workers' Comp Fee Schedule
export const billingFeeSchedule = pgTable("billing_fee_schedule", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  cptCode: text("cpt_code").notNull(),
  description: text("description").notNull(),
  category: text("category"), // E&M, Surgery, Radiology, etc.
  baseRate: real("base_rate").notNull(), // Base Medicare rate
  conversionFactor: real("conversion_factor").default(1.2), // CA WC multiplier (120% of Medicare)
  allowedAmount: real("allowed_amount").notNull(), // Final calculated amount
  rvu: real("rvu"), // Relative Value Unit
  facilityRate: real("facility_rate"),
  nonFacilityRate: real("non_facility_rate"),
  effectiveDate: timestamp("effective_date").notNull(),
  expirationDate: timestamp("expiration_date"),
  modifier: text("modifier"), // 25, 26, TC, etc.
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Billing Tasks/Reminders
export const billingTasks = pgTable("billing_tasks", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  billId: text("bill_id"),
  appealId: text("appeal_id"),
  patientId: text("patient_id"),
  taskType: text("task_type").notNull(), // submit_bill, follow_up, appeal, ibr_deadline, payment_due
  title: text("title").notNull(),
  description: text("description"),
  dueDate: timestamp("due_date").notNull(),
  priority: text("priority").default("normal"), // low, normal, high, urgent
  status: text("status").default("pending"), // pending, in_progress, completed, cancelled
  completedAt: timestamp("completed_at"),
  completedBy: text("completed_by"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ERA/EOB Import Records
export const billingEraImports = pgTable("billing_era_imports", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(), // era_835, eob_manual, eob_scan
  payerName: text("payer_name"),
  payerId: text("payer_id"),
  checkNumber: text("check_number"),
  checkDate: timestamp("check_date"),
  checkAmount: real("check_amount"),
  paymentDate: timestamp("payment_date"),
  totalClaimsCount: integer("total_claims_count").default(0),
  matchedClaimsCount: integer("matched_claims_count").default(0),
  totalPaidAmount: real("total_paid_amount").default(0),
  totalAdjustedAmount: real("total_adjusted_amount").default(0),
  status: text("status").default("pending"), // pending, processing, completed, error
  errorMessage: text("error_message"),
  rawContent: text("raw_content"), // Store raw ERA 835 content
  parsedData: jsonb("parsed_data"), // Parsed claim-level data
  processedAt: timestamp("processed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ERA Line Item Details (individual claim payments)
export const billingEraLineItems = pgTable("billing_era_line_items", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  eraImportId: text("era_import_id").notNull(),
  billId: text("bill_id"), // Matched bill ID (null if unmatched)
  patientName: text("patient_name"),
  patientAccountNumber: text("patient_account_number"),
  claimNumber: text("claim_number"),
  serviceDate: timestamp("service_date"),
  cptCode: text("cpt_code"),
  modifiers: text("modifiers"),
  billedAmount: real("billed_amount"),
  allowedAmount: real("allowed_amount"),
  paidAmount: real("paid_amount"),
  adjustmentAmount: real("adjustment_amount"),
  adjustmentReasonCode: text("adjustment_reason_code"), // CO-45, PR-1, etc.
  adjustmentDescription: text("adjustment_description"),
  patientResponsibility: real("patient_responsibility").default(0),
  remarkCodes: text("remark_codes"), // N130, M144, etc.
  remarkDescriptions: text("remark_descriptions"),
  matchStatus: text("match_status").default("unmatched"), // matched, unmatched, multiple_matches
  isPosted: boolean("is_posted").default(false),
  postedAt: timestamp("posted_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// E-Billing Submission History
export const billingSubmissions = pgTable("billing_submissions", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  billId: text("bill_id").notNull(),
  payerId: text("payer_id"),
  submissionType: text("submission_type").notNull(), // initial, corrected, void
  submissionMethod: text("submission_method").notNull(), // electronic, paper, fax
  // EDI/Clearinghouse info
  clearinghouse: text("clearinghouse"), // e.g., "Availity", "Trizetto", "Change Healthcare"
  ediTransactionId: text("edi_transaction_id"),
  ediControlNumber: text("edi_control_number"),
  edi837Content: text("edi_837_content"), // The actual EDI content if stored
  // Status tracking
  status: text("status").default("pending"), // pending, accepted, rejected, acknowledged, paid
  statusMessage: text("status_message"),
  responseCode: text("response_code"),
  responseMessage: text("response_message"),
  // Timestamps
  submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  acknowledgedAt: timestamp("acknowledged_at"),
  processedAt: timestamp("processed_at"),
  // Error handling
  errorCode: text("error_code"),
  errorDescription: text("error_description"),
  retryCount: integer("retry_count").default(0),
  lastRetryAt: timestamp("last_retry_at"),
  // Metadata
  submittedBy: text("submitted_by"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Second Review Requests - California Workers' Comp
// When a provider believes they were underpaid, they can request a Second Review
export const billingSecondReviews = pgTable("billing_second_reviews", {
  id: varchar("id").primaryKey().$defaultFn(() => `SR-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  billId: text("bill_id").notNull(),
  payerId: text("payer_id"),
  // Original claim info
  originalAmountBilled: real("original_amount_billed").notNull(),
  originalAmountPaid: real("original_amount_paid").notNull(),
  amountDisputed: real("amount_disputed").notNull(), // Difference being disputed
  // CPT codes being disputed
  disputedCptCodes: text("disputed_cpt_codes").array(), // e.g., ["99213", "97140"]
  disputedLineItems: jsonb("disputed_line_items"), // Detailed breakdown per line item
  // Reason for second review
  reviewReason: text("review_reason").notNull(), // fee_schedule_discrepancy, incorrect_modifier, missing_units, bundling_dispute, etc.
  reasonDescription: text("reason_description").notNull(), // Detailed explanation
  supportingDocumentation: text("supporting_documentation").array(), // Links to attachments
  // OMFS/Fee Schedule reference
  feeScheduleYear: integer("fee_schedule_year"), // Which OMFS year applies
  feeScheduleReference: text("fee_schedule_reference"), // Citation to specific OMFS section
  calculatedCorrectAmount: real("calculated_correct_amount"), // What provider calculates should have been paid
  // Status tracking
  status: text("status").default("draft"), // draft, submitted, under_review, approved, partially_approved, denied, closed
  statusReason: text("status_reason"),
  // Response from claims admin
  responseDate: timestamp("response_date"),
  responseAmount: real("response_amount"), // Additional amount paid after review
  responseNotes: text("response_notes"),
  // Deadlines - Must be within 90 days of EOR
  originalEorDate: timestamp("original_eor_date"), // Explanation of Review date
  deadlineDate: timestamp("deadline_date"), // 90 days from EOR
  submittedDate: timestamp("submitted_date"),
  // If denied, can escalate to IBR
  escalatedToIbr: boolean("escalated_to_ibr").default(false),
  ibrReferenceId: text("ibr_reference_id"),
  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Document Attachments for Bills and Appeals
export const billingDocuments = pgTable("billing_documents", {
  id: varchar("id").primaryKey().$defaultFn(() => `DOC-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  billId: text("bill_id"),
  appealId: text("appeal_id"),
  secondReviewId: text("second_review_id"),
  patientId: text("patient_id"),
  documentType: text("document_type").notNull(), // medical_record, eob, eor, authorization, imaging, lab, correspondence, other
  documentName: text("document_name").notNull(),
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),
  storageKey: text("storage_key"), // For file storage
  description: text("description"),
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
  uploadedBy: text("uploaded_by"),
});

// Zod Schemas for Billing
export const billingPayerSchema = createInsertSchema(billingPayers);
export const billingBillSchema = createInsertSchema(billingBills);
export const billingPaymentSchema = createInsertSchema(billingPayments);
export const billingAppealSchema = createInsertSchema(billingAppeals);
export const billingDocumentSchema = createInsertSchema(billingDocuments).omit({ id: true, uploadedAt: true });
export const billingFeeScheduleSchema = createInsertSchema(billingFeeSchedule);
export const billingTaskSchema = createInsertSchema(billingTasks);
export const billingSubmissionSchema = createInsertSchema(billingSubmissions);
export const billingSecondReviewSchema = createInsertSchema(billingSecondReviews);

// Insert schemas
export const insertBillingPayerSchema = billingPayerSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertBillingBillSchema = billingBillSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertBillingPaymentSchema = billingPaymentSchema.omit({ id: true, createdAt: true });
export const insertBillingAppealSchema = billingAppealSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertBillingFeeScheduleSchema = billingFeeScheduleSchema.omit({ id: true, createdAt: true });
export const insertBillingTaskSchema = billingTaskSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertBillingSubmissionSchema = billingSubmissionSchema.omit({ id: true, createdAt: true });
export const insertBillingSecondReviewSchema = billingSecondReviewSchema.omit({ id: true, createdAt: true, updatedAt: true });

// Types
export type BillingPayer = typeof billingPayers.$inferSelect;
export type InsertBillingPayer = typeof billingPayers.$inferInsert;
export type BillingBill = typeof billingBills.$inferSelect;
export type InsertBillingBill = typeof billingBills.$inferInsert;
export type BillingPayment = typeof billingPayments.$inferSelect;
export type InsertBillingPayment = typeof billingPayments.$inferInsert;
export type BillingAppeal = typeof billingAppeals.$inferSelect;
export type InsertBillingAppeal = typeof billingAppeals.$inferInsert;
export type BillingFeeScheduleItem = typeof billingFeeSchedule.$inferSelect;
export type InsertBillingFeeScheduleItem = typeof billingFeeSchedule.$inferInsert;
export type BillingTask = typeof billingTasks.$inferSelect;
export type InsertBillingTask = typeof billingTasks.$inferInsert;
export type BillingSubmission = typeof billingSubmissions.$inferSelect;
export type InsertBillingSubmission = typeof billingSubmissions.$inferInsert;
export type BillingSecondReview = typeof billingSecondReviews.$inferSelect;
export type InsertBillingSecondReview = typeof billingSecondReviews.$inferInsert;

// API Schemas for Billing
export const createBillingPayerApiSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["claims_administrator", "insurance", "self_insured"]).optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zipCode: z.string().optional(),
  phone: z.string().optional(),
  fax: z.string().optional(),
  email: z.string().email().optional(),
  ediPayerId: z.string().optional(),
  notes: z.string().optional(),
});

export const createBillingBillApiSchema = z.object({
  patientId: z.string().min(1),
  soapNoteId: z.string().optional(),
  payerId: z.string().optional(),
  claimNumber: z.string().optional(),
  dateOfService: z.string(),
  cptCodes: z.array(z.object({
    code: z.string(),
    description: z.string(),
    units: z.number().min(1),
    chargeAmount: z.number(),
    allowedAmount: z.number(),
  })).optional(),
  icdCodes: z.array(z.string()).optional(),
  renderingProviderNpi: z.string().optional(),
  billingProviderNpi: z.string().optional(),
  placeOfService: z.string().optional(),
  notes: z.string().optional(),
});

export const updateBillingBillApiSchema = z.object({
  status: z.enum(["draft", "pending", "submitted", "paid", "partial", "denied", "appealed"]).optional(),
  payerId: z.string().optional(),
  dateSubmitted: z.string().optional(),
  submissionMethod: z.string().optional(),
  submissionReference: z.string().optional(),
  denialReason: z.string().optional(),
  denialCode: z.string().optional(),
  notes: z.string().optional(),
});

export const createBillingPaymentApiSchema = z.object({
  billId: z.string().min(1),
  payerId: z.string().optional(),
  paymentDate: z.string(),
  paymentAmount: z.number(),
  paymentMethod: z.enum(["check", "eft", "credit_card"]).optional(),
  checkNumber: z.string().optional(),
  eftReference: z.string().optional(),
  eobReference: z.string().optional(),
  paymentDetails: z.array(z.object({
    cptCode: z.string(),
    chargedAmount: z.number(),
    allowedAmount: z.number(),
    paidAmount: z.number(),
    adjustmentReason: z.string().optional(),
  })).optional(),
  notes: z.string().optional(),
});

export const createBillingAppealApiSchema = z.object({
  billId: z.string().min(1),
  paymentId: z.string().optional(),
  appealType: z.enum(["denial", "underpayment", "late_payment"]),
  appealReason: z.string().min(1),
  appealAmount: z.number(),
  originalAmount: z.number(),
  submissionMethod: z.enum(["electronic", "paper", "fax", "ibr"]).optional(),
  argumentText: z.string().optional(),
  notes: z.string().optional(),
});

export const updateBillingAppealApiSchema = z.object({
  status: z.enum(["draft", "submitted", "pending", "won", "lost", "partial"]).optional(),
  dateSubmitted: z.string().optional(),
  submissionReference: z.string().optional(),
  dateResolved: z.string().optional(),
  resolutionAmount: z.number().optional(),
  resolutionNotes: z.string().optional(),
  ibrFiled: z.boolean().optional(),
  ibrCaseNumber: z.string().optional(),
  ibrDecision: z.string().optional(),
  notes: z.string().optional(),
});

export const createBillingTaskApiSchema = z.object({
  billId: z.string().optional(),
  appealId: z.string().optional(),
  patientId: z.string().optional(),
  taskType: z.enum(["submit_bill", "follow_up", "appeal", "ibr_deadline", "payment_due"]),
  title: z.string().min(1),
  description: z.string().optional(),
  dueDate: z.string(),
  priority: z.enum(["low", "normal", "high", "urgent"]).optional(),
  notes: z.string().optional(),
});

// E-Billing Submission API Schema
export const submitBillElectronicallyApiSchema = z.object({
  billId: z.string().min(1),
  submissionType: z.enum(["initial", "corrected", "void"]).default("initial"),
  clearinghouse: z.enum(["direct", "availity", "trizetto", "change_healthcare"]).default("direct"),
});

// Second Review Request API Schema
export const createSecondReviewApiSchema = z.object({
  billId: z.string().min(1),
  disputedCptCodes: z.array(z.string()).optional(),
  reviewReason: z.enum([
    "fee_schedule_discrepancy",
    "incorrect_modifier",
    "missing_units",
    "bundling_dispute",
    "medical_necessity",
    "duplicate_denial",
    "timely_filing",
    "authorization_issue",
    "other"
  ]),
  reasonDescription: z.string().min(10, "Please provide a detailed explanation"),
  feeScheduleYear: z.number().optional(),
  feeScheduleReference: z.string().optional(),
  calculatedCorrectAmount: z.number().optional(),
  originalEorDate: z.string().optional(), // ISO date string
});

// Update Second Review API Schema
export const updateSecondReviewApiSchema = z.object({
  status: z.enum(["draft", "submitted", "under_review", "approved", "partially_approved", "denied", "closed"]).optional(),
  statusReason: z.string().optional(),
  responseDate: z.string().optional(),
  responseAmount: z.number().optional(),
  responseNotes: z.string().optional(),
  escalatedToIbr: z.boolean().optional(),
  ibrReferenceId: z.string().optional(),
  reasonDescription: z.string().optional(),
  feeScheduleReference: z.string().optional(),
  calculatedCorrectAmount: z.number().optional(),
});

// Patient Alerts Table - allergies, drug interactions, clinical warnings
export const patientAlerts = pgTable("patient_alerts", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id").notNull(),
  alertType: text("alert_type").notNull(), // allergy, drug_interaction, clinical_warning, fall_risk, immunocompromised
  severity: text("severity").notNull(), // low, moderate, high, critical
  title: text("title").notNull(),
  description: text("description"),
  allergen: text("allergen"), // for allergy alerts
  reaction: text("reaction"), // allergic reaction description
  interactingDrugs: text("interacting_drugs"), // comma-separated drug names for interactions
  onsetDate: text("onset_date"),
  verifiedBy: text("verified_by"),
  verifiedAt: timestamp("verified_at"),
  isActive: boolean("is_active").default(true).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Patient Vitals Table - tracking vital signs over time
export const patientVitals = pgTable("patient_vitals", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id").notNull(),
  soapNoteId: text("soap_note_id"),
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
  recordedBy: text("recorded_by").notNull(),
  bloodPressureSystolic: integer("blood_pressure_systolic"),
  bloodPressureDiastolic: integer("blood_pressure_diastolic"),
  heartRate: integer("heart_rate"),
  respiratoryRate: integer("respiratory_rate"),
  temperature: real("temperature"),
  temperatureUnit: text("temperature_unit").default("F"), // F or C
  oxygenSaturation: integer("oxygen_saturation"),
  weight: real("weight"),
  weightUnit: text("weight_unit").default("lbs"), // lbs or kg
  height: real("height"),
  heightUnit: text("height_unit").default("in"), // in or cm
  bmi: real("bmi"),
  painLevel: integer("pain_level"), // 0-10 scale
  painLocation: text("pain_location"),
  bloodGlucose: integer("blood_glucose"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Patient Referrals Table - specialist referrals and consultations
export const patientReferrals = pgTable("patient_referrals", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id").notNull(),
  soapNoteId: text("soap_note_id"),
  referralDate: text("referral_date").notNull(),
  referringPhysician: text("referring_physician").notNull(),
  specialistName: text("specialist_name").notNull(),
  specialistSpecialty: text("specialist_specialty").notNull(),
  specialistPhone: text("specialist_phone"),
  specialistFax: text("specialist_fax"),
  specialistAddress: text("specialist_address"),
  reasonForReferral: text("reason_for_referral").notNull(),
  urgency: text("urgency").default("routine").notNull(), // routine, urgent, stat
  status: text("status").default("pending").notNull(), // pending, scheduled, completed, cancelled
  appointmentDate: text("appointment_date"),
  consultNotes: text("consult_notes"),
  followUpRequired: boolean("follow_up_required").default(false),
  authorizationRequired: boolean("authorization_required").default(false),
  authorizationNumber: text("authorization_number"),
  authorizationStatus: text("authorization_status"), // pending, approved, denied
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// DICOM Studies Table - medical imaging from patient CDs
export const dicomStudies = pgTable("dicom_studies", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  userId: text("user_id").notNull(),
  patientId: text("patient_id").notNull(),
  studyInstanceUID: text("study_instance_uid"),
  studyDate: text("study_date"),
  studyDescription: text("study_description"),
  modality: text("modality").notNull(), // CT, MR, XR, US, etc.
  bodyPart: text("body_part"), // Knee, Shoulder, Spine, etc.
  laterality: text("laterality"), // Left, Right, Bilateral
  institutionName: text("institution_name"),
  referringPhysician: text("referring_physician"),
  numberOfSeries: integer("number_of_series").default(0),
  numberOfImages: integer("number_of_images").default(0),
  patientName: text("patient_name"),
  patientBirthDate: text("patient_birth_date"),
  accessionNumber: text("accession_number"),
  notes: text("notes"),
  status: text("status").default("uploaded").notNull(), // uploaded, reviewed, archived
  uploadedAt: timestamp("uploaded_at").defaultNow().notNull(),
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: text("reviewed_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// DICOM Series Table - series within a study
export const dicomSeries = pgTable("dicom_series", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  studyId: text("study_id").notNull(),
  seriesInstanceUID: text("series_instance_uid"),
  seriesNumber: integer("series_number"),
  seriesDescription: text("series_description"),
  modality: text("modality"),
  bodyPartExamined: text("body_part_examined"),
  numberOfImages: integer("number_of_images").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// DICOM Images Table - individual images stored as base64 or file references
export const dicomImages = pgTable("dicom_images", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  studyId: text("study_id").notNull(),
  seriesId: text("series_id"),
  sopInstanceUID: text("sop_instance_uid"),
  instanceNumber: integer("instance_number"),
  imageData: text("image_data").notNull(), // Base64 encoded DICOM file
  fileName: text("file_name"),
  fileSize: integer("file_size"),
  rows: integer("rows"),
  columns: integer("columns"),
  windowCenter: real("window_center"),
  windowWidth: real("window_width"),
  rescaleIntercept: real("rescale_intercept"),
  rescaleSlope: real("rescale_slope"),
  photometricInterpretation: text("photometric_interpretation"),
  bitsAllocated: integer("bits_allocated"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Zod schemas for DICOM
export const dicomStudySchema = z.object({
  id: z.string(),
  userId: z.string(),
  patientId: z.string(),
  studyInstanceUID: z.string().optional(),
  studyDate: z.string().optional(),
  studyDescription: z.string().optional(),
  modality: z.string(),
  bodyPart: z.string().optional(),
  laterality: z.string().optional(),
  institutionName: z.string().optional(),
  referringPhysician: z.string().optional(),
  numberOfSeries: z.number().default(0),
  numberOfImages: z.number().default(0),
  patientName: z.string().optional(),
  patientBirthDate: z.string().optional(),
  accessionNumber: z.string().optional(),
  notes: z.string().optional(),
  status: z.enum(["uploaded", "reviewed", "archived"]).default("uploaded"),
  uploadedAt: z.date(),
  reviewedAt: z.date().optional(),
  reviewedBy: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const insertDicomStudySchema = createInsertSchema(dicomStudies).omit({ id: true, createdAt: true, updatedAt: true, uploadedAt: true });
export const insertDicomSeriesSchema = createInsertSchema(dicomSeries).omit({ id: true, createdAt: true });
export const insertDicomImageSchema = createInsertSchema(dicomImages).omit({ id: true, createdAt: true });

export type DicomStudy = typeof dicomStudies.$inferSelect;
export type InsertDicomStudy = typeof dicomStudies.$inferInsert;
export type DicomSeriesRecord = typeof dicomSeries.$inferSelect;
export type InsertDicomSeries = typeof dicomSeries.$inferInsert;
export type DicomImage = typeof dicomImages.$inferSelect;
export type InsertDicomImage = typeof dicomImages.$inferInsert;

// Zod schemas for patient alerts, vitals, and referrals
export const patientAlertSchema = z.object({
  id: z.string(),
  userId: z.string(),
  patientId: z.string(),
  alertType: z.enum(["allergy", "drug_interaction", "clinical_warning", "fall_risk", "immunocompromised", "other"]),
  severity: z.enum(["low", "moderate", "high", "critical"]),
  title: z.string(),
  description: z.string().optional(),
  allergen: z.string().optional(),
  reaction: z.string().optional(),
  interactingDrugs: z.string().optional(),
  onsetDate: z.string().optional(),
  verifiedBy: z.string().optional(),
  verifiedAt: z.date().optional(),
  isActive: z.boolean().default(true),
  notes: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const patientVitalSchema = z.object({
  id: z.string(),
  userId: z.string(),
  patientId: z.string(),
  soapNoteId: z.string().optional(),
  recordedAt: z.date(),
  recordedBy: z.string(),
  bloodPressureSystolic: z.number().optional(),
  bloodPressureDiastolic: z.number().optional(),
  heartRate: z.number().optional(),
  respiratoryRate: z.number().optional(),
  temperature: z.number().optional(),
  temperatureUnit: z.enum(["F", "C"]).default("F"),
  oxygenSaturation: z.number().optional(),
  weight: z.number().optional(),
  weightUnit: z.enum(["lbs", "kg"]).default("lbs"),
  height: z.number().optional(),
  heightUnit: z.enum(["in", "cm"]).default("in"),
  bmi: z.number().optional(),
  painLevel: z.number().min(0).max(10).optional(),
  painLocation: z.string().optional(),
  bloodGlucose: z.number().optional(),
  notes: z.string().optional(),
  createdAt: z.date(),
});

export const patientReferralSchema = z.object({
  id: z.string(),
  userId: z.string(),
  patientId: z.string(),
  soapNoteId: z.string().optional(),
  referralDate: z.string(),
  referringPhysician: z.string(),
  specialistName: z.string(),
  specialistSpecialty: z.string(),
  specialistPhone: z.string().optional(),
  specialistFax: z.string().optional(),
  specialistAddress: z.string().optional(),
  reasonForReferral: z.string(),
  urgency: z.enum(["routine", "urgent", "stat"]).default("routine"),
  status: z.enum(["pending", "scheduled", "completed", "cancelled"]).default("pending"),
  appointmentDate: z.string().optional(),
  consultNotes: z.string().optional(),
  followUpRequired: z.boolean().default(false),
  authorizationRequired: z.boolean().default(false),
  authorizationNumber: z.string().optional(),
  authorizationStatus: z.enum(["pending", "approved", "denied"]).optional(),
  notes: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// Insert schemas
export const insertPatientAlertSchema = createInsertSchema(patientAlerts).omit({ id: true, createdAt: true, updatedAt: true });
export const insertPatientVitalSchema = createInsertSchema(patientVitals).omit({ id: true, createdAt: true });
export const insertPatientReferralSchema = createInsertSchema(patientReferrals).omit({ id: true, createdAt: true, updatedAt: true });

// Types
export type PatientAlert = typeof patientAlerts.$inferSelect;
export type InsertPatientAlert = typeof patientAlerts.$inferInsert;
export type PatientVital = typeof patientVitals.$inferSelect;
export type InsertPatientVital = typeof patientVitals.$inferInsert;
export type PatientReferral = typeof patientReferrals.$inferSelect;
export type InsertPatientReferral = typeof patientReferrals.$inferInsert;

export const operativeNotes = pgTable("operative_notes", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  patientId: text("patient_id").notNull(),
  userId: text("user_id").notNull(),
  preoperativeDiagnosis: text("preoperative_diagnosis"),
  postoperativeDiagnosis: text("postoperative_diagnosis"),
  procedurePerformed: text("procedure_performed"),
  sideOfSurgery: text("side_of_surgery"),
  surgeonName: text("surgeon_name"),
  noteStyle: text("note_style").default("academic").notNull(),
  fullNote: text("full_note"),
  cptCodes: jsonb("cpt_codes").$type<string[]>(),
  icd10Codes: jsonb("icd10_codes").$type<string[]>(),
  billingAnalysis: text("billing_analysis"),
  rawTranscript: text("raw_transcript"),
  status: text("status").default("draft").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertOperativeNoteSchema = createInsertSchema(operativeNotes).omit({ id: true, createdAt: true, updatedAt: true });
export type OperativeNote = typeof operativeNotes.$inferSelect;
export type InsertOperativeNote = typeof operativeNotes.$inferInsert;
