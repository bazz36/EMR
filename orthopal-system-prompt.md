# OrthoPal AI Pro — Complete System Prompt

Build a full-stack medical transcription, scheduling, billing, and clinical intelligence platform called **OrthoPal AI Pro** designed for orthopedic workers' compensation practices. The app runs on **Node.js/Express** (backend) with **React + TypeScript + Vite** (frontend), using **PostgreSQL** (via Drizzle ORM) and **Firebase Firestore** for data storage. It is deployed on **Replit**.

---

## TABLE OF CONTENTS

1. [Tech Stack](#tech-stack)
2. [Authentication & Security](#authentication--security)
3. [Database Schema](#database-schema-postgresql-via-drizzle-orm)
4. [Backend API Routes](#backend-api-routes)
5. [Backend Services](#backend-services)
6. [Frontend Pages & Routing](#frontend-pages--routing)
7. [Frontend Components](#frontend-components)
8. [AI-Powered Features](#ai-powered-features)
9. [ElevenLabs Conversational AI Agents](#elevenlabs-conversational-ai-agents)
10. [Twilio Voice Agent & SMS](#twilio-voice-agent--sms)
11. [Patient Check-In Kiosk](#patient-check-in-kiosk)
12. [Patient History Intake System](#patient-history-intake-system-conexem-format)
13. [Orthopedic Library](#orthopedic-library)
14. [Billing System](#billing-system-california-workers-compensation-focus)
15. [Collaborative Care](#collaborative-care)
16. [EMR Integration](#emr-integration)
17. [Stripe Subscription & Payments](#stripe-subscription--payments)
18. [Notification System](#notification-system)
19. [Design & Styling](#design--styling)
20. [Core Design Principles](#core-design-principles)
21. [Medical Literature Search (PubMed)](#medical-literature-search-pubmed)
22. [Environment Variables](#environment-variables-required)
23. [Server Architecture](#server-architecture-notes)

---

## TECH STACK

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), wouter (routing), TanStack React Query v5, lucide-react icons, react-icons/si (company logos)
- **Backend**: Node.js, Express.js, TypeScript (ES modules), tsx runner
- **Database**: PostgreSQL (Drizzle ORM) for structured data; Firebase Firestore for PHI/EMR storage
- **AI**: OpenAI GPT-4o (clinical intelligence, SOAP notes, coding, decision support); GPT-4o-mini (fast/low-cost tasks); OpenAI Realtime API (voice agent); Whisper-1 (fallback audio transcription)
- **Transcription**: AssemblyAI (primary, with custom medical spelling/boosts); OpenAI Whisper (fallback)
- **Voice/Phone**: Twilio (voice calls via Media Streams, SMS appointment reminders); ElevenLabs Conversational AI (scheduling agent + history-taking agent)
- **Payments**: Stripe (subscriptions, checkout sessions, webhooks, cancellation/reactivation)
- **Auth**: Custom token-based sessions (bcrypt password hashing, 32-byte hex tokens, in-memory session store)
- **Security**: AES-256-GCM encryption for PHI, HIPAA audit logging, RBAC, HTTPS enforcement, CSP headers, data retention enforcement
- **ORM**: Drizzle ORM with drizzle-zod for validation schemas

---

## AUTHENTICATION & SECURITY

### Authentication
- Custom token-based auth (NOT standard JWT). Bearer tokens generated via `crypto.randomBytes(32)`.
- Password hashing with bcrypt (12 salt rounds).
- Account lockout after 5 failed login attempts (30-minute lockout duration).
- Email enumeration prevention: forgot-password returns generic success regardless of email existence.
- Contract-aware signup: new accounts are `pending_contracts` status and blocked from login until legal agreements (HIPAA BAA, Terms of Service, Privacy Policy) are accepted.
- Session management: 1-hour inactivity timeout, 8-hour max session duration, automatic cleanup every 5 minutes.
- Support for session revocation (logout) and global revocation (password reset invalidates all sessions).

### RBAC (Role-Based Access Control)
- Roles: `ADMIN`, `DOCTOR`, `NURSE`, `SCRIBE`, `VIEWER`
- Granular permissions: `READ_OWN_PATIENTS`, `CREATE_PATIENTS`, `UPDATE_PATIENTS`, `DELETE_PATIENTS`, `WRITE_OWN_PATIENTS`, `MANAGE_EMR`, `VIEW_AUDIT_LOGS`, `MANAGE_USERS`, `MANAGE_BILLING`, `EXPORT_DATA`, `CREATE_TRANSCRIPTIONS`, `READ_TEMPLATES`, `CREATE_TEMPLATES`
- Ownership verification: checks if `userId` matches `resourceOwnerId` for "OWN" type permissions.
- Middleware: `rbac.requirePermission(Permission.X)` protects routes.

### HIPAA Compliance
- **Encryption at Rest**: AES-256-GCM encryption for PHI fields via `EncryptionService` (`server/security/encryption.ts`)
- **Audit Logging**: Comprehensive `AuditLogger` (`server/security/audit-logger.ts`) captures: `CREATE`, `READ`, `UPDATE`, `DELETE`, `LOGIN`, `LOGIN_FAILED`, `LOGOUT`, `ACCESS`. Automatically sanitizes sensitive fields (`password`, `token`, `ssn`) before logging. Output prefixed with `[AUDIT]` for SIEM ingestion.
- **PHI Access Tracking**: `logPhiAccess` middleware (`server/middleware.ts`) flags any access to patient-related resources with `phi_access: true` in audit logs.
- **Data Retention**: `DataRetentionManager` (`server/security/data-retention.ts`) enforces HIPAA-mandated periods: **7 years** for transcriptions and audit logs, **30 days** for sessions. Runs as background job.
- **De-Identification**: `DeIdentificationService` (`server/services/de-identification.ts`) uses regex patterns to redact PII (names, DOBs, addresses, phones, SSNs) from transcripts, replacing with placeholders like `[PATIENT_NAME]`, `[DATE_OF_BIRTH]`.
- **Secure Disposal**: `secureDeletePatientData` method purges all related PHI across all tables for a patient.
- **Compliance Dashboard**: `GET /api/compliance/status` returns system compliance metrics, audit statistics, and retention status.
- **Transport Security**: `enforceHttps` middleware (`server/security/https-enforcer.ts`) redirects non-secure traffic and sets:
  - `Strict-Transport-Security` (HSTS) with max-age 31536000
  - `Content-Security-Policy` (includes Stripe.js, OpenAI, ElevenLabs, AssemblyAI domains)
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - Strips `X-Powered-By` and `Server` headers
- **HIPAA-Safe Request Logger**: Logs method, path, and status code only — never logs request bodies containing PHI.

### Key Security Files
- `server/auth.ts` — Authentication logic, brute-force protection, session creation
- `server/middleware.ts` — Token validation (`authenticateToken`), PHI access logging, subscription guard (`requireSubscription`)
- `server/security/rbac.ts` — Role and permission definitions
- `server/security/audit-logger.ts` — HIPAA-compliant activity tracking
- `server/security/session-manager.ts` — Secure session lifecycle management
- `server/security/encryption.ts` — AES-256-GCM data encryption
- `server/security/https-enforcer.ts` — HSTS and security header enforcement
- `server/security/data-retention.ts` — Automated data lifecycle management

---

## DATABASE SCHEMA (PostgreSQL via Drizzle ORM)

All tables defined in `shared/schema.ts`. For each model: insert schema via `createInsertSchema` from `drizzle-zod`, insert type via `z.infer`, select type via `$inferSelect`.

### Users & Profiles
- **`users`**: `id` (varchar PK), `email` (unique), `passwordHash`, `firstName`, `lastName`, `isEmailVerified`, `resetToken`, `resetTokenExpiry`, `stripeCustomerId`, `subscriptionStatus` (default `"free"`), `subscriptionId`, `enableAIStyleLearning`, `createdAt`, `updatedAt`
- **`user_profiles`**: `id`, `userId` → users.id, `profileName`, `specialty`, `licenseNumber`, `npiNumber`, `hospitalAffiliation`, `isDefault`, `settings` (jsonb — stores `elevenLabsAgentId`, `elevenLabsHistoryAgentId`, and other per-user config), `aiStyleLearningEnabled`, `createdAt`, `updatedAt`
- **`clinic_settings`**: `id`, `userId`, `profileId`, `clinicName`, `address`, `city`, `state`, `zipCode`, `phone`, `fax`, `email`, `website`, `providerName`, `providerTitle`, `providerSpecialty`, `providerNPI`, `providerLicense`, `providerDEA`, `logoUrl`, `letterhead`, `footerText`, `taxId`, `isDefault`, `createdAt`, `updatedAt`

### Patient Management
- **`patients`**: `id`, `userId`, `profileId`, `name` (not null), `mrn` (not null), `dateOfBirth` (not null), `caseType` (default `"private_insurance"`), `claimsAdjusterContact`, `adjusterNumber`, `claimNumber`, `dateOfInjury`, `urNumber`, `bodyPartsOnClaim`, `caseStatus`, `settlementAmount`, `settlementDate`, `surgeryNeeded`, `surgeryStatus`, `surgeryDenialReason`, `surgeryApprovalDate`, `insuranceProvider`, `insurancePolicyNumber`, `insuranceGroupNumber`, `mpnName`, `mpnContactInfo`, `defaultProcedure`, `preferredVisitTypes`, `primaryAnatomicalCategory`, `commonChiefComplaints`, `lastVisitType`, `lastVisitCategory`, `lastChiefComplaint`, `emrSystemId`, `fhirId`, `lastSyncAt`, `socialHistorySummary`, `surgicalHistorySummary`, `medicalHistorySummary`, `habitsSummary`, `careSummary`, `supportsSummary`, `createdAt`, `updatedAt`
- **`uploaded_medical_records`**: `id`, `patientId` → patients.id, `userId`, `fileName`, `fileType`, `fileUrl`, `fileSize`, `category`, `documentType` (rfa, work_status, imaging, clinic_note, denial, qme_report, ame_report, pqme_report, deposition, medical_legal, operative_report, therapy_notes, other), `providerName`, `recordDate`, `aiSummary`, `extractionStatus` (default `"pending"`), `extractedData` (jsonb), `metadata` (jsonb), `keyFindings` (text[]), `uploadedAt`, `processedAt`
- **`lab_results`**: `id`, `patientId`, `userId`, `uploadedRecordId`, `testName`, `testCode`, `value`, `unit`, `normalRangeLow`, `normalRangeHigh`, `status`, `category`, `orderedBy`, `labName`, `specimenType`, `notes`, `collectedAt`, `resultedAt`, `createdAt`, `updatedAt`
- **`patient_referrals`**: `id`, `patientId`, `userId`, `specialistName`, `specialistType`, `referralReason`, `status`, `urgency`, `notes`, `referralDate`, `createdAt`, `updatedAt`

### Clinical Documentation
- **`transcription_sessions`**: `id`, `userId`, `profileId`, `patientId`, `templateId`, `procedure`, `visitType`, `visitCategory`, `chiefComplaint`, `clinicalSummary`, `status`, `selectedHeaders` (text[]), `duration`, `wordCount`, `confidence` (real), `createdAt`, `updatedAt`
- **`transcriptions`**: `id`, `sessionId` → transcription_sessions.id, `content`, `rawTranscript`, `medicallyEnhanced`, `isFinalized`, `createdAt`, `updatedAt`
- **`soap_notes`**: `id`, `sessionId`, `patientId`, `userId`, `status` (default `"draft"`), `title`, `subjective`, `objective`, `assessment`, `plan`, `primaryDiagnosis`, `chiefComplaint`, `hpi`, `pmh`, `pe`, `imaging`, `signature`, `signedBy`, `structuredNote`, `styleProfileId`, `version`, `styleProfileVersion`, `confidence` (real), `rfaGenerated`, `isFinalized`, `wasStyleLearned`, `structuredData` (jsonb), `vitals` (jsonb), `codingRationale` (jsonb), `detectedProcedures` (jsonb), `problems` (jsonb string[]), `examFindings` (jsonb string[]), `orders` (jsonb string[]), `procedures` (jsonb string[]), `medications` (jsonb string[]), `riskFactors` (jsonb string[]), `secondaryDiagnoses` (jsonb string[]), `cptCodes` (jsonb string[]), `modifiers` (jsonb string[]), `pertinentNegatives` (jsonb string[]), `medicalTermsUsed` (jsonb string[]), `lockedAt`, `signedAt`, `createdAt`, `updatedAt`
- **`clinic_note_headers`**: `id`, `userId`, `name`, `displayOrder`, `isActive`, `createdAt`, `updatedAt`
- **`writing_style_profiles`**: `id`, `userId`, `profileName`, `formality`, `verbosity`, `terminology` (jsonb), `sectionPreferences` (jsonb), `commonPhrases` (jsonb), `confidence` (real), `sampleCount` (integer), `createdAt`, `updatedAt`
- **`procedure_templates`**: `id`, `userId`, `profileId`, `name`, `description`, `category`, `content`, `isDefault`, `createdAt`, `updatedAt`

### Patient Vitals & Alerts
- **`patient_vitals`**: `id`, `userId`, `patientId`, `soapNoteId`, `recordedBy`, `bloodPressureSystolic`, `bloodPressureDiastolic`, `heartRate`, `respiratoryRate`, `oxygenSaturation`, `painLevel`, `bloodGlucose` (all integer), `temperature`, `weight`, `height`, `bmi` (all real), `temperatureUnit`, `weightUnit`, `heightUnit`, `painLocation`, `notes`, `recordedAt`, `createdAt`
- **`patient_alerts`**: `id`, `userId`, `patientId`, `alertType` (allergy, drug_interaction, medical_condition, lab_abnormality, fall_risk, other), `severity` (low, medium, high, critical), `title`, `description`, `allergen`, `reaction`, `interactingDrugs`, `onsetDate`, `verifiedBy`, `notes`, `isActive`, `verifiedAt`, `createdAt`, `updatedAt`

### DICOM Imaging
- **`dicom_studies`**: `id`, `userId`, `patientId`, `modality`, `studyInstanceUID`, `studyDate`, `studyDescription`, `referringPhysician`, `institution`, `accessionNumber`, `numberOfSeries`, `numberOfImages`, `status`, `aiAnalysis` (jsonb), `createdAt`
- **`dicom_series`**: `id`, `studyId`, `seriesInstanceUID`, `modality`, `seriesDescription`, `seriesNumber`, `numberOfImages`, `bodyPart`, `createdAt`
- **`dicom_images`**: `id`, `studyId`, `seriesId`, `sopInstanceUID`, `instanceNumber`, `imageData` (base64 text), `rows`, `columns`, `bitsAllocated`, `windowCenter`, `windowWidth`, `rescaleSlope`, `rescaleIntercept`, `pixelSpacing`, `imagePositionPatient`, `createdAt`

### Scheduling & Communication
- **`appointments`**: `id`, `userId`, `patientName` (not null), `patientPhone` (not null), `appointmentType` (not null), `scheduledBy` (not null), `appointmentDate` (timestamp not null), `duration` (integer default 30), `status` (default `"scheduled"`), `patientDob`, `chiefComplaint`, `notes`, `attorneyInfo`, `caseManagerInfo`, `claimNumber`, `insuranceProvider`, `cancellationReason`, `confirmationSent` (boolean), `reminderSent` (boolean), `staffReviewed` (boolean), `checkedInAt`, `createdAt`, `updatedAt`
- **`schedule_availability`**: `id`, `userId`, `dayOfWeek`, `specificDate`, `startTime`, `endTime`, `slotDuration`, `appointmentTypes` (text[]), `isActive`, `createdAt`
- **`schedule_blockouts`**: `id`, `userId`, `startDateTime`, `endDateTime`, `reason`, `blockType`, `createdAt`
- **`appointment_types`**: `id`, `userId`, `name`, `color`, `duration`, `description`, `requiresReview`, `allowAIScheduling`, `isActive`, `createdAt`
- **`voice_call_logs`**: `id`, `userId`, `callerNumber`, `callStatus`, `callSid`, `callerName`, `callTranscript`, `callSummary`, `callDuration`, `appointmentScheduled`, `escalatedToStaff`, `errorOccurred`, `aiConfidence` (real), `metadata` (jsonb), `createdAt`
- **`checkin_documents`**: `id`, `appointmentId`, `documentType`, `documentData` (base64 text), `createdAt`

### Patient History Intakes
- **`patient_history_intakes`**: `id`, `userId`, `patientName`, `patientPhone`, `linkedPatientId`, `rawDocBody`, `chiefComplaint`, `historyOfInjury`, `subsequentTreatment`, `currentSubjectiveComplaint`, `pastMedicalHistory`, `pastSurgicalHistory`, `medications`, `allergies`, `socialHistory` (jsonb — tobacco, alcohol, recreational drugs), `activitiesOfDailyLiving`, `jobDescription`, `reviewOfSystems` (jsonb), `dateOfInjury`, `employer`, `occupation`, `claimNumber`, `insuranceCarrier`, `status` (default `"pending"`), `createdAt`, `updatedAt`

### Billing (California Workers' Compensation Focus)
- **`billing_payers`**: `id`, `userId`, `name`, `type` (insurance, employer, self_pay, workers_comp, attorney), `address`, `phone`, `ediPayerId`, `avgDaysToPay`, `totalBilled`, `totalPaid`, `isActive`, `createdAt`, `updatedAt`
- **`billing_bills`**: `id`, `userId`, `patientId`, `soapNoteId`, `payerId`, `billNumber`, `dateOfService`, `placeOfService`, `status` (draft, submitted, paid, partial_paid, denied, appealed, collections, voided), `cptCodes` (jsonb — array of objects with code, units, modifier, chargedAmount, allowedAmount, paidAmount, denialReason), `icdCodes` (jsonb), `totalCharged`, `totalAllowed`, `totalPaid`, `adjustments`, `balanceDue`, `primaryDiagnosis`, `providerNpi`, `referringProviderNpi`, `patientAccountNumber`, `claimNumber`, `dateOfInjury`, `employerName`, `billType`, `submittedAt`, `paidAt`, `deniedAt`, `notes`, `createdAt`, `updatedAt`
- **`billing_payments`**: `id`, `userId`, `billId`, `payerId`, `paymentDate`, `paymentAmount`, `paymentMethod`, `checkNumber`, `eftTraceNumber`, `paymentDetails` (jsonb), `isUnderpayment`, `notes`, `createdAt`
- **`billing_appeals`**: `id`, `userId`, `billId`, `appealType` (second_review, ibr, appeal, reconsideration), `appealReason`, `appealAmount`, `originalPaidAmount`, `disputedCptCodes` (jsonb), `supportingDocuments` (jsonb), `status` (draft, submitted, under_review, approved, denied, escalated_to_ibr), `submittedAt`, `resolvedAt`, `appealDeadline`, `ibrDeadline`, `ibrFee`, `resolutionAmount`, `resolutionNotes`, `createdAt`, `updatedAt`
- **`billing_fee_schedule`**: `id`, `userId`, `cptCode`, `description`, `category`, `baseRate`, `conversionFactor`, `allowedAmount`, `rvu`, `effectiveDate`, `expirationDate`, `modifier`, `facilityRate`, `nonFacilityRate`, `source`, `createdAt`
- **`billing_tasks`**: `id`, `userId`, `billId`, `taskType` (submit_bill, follow_up, appeal, payment_posting, second_review, collections, verify_eligibility, other), `title`, `description`, `dueDate`, `priority` (low, normal, high, urgent), `status` (pending, in_progress, completed, cancelled), `assignedTo`, `completedAt`, `notes`, `createdAt`, `updatedAt`
- **`billing_era_imports`**: `id`, `userId`, `fileName`, `fileType` (era_835, manual_eob), `checkNumber`, `checkAmount`, `payerName`, `paymentDate`, `numberOfClaims`, `status` (uploaded, parsing, parsed, posting, posted, error), `parsedData` (jsonb), `errorMessage`, `uploadedAt`, `processedAt`, `createdAt`
- **`billing_era_line_items`**: `id`, `eraImportId`, `billId`, `patientName`, `claimNumber`, `dateOfService`, `cptCode`, `chargedAmount`, `allowedAmount`, `paidAmount`, `adjustmentAmount`, `adjustmentReasonCodes` (jsonb), `remarkCodes` (jsonb), `status` (matched, unmatched, posted, exception), `createdAt`
- **`billing_submissions`**: `id`, `userId`, `billId`, `submissionType` (electronic_837, paper, fax, portal), `clearinghouse`, `edi837Content` (text), `ediTransactionId`, `status` (pending, submitted, accepted, rejected, error), `responseData` (jsonb), `errorMessage`, `submittedAt`, `acceptedAt`, `rejectedAt`, `createdAt`
- **`billing_second_reviews`**: `id`, `userId`, `billId`, `originalEobDate`, `originalPaidAmount`, `amountDisputed`, `reviewReason`, `disputedCptCodes` (jsonb), `calculatedCorrectAmount`, `feeScheduleReference`, `supportingDocumentation` (jsonb), `status` (draft, submitted, under_review, approved, denied, escalated_to_ibr), `submittedAt`, `deadlineDate` (90-day rule), `resolvedAt`, `resolutionAmount`, `resolutionNotes`, `ibrEscalatedAt`, `createdAt`, `updatedAt`
- **`billing_documents`**: `id`, `userId`, `billId`, `appealId`, `secondReviewId`, `documentType`, `fileName`, `fileUrl`, `fileSize`, `description`, `createdAt`
- **`billing_records`** (legacy): `id`, `userId`, `patientId`, `sessionId`, `soapNoteId`, `icdCodes` (jsonb string[]), `cptCodes` (jsonb string[]), `modifiers` (jsonb string[]), `totalAmount`, `status`, `insuranceProvider`, `claimNumber`, `submittedAt`, `paidAt`, `createdAt`, `updatedAt`

### Collaborative Care
- **`care_team_members`**: `id`, `userId`, `memberUserId`, `memberEmail`, `memberName`, `memberRole`, `permissionLevel` (default `"view_only"`), `canComment`, `canEditNotes`, `canViewBilling`, `status` (default `"active"`), `invitedAt`, `joinedAt`, `createdAt`
- **`care_team_invitations`**: `id`, `inviterId`, `inviteeEmail`, `role`, `permissionLevel`, `status` (pending, accepted, declined, expired), `token`, `expiresAt`, `createdAt`
- **`shared_patient_access`**: `id`, `patientId`, `ownerId`, `sharedWithUserId`, `sharedWithEmail`, `permissionLevel` (default `"view_only"`), `canComment`, `canViewAllSessions`, `specificSessionIds` (jsonb string[]), `createdAt`, `updatedAt`
- **`case_comments`**: `id`, `sessionId`, `patientId`, `userId`, `userName`, `content`, `commentType`, `parentCommentId` (for threading), `isResolved`, `createdAt`, `updatedAt`

### Notifications
- **`notifications`**: `id`, `userId`, `type`, `priority` (low, normal, high, critical), `title`, `message`, `actionUrl`, `relatedEntityId`, `relatedEntityType`, `isRead`, `readAt`, `createdAt`
- **`notification_preferences`**: `id`, `userId`, `appointmentReminders`, `criticalAlerts`, `abnormalLabResults`, `sessionCompleted`, `soapNoteGenerated`, `systemUpdates`, `emailNotifications`, `reminderTimeBefore`, `createdAt`, `updatedAt`

### Templates & Legal
- **`contract_templates`**: `id`, `name`, `type` (TOS, BAA, Privacy Policy), `version`, `content`, `effectiveDate`, `isActive`, `createdAt`, `updatedAt`
- **`contract_acceptances`**: `id`, `userId`, `contractTemplateId`, `acceptedAt`, `ipAddress`, `userAgent`, `digitalSignature`, `createdAt`

### Prescriptions, Work Status, RFA Forms
- **`prescriptions`**: `id`, `userId`, `profileId`, `patientId`, `soapNoteId`, `medicationName`, `dosage`, `frequency`, `duration`, `quantity`, `refills` (integer default 0), `prescribedDate`, `prescribingPhysician`, `status` (default `"active"`), `notes`, `createdAt`, `updatedAt`
- **`work_status_forms`**: `id`, `userId`, `profileId`, `patientId`, `soapNoteId`, `formDate`, `workStatus`, `restrictions`, `returnToWorkDate`, `physicianName`, `duration`, `status` (default `"active"`), `pdfUrl`, `notes`, `createdAt`, `updatedAt`
- **`rfa_forms`**: `id`, `userId`, `profileId`, `patientId`, `soapNoteId`, `formNumber`, `dateCreated`, `treatmentRequested`, `diagnosis`, `physicianName`, `status` (default `"pending"`), `pdfUrl`, `metadata` (jsonb), `createdAt`, `updatedAt`
- **`patient_comments`**: `id`, `userId`, `profileId`, `patientId`, `comment`, `commentType` (default `"general"`), `authorName`, `isInternal` (boolean default true), `createdAt`, `updatedAt`
- **`note_export_templates`**: `id`, `userId`, `profileId`, `name`, `description`, `headers` (jsonb — array of `{ field, label, included, order }`), `isDefault`, `createdAt`, `updatedAt`

### Outcome Tracking & Evidence-Based Medicine
- **`patient_outcomes`**: `id`, `userId`, `patientId`, `procedureType`, `procedureDate`, `preOpPainLevel`, `postOpPainLevel`, `preOpFunction`, `postOpFunction`, `complicationOccurred`, `complicationType`, `returnToWorkDate`, `returnToWorkType`, `followUpMonths`, `outcomeScore`, `notes`, `createdAt`, `updatedAt`
- **`treatment_recommendations`**: `id`, `userId`, `patientId`, `diagnosis`, `mtusGuidelines`, `clinicalReasoning`, `recommendedTreatment`, `evidenceLevel`, `createdAt`
- **`treatment_protocols`**: `id`, `userId`, `diagnosis`, `treatmentPlan`, `mtusCompliant`, `protocolSteps` (jsonb), `createdAt`, `updatedAt`
- **`physician_decisions`**: `id`, `userId`, `patientId`, `clinicalScenario`, `decisionMade`, `influencingFactors` (jsonb), `outcome`, `createdAt`

---

## BACKEND API ROUTES

### Authentication (`/api/auth/`)
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/signup-pending` | Create pending account (requires contract acceptance before login) |
| POST | `/activate-account` | Activate after accepting contracts |
| POST | `/login` | Authenticate, create session |
| POST | `/logout` | Revoke session |
| POST | `/forgot-password` | Initiate password reset (generic response for email enumeration prevention) |
| POST | `/reset-password` | Reset password with token |
| GET | `/me` | Get current user + profiles |
| PATCH | `/settings` | Update user settings (e.g., AI style learning toggle) |
| POST | `/cleanup-user` | Manually delete broken user records and unlock accounts |

### Admin
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/api/admin/activate-subscription` | Manually activate a user's Pro subscription |
| POST | `/api/admin/create-test-account` | Create test account with Pro access (requires admin key) |
| POST | `/api/admin/create-public-demo` | Create public demo account with Pro access |

### Profiles & Clinic Settings
| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/profiles` | List all user profiles |
| POST | `/api/profiles` | Create new profile |
| PUT | `/api/profiles/:id` | Update profile |
| DELETE | `/api/profiles/:id` | Delete profile |
| GET | `/api/clinic-note-headers` | Fetch custom note section headers |
| POST | `/api/clinic-note-headers` | Create header |
| PUT | `/api/clinic-note-headers/:id` | Update header |
| DELETE | `/api/clinic-note-headers/:id` | Delete header |
| GET/POST/PATCH | `/api/clinic-settings` | Full CRUD for clinic settings |

### Patients (`/api/patients/`)
| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/` | List all patients for authenticated user (supports `?search=` and `?status=` filters) |
| POST | `/` | Create patient |
| GET | `/:id` | Get patient detail |
| PATCH | `/:id` | Update patient (PHI protected) |
| GET | `/:id/sessions` | Visit history |
| GET | `/:id/soap-notes` | SOAP notes for patient |
| GET | `/:id/lab-results` | Lab results |
| POST | `/:id/lab-results/extract` | AI-extract lab data from text/documents |
| POST | `/api/lab-results` | Manually add a lab result |
| GET | `/:id/admin-comments` | Internal staff comments |
| POST | `/:id/admin-comments` | Add staff comment |
| GET | `/:id/medical-records` | List uploaded medical documents |
| POST | `/:id/medical-records/process` | Upload + AI-summarize documents |
| GET | `/:id/compile-records` | Compile comprehensive patient history |
| POST | `/api/extract-referral` | Extract data from referral PDFs/images via AI |

### Clinical Documentation & AI
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/api/transcriptions/audio` | Process audio files for transcription and SOAP note generation |
| POST | `/api/transcriptions/structured` | Generate structured clinical data from text |
| POST | `/api/transcriptions/enhance` | AI-enhance transcription text |
| POST | `/api/transcriptions/regenerate-soap` | Regenerate a SOAP note from existing transcription |
| POST | `/api/transcriptions/live-analysis` | Real-time analysis during transcription |
| POST | `/api/transcriptions/billing-evaluation` | Evaluate SOAP note for billing completeness |
| POST | `/api/transcriptions/enhance-note` | Enhance note to support higher billing levels |
| POST | `/api/soap-notes` | Create/save SOAP note |
| POST | `/api/soap-notes/:id/sign` | Digitally sign note (sets `signedAt`, `signedBy`) |
| POST | `/api/clinical/insights` | Generate clinical insights from patient data |
| POST | `/api/clinical/risk-assessment` | Clinical risk assessment based on patient history |
| POST | `/api/ai-assistant` | AI clinical assistant chat (GPT-4o) |
| POST | `/api/impairment-rating/calculate` | AMA 5th Edition impairment rating |

### RFA (Request for Authorization)
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/api/rfa/generate` | Generate RFA from transcript + patient data (accepts optional `supportingDocuments` array) |
| POST | `/api/rfa/generate-from-soap` | Generate RFA from existing SOAP note content |
| POST | `/api/rfa/analyze-approval` | AI analysis of approval probability |
| GET | `/api/rfa/available-documents/:patientId` | Get available documents (SOAP notes + medical records) for RFA packet selection |
| GET | `/api/rfa/templates` | RFA form templates |

### Medical Literature Search (PubMed)
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/api/scholar/search` | Search PubMed for peer-reviewed articles by diagnosis/treatment/bodyPart. Input validated: diagnosis/treatment max 500 chars, maxResults capped at 15. Returns ranked articles with relevance scores. |
| POST | `/api/scholar/generate-support` | Generate formatted literature support statement from selected articles (1-15). Returns citation-rich paragraph for insertion into clinical notes or RFA packets. |

### Billing
| Method | Endpoint | Description |
|:---|:---|:---|
| **Payers** | | |
| GET | `/api/billing/payers` | List billing payers |
| POST | `/api/billing/payers` | Create payer |
| PATCH | `/api/billing/payers/:id` | Update payer |
| DELETE | `/api/billing/payers/:id` | Delete payer |
| **Bills** | | |
| GET | `/api/billing/bills` | List billing records |
| POST | `/api/billing/bills` | Create bill |
| PATCH | `/api/billing/bills/:id` | Update bill |
| DELETE | `/api/billing/bills/:id` | Delete bill |
| POST | `/api/billing/bills/from-soap-note/:soapNoteId` | Generate bill from SOAP note |
| GET | `/api/billing/bills/batch-ready` | Get bills ready for batch submission |
| POST | `/api/billing/bills/batch-submit` | Batch submit bills electronically |
| **Payments** | | |
| GET | `/api/billing/payments` | List payments |
| POST | `/api/billing/payments` | Record payment |
| **Appeals** | | |
| GET | `/api/billing/appeals` | List appeals |
| POST | `/api/billing/appeals` | Create appeal |
| PATCH | `/api/billing/appeals/:id` | Update appeal |
| **Second Reviews** (CA Workers' Comp) | | |
| GET | `/api/billing/second-reviews` | List second reviews |
| POST | `/api/billing/second-reviews` | Create second review |
| PATCH | `/api/billing/second-reviews/:id` | Update second review |
| GET | `/api/billing/bills/:billId/second-reviews` | Get second reviews for a bill |
| **Fee Schedule** | | |
| GET | `/api/billing/fee-schedule` | Get fee schedule entries |
| POST | `/api/billing/fee-schedule/calculate` | Calculate allowed amounts per OMFS |
| **Submissions** | | |
| POST | `/api/billing/submit` | Submit bill electronically (EDI 837P) |
| GET | `/api/billing/submissions` | List submission history |
| **ERA Imports** | | |
| GET | `/api/billing/era-imports` | List ERA/EOB imports |
| POST | `/api/billing/era-imports/parse` | Parse ERA 835 file |
| POST | `/api/billing/era-imports/manual` | Manual EOB data entry |
| POST | `/api/billing/era-imports/:importId/post-payments` | Post payments from ERA to bills |
| **Analytics** | | |
| GET | `/api/billing/stats` | Billing performance metrics |
| GET | `/api/billing/denial-analysis` | Denial pattern analysis |
| POST | `/api/billing/denial-analysis/ai-insights` | AI-powered denial insights |
| GET | `/api/billing/analytics/payer-performance` | Payer-level performance metrics |
| GET | `/api/billing/analytics/revenue-forecast` | Revenue forecasting |
| GET | `/api/billing/aging-summary` | Accounts receivable aging buckets |
| POST | `/api/billing/tasks/generate-followups` | Auto-generate follow-up tasks based on aging (30, 45, 60, 90 days) |

### Scheduling
| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/appointments` | List appointments (supports date range filters) |
| POST | `/api/appointments` | Create appointment |
| PATCH | `/api/appointments/:id` | Update appointment |
| DELETE | `/api/appointments/:id` | Cancel appointment |
| GET | `/api/schedule/availability` | Check provider availability |
| Full CRUD | `/api/schedule-availability` | Manage availability slots |
| Full CRUD | `/api/schedule-blockouts` | Manage blockout periods |
| Full CRUD | `/api/appointment-types` | Manage appointment type definitions |
| PATCH | `/api/appointments/:id/staff-review` | Staff review for AI-scheduled appointments |

### Notifications
| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/notifications` | List notifications (limit 50) |
| GET | `/api/notifications/unread` | Unread only |
| GET | `/api/notifications/unread/count` | Count for badge |
| PATCH | `/api/notifications/:id/read` | Mark as read |
| PATCH | `/api/notifications/read-all` | Mark all as read |
| DELETE | `/api/notifications` | Clear inbox |

### EMR Integration (`/api/emr/`)
| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/connections` | List EMR connections (Epic, Cerner, Allscripts, athenahealth) |
| POST | `/connections` | Create EMR connection |
| GET | `/connections/:id/auth-url` | OAuth2 authorization URL |
| POST | `/connections/:id/callback` | Handle OAuth2 callback |
| POST | `/connections/:id/sync/patients` | Sync patients from EMR |
| POST | `/connections/:id/sync/encounters` | Sync encounters from EMR |
| POST | `/export/:sessionId` | Export notes to EMR via FHIR R4 |
| GET | `/connections/:id/sync-logs` | Get sync history |

### Contracts & Compliance
| Method | Endpoint | Description |
|:---|:---|:---|
| GET | `/api/contracts/public/templates` | Public contract templates for signup |
| POST | `/api/contracts/accept/signup` | Bulk accept during registration |
| POST | `/api/contracts/accept` | Accept a contract (authenticated) |
| GET | `/api/contracts/required/:userId` | Pending contracts for user |
| GET | `/api/contracts/active/:type` | Latest active version of a contract type |
| GET | `/api/contracts/acceptances/:userId` | All acceptances for a user |
| GET | `/api/contracts/check/:userId/:contractType` | Check if user has accepted a contract |
| POST | `/api/contracts/templates` | Admin: create template |
| GET | `/api/contracts/templates` | List all active templates |
| PUT | `/api/contracts/templates/:id` | Admin: update template |
| GET | `/api/compliance/status` | System compliance status (requires `VIEW_AUDIT_LOGS`) |
| GET | `/api/compliance/audit-logs` | PHI access and action logs (requires `VIEW_AUDIT_LOGS`) |
| POST | `/api/compliance/cleanup` | Manual data retention cleanup (requires `MANAGE_USERS`) |
| DELETE | `/api/compliance/patient/:patientId` | Secure patient data deletion (requires `DELETE_PATIENTS`) |

### Stripe (`/api/stripe/`)
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/create-checkout-session` | Start subscription checkout |
| POST | `/webhook` | Handle Stripe events (`checkout.session.completed`, `customer.subscription.deleted`) |
| GET | `/subscription` | Current subscription details |
| POST | `/cancel-subscription` | Cancel at end of billing period |
| POST | `/reactivate-subscription` | Undo pending cancellation |

### Public / Check-in / Voice
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/api/public/checkin/lookup` | Patient lookup by last name + DOB |
| POST | `/api/public/checkin/submit` | Submit check-in with document uploads |
| POST | `/voice` | Twilio voice webhook for incoming calls |

### ElevenLabs Scheduling Agent (`/api/elevenlabs-agent/`)
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/unified-webhook` | Unified tool dispatcher (routes by `tool` field) |
| GET | `/signed-url` | Get signed WebSocket URL for browser-based agent |
| GET | `/health` | Agent health check |
| POST | `/webhooks/call-start` | Log beginning of conversation |
| POST | `/webhooks/call-end` | Process transcripts, generate summaries, auto-create intakes |

### ElevenLabs History Agent (`/api/history-agent/`)
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/unified-webhook` | Unified tool dispatcher (routes by `tool` field) |
| GET | `/signed-url` | Get signed WebSocket URL for browser-based agent |
| GET | `/health` | Agent health check |

### n8n Integration (`/api/n8n/`)
| Method | Endpoint | Description |
|:---|:---|:---|
| POST | `/appointments/book` | Direct booking via n8n workflows |
| POST | `/patients/search` | Search patient database |
| *Auth* | Header: `x-n8n-api-key` | Authenticated via `N8N_WEBHOOK_API_KEY` |

---

## BACKEND SERVICES

All services located in `server/services/`. Key service files:

| Service File | Purpose |
|:---|:---|
| `openai-client.ts` | Centralized OpenAI API client configuration and initialization |
| `transcription.ts` | Audio transcription (AssemblyAI primary, Whisper fallback), medical term correction, de-identification before AI processing, structured note generation |
| `advanced-ai-scribe.ts` | Orchestrates AI transcription and note generation, integrates MTUS guidelines and orthopedic enhancements |
| `soap-proofreader.ts` | AI-driven SOAP note quality checking — completeness, clinical accuracy, body part consistency |
| `ai-quality-assurance.ts` | Broader quality assessment — risk flags, documentation scores, completeness ratings |
| `style-extraction.ts` | Analyzes physician's past notes to learn unique writing style (formality, verbosity, terminology, section ordering) |
| `context-aware-engine.ts` | Applies style profiles and clinical context (MTUS/Physical Exam) to note generation |
| `custom-note-templates.ts` | Manages physician-specific writing preferences and section structures |
| `clinical-intelligence.ts` | Diagnosis suggestions, clinical pathway generation, patient risk profiles, communication analysis |
| `live-decision-support.ts` | Real-time diagnostic considerations, urgent alerts, recommended tests during encounters |
| `live-speaker-analysis.ts` | Speaker differentiation (doctor vs patient), communication quality assessment |
| `rfa-automation.ts` | Extracts medical necessity from SOAP notes, generates RFA forms, appeal letter generation. Accepts optional `supportingDocuments` array (`Array<{ type: string; title: string; content: string; date?: string }>`) |
| `rfa-approval-analyzer.ts` | Predicts RFA approval likelihood based on MTUS/ACOEM criteria matching |
| `ai-medical-coding.ts` | ICD-10 and CPT code extraction from clinical narratives |
| `medical-coding-engine.ts` | Combines E&M rules engine with AI for visit level determination, NCCI conflict detection |
| `em-rules-engine-2023.ts` | Deterministic 2023 AMA E&M guidelines implementation (MDM-based visit levels) |
| `ama-impairment-rating.ts` | AMA Guides 5th Edition impairment rating calculator (Spine, Upper/Lower Extremity, Combined Values) |
| `physical-exam-analyzer.ts` | Standardized orthopedic exam checklists, objective findings analysis by body region |
| `lab-extraction.ts` | AI extraction of lab values from text/documents into structured data |
| `outcome-prediction.ts` | Predicts recovery timelines and return-to-work probability from historical case data |
| `de-identification.ts` | PII stripping from transcripts (regex-based: names, DOBs, addresses, phones, SSNs) |
| `notification-service.ts` | Notification creation/delivery based on user preferences |
| `background-jobs.ts` | Async task management for style learning and long-running AI processes |
| `pre-visit-screening.ts` | Pre-visit symptom analysis for urgency, severity, preparation recommendations |
| `real-time-collaboration.ts` | WebSocket-based multi-user clinical document editing |
| `advanced-analytics.ts` | Provider performance metrics, documentation quality trends |
| `advanced-voice-commands.ts` | Voice-driven navigation and automation system |
| `ortho-specific-enhancements.ts` | Orthopedic-specific logic: injury mechanism analysis, procedure macros |
| `workflow-superpowers.ts` | Cross-visit memory: summarizes previous visits, tracks imaging history, maintains care continuity |
| `mtus-guidelines-database.ts` | Hardcoded MTUS/ACOEM database: Ankle/Foot, Elbow (2025 updates), Spine, Shoulder, Knee, Hand/Wrist. Evidence levels: A, B, C, I-R, Not-B. |
| `mtus-scribe-templates.ts` | Documentation templates and authorization text mapped to MTUS/ACOEM guidelines |
| `ehr-integration.ts` | Structured medical note transformation for EHR export |
| `emr-integration.ts` | FHIR R4-compliant integration for Epic, Cerner, etc. |
| `conexem-history-template.ts` | Standardizes patient history for Conexem workers' comp format; used by scheduling agent's call-end webhook for auto-intake creation |
| `scholar-search.ts` | PubMed medical literature search via NCBI E-utilities API. Builds optimized search queries with GPT-4o-mini, fetches article metadata (title, authors, journal, year, abstract, DOI, PMID), ranks results by clinical relevance (scored 1-10) using AI, and generates formatted literature support statements with proper AMA-style citations using GPT-4o. No PHI logged. |

### Other Key Server Files
| File | Purpose |
|:---|:---|
| `server/index.ts` | Server entry point, middleware setup, route initialization, health checks |
| `server/routes.ts` | Main API route definitions (all routes above) |
| `server/elevenlabs-agent.ts` | ElevenLabs scheduling agent webhook handlers and tool routing |
| `server/history-agent.ts` | ElevenLabs history-taking agent webhook handlers and tool routing |
| `server/voice-agent.ts` | Twilio Media Streams + OpenAI Realtime API voice agent |
| `server/treatment-recommendations.ts` | Evidence-based treatment plans from SOAP notes + medical records (MTUS, ODG, ACOEM) |
| `server/auth.ts` | Authentication service (login, signup, password reset, lockout) |
| `server/middleware.ts` | Token validation, PHI logging, subscription guard middleware |
| `server/db-storage.ts` | PostgreSQL storage implementation via Drizzle ORM |
| `server/firebase-storage.ts` | Firebase Firestore storage implementation for PHI/EMR data |
| `server/routes/stripe.ts` | Stripe subscription routes |
| `server/routes/contracts.ts` | Legal agreement routes |
| `server/routes/compliance.ts` | HIPAA compliance routes |
| `server/routes/emr.ts` | EMR integration routes |

---

## FRONTEND PAGES & ROUTING

Uses **wouter** for routing. Unauthenticated users redirect to `/features`. Authenticated users without pro subscription redirect to `/pricing` for most routes.

### Public Pages
| Route | Page Component | Description |
|:---|:---|:---|
| `/login` | `login.tsx` | Login form |
| `/signup` | `signup.tsx` | Registration form |
| `/forgot-password` | `forgot-password.tsx` | Password reset request |
| `/features` | `features.tsx` | Product feature showcase (landing page for unauthenticated users) |
| `/demo` | `demo.tsx` | Interactive platform demo |
| `/pricing` | `pricing.tsx` | Subscription plans |
| `/contract-acceptance` | `contract-acceptance.tsx` | Legal agreement acceptance during signup |
| `/checkin` | `checkin.tsx` | Patient check-in kiosk (public, no login required) |
| `/subscription-success` | `subscription-success.tsx` | Stripe checkout success callback |
| `/subscription-canceled` | `subscription-canceled.tsx` | Stripe checkout cancellation callback |

### Authenticated Pages
| Route | Page Component | Description |
|:---|:---|:---|
| `/` | `patient-selection.tsx` | Patient selection (home/landing) |
| `/patient-summary` | `patient-summary.tsx` | Selected patient chart overview |
| `/dashboard` or `/transcription` | `dashboard-optimized.tsx` | AI Scribe interface for real-time transcription and note generation |
| `/patients` | `patient-notes.tsx` | Patient notes listing |
| `/templates` | `templates.tsx` | Note template management |
| `/export` | `export.tsx` | Export clinical documentation |
| `/library` | `library.tsx` | Orthopedic medical library/reference |
| `/analytics` | `analytics-dashboard.tsx` | Clinical and practice analytics dashboard |
| `/scheduling` | `scheduling.tsx` | Appointment calendar and management |
| `/patient-intakes` | `patient-intakes.tsx` | Patient history intake management (with ElevenLabs history agent widget) |
| `/compliance` | `compliance-dashboard.tsx` | HIPAA and regulatory compliance dashboard |
| `/settings` | `settings.tsx` | User settings |
| `/clinic-settings` | `clinic-settings.tsx` | Practice-wide configuration |
| `/account` | `account.tsx` | Account and subscription management |
| `/billing` | `billing.tsx` | Billing dashboard and AI agent |
| `/care-team` | `care-team.tsx` | Team collaboration management |
| `/contracts` | `contract-management.tsx` | Contract management |
| `/shared-patients` | `shared-patients.tsx` | Access to patients shared across care team |
| `/notification-settings` | `notification-settings.tsx` | Alert preference management |
| `/home` | `home.tsx` | Secondary dashboard/landing |

### Context Providers (wrap entire app)
- `QueryClientProvider` (TanStack Query v5)
- `AuthProvider` (custom auth context — handles login, logout, token storage, user state)
- `PatientProvider` (globally selected patient — accessible from all pages)
- `ThemeProvider` (dark/light mode with `localStorage` sync, toggles `dark` class on `document.documentElement`)
- `TooltipProvider`

### Sidebar Navigation
Dynamic sidebar with permanent items:
- Home, Patient Chart, Scheduling, Patient Intakes, Billing Agent, Ortho Library, Analytics, Care Team, Shared Patients, Clinic Settings, Settings, Account

Contextual items (appear only when a patient is selected):
- New Clinic Note, Templates, Export

Includes a "Current Patient" widget showing MRN and DOB with options to clear or switch.

### Notification Center
Bell icon in header with red unread count badge. Popover with "All" and "Unread" tabs. Polls every 30 seconds via TanStack Query. Priority-based toast styling:
- Critical = destructive red, 10s duration
- High = orange, 7s duration
- Normal = default, 5s duration
- Low = subtle, 4s duration

---

## FRONTEND COMPONENTS

### Core AI & Audio
- `ai-assistant.tsx` — Floating AI chat assistant (GPT-4o) available on all authenticated pages
- `enhanced-audio-processor.tsx` — Complex audio stream handling for transcription
- `audio-controls.tsx` — Recording start/stop/pause controls
- `simplified-transcription.tsx` — Real-time transcription text display
- `transcription-area.tsx` — Transcription editing area

### Clinical Intelligence
- `soap-note-editor.tsx` — Specialized SOAP note editor (Subjective, Objective, Assessment, Plan sections)
- `soap-proofreader.tsx` — AI-driven SOAP note validation UI
- `rfa-automation-panel.tsx` — RFA workflow: Generate (with document selection checklist), Track, History tabs
- `rfa-form.tsx` — RFA form display and editing
- `impairment-rating-calculator.tsx` — AMA 5th Edition impairment rating UI
- `clinical-intelligence-panel.tsx` — Real-time clinical insights during patient encounters
- `dicom-viewer.tsx` — Medical imaging viewer (X-ray/MRI)

### Medical Literature Search
- `scholar-search-panel.tsx` — Reusable PubMed literature search panel with diagnosis/treatment/body part inputs, PubMed badge, article results with AI relevance scores (1-10), expandable abstracts, checkbox selection (select all/deselect all), "Generate Literature Support Statement" button, and insert callbacks for citations and support statements. Props sync with parent state via `useEffect` for async-loaded data. Integrated into both `soap-note-editor.tsx` (Literature tab — inserts into Plan section) and `rfa-automation-panel.tsx` (Literature tab — copy to clipboard for RFA packets).

### RFA Document Selection (`rfa-automation-panel.tsx`)
The Generate tab includes a document selection checklist that:
- Fetches available documents (SOAP notes + uploaded medical records) from `/api/rfa/available-documents/:patientId`
- Groups documents by category (Clinic Notes, QME Reports, Imaging Reports, etc.)
- Each document shows type icon, title, date, and summary
- Select All/Deselect All toggle
- Selected documents are passed as `supportingDocuments` to the RFA generation endpoint
- Document types with color-coded icons: clinic_note (blue), imaging (purple), qme/ame/pqme/medical_legal (amber), rfa (orange), denial (red), work_status (green), therapy_notes (teal), operative_report (indigo)

### Infrastructure / UI
- `sidebar.tsx` — Dynamic sidebar navigation
- `ui/` directory — 40+ shadcn/ui components (Button, Card, Dialog, Select, Tabs, Badge, Form, Table, etc.)

---

## AI-POWERED FEATURES

### 1. SOAP Note Generation (Advanced AI Scribe)
- Generates comprehensive orthopedic SOAP notes from raw transcriptions
- Integrates clinic settings, patient history, and physical exam data
- Context-aware transcription engine with:
  - Speaker differentiation (doctor vs patient speech patterns) via `live-speaker-analysis.ts`
  - Real-time semantic structuring into SOAP elements
  - Medical terminology auto-correction (e.g., "rotary cuff" → "rotator cuff", "tender at G trochanter" → "tenderness over the greater trochanter")
  - Medical abbreviation expansion (ROM, SLAP, etc.) based on clinical context
  - Intelligent pertinent negatives: auto-suggests relevant negative findings based on detected anatomical regions (e.g., if "knee" mentioned, suggests "No swelling", "Negative Lachman test")
- Cross-visit memory: summarizes previous visits for clinical continuity

### 2. Clinical Intelligence & Decision Support
- Evidence-based insights for diagnoses, drug interactions, clinical pathways
- Patient risk assessment: readmission risk, compliance risk, complication risk → overall `PatientRiskProfile`
- Doctor-patient communication analysis (engagement, comprehension, emotional states)
- Clinical pathway generation with evidence-based next steps, guidelines, timeframes
- All recommendations cross-referenced with MTUS guidelines with specific citations
- Real-time decision support during encounters via `live-decision-support.ts`

### 3. RFA (Request for Authorization) Generation
- AI extracts medical necessity justifications, clinical findings, conservative treatment history from SOAP notes
- Auto-populates insurance RFA forms (California DWC Form RFA)
- Supports optional `supportingDocuments` parameter — array of selected SOAP notes and uploaded medical records to include in the RFA packet
- Appeal letter generation when RFA is denied, referencing original request and addressing denial reasons
- Custom procedure-specific RFA templates learned from sample RFAs
- Approval probability prediction via `rfa-approval-analyzer.ts`

### 4. AI Style Learning
- Analyzes physician's historical SOAP notes (minimum 5-10) to learn unique writing style
- Captures formality, verbosity, terminology preferences, section ordering, common phrases
- Stores in `writing_style_profiles` table with confidence score and sample count
- Feeds learned preferences into AI prompt for style-consistent note generation
- Toggle via user settings (`enableAIStyleLearning`)
- Runs as background job via `background-jobs.ts`

### 5. AMA 5th Edition Impairment Rating Calculator
- Analyzes clinical data, imaging results, physical exam findings
- Calculates Whole Person Impairment (WPI) using Combined Values formula
- Covers Spine, Upper Extremity, Lower Extremity regions
- Assesses Maximum Medical Improvement (MMI)

### 6. AI Clinical Assistant
- Floating chat assistant (GPT-4o) available on all authenticated pages
- SOAP note editing, ICD code conversion, documentation enhancement, clinical questions
- Server-side note ownership verification and strict field whitelist for security
- Context-aware: knows the current patient and recent notes

### 7. Medical Coding Engine
- Suggests ICD-10 and CPT codes from documented procedures/diagnoses
- E&M level suggestion (99213 vs 99214) with justification based on clinical complexity
- 2023 AMA E&M guidelines via deterministic rules engine (`em-rules-engine-2023.ts`)
- NCCI (National Correct Coding Initiative) conflict detection
- Billing evaluation: checks if SOAP note supports claimed billing level
- Enhancement suggestions: identifies documentation improvements to support higher E&M levels

### 8. AI Quality Assurance / SOAP Proofreader
- Checks SOAP note completeness, clinical accuracy, internal consistency
- Ensures Plan matches Assessment, all findings are documented
- Body part consistency check (e.g., mentions "right shoulder" in Subjective but "left shoulder" in Plan)
- Risk flag identification
- Overall quality score

### 9. Physical Exam Analyzer
- Extracts and standardizes orthopedic physical maneuver findings (Lachman's, McMurray's, Hawkins, Neer, etc.)
- Provides standardized exam checklists by body region
- Analyzes objective findings for completeness

### 10. Workflow Superpowers
- Cross-visit memory: summarizes previous visits for clinical continuity
- Patient education generation: personalized discharge instructions based on diagnosis
- Prior imaging tracking across visits
- Past assessment continuity

### 11. Lab Result Extraction
- AI extracts lab values from uploaded text/documents
- Parses into structured data: test name, value, unit, reference range, status

### 12. AI Treatment Recommendations
- Evidence-based next-step recommendations based on MTUS, ODG, and ACOEM guidelines for workers' comp
- Includes ACOEM evidence levels (A, B, C, I-R, Not-B)
- Cross-references current SOAP note against historical medical records

### 13. Outcome Prediction
- Predicts patient recovery success rates from historical case data
- Return-to-work timeline estimation
- Complication probability assessment

### 14. Pre-Visit Screening
- Symptom analysis before appointments
- Urgency/severity classification
- Preparation recommendations for the provider

### 15. De-Identification Service
- Strips PII from transcripts before external AI processing
- Regex-based: names, dates of birth, addresses, phone numbers, SSNs
- Replaces with standardized placeholders (`[PATIENT_NAME]`, `[DATE_OF_BIRTH]`, etc.)

### 16. Denial Pattern Analysis (AI-Powered)
- Analyzes historical claim denials for patterns
- AI-generated insights on denial trends by payer, procedure, diagnosis
- Recommendations for documentation improvements to reduce future denials

### 17. Medical Literature Search (PubMed)
- Searches PubMed (NCBI E-utilities) for peer-reviewed articles relevant to specific diagnoses and treatments
- AI-optimized search queries using MeSH terms and Boolean operators (GPT-4o-mini)
- AI relevance ranking (1-10 score) with brief clinical relevance summaries for each article
- Generates formatted literature support statements with proper AMA-style citations (GPT-4o)
- Integrated into SOAP Note Editor (Literature tab) for inserting citations into the Plan section
- Integrated into RFA Automation Panel (Literature tab) for supporting prior authorization requests with evidence
- See [Medical Literature Search](#medical-literature-search-pubmed) section for full technical details

---

## ELEVENLABS CONVERSATIONAL AI AGENTS

### Scheduling Agent ("Sofia")
- **Agent ID**: Configured via `ELEVENLABS_AGENT_ID` env var (or per-user in profile settings `settings.elevenLabsAgentId`)
- **Default Agent ID**: `agent_2601kg6aeh48f3gbq9fa1x57n72w`
- **Purpose**: 24/7 AI-powered appointment booking, rescheduling, cancellation via voice
- **Tools** (all POST to `/api/elevenlabs-agent/unified-webhook`, differentiated by `tool` field in request body):

| Tool Name | Parameters | Description |
|:---|:---|:---|
| `patient_lookup` | `name`, `date_of_birth`, `phone_number`, `account_number` | Find patients by name/DOB/phone/account |
| `patient_medical_summary` | `patient_id` | Get recent SOAP notes and upcoming appointments |
| `check_availability` | `date`, `appointment_type`, `timestamp` | Check clinic availability against `schedule_availability` and `schedule_blockouts` |
| `schedule_appointment` | `patient_id`, `date`, `time`, `patient_name`, `appointment_type`, etc. | Book new appointment (accepts ISO `timestamp` field); sends Twilio SMS confirmation |
| `reschedule_appointment` | `appointment_id`, `new_date`, `new_time` | Reschedule existing appointment |
| `cancel_appointment` | `appointment_id`, `reason` | Cancel appointment |
| `office_info` | `topic` | Provide clinic details (address, hours, contact info) |
| `transfer_to_human` | `reason`, `department` | Initiate transfer to staff member |
| `log_patient_details` | `patient_name`, `insurance_provider`, `concern` | Log basic caller info to notifications |
| `log_assessment_answers` | `patient_name`, `category`, `question`, `answer` | Record assessment responses |
| `log_admin_request` | `requester_type`, `reason`, `contact_info` | Log requests from attorneys/adjusters |

- AI-scheduled appointments are marked `staffReviewed: false` for manual approval
- Browser-based widget on Scheduling page with signed WebSocket URL
- **Webhook Security**: Validates `x-elevenlabs-signature` or `authorization` header against `ELEVENLABS_WEBHOOK_SECRET`
- **Call Start/End Webhooks**: `call-start` logs beginning of conversation; `call-end` processes transcripts, generates summaries, and auto-creates patient history intakes using `conexemHistoryService`

### History-Taking Agent
- **Agent ID**: Configured via `ELEVENLABS_HISTORY_AGENT_ID` env var (or per-user `settings.elevenLabsHistoryAgentId`)
- **Default Agent ID**: `agent_8601kjx8ycxqe669b2s6h25d1gzy`
- **Purpose**: Interviews patients before appointments to collect structured medical history
- **Tools** (all POST to `/api/history-agent/unified-webhook`, differentiated by `tool` field):

| Tool Name | Parameters | Description |
|:---|:---|:---|
| `save_history_section` | `patient_name` (string), `section` (string), `content` (string) | Save specific interview segment |
| `finalize_intake` | `patient_name`, `patient_phone`, `date_of_injury`, `employer`, `occupation`, `claim_number`, `insurance_carrier` | Compile all sections and create `patient_history_intakes` record |

- **Supported History Sections**: `chief_complaint`, `history_of_injury`, `work_history`, `past_medical_history`, `past_surgical_history`, `medications`, `allergies`, `social_history`, `activities_of_daily_living`, `current_symptoms`, `subsequent_treatment`
- Uses in-memory `activeSessions` Map to accumulate sections during interview, keyed by lowercase patient name
- On finalize: creates `patient_history_intakes` record with all collected sections, sends notification to provider
- Browser-based widget on Patient Intakes page with connect/mute/end controls, real-time transcript display
- Dialog with proper state cleanup on close

---

## TWILIO VOICE AGENT & SMS

### Voice Agent
- Uses Twilio Media Streams connected to OpenAI Realtime API (`gpt-4o-realtime-preview-2024-10-01`)
- WebSocket endpoint at `/media-stream`
- Supports "scheduling" and "history_intake" modes
- Captures transcripts, extracts patient info, logs to `voice_call_logs` table
- Incoming calls handled via `POST /voice` Twilio webhook

### SMS Appointment Reminders
- Background service runs every hour
- Scans for appointments within 48-hour window
- Sends SMS via Twilio: `"Appointment Reminder: Your [type] appointment is scheduled for [date] at [time]."`
- Tracks `reminderSent` flag to prevent duplicates

---

## PATIENT CHECK-IN KIOSK

- Public page at `/checkin` (no login required)
- Patient lookup by last name + date of birth
- Document capture: government ID, insurance cards (front/back) — stored as base64 in `checkin_documents` table
- Insurance upload requirement varies by `caseType` (workers_comp skips insurance cards, private_insurance requires them)
- Updates appointment with `checkedInAt` timestamp
- Staff see green check-in badge on calendar; can view uploaded documents in appointment detail dialog

---

## PATIENT HISTORY INTAKE SYSTEM (CONEXEM Format)

- Voice agent interviews patients and structures data into CONEXEM template format for workers' comp / personal injury
- **Sections**: Chief Complaint, History of Injury, Work History, Past Medical History, Past Surgical History, Medications, Allergies, Social History (tobacco/alcohol/recreational drugs), Activities of Daily Living, Current Symptoms, Subsequent Treatment, Review of Systems
- Social history parsing extracts tobacco/alcohol/recreational drug use into structured jsonb
- Staff can link intakes to existing patient records (sets `linkedPatientId`)
- Linked intakes pre-populate SOAP notes for initial consultations
- Dashboard shows available intake data when selecting a patient for transcription
- **Status workflow**: `pending` → `reviewed` → `linked`
- Also auto-created from scheduling agent's `call-end` webhook via `conexemHistoryService`

---

## ORTHOPEDIC LIBRARY

### Body Regions (6)
Shoulder, Knee, Hip, Spine, Hand & Wrist, Foot & Ankle

### Conditions (with ICD-10 codes, symptoms, diagnostic workup, treatment options, workers' comp notes referencing ACOEM/MTUS guidelines)
- **Shoulder**: Rotator Cuff Tear, Shoulder Impingement Syndrome, Adhesive Capsulitis, SLAP Tear
- **Knee**: ACL Tear, Meniscus Tear, Total Knee Arthroplasty, Patellofemoral Syndrome
- **Hip**: Total Hip Arthroplasty, Hip Labral Tear, Trochanteric Bursitis
- **Spine**: Lumbar Disc Herniation, Lumbar Spinal Stenosis, Cervical Radiculopathy
- **Hand & Wrist**: Carpal Tunnel Syndrome, De Quervain's Tenosynovitis, Trigger Finger
- **Foot & Ankle**: Achilles Tendon Rupture, Plantar Fasciitis, Ankle Sprain/Instability

### Post-Operative Paperwork (printable, with CPT codes, recovery timelines, work status guidelines)
- **Shoulder**: Arthroscopic Rotator Cuff Repair, Arthroscopic Subacromial Decompression
- **Knee**: ACL Reconstruction, Arthroscopic Partial Meniscectomy, Total Knee Arthroplasty
- **Hip**: Total Hip Arthroplasty (Posterior), Hip Arthroscopy (Labral Repair + FAI)
- **Spine**: Lumbar Microdiscectomy, ACDF
- **Hand & Wrist**: Carpal Tunnel Release, Trigger Finger Release
- **Foot & Ankle**: Achilles Tendon Repair, Ankle ORIF

Each includes: immediate post-op care, wound care, activity restrictions, medications (narcotic weaning, NSAIDs, DVT prophylaxis), physical therapy phases, red flags/warning signs, work status return timelines (sedentary/light/heavy duty). Printable with patient and physician signature lines.

### MTUS/ACOEM Guidelines Database
Hardcoded evidence-based recommendations covering:
- Ankle/Foot, Elbow (2025 updates), Spine, Shoulder, Knee, Hand/Wrist
- Evidence levels: A (strong), B (moderate), C (limited), I-R (insufficient/recommended), Not-B (not recommended)
- Used by AI to justify treatments (e.g., "Physical Therapy [ACOEM Level A]") and flag non-recommended interventions

---

## BILLING SYSTEM (California Workers' Compensation Focus)

### Revenue Cycle Management
- **Payer Management**: Insurance carriers, claims administrators, attorneys with tracking of average days to pay and payment history
- **Bill Creation**: From scratch or auto-generated from SOAP notes (`/api/billing/bills/from-soap-note/:soapNoteId`)
- **California OMFS Fee Schedule**: Reference table for calculating allowed amounts by CPT code with RVU and conversion factors
- **Electronic Submission**: EDI 837P format via clearinghouse integration
- **Batch Submission**: Multiple bills submitted in a single batch

### Payment Processing
- **Payment Recording**: Individual payments against bills with check/EFT tracking
- **ERA 835 Import**: Parse electronic remittance advice files, match to bills, auto-post payments
- **Manual EOB Entry**: For paper explanations of benefits
- **Underpayment Detection**: Automatically flags payments below OMFS allowed amounts

### Denial Management
- **Appeals**: Track appeal lifecycle (draft → submitted → under_review → approved/denied)
- **Second Reviews** (CA Workers' Comp specific): 90-day deadline tracking, disputed CPT codes, fee schedule references
- **IBR Escalation**: Independent Bill Review when second review is denied
- **AI-Powered Denial Analysis**: Pattern detection across payers, procedures, diagnoses with actionable recommendations

### Analytics & Forecasting
- **Aging Summary**: Accounts receivable buckets (30, 45, 60, 90 days)
- **Payer Performance**: Payment speed, denial rates, average reimbursement by payer
- **Revenue Forecasting**: Predictive analytics on expected collections
- **Auto-Generated Follow-Up Tasks**: System creates follow-up tasks based on aging buckets

---

## COLLABORATIVE CARE

- **Care team management**: Invite members by email, assign roles (doctor, nurse, scribe, viewer)
- **Invitations**: Token-based with expiration, status tracking (pending, accepted, declined, expired)
- **Permission levels**: view_only, comment, edit
- **Shared patient access**: Owner shares specific patients with team members, can scope to specific sessions
- **Case comments**: Threaded discussions on sessions (`parentCommentId`), resolution tracking (`isResolved`)
- **Shared Patients page**: Dedicated view for accessing patients shared by other providers
- **Audit trail**: All shared access is logged

---

## EMR INTEGRATION

- **Supported Systems**: Epic, Cerner, Allscripts, athenahealth
- **OAuth2 Authorization**: Auth URL generation and callback handling per connection
- **FHIR R4 Data Exchange**: Standard-compliant data format for interoperability
- **Patient Sync**: Import patient demographics from EMR
- **Encounter Sync**: Import clinical encounters from EMR
- **Clinical Note Export**: Push transcription/SOAP notes to connected EMR systems
- **Sync Logs**: Track synchronization history for audit purposes
- **Real-time Collaboration**: WebSocket-based multi-user document editing via `real-time-collaboration.ts`

---

## STRIPE SUBSCRIPTION & PAYMENTS

- **Pro subscription** via Stripe Checkout (`/api/stripe/create-checkout-session`)
- **Webhooks** handle: `checkout.session.completed` (activate subscription), `customer.subscription.deleted` (deactivate)
- Maps Stripe `customer_id` and `subscription_id` to users table
- **Subscription guard**: `requireSubscription` middleware gates most authenticated routes — users without `pro` status redirected to `/pricing`
- **Cancellation**: Sets subscription to cancel at end of billing period (not immediate)
- **Reactivation**: Undoes pending cancellation
- **Callback pages**: `/subscription-success` and `/subscription-canceled`
- Stripe webhook mounted before JSON body parser (needs raw body for signature verification)

---

## NOTIFICATION SYSTEM

### Notification Types
- Appointment reminders, critical alerts, abnormal lab results, session completed, SOAP note generated, system updates, AI-scheduled appointment review required, intake completed

### Delivery
- In-app notifications with bell icon badge
- Priority-based toasts (critical, high, normal, low)
- Email notifications (configurable per user)
- SMS appointment reminders via Twilio

### User Preferences (`notification_preferences` table)
- Toggle each notification type on/off
- Configure reminder timing (`reminderTimeBefore`)
- Email notification toggle

### Polling
- Frontend polls `/api/notifications/unread/count` every 30 seconds via TanStack Query

---

## DESIGN & STYLING

- **Dark/light mode** with class-based toggling (`darkMode: ["class"]` in Tailwind config)
- CSS variables in `:root` and `.dark` classes for color theming
- Medical-themed design with professional color palette
- All components use explicit light/dark variants: `className="bg-white dark:bg-black text-black dark:text-white"`
- shadcn/ui components throughout (Button, Card, Dialog, Select, Tabs, Badge, Form, Table, etc.)
- `lucide-react` for action icons, `react-icons/si` for company logos
- Responsive layout with collapsible sidebar navigation
- Custom CSS properties use proper HSL format: `hsl(20, 14.3%, 4.1%)`

---

## CORE DESIGN PRINCIPLES

### "Information Only Inputted Once"
- All data entered anywhere auto-populates across all documents and forms
- **Auto-population flow**: Patient Record → SOAP Notes → Work Status Forms → RFA Forms → Billing → PDFs
- When generating any document, pull from: clinic settings (physician info), patient record (demographics, injury info, insurance), latest SOAP note (diagnosis, ICD codes, treatment plan), latest billing record (ICD/CPT codes), previous work status forms (restrictions, work status)
- Pattern: Only set fields that are currently empty (`if (!field) setField(value)`) to preserve user edits
- Auto-fill sources tracked and displayed as badges so users know data origin

### Minimal UI, Maximum Function
- Put as much logic in the frontend as possible; backend is for data persistence and API calls
- Minimize file count — collapse related components
- Show loading/skeleton states for all async operations
- Use TanStack Query for all data fetching with proper cache invalidation after mutations

---

## MEDICAL LITERATURE SEARCH (PubMed)

### Overview
AI-powered medical literature search integrated into clinical workflows. Searches the NCBI PubMed database for peer-reviewed articles to support clinical documentation and prior authorization requests.

### Architecture
- **Data Source**: PubMed via NCBI E-utilities API (free, no API key required)
  - `esearch.fcgi` for ID retrieval, `efetch.fcgi` for article metadata in XML format
  - Returns: PMID, title, authors, journal, publication year, abstract, DOI
- **AI Layer**:
  - **Query Optimization** (GPT-4o-mini): Converts diagnosis/treatment/body part into optimized PubMed search queries using MeSH terms, Boolean operators, and publication type filters
  - **Relevance Ranking** (GPT-4o-mini): Scores each article 1-10 for clinical relevance with brief summary; filters out articles scoring below threshold
  - **Support Statement Generation** (GPT-4o): Creates formatted literature support paragraphs with proper AMA-style citations from selected articles

### Backend Service (`server/services/scholar-search.ts`)
- `buildSearchQuery(diagnosis, treatment, bodyPart, context)` → Optimized PubMed query string
- `searchPubMed(query, maxResults)` → Raw article metadata from NCBI
- `rankArticleRelevance(articles, diagnosis, treatment)` → Scored and summarized articles
- `searchMedicalLiterature(params)` → Full pipeline: query → search → rank → return
- `generateLiteratureSupportStatement(articles, diagnosis, treatment)` → Formatted citation paragraph
- Fallback logic: If PubMed returns <3 results, a simpler query is automatically tried
- No PHI is logged (sanitized per HIPAA requirements)

### API Routes
- `POST /api/scholar/search` — Authenticated. Body: `{ diagnosis, treatment, bodyPart?, context?, maxResults? }`. Validates string types, enforces max lengths (500 chars for diagnosis/treatment, 200 for bodyPart, 1000 for context), caps maxResults at 15.
- `POST /api/scholar/generate-support` — Authenticated. Body: `{ articles, diagnosis, treatment }`. Validates 1-15 articles array, string types, max lengths.

### Frontend Component (`scholar-search-panel.tsx`)
- Reusable panel accepting `initialDiagnosis`, `initialTreatment`, `initialBodyPart` props
- Props auto-sync via `useEffect` when parent data loads asynchronously
- Displays PubMed badge, input fields, and "Search Medical Literature" button
- Results show: title, authors, journal + year, relevance badge (color-coded: green ≥8, yellow ≥5, red <5), expandable abstract
- Article selection with checkboxes, select all/deselect all toggle
- "Generate Literature Support Statement" button creates citation paragraph from selected articles
- Callbacks: `onInsertCitation(text)` and `onInsertSupport(text)` for parent integration

### Integration Points
1. **SOAP Note Editor** (`soap-note-editor.tsx`, Literature tab): Pre-fills diagnosis/treatment from SOAP note data. "Insert Citation" and "Insert Support" buttons append text to the Plan section of the note.
2. **RFA Automation Panel** (`rfa-automation-panel.tsx`, Literature tab): Pre-fills from RFA context. "Copy to Clipboard" for pasting into RFA supporting documentation.

---

## ENVIRONMENT VARIABLES REQUIRED

| Variable | Purpose |
|:---|:---|
| `DATABASE_URL` | PostgreSQL connection string |
| `OPENAI_API_KEY` | OpenAI API key (GPT-4o, Whisper, Realtime) |
| `ELEVENLABS_API_KEY` | ElevenLabs API key |
| `ELEVENLABS_AGENT_ID` | Default scheduling agent ID (`agent_2601kg6aeh48f3gbq9fa1x57n72w`) |
| `ELEVENLABS_HISTORY_AGENT_ID` | Default history-taking agent ID (`agent_8601kjx8ycxqe669b2s6h25d1gzy`) |
| `ELEVENLABS_WEBHOOK_SECRET` | Webhook signature verification |
| `TWILIO_ACCOUNT_SID` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | Twilio phone number for SMS/calls |
| `STRIPE_SECRET_KEY` | Stripe API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signature secret |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Firebase service account credentials (JSON) |
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `N8N_WEBHOOK_API_KEY` | n8n integration authentication key |
| `SESSION_SECRET` | Session encryption key |
| `ENCRYPTION_KEY` | AES-256 key for PHI encryption |
| `ASSEMBLYAI_API_KEY` | AssemblyAI transcription API key |

---

## SERVER ARCHITECTURE NOTES

- Server starts listening immediately on port 5000, then initializes routes asynchronously
- Health check endpoints (`/healthz`, `/_health`, `/_ah/health`, `HEAD /`) respond immediately before any async init
- `apiRouter` is mounted synchronously at `/api` before static files, ensuring API routes take priority over SPA catch-all
- Stripe webhooks mount before JSON body parser (need raw body for signature verification)
- ElevenLabs and history agent routes also mount on `apiRouter` (NOT `app.use()`) to avoid SPA catch-all overriding in production
- In development: Vite dev server handles frontend with HMR
- In production: Static files served from `dist/public` with SPA catch-all (`res.sendFile('index.html')`)
- Background services (voice agent WebSocket at `/media-stream`, appointment reminders hourly, data retention cleanup) start after route initialization and don't affect request handling on failure
- HIPAA-safe request logger avoids logging request bodies
- Security headers applied early in middleware pipeline via `enforceHttps` and `sanitizeHeaders`

---

This prompt contains the complete specification for OrthoPal AI Pro. Every database table, API endpoint, frontend page, AI feature, backend service, integration, security measure, and design decision is documented above. The application can be fully recreated from this specification.
