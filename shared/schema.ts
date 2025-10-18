import { z } from "zod";

// Authentication and User Management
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

// ... and so on for the rest of the schemas

// Export types
export type User = z.infer<typeof userSchema>;
export type InsertUser = z.infer<typeof userSchema>;
export type UserProfile = z.infer<typeof userProfileSchema>;
export type InsertUserProfile = z.infer<typeof userProfileSchema>;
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

export type ProcedureTemplate = z.infer<typeof procedureTemplateSchema>;

// ... and so on for the rest of the types

export const authSessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  token: z.string(),
  expiresAt: z.date(),
  createdAt: z.date(),
});

export type AuthSession = z.infer<typeof authSessionSchema>;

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

export type Patient = z.infer<typeof patientSchema>;
export const insertPatientSchema = patientSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPatient = z.infer<typeof insertPatientSchema>;

export type TranscriptionSession = z.infer<typeof transcriptionSessionSchema>;
export const insertSessionSchema = transcriptionSessionSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSession = z.infer<typeof insertSessionSchema>;

export type Transcription = z.infer<typeof transcriptionSchema>;
export const insertTranscriptionSchema = transcriptionSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTranscription = z.infer<typeof insertTranscriptionSchema>;

export type SoapNote = z.infer<typeof soapNoteSchema>;
export const insertSoapNoteSchema = soapNoteSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type InsertSoapNote = z.infer<typeof insertSoapNoteSchema>;

// AI Style Learning - Writing Style Profiles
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

export type WritingStyleProfile = z.infer<typeof writingStyleProfileSchema>;
export const insertWritingStyleProfileSchema = writingStyleProfileSchema.omit({ id: true, createdAt: true, updatedAt: true });
export type InsertWritingStyleProfile = z.infer<typeof insertWritingStyleProfileSchema>;

export const resetPasswordSchema = z.object({
  token: z.string(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const insertUserProfileSchema = userProfileSchema.omit({ id: true, createdAt: true, updatedAt: true });

export const insertClinicSettingsSchema = clinicSettingsSchema.omit({ id: true, userId: true, createdAt: true, updatedAt: true });

// Contract Management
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

// Contract types
export type ContractTemplate = z.infer<typeof contractTemplateSchema>;
export type InsertContractTemplate = z.infer<typeof contractTemplateSchema>;
export type ContractAcceptance = z.infer<typeof contractAcceptanceSchema>;
export type InsertContractAcceptance = z.infer<typeof contractAcceptanceSchema>;
export type ContractVersion = z.infer<typeof contractVersionSchema>;
export type InsertContractVersion = z.infer<typeof contractVersionSchema>;

// Insert schemas for contracts
export const insertContractTemplateSchema = contractTemplateSchema.omit({ id: true, createdAt: true, updatedAt: true });
export const insertContractAcceptanceSchema = contractAcceptanceSchema.omit({ id: true, createdAt: true });
export const insertContractVersionSchema = contractVersionSchema.omit({ id: true, createdAt: true });
