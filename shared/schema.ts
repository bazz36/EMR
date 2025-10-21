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

export const uploadedMedicalRecords = pgTable("uploaded_medical_records", {
  id: varchar("id").primaryKey().$defaultFn(() => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`),
  patientId: text("patient_id").notNull(),
  userId: text("user_id").notNull(),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(),
  fileSize: integer("file_size").notNull(),
  fileUrl: text("file_url").notNull(),
  category: text("category").notNull(),
  extractionStatus: text("extraction_status").default("pending").notNull(),
  extractedData: jsonb("extracted_data"),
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
