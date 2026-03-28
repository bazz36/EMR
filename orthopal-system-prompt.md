# OrthoPal AI Pro — Complete Application System Prompt

> This document comprehensively describes the entire OrthoPal AI Pro application — its architecture, features, database schema, API routes, frontend pages, AI systems, external integrations, security measures, and design decisions — in sufficient detail to recreate the application from scratch.

---

## 1. Overview

**OrthoPal AI Pro** is a full-stack medical transcription, scheduling, billing, and clinical intelligence platform built for **orthopedic Workers' Compensation (WC) and Personal Injury (PI) practices** in California. It transforms physician dictation into comprehensive, MTUS-compliant SOAP notes, automates RFA (Request for Authorization) generation, manages patient scheduling via AI voice agents, handles billing/revenue cycle management, and provides clinical decision support — all within a HIPAA-compliant environment.

### Core Design Principle: "Information Only Inputted Once"
All data entered anywhere in the system auto-populates across all documents and forms. The data flow is:
**Patient Record → SOAP Notes → Work Status Forms → RFA Forms → Billing → PDFs**

When generating any document (PDF, form), pull from: clinic settings (physician info), patient record (demographics, injury info, insurance), latest SOAP note (diagnosis, ICD codes, treatment plan), latest billing record (ICD/CPT codes), and previous work status forms (restrictions, work status). Auto-fill uses the pattern: only set fields that are currently empty (`if (!field) setField(value)`) to never overwrite user edits.

---

## 2. Tech Stack

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite (preconfigured — `vite.config.ts` and `server/vite.ts` are NEVER modified)
- **UI Library**: shadcn/ui (Radix UI primitives) + Tailwind CSS with medical-themed design
- **State Management**: TanStack React Query v5 (object form only) for server state; React hooks for local state
- **Routing**: Wouter (lightweight React router)
- **Forms**: react-hook-form with `zodResolver` for validation using Zod schemas from `@shared/schema.ts`
- **Icons**: lucide-react for action icons, react-icons/si for company logos
- **Import Aliases**: `@/` → `client/src/`, `@shared/` → `shared/`, `@assets/` → `attached_assets/`

### Backend
- **Runtime**: Node.js with Express.js (TypeScript, ES modules)
- **ORM**: Drizzle ORM with PostgreSQL
- **Database**: PostgreSQL (primary data) + Firebase Firestore (PHI storage, contract management)
- **Authentication**: Custom bcrypt-based password hashing + session token management
- **API Pattern**: RESTful JSON API under `/api/` prefix
- **AI**: OpenAI GPT-4o for clinical intelligence, Whisper for transcription

### Shared
- **Schema**: `shared/schema.ts` — Drizzle table definitions, Zod validation schemas, TypeScript types
- **Pattern**: `createInsertSchema` from `drizzle-zod` with `.omit()` for auto-generated fields

### Key NPM Packages
- `express`, `drizzle-orm`, `drizzle-zod`, `zod`
- `openai` (GPT-4o, Whisper, Realtime API)
- `@tanstack/react-query`, `wouter`
- `bcrypt`, `crypto` (for AES-256-GCM encryption)
- `firebase-admin` (Firestore)
- `stripe` (payments)
- `elevenlabs` (voice AI agents)
- `@radix-ui/*`, `tailwindcss`, `lucide-react`

---

## 3. Database Schema

All tables use `varchar` primary keys with auto-generated IDs (`${Date.now()}-${random}`). All tables use `text` fields as foreign keys (no explicit `references()` constraints in Drizzle definitions).

### 3.1 User Management

#### `users`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | Auto-generated |
| email | text UNIQUE | Required |
| passwordHash | text | bcrypt (12 rounds) |
| firstName, lastName | text | Required |
| isEmailVerified | boolean | Default false |
| resetToken, resetTokenExpiry | text, timestamp | Password reset |
| stripeCustomerId | text | Stripe integration |
| subscriptionStatus | text | "free" or "pro" |
| subscriptionId | text | Stripe subscription ID |
| enableAIStyleLearning | boolean | Opt-in AI style learning |
| createdAt, updatedAt | timestamp | Auto-set |

#### `user_profiles`
Multi-profile support per user (e.g., different specialties/practices).
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId | text | FK to users |
| profileName | text | e.g., "Main Practice" |
| specialty | text | e.g., "Orthopedic Surgery" |
| licenseNumber, npiNumber | text | Optional credentials |
| hospitalAffiliation | text | Optional |
| isDefault | boolean | Default profile flag |
| settings | jsonb | Profile-specific settings (includes `elevenLabsAgentId`) |
| aiStyleLearningEnabled | boolean | Per-profile AI learning |

#### `clinic_settings`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | Owner references |
| clinicName, address, city, state, zipCode, phone | text | Required clinic info |
| fax, email, website | text | Optional |
| providerName | text | Required |
| providerTitle, providerSpecialty | text | e.g., "MD", "Orthopedic Surgery" |
| providerNPI, providerLicense, providerDEA | text | Credentials |
| logoUrl, letterhead, footerText | text | Branding |
| taxId | text | For billing |
| isDefault | boolean | |

### 3.2 Patient Management

#### `patients`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | Owner references |
| name, mrn, dateOfBirth | text | Required demographics |
| caseType | text | "workers_comp", "personal_injury", "private_insurance", "medicare" |
| claimsAdjusterContact, adjusterNumber | text | WC fields |
| claimNumber, dateOfInjury, urNumber | text | Claim details |
| bodyPartsOnClaim | text | Body parts on WC claim |
| caseStatus | text | "pending", "active", "settled", "closed" |
| settlementAmount, settlementDate | text | PI case fields |
| surgeryNeeded, surgeryStatus | text | Surgery tracking |
| surgeryDenialReason, surgeryApprovalDate | text | Auth tracking |
| insuranceProvider, insurancePolicyNumber, insuranceGroupNumber | text | Insurance info |
| mpnName, mpnContactInfo | text | Medical Provider Network (WC) |
| defaultProcedure, preferredVisitTypes | text | Workflow optimization |
| primaryAnatomicalCategory | text | e.g., "shoulder", "knee" |
| commonChiefComplaints | text | Frequently used complaints |
| lastVisitType, lastVisitCategory, lastChiefComplaint | text | Session memory |
| emrSystemId, fhirId, lastSyncAt | text/timestamp | EMR integration |
| socialSummary, surgicalSummary, pastMedicalSummary | text | Pre-visit summaries |
| habitsSummary, careParticipationSummary, supportsToCareSummary | text | Pre-visit summaries |

#### `patient_comments`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId, patientId | text | References |
| comment | text | Comment content |
| commentType | text | "general", "clinical", "administrative" |
| authorName | text | |
| isInternal | boolean | Internal-only flag |

### 3.3 Transcription & SOAP Notes

#### `transcription_sessions`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId, patientId | text | References |
| templateId | text | Selected template |
| procedure | text | Procedure name |
| visitType | text | "initial_consultation", "follow_up", "post_op", etc. |
| visitCategory | text | "general", "workers_comp", "personal_injury" |
| chiefComplaint | text | |
| clinicalSummary | text | AI-generated summary |
| selectedHeaders | text[] | Custom note headers |
| status | text | "in_progress", "completed", "cancelled" |
| duration | integer | Session duration in seconds |
| wordCount | integer | |
| confidence | real | AI confidence score |

#### `transcriptions`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| sessionId | text | FK to transcription_sessions |
| content | text | Final transcription |
| rawTranscript | text | Original unprocessed text |
| medicallyEnhanced | text | AI-corrected version |
| isFinalized | boolean | |

#### `soap_notes`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| sessionId, patientId, userId | text | References |
| status | text | "draft", "final", "signed", "amended" |
| title | text | Note title |
| version | integer | Version tracking |
| subjective, objective, assessment, plan | text | SOAP sections |
| structuredData | jsonb | Full structured note data |
| problems, examFindings, orders, procedures, medications | jsonb (string[]) | Structured clinical data |
| vitals | jsonb | Vital signs object |
| riskFactors | jsonb (string[]) | |
| primaryDiagnosis | text | |
| secondaryDiagnoses | jsonb (string[]) | |
| cptCodes, modifiers | jsonb (string[]) | Billing codes |
| emLevel | text | E&M level (99213, 99214, etc.) |
| chiefComplaint, historyOfPresentIllness | text | |
| pastMedicalHistory, physicalExamination, imaging | text | |
| pertinentNegatives, medicalTermsUsed | jsonb (string[]) | |
| confidence | real | AI confidence |
| codingRationale | jsonb | AI coding reasoning |
| originalTranscript | text | Source transcript |
| lockedAt, signedAt | timestamp | Note lifecycle |
| signedBy, signature | text | E-signature |
| structuredNote | text | Full formatted note |
| detectedProcedures | jsonb | AI-detected procedures |
| rfaGenerated | boolean | Whether RFA was generated |
| isFinalized | boolean | |
| qualityRating | integer | 1-5 rating |
| wasStyleLearned | boolean | Whether AI learned from this note |
| styleProfileVersion, styleProfileId | integer/text | Style learning tracking |

#### `writing_style_profiles`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | References |
| formality | text | "formal", "casual", "moderate" |
| verbosity | text | "concise", "detailed", "comprehensive" |
| terminology | jsonb | `{ preferredTerms, abbreviations, avoidedPhrases }` |
| sectionOrder | jsonb (string[]) | Custom section ordering |
| commonPhrases, sentencePatterns | jsonb (string[]) | Learned patterns |
| sectionPreferences | jsonb | `{ includeImaging, separateAssessmentAndPlan, pertinentNegativesDetail }` |
| confidence | real | 0-1, learning confidence |
| lastTrainedAt | timestamp | |
| sourceNoteCount | integer | Notes used for training |
| sourceNoteIds | jsonb (string[]) | |
| isActive | boolean | |
| version | integer | |
| qualityScore | real | 0-100 |

### 3.4 Templates

#### `procedure_templates`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | null for system defaults |
| name | text | Template name |
| description | text | |
| category | text | "Workers Comp", "Personal Injury", "Orthopedic", "Reference" |
| content | text | Full template content (markdown) |
| isDefault | boolean | System-seeded template |
| isCustom | boolean | User-created |

**9 Default Templates (auto-seeded on first GET /api/templates):**
1. STP Initial Orthopedic Eval/RFA
2. PI Orthopedic Evaluation
3. PI Progress Report
4. Request for Surgery - Shoulder (CPT 29826/29824/29822/29827)
5. WC Comprehensive SOAP Note (with extensive AI rules)
6. WC Follow-Up SOAP Note with Last-Visit Summary
7. PI Initial Evaluation - Orthopedic (first-person, causation, CA disclosure)
8. WC History Taking & Intake (CT/DOI intake with body part templates)
9. MTUS Guidelines RFA & Treatment Reference (by body part with CPT/HCPCS codes)

#### `clinic_note_headers`
Custom section headers for SOAP notes.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | Owner |
| name | text | Header name |
| displayOrder | integer | Sort order |
| isActive | boolean | |
| isDefault | boolean | |

#### `note_export_templates`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | Owner |
| name, description | text | |
| headers | jsonb | Array of `{ field, label, included, order }` |
| isDefault | boolean | |

### 3.5 Scheduling System

#### `appointments`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | Provider references |
| patientId | text | Optional link to patient |
| patientName, patientPhone, patientEmail | text | Contact info |
| dateOfBirth | text | |
| appointmentType | text | Type of visit |
| appointmentDate | timestamp | Scheduled date/time |
| duration | integer | Minutes (default 30) |
| status | text | "scheduled", "confirmed", "completed", "cancelled", "no_show" |
| chiefComplaint, notes | text | |
| patientAddress | text | |
| caseType | text | WC/PI/private |
| attorneyName, attorneyPhone, attorneyFirm | text | PI attorney info |
| caseManagerName, caseManagerPhone | text | WC case manager |
| claimNumber, insuranceProvider | text | |
| scheduledBy | text | "ai_agent", "staff", "patient" |
| callLogId | text | FK to voice_call_logs |
| confirmationSent, reminderSent | boolean | |
| staffReviewed | boolean | Whether staff reviewed AI booking |
| staffReviewedBy, staffReviewedAt, staffNotes | text/timestamp | Review tracking |
| cancellationReason | text | |
| checkedInAt | timestamp | Self-check-in timestamp |

#### `schedule_availability`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | Provider |
| dayOfWeek | integer | 0 (Sunday) - 6 (Saturday) |
| startTime, endTime | text | "09:00", "17:00" format |
| slotDuration | integer | Minutes (default 30) |
| appointmentTypes | jsonb (string[]) | Allowed types for this slot |
| isActive | boolean | |
| specificDate | text | Override for specific date |
| effectiveStartDate, effectiveEndDate | timestamp | Date range |

#### `schedule_blockouts`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | |
| startDateTime, endDateTime | timestamp | Blocked period |
| reason | text | |
| blockType | text | "vacation", "meeting", "surgery", "other" |

#### `appointment_types`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | |
| name, displayName | text | Internal/display names |
| description | text | |
| duration | integer | Default duration |
| color | text | Hex color for calendar |
| requiresReview | boolean | Needs staff review |
| allowAIScheduling | boolean | AI agent can book |
| isDefault, isActive | boolean | |

#### `voice_call_logs`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId | text | |
| callSid | text | Twilio call SID |
| callerNumber, callerName | text | Caller info |
| callDuration | integer | Seconds |
| callStatus | text | "completed", "failed", etc. |
| callTranscript, callSummary | text | AI-generated |
| appointmentScheduled | boolean | Whether booking was made |
| appointmentId | text | FK to appointments |
| escalatedToStaff | boolean | Human handoff occurred |
| escalationReason | text | |
| aiConfidence | real | |
| errorOccurred | boolean | |
| errorMessage | text | |
| metadata | jsonb | |

#### `checkin_documents`
| Column | Type | Notes |
|--------|------|-------|
| appointmentId | text | FK to appointments |
| documentType | text | "government_id", "insurance_front", "insurance_back" |
| fileName, mimeType | text | |
| fileData | text | Base64-encoded file |

### 3.6 Clinical Intelligence

#### `treatment_recommendations`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| patientId, userId, soapNoteId | text | References |
| caseType | text | |
| nextStepRecommendation | text | AI recommendation |
| mtusGuidelines, odgGuidelines, aecomGuidelines | jsonb (string[]) | Supporting guidelines |
| clinicalReasoning | text | |
| alternativeOptions | jsonb (string[]) | |
| estimatedDuration | text | |
| requiredAuthorizations | jsonb (string[]) | |
| contraindicationsChecked | boolean | |
| confidence | real | |
| reviewedByPhysician | boolean | |

#### `patient_outcomes`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId, sessionId | text | References |
| treatmentType, diagnosis, diagnosisICD | text | |
| procedure, procedureCPT | text | |
| outcomeDate | timestamp | |
| followUpWeeks | integer | |
| painLevelBefore, painLevelAfter | integer | 0-10 scale |
| functionalStatus | text | |
| returnedToWork | boolean | |
| patientSatisfaction | integer | 1-5 |
| complications | text | |
| reoperation | boolean | |
| anonymizedData | jsonb | De-identified for analytics |

#### `treatment_protocols`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId, sessionId | text | |
| diagnosis, diagnosisICD | text | |
| treatmentPlan, treatmentType | text | |
| mtusCompliant | boolean | |
| rationale, expectedOutcome | text | |
| alternativesConsidered | jsonb (string[]) | |
| outcomeId | text | FK to patient_outcomes |

#### `physician_decisions`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId, sessionId | text | |
| clinicalScenario | jsonb | Full scenario data |
| decisionType, decisionMade | text | |
| influencingFactors | jsonb (string[]) | |
| patientAge | integer | |
| patientGender, injuryDuration | text | |
| priorTreatments, comorbidities | jsonb (string[]) | |
| outcomeId | text | FK |
| decisionQuality | text | |

### 3.7 Billing & RFA

#### `rfa_forms`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId, patientId | text | |
| soapNoteId | text | Source SOAP note |
| formNumber | text | DWC RFA form number |
| dateCreated | text | |
| treatmentRequested, diagnosis | text | |
| physicianName | text | |
| status | text | "pending", "submitted", "approved", "denied" |
| pdfUrl | text | Generated PDF URL |
| metadata | jsonb | |

#### `prescriptions`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId, patientId | text | |
| soapNoteId | text | Source note |
| medicationName, dosage, frequency | text | Required |
| duration, quantity | text | |
| refills | integer | |
| prescribedDate, prescribingPhysician | text | |
| status | text | "active", "discontinued", "completed" |
| notes | text | |

#### `work_status_forms`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, profileId, patientId | text | |
| soapNoteId | text | Source note |
| formDate | text | |
| workStatus | text | "full_duty", "modified_duty", "ttd" |
| restrictions | text | Specific restrictions |
| returnToWorkDate | text | |
| physicianName, duration | text | |
| status | text | "active", "expired" |
| pdfUrl | text | |

### 3.8 Contracts & Legal

#### `contract_templates`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| name | text | Contract name |
| type | text | "terms_of_service", "business_associate_agreement", "pilot_agreement" |
| version | text | Semantic version |
| content | text | Full contract text |
| isActive | boolean | |
| effectiveDate | timestamp | |

#### `contract_acceptances`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId | text | |
| contractTemplateId, contractType, contractVersion | text | |
| acceptedAt | timestamp | |
| ipAddress, userAgent | text | Acceptance metadata |
| digitalSignature | text | E-signature |
| isValid | boolean | |

#### `contract_versions`
Tracks changes between contract versions.

### 3.9 Collaborative Care

#### `care_team_members`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId | text | Team owner |
| memberUserId, memberEmail, memberName | text | Team member |
| memberSpecialty, memberRole | text | |
| permissionLevel | text | "view_only", "comment", "edit", "full_access" |
| canComment, canEditNotes, canViewBilling | boolean | Granular permissions |
| status | text | "active", "inactive", "removed" |

#### `care_team_invitations`
Invitation system with expiry, accept/reject tracking.

#### `case_comments`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| sessionId, patientId, userId | text | References |
| userEmail, userName, userSpecialty | text | Commenter info |
| comment | text | |
| commentType | text | "general", "clinical", "question" |
| isPrivate | boolean | |
| parentCommentId | text | Threading support |

#### `shared_patient_access`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| patientId, ownerId | text | |
| sharedWithUserId, sharedWithEmail | text | |
| permissionLevel | text | |
| canComment, canViewAllSessions | boolean | |
| specificSessionIds | jsonb (string[]) | Optional session-level access |
| expiresAt | timestamp | Optional time limit |
| revokedAt | timestamp | |

### 3.10 Medical Records & Labs

#### `uploaded_medical_records`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| patientId, userId | text | |
| fileName, fileType | text | |
| fileSize | integer | |
| fileUrl | text | |
| category | text | "lab_results", "imaging", "consultation_notes", "other" |
| documentType | text | "rfa", "work_status", "imaging", "clinic_note", "denial", "other" |
| providerName, recordDate | text | |
| extractionStatus | text | "pending", "processing", "completed", "failed" |
| extractedData | jsonb | AI-extracted structured data |
| aiSummary | text | AI-generated summary |
| keyFindings | text[] | |
| metadata | jsonb | Type-specific metadata |

#### `lab_results`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| patientId, userId, uploadedRecordId | text | |
| testName, testCode | text | |
| value, unit | text | |
| normalRangeLow, normalRangeHigh | text | |
| status | text | "normal", "abnormal", "critical", "pending" |
| category, orderedBy, labName | text | |
| specimenType | text | |
| collectedAt, resultedAt | timestamp | |

### 3.11 Notifications

#### `notifications`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId | text | |
| type | text | "appointment_reminder", "critical_alert", "abnormal_lab", "session_completed", "soap_note_ready", "system_update" |
| priority | text | "low", "normal", "high", "critical" |
| title, message | text | |
| actionUrl | text | Deep link |
| relatedEntityId, relatedEntityType | text | |
| isRead | boolean | |
| readAt | timestamp | |

#### `notification_preferences`
Per-user notification settings for each notification type.

### 3.12 Patient History Intake

#### `patient_history_intakes`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId | text | patientId initially null until linked |
| patientPhone, patientName | text | |
| rawDocBody | text | Full raw intake transcript |
| chiefComplaint, historyOfInjury | text | CONEXEM fields |
| subsequentTreatment, currentSubjectiveComplaint | text | |
| pastMedicalHistory, pastSurgicalHistory | text | |
| medications, allergies | text | |
| socialHistory | jsonb | `{ tobacco, alcohol, recreationalDrugs }` |
| activitiesOfDailyLiving | text | |
| jobDescription, dateOfInjury | text | |
| employer, occupation | text | |
| claimNumber, insuranceCarrier | text | |
| status | text | "pending", "linked", "used" |
| usedInSessionId | text | Session where intake was used |

### 3.13 Billing Agent System

#### `billing_payers`
Insurance carriers, claims administrators.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId | text | Owner |
| name | text | Payer name |
| type | text | "claims_administrator", "insurance", "self_insured" |
| address, city, state, zipCode | text | Address |
| phone, fax, email | text | Contact |
| ediPayerId | text | Electronic Data Interchange payer ID |
| avgDaysToPay | integer | Performance metric |
| paymentRating | text | A-F based on performance |
| totalBilled, totalPaid, totalDenied | real | Running totals |
| notes | text | |
| isActive | boolean | |

#### `billing_bills`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId | text | References |
| soapNoteId, payerId | text | Source note, payer |
| claimNumber, billNumber | text | billNumber is auto-generated unique |
| dateOfService | timestamp | |
| dateSubmitted | timestamp | |
| status | text | "draft", "pending", "submitted", "paid", "partial", "denied", "appealed" |
| cptCodes | jsonb | Array of `{ code, description, units, chargeAmount, allowedAmount }` |
| icdCodes | jsonb (string[]) | |
| totalCharged, totalAllowed, totalPaid | real | Financial totals |
| adjustmentAmount, balanceDue | real | |
| submissionMethod | text | "electronic", "paper", "fax" |
| submissionReference, ediStatus | text | |
| paymentDueDate, lastPaymentDate | timestamp | |
| daysOutstanding | integer | |
| denialReason, denialCode | text | |
| denialDate | timestamp | |
| renderingProviderNpi, billingProviderNpi | text | |
| placeOfService | text | Default "11" (Office) |
| notes | text | |
| attachments | jsonb (string[]) | |
| metadata | jsonb | |

#### `billing_payments`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, billId, payerId | text | References |
| paymentDate | timestamp | |
| paymentAmount | real | |
| paymentMethod | text | "check", "eft", "credit_card" |
| checkNumber, eftReference, eobReference | text | |
| paymentDetails | jsonb | Array of `{ cptCode, chargedAmount, allowedAmount, paidAmount, adjustmentReason }` |
| adjustmentCodes | jsonb | Array of `{ code, amount, description }` |
| status | text | "pending", "posted", "voided" |
| isUnderpayment | boolean | |
| underpaymentAmount | real | |

#### `billing_appeals`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, billId | text | References |
| paymentId | text | If appealing specific payment |
| appealType | text | "denial", "underpayment", "late_payment" |
| appealReason | text | |
| appealAmount, originalAmount | real | |
| status | text | "draft", "submitted", "pending", "won", "lost", "partial" |
| dateSubmitted | timestamp | |
| submissionMethod | text | "electronic", "paper", "fax", "ibr" |
| submissionReference | text | |
| appealDeadline, ibrDeadline | timestamp | CA-specific deadlines |
| dateResolved | timestamp | |
| resolutionAmount | real | |
| resolutionNotes | text | |
| supportingDocuments | jsonb (string[]) | |
| argumentText | text | Appeal letter content |
| ibrFiled | boolean | Independent Bill Review (CA WC specific) |
| ibrCaseNumber, ibrDecision | text | |
| daysOpen | integer | |

#### `billing_fee_schedule`
California Workers' Comp OMFS (Official Medical Fee Schedule).
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| cptCode | text | CPT code |
| description | text | |
| category | text | "E&M", "Surgery", "Radiology", etc. |
| baseRate | real | Base Medicare rate |
| conversionFactor | real | CA WC multiplier (default 1.2 = 120% of Medicare) |
| allowedAmount | real | Final calculated amount |
| rvu | real | Relative Value Unit |
| facilityRate, nonFacilityRate | real | |
| effectiveDate, expirationDate | timestamp | |
| modifier | text | "25", "26", "TC", etc. |
| isActive | boolean | |

#### `billing_tasks`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId | text | |
| billId, appealId, patientId | text | Optional references |
| taskType | text | "submit_bill", "follow_up", "appeal", "ibr_deadline", "payment_due" |
| title, description | text | |
| dueDate | timestamp | |
| priority | text | "low", "normal", "high", "urgent" |
| status | text | "pending", "in_progress", "completed", "cancelled" |
| completedAt | timestamp | |
| completedBy | text | |

#### `billing_era_imports`
ERA/EOB import records.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId | text | |
| fileName | text | |
| fileType | text | "era_835", "eob_manual", "eob_scan" |
| payerName, payerId | text | |
| checkNumber | text | |
| checkDate, paymentDate | timestamp | |
| checkAmount | real | |
| totalClaimsCount, matchedClaimsCount | integer | |
| totalPaidAmount, totalAdjustedAmount | real | |
| status | text | "pending", "processing", "completed", "error" |
| errorMessage | text | |
| rawContent | text | Raw ERA 835 content |
| parsedData | jsonb | Parsed claim-level data |
| processedAt | timestamp | |

#### `billing_era_line_items`
Individual claim payments from ERA imports.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| eraImportId | text | FK to billing_era_imports |
| billId | text | Matched bill (null if unmatched) |
| patientName, patientAccountNumber | text | |
| claimNumber | text | |
| serviceDate | timestamp | |
| cptCode, modifiers | text | |
| billedAmount, allowedAmount, paidAmount, adjustmentAmount | real | |
| adjustmentReasonCode | text | e.g., "CO-45", "PR-1" |
| adjustmentDescription | text | |
| patientResponsibility | real | |
| remarkCodes, remarkDescriptions | text | e.g., "N130", "M144" |
| matchStatus | text | "matched", "unmatched", "multiple_matches" |
| isPosted | boolean | Whether payment has been posted |
| postedAt | timestamp | |

#### `billing_submissions`
E-billing submission history.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, billId, payerId | text | |
| submissionType | text | "initial", "corrected", "void" |
| submissionMethod | text | "electronic", "paper", "fax" |
| clearinghouse | text | "Availity", "Trizetto", "Change Healthcare" |
| ediTransactionId, ediControlNumber | text | |
| edi837Content | text | Actual EDI content |
| status | text | "pending", "accepted", "rejected", "acknowledged", "paid" |
| statusMessage, responseCode, responseMessage | text | |
| submittedAt, acknowledgedAt, processedAt | timestamp | |
| errorCode, errorDescription | text | |
| retryCount | integer | |
| lastRetryAt | timestamp | |
| submittedBy | text | |
| metadata | jsonb | |

#### `billing_second_reviews`
California Workers' Comp second review requests (provider disputes underpayment).
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | Prefixed "SR-" |
| userId, billId, payerId | text | |
| originalAmountBilled, originalAmountPaid | real | |
| amountDisputed | real | Difference being disputed |
| disputedCptCodes | text[] | Array of CPT codes |
| disputedLineItems | jsonb | Detailed breakdown per line item |
| reviewReason | text | "fee_schedule_discrepancy", "incorrect_modifier", "missing_units", "bundling_dispute", etc. |
| reasonDescription | text | Detailed explanation |
| supportingDocumentation | text[] | |
| feeScheduleYear | integer | Which OMFS year applies |
| feeScheduleReference | text | Citation to specific OMFS section |
| calculatedCorrectAmount | real | |
| status | text | "draft", "submitted", "under_review", "approved", "partially_approved", "denied", "closed" |
| statusReason | text | |
| responseDate | timestamp | |
| responseAmount | real | Additional amount paid after review |
| responseNotes | text | |
| originalEorDate | timestamp | Explanation of Review date |
| deadlineDate | timestamp | 90 days from EOR |
| submittedDate | timestamp | |
| escalatedToIbr | boolean | Whether escalated to Independent Bill Review |
| ibrReferenceId | text | |

#### `billing_documents`
Document attachments for bills, appeals, second reviews.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | Prefixed "DOC-" |
| userId | text | |
| billId, appealId, secondReviewId, patientId | text | Optional references |
| documentType | text | "medical_record", "eob", "eor", "authorization", "imaging", "lab", "correspondence", "other" |
| documentName, fileName | text | |
| fileSize | integer | |
| mimeType | text | |
| storageKey | text | For file storage |
| description | text | |
| uploadedBy | text | |

### 3.14 DICOM Imaging

#### `dicom_studies`
Medical imaging studies from patient CDs.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId | text | |
| studyInstanceUID | text | DICOM UID |
| studyDate | text | |
| studyDescription | text | |
| modality | text | "CT", "MR", "XR", "US", etc. |
| bodyPart | text | "Knee", "Shoulder", "Spine", etc. |
| laterality | text | "Left", "Right", "Bilateral" |
| institutionName | text | |
| referringPhysician | text | |
| numberOfSeries, numberOfImages | integer | |
| patientName, patientBirthDate | text | |
| accessionNumber | text | |
| notes | text | |
| status | text | "uploaded", "reviewed", "archived" |
| uploadedAt, reviewedAt | timestamp | |
| reviewedBy | text | |

#### `dicom_series`
Series within a DICOM study.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| studyId | text | FK to dicom_studies |
| seriesInstanceUID | text | |
| seriesNumber | integer | |
| seriesDescription | text | |
| modality | text | |
| bodyPartExamined | text | |
| numberOfImages | integer | |

#### `dicom_images`
Individual DICOM images stored as base64.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| studyId, seriesId | text | References |
| sopInstanceUID | text | |
| instanceNumber | integer | |
| imageData | text | Base64 encoded DICOM file |
| fileName | text | |
| fileSize | integer | |
| rows, columns | integer | Image dimensions |
| windowCenter, windowWidth | real | Display settings |
| rescaleIntercept, rescaleSlope | real | |
| photometricInterpretation | text | |
| bitsAllocated | integer | |

### 3.15 Clinical Operations

#### `patient_alerts`
Allergies, drug interactions, clinical warnings.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId | text | |
| alertType | text | "allergy", "drug_interaction", "clinical_warning", "fall_risk", "immunocompromised" |
| severity | text | "low", "moderate", "high", "critical" |
| title | text | |
| description | text | |
| allergen | text | For allergy alerts |
| reaction | text | Allergic reaction description |
| interactingDrugs | text | Comma-separated drug names |
| onsetDate | text | |
| verifiedBy | text | |
| verifiedAt | timestamp | |
| isActive | boolean | |

#### `patient_vitals`
Vital signs tracking over time.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId | text | |
| soapNoteId | text | Optional link to SOAP note |
| recordedAt | timestamp | |
| recordedBy | text | |
| bloodPressureSystolic, bloodPressureDiastolic | integer | |
| heartRate, respiratoryRate | integer | |
| temperature | real | |
| temperatureUnit | text | "F" or "C" |
| oxygenSaturation | integer | |
| weight | real | |
| weightUnit | text | "lbs" or "kg" |
| height | real | |
| heightUnit | text | "in" or "cm" |
| bmi | real | |
| painLevel | integer | 0-10 scale |
| painLocation | text | |
| bloodGlucose | integer | |

#### `patient_referrals`
Specialist referrals and consultations.
| Column | Type | Notes |
|--------|------|-------|
| id | varchar PK | |
| userId, patientId | text | |
| soapNoteId | text | Optional link |
| referralDate | text | |
| referringPhysician | text | |
| specialistName, specialistSpecialty | text | |
| specialistPhone, specialistFax, specialistAddress | text | |
| reasonForReferral | text | |
| urgency | text | "routine", "urgent", "stat" |
| status | text | "pending", "scheduled", "completed", "cancelled" |
| appointmentDate | text | |
| consultNotes | text | |
| followUpRequired | boolean | |
| authorizationRequired | boolean | |
| authorizationNumber | text | |
| authorizationStatus | text | "pending", "approved", "denied" |

---

## 4. Authentication & Security

### 4.1 Authentication Flow
1. **Signup**: `POST /api/auth/signup-pending` — Creates pending account requiring contract acceptance
2. **Contract Acceptance**: User must accept Terms of Service, BAA (Business Associate Agreement), and Pilot Agreement
3. **Account Activation**: `POST /api/auth/activate-account` — Activates after contracts accepted
4. **Login**: `POST /api/auth/login` — Returns session token (Bearer token)
5. **Session Validation**: `authenticateToken` middleware validates Bearer tokens on all protected routes
6. **Logout**: `POST /api/auth/logout` — Revokes session

### 4.2 Password Security
- **Hashing**: bcrypt with 12 salt rounds
- **Account Lockout**: 5 failed attempts triggers 30-minute lockout
- **Password Reset**: Secure token + expiry via `POST /api/auth/forgot-password` and `POST /api/auth/reset-password`

### 4.3 Session Management (`server/security/session-manager.ts`)
- HIPAA-compliant session timeouts: **1-hour inactivity**, **8-hour maximum session**
- Cryptographically secure tokens: `crypto.randomBytes(32)`
- Automatic background cleanup of expired sessions every 5 minutes

### 4.4 Encryption (`server/security/encryption.ts`)
- **AES-256-GCM** for PHI data at rest
- Authentication tags for integrity verification during decryption
- Uses `ENCRYPTION_KEY` environment variable

### 4.5 HTTPS & Security Headers (`server/security/https-enforcer.ts`)
- Enforces HTTPS in production
- `Strict-Transport-Security` (HSTS)
- `Content-Security-Policy` restricted to 'self' and trusted providers (Stripe, OpenAI)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`

### 4.6 RBAC (`server/security/rbac.ts`)
**Roles**: `ADMIN`, `DOCTOR`, `NURSE`, `SCRIBE`, `VIEWER`

**Key Permissions**:
- `READ_ALL_PATIENTS` / `READ_OWN_PATIENTS`
- `CREATE_PATIENT`, `UPDATE_PATIENT`, `DELETE_PATIENT`
- `CREATE_SOAP_NOTE`, `SIGN_SOAP_NOTE`
- `VIEW_BILLING`, `CREATE_BILLING`
- `EXPORT_DATA`
- `VIEW_AUDIT_LOGS`
- `MANAGE_USERS`

Middleware: `rbac.requirePermission(Permission.X)` on routes. Includes ownership checks for resource-level access.

### 4.7 Audit Logging (`server/security/audit-logger.ts`)
- Comprehensive logging of all PHI access and security actions
- Actions tracked: `CREATE`, `READ`, `UPDATE`, `DELETE`, `LOGIN`, `LOGOUT`, `EXPORT`, etc.
- `logPhiAccess()` specifically tracks patient record access
- Audit logs sanitized: passwords, tokens, SSNs redacted before storage

### 4.8 Data Retention (`server/security/data-retention.ts`)
- HIPAA-mandated retention: **7 years** for transcriptions and audit logs
- `secureDeletePatientData()` — Cascading secure purge of all related records

### 4.9 De-identification (`server/services/de-identification.ts`)
- Automatically replaces PII (names, DOBs, addresses, phones, emails) with placeholders like `[PATIENT_NAME]`

---

## 5. Frontend Pages & Navigation

### 5.1 Routing (`client/src/App.tsx`)
Uses Wouter `<Switch>` + `<Route>` with three access tiers:

**Unauthenticated Routes:**
| Path | Page | Description |
|------|------|-------------|
| `/login` | Login | Email/password login |
| `/signup` | Signup | Account creation |
| `/contract-acceptance` | ContractAcceptance | Mandatory BAA/TOS acceptance |
| `/forgot-password` | ForgotPassword | Password reset flow |
| `/features` | Features | Marketing/landing page (default redirect) |
| `/demo` | Demo | Interactive platform demo |

**Authenticated Routes (General):**
| Path | Page | Description |
|------|------|-------------|
| `/` | PatientSelection | Default entry — search/select patients |
| `/patient-summary` | PatientSummary | Full patient chart view |
| `/home` | Home | Secondary dashboard |
| `/patients` | PatientNotes | Historical notes list |
| `/settings` | Settings | User preferences |
| `/clinic-settings` | ClinicSettings | Practice/provider configuration |
| `/notification-settings` | NotificationSettings | Notification preferences |
| `/care-team` | CareTeamPage | Care team management |
| `/shared-patients` | SharedPatientsPage | Shared patient access |
| `/analytics` | AnalyticsDashboard | Practice analytics |
| `/scheduling` | SchedulingPage | Calendar/appointment management |
| `/patient-intakes` | PatientIntakesPage | History intake management |
| `/billing` | BillingDashboard | Billing/revenue cycle |
| `/library` | LibraryPage | Orthopedic reference library |
| `/pricing` | PricingPage | Subscription plans |
| `/account` | AccountPage | Account/subscription management |
| `/contracts` | ContractManagement | Signed contracts view |
| `/compliance` | ComplianceDashboard | HIPAA compliance monitoring |
| `/checkin` | CheckinPage | **Public** — patient self-check-in (bypasses auth) |

**Patient-Specific Routes (require active patient selection):**
| Path | Page | Description |
|------|------|-------------|
| `/transcription`, `/live-transcription`, `/dashboard` | Dashboard (Optimized) | Main AI scribe/transcription interface |
| `/templates` | Templates | Note template selection/management |
| `/export` | Export | Export notes to EMR/PDF |

**Subscription Routes:**
| Path | Page | Description |
|------|------|-------------|
| `/subscription-success` | SubscriptionSuccessPage | Post-payment success |
| `/subscription-canceled` | SubscriptionCanceledPage | Payment cancelled |

### 5.2 Navigation Sidebar (`client/src/components/sidebar.tsx`)
Dynamic sidebar changes based on whether a patient is selected:

**Always Visible:**
- Select Patient, Patient Chart, Scheduling, Patient Intakes, Billing Agent, Ortho Library, Analytics, Care Team, Shared Patients, Clinic Settings, Settings, Account/Subscription

**When Patient Selected (additional):**
- New Clinic Note, Templates, Export

### 5.3 Key Frontend Components

**Scribe & Audio:**
- `transcription-area.tsx` — Main transcription display
- `audio-controls.tsx` — Recording controls
- `enhanced-audio-processor.tsx` — Audio quality processing
- `voice-commands.tsx` — Voice command handling

**Clinical Intelligence:**
- `clinical-intelligence-panel.tsx` — AI insights panel
- `live-decision-support.tsx` — Real-time clinical alerts
- `rfa-approval-analyzer.tsx` — RFA approval prediction
- `impairment-rating-calculator.tsx` — AMA 5th Edition calculator

**Note Editing:**
- `soap-note-editor.tsx` — Full SOAP note editor with markdown rendering
- `soap-proofreader.tsx` — AI proofreading
- `custom-note-generator.tsx` — Custom note generation
- `smart-template-detector.tsx` — Auto-detects appropriate template

**Patient Data:**
- `patient-card.tsx` — Patient info display
- `patient-history-viewer.tsx` — Visit history
- `dicom-viewer.tsx` — Medical imaging viewer
- `lab-results-display.tsx` — Lab results panel

**Integrations:**
- `emr-integration-panel.tsx` — EMR system integration
- `rfa-automation-panel.tsx` — RFA generation/tracking

**Global:**
- `sidebar.tsx` — Navigation sidebar
- `ai-assistant.tsx` — Floating AI chat assistant (GPT-4o) on all authenticated pages
- `notification-center.tsx` — Notification bell/panel
- `copyright-footer.tsx` — Footer component

### 5.4 Context Providers
- `AuthProvider` (`useAuth` hook) — Authentication state
- `PatientProvider` (`PatientContext`) — Active patient state
- `ThemeProvider` — Light/dark mode with localStorage sync
- `QueryClientProvider` — TanStack Query client

---

## 6. Backend API Routes

### 6.1 Authentication (`/api/auth/*`)
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/signup-pending` | Create pending account |
| POST | `/api/auth/activate-account` | Activate after contract acceptance |
| POST | `/api/auth/login` | Login, returns session token |
| POST | `/api/auth/logout` | Revoke session |
| POST | `/api/auth/forgot-password` | Send password reset |
| POST | `/api/auth/reset-password` | Reset with token |
| GET | `/api/auth/me` | Current user + profiles |
| PATCH | `/api/auth/settings` | Update user settings (AI style learning, etc.) |

### 6.2 Patients (`/api/patients/*`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/patients` | List user's patients |
| POST | `/api/patients` | Create patient |
| GET | `/api/patients/:id` | Get patient detail |
| PATCH | `/api/patients/:id` | Update patient |
| GET | `/api/patients/:id/sessions` | Patient visit history |
| GET | `/api/patients/:id/medical-records` | Uploaded documents |
| POST | `/api/patients/:id/medical-records/process` | AI document processing |
| GET | `/api/patients/:id/compile-records` | Compile all records into summary |

### 6.3 SOAP Notes & Transcription
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/soap-notes` | List notes (filterable by patient) |
| POST | `/api/soap-notes` | Create SOAP note |
| PATCH | `/api/soap-notes/:id` | Update SOAP note |
| POST | `/api/soap-notes/:id/sign` | Sign/finalize note |
| POST | `/api/transcriptions` | Save transcription |
| POST | `/api/transcriptions/enhance` | AI-enhance transcription |
| POST | `/api/transcriptions/regenerate-soap` | Regenerate SOAP from transcript |
| POST | `/api/transcriptions/diarization` | Speaker differentiation |

### 6.4 Clinical Intelligence
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/mtus-scribe-templates` | MTUS-based templates |
| POST | `/api/impairment-rating/calculate` | AMA impairment calculation |
| POST | `/api/clinical/insights` | AI clinical insights |
| POST | `/api/rfa/generate` | Generate RFA form |
| POST | `/api/rfa/analyze-approval` | Predict RFA approval probability |

### 6.5 Billing & Revenue (~53 endpoints)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/billing/stats` | Billing dashboard statistics |
| **Payers** | | |
| GET | `/api/billing/payers` | List payers |
| GET | `/api/billing/payers/:id` | Get payer detail |
| POST | `/api/billing/payers` | Create payer |
| PATCH | `/api/billing/payers/:id` | Update payer |
| DELETE | `/api/billing/payers/:id` | Delete payer |
| **Bills** | | |
| GET | `/api/billing/bills` | List bills (filterable by patient, status) |
| GET | `/api/billing/bills/:id` | Get bill detail |
| POST | `/api/billing/bills` | Create bill |
| PATCH | `/api/billing/bills/:id` | Update bill |
| DELETE | `/api/billing/bills/:id` | Delete bill |
| POST | `/api/billing/bills/from-soap-note/:soapNoteId` | Auto-create bill from SOAP note |
| POST | `/api/billing/bills/batch-submit` | Batch submit multiple bills |
| GET | `/api/billing/bills/batch-ready` | List bills ready for batch submission |
| GET | `/api/billing/bills/:billId/documents` | Get bill documents |
| **Payments** | | |
| GET | `/api/billing/payments` | List payments |
| POST | `/api/billing/payments` | Record payment |
| **Appeals** | | |
| GET | `/api/billing/appeals` | List appeals |
| GET | `/api/billing/appeals/:id` | Get appeal detail |
| POST | `/api/billing/appeals` | Create appeal |
| PATCH | `/api/billing/appeals/:id` | Update appeal status |
| **Tasks** | | |
| GET | `/api/billing/tasks` | List billing tasks |
| POST | `/api/billing/tasks` | Create task |
| PATCH | `/api/billing/tasks/:id` | Update task |
| DELETE | `/api/billing/tasks/:id` | Delete task |
| POST | `/api/billing/tasks/generate-followups` | AI-generate follow-up tasks |
| **Submissions** | | |
| POST | `/api/billing/submit` | Electronic submission (EDI 837P) |
| GET | `/api/billing/submissions/:billId` | Get submissions for a bill |
| GET | `/api/billing/submissions` | List all submissions |
| **Fee Schedule** | | |
| GET | `/api/billing/fee-schedule` | Query CA WC fee schedule |
| POST | `/api/billing/fee-schedule/calculate` | Calculate allowed amount for CPT |
| POST | `/api/billing/fee-schedule/seed` | Seed fee schedule data |
| **ERA/EOB** | | |
| GET | `/api/billing/era-imports` | List ERA imports |
| GET | `/api/billing/era-imports/:importId/line-items` | Get ERA line items |
| POST | `/api/billing/era-imports/parse` | Parse ERA 835 document |
| POST | `/api/billing/era-imports/manual` | Manual EOB entry |
| POST | `/api/billing/era-imports/:importId/post-payments` | Post ERA payments |
| **Analytics** | | |
| GET | `/api/billing/denial-analysis` | Denial pattern analysis |
| POST | `/api/billing/denial-analysis/ai-insights` | AI denial insights |
| GET | `/api/billing/aging-summary` | Aging report by payer/patient |
| GET | `/api/billing/analytics/payer-performance` | Payer performance metrics |
| GET | `/api/billing/analytics/revenue-forecast` | Revenue forecasting |
| **Second Reviews (CA WC)** | | |
| POST | `/api/billing/second-reviews` | Create second review request |
| GET | `/api/billing/second-reviews` | List second reviews |
| GET | `/api/billing/second-reviews/:id` | Get second review detail |
| PATCH | `/api/billing/second-reviews/:id` | Update second review |
| GET | `/api/billing/bills/:billId/second-reviews` | Get second reviews for a bill |
| **Documents** | | |
| POST | `/api/billing/documents` | Upload billing document |
| DELETE | `/api/billing/documents/:documentId` | Delete document |
| **Billing Analysis (AI)** | | |
| GET | `/api/billing-analysis` | AI billing analysis |
| GET | `/api/billing-analysis/insights` | AI billing insights |
| POST | `/api/billing-analysis/bulk` | Bulk billing analysis |
| POST | `/api/billing-analysis/enhance-suggestions` | Enhance coding suggestions |

### 6.6 Scheduling
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/appointments` | List appointments |
| POST | `/api/appointments` | Create appointment |
| PATCH | `/api/appointments/:id` | Update appointment |
| DELETE | `/api/appointments/:id` | Cancel appointment |
| GET | `/api/schedule/availability` | Get available slots |
| POST | `/api/schedule/availability` | Set availability |
| GET/POST | `/api/schedule/blockouts` | Manage blockouts |
| GET/POST | `/api/appointment-types` | Manage appointment types |

### 6.7 Notifications
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/notifications` | List notifications |
| PATCH | `/api/notifications/:id/read` | Mark as read |
| GET/PATCH | `/api/notification-preferences` | Get/update preferences |

### 6.8 Templates
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/templates` | List templates (auto-seeds 9 defaults) |
| POST | `/api/templates` | Create custom template |
| PATCH | `/api/templates/:id` | Update template |
| DELETE | `/api/templates/:id` | Delete template |

### 6.9 Care Team & Collaboration
| Method | Path | Description |
|--------|------|-------------|
| GET/POST | `/api/care-team` | List/add team members |
| GET | `/api/care-team/invitations/sent` | List sent invitations |
| GET | `/api/care-team/invitations/pending` | List pending invitations for current user |
| POST | `/api/care-team/invitations` | Create and send invitation |
| POST | `/api/care-team/invitations/:id/accept` | Accept invitation |
| POST | `/api/care-team/invitations/:id/reject` | Reject invitation |
| GET | `/api/shared-patients` | List shared patients |
| POST | `/api/shared-patients` | Share patient access |
| GET/POST | `/api/case-comments` | Case discussion comments |

### 6.10 Patient History Intake
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/patient-history-intakes` | List intake records |
| GET | `/api/patient-history-intakes/pending` | List pending (unlinked) intakes |
| GET | `/api/patient-history-intakes/patient/:patientId` | Get intakes for a patient |
| PATCH | `/api/patient-history-intakes/:id` | Update/link intake to patient |
| DELETE | `/api/patient-history-intakes/:id` | Delete intake record |
| POST | `/api/patient-history-intakes/:id/generate-consultation` | AI-generate consultation note from intake |

### 6.11 External Integration Webhooks
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/elevenlabs-agent/unified-webhook` | Sofia scheduling agent tools |
| POST | `/api/history-agent/unified-webhook` | History-taking agent tools |
| POST | `/voice` | Twilio/ElevenLabs voice webhook |
| **n8n Workflow Automation** | | |
| GET | `/api/n8n/health` | n8n integration health check |
| POST | `/api/n8n/schedule/availability` | Check schedule availability |
| POST | `/api/n8n/appointments/book` | Book appointment |
| POST | `/api/n8n/appointments/reschedule` | Reschedule appointment |
| POST | `/api/n8n/appointments/cancel` | Cancel appointment |
| POST | `/api/n8n/patients/create` | Create patient record |
| POST | `/api/n8n/patients/search` | Search patients |
| POST | `/api/n8n/patients/:patientId/records` | Get patient records |
| POST | `/api/n8n/patients/:patientId/appointments` | Get patient appointments |
| **DICOM Imaging** | | |
| GET | `/api/dicom-studies/:studyId` | Get DICOM study |
| GET | `/api/dicom-studies/:studyId/metadata` | Get study metadata |
| PATCH | `/api/dicom-studies/:studyId` | Update study |
| DELETE | `/api/dicom-studies/:studyId` | Delete study |
| GET | `/api/dicom-images/:imageId` | Get individual DICOM image |

### 6.12 Admin
| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/admin/activate-subscription` | Manually upgrade to Pro |
| POST | `/api/admin/create-test-account` | Create demo account |
| POST | `/api/admin/initialize-contracts` | Seed legal contracts |

### 6.13 Sub-Routers
- `/api/contracts` — `contractsRouter` (server/routes/contracts.ts)
- `/api/emr` — `emrRoutes` (server/routes/emr.ts) — FHIR R4 integration
- `/api/compliance` — `complianceRoutes` (server/routes/compliance.ts)
- `/api/stripe` — `stripeRoutes` (server/routes/stripe.ts) — Stripe webhooks

---

## 7. AI Features & Services

### 7.1 Context-Aware Transcription Engine (`server/services/context-aware-engine.ts`)

The core AI engine for transforming dictation into clinical documentation.

**Key Capabilities:**
- **Speaker Differentiation**: AI distinguishes doctor vs. patient based on speech patterns (medical terminology vs. symptom descriptions)
- **Medical Terminology Correction**: Auto-corrects common speech-to-text errors (e.g., "rotary cuff" → "rotator cuff", "medium meniscus" → "medial meniscus")
- **Semantic SOAP Structuring**: Classifies free-flowing dictation into structured SOAP elements
- **Personalized Writing Style**: `StyleProfileCache` (15-minute TTL) learns physician preferences for formality, verbosity, common phrases
- **ROM Normalization**: Replaces vague "normal" ROM descriptions with specific degree measurements by body part

**System Prompt Philosophy — Elite Clinical Documentation:**
The system prompt implements these key standards:
1. **Clinical Storytelling**: injury → symptoms → current findings → functional impact → treatment history → why more care is needed
2. **Auto-Strengthening Weak Inputs**: Transforms fragmented/shorthand inputs into polished physician-authored narrative without inventing facts
3. **California WC Core Rules**: Cautious causation framing ("the patient reports"), apportionment language, chronology preservation
4. **Denial-Resistant/UR-Aware Writing**: Notes designed to be easily approved by utilization reviewers — clear symptom-function connections, treatment history, medical necessity
5. **Medical Necessity Standard**: Varied, natural justification language for every recommendation
6. **Work Status Standard**: Always Full duty/Modified duty/TTD with specific restrictions (never vague "light duty")
7. **Functional Impairment Standard**: Specific limitations (lifting, bending, sitting, sleep, walking, gripping) — never generic "difficulty with ADLs"
8. **Quality Filter**: Self-check before output (reads like real physician? coherent story? apportionment addressed? work status included?)

**MTUS Integration:**
- Comprehensive MTUS citation database for cervical, lumbar, shoulder, knee, hip, ankle/foot, hand/wrist, and elbow conditions
- ACOEM evidence levels (A through Not-A) for all treatment recommendations
- Specific citation formats: e.g., "California MTUS-ACOEM Shoulder Disorders MTUS (Effective December 1st, 2017)"
- Treatment authorization language templates with CPT codes, frequency, clinical justification

**SOAP Note Format:**
Uses markdown headers (`######`) for sections:
- Last-Visit Summary (when previous visit data available)
- Subjective: Chief Complaint, HPI, Medical/Surgical/Family/Social History, ROS, Current Medications
- Objective: Vital Signs, Physical Examination, Imaging, Labs
- Assessment and Plan: Diagnosis with ICD-10, MTUS pathway status, medical necessity, plan, work status, functional outcomes
- AI Clinical Suggestions (separated from doctor's plan)
- CPT Codes, ICD-10 Codes
- Patient Instructions (letter format)

**Physical Exam Rules:**
- Never use "normal" or "negative" — always explicit findings
- Preserve exact dictated ROM measurements
- Use standard normal ranges for undictated ROM (Knee: Flexion 0-135deg, Shoulder: Flexion 0-180deg, etc.)
- Only include body parts actually discussed by clinician

**Cross-Visit Memory / Last-Visit Summary:**
When previous visit data exists, includes:
- Last Visit HPI, Imaging, Assessment, Plan
- Previous Diagnoses (carry forward unless resolved)
- Past Visit Notes (date, procedure, assessment, plan)
- Prior Imaging (type, date, findings)

### 7.2 Advanced AI Scribe (`server/services/advanced-ai-scribe.ts`)

The orchestration layer that coordinates multiple sub-services:
- **Ambient Listening**: Processes natural doctor-patient conversations to extract clinical insights
- **Interactive Q&A**: Physicians can ask questions about patient history or current session
- **Billing Optimization**: Automated ICD-10/CPT coding with E&M level suggestions
- **Quality Assurance**: Clinical consistency checks
- **HIPAA Compliance Verification**: Automated PHI handling checks

### 7.3 Workflow Superpowers (`server/services/workflow-superpowers.ts`)

Efficiency and clinical memory features:
- **Cross-Visit Memory**: Aggregates prior imaging, past assessments, chronic conditions across visits
- **Smart Shortcuts**: Trigger-based auto-fill for common scenarios (e.g., "Post-op day 1 knee scope" fills ~80% of note)
- **Dynamic SOAP Preview**: Real-time preview during dictation with suggested questions for missing elements
- **Patient Education**: Auto-generates personalized education notes in appropriate reading level

### 7.4 Orthopedic-Specific Enhancements (`server/services/ortho-specific-enhancements.ts`)
- **Procedure Macros**: Pre-built templates for injections and surgeries
- **Injury Mechanism Analysis**: Interprets injury mechanisms (e.g., "twisted ankle playing soccer")
- **Workers' Comp Documentation**: FROI/PR-2/MMI status forms
- **Body-Part Specific Logic**: Anatomically-aware documentation

### 7.5 Physical Exam Analyzer (`server/services/physical-exam-analyzer.ts`)
- Maps dictation against standardized checklists per body region (Hand, Knee, Shoulder, Spine, Hip, etc.)
- Completeness scoring
- MTUS compliance assessment
- Pertinent negative generation

### 7.6 AI Medical Coding (`server/services/ai-medical-coding.ts`)
- ICD-10 and CPT code generation and validation
- **Revenue Optimization**: Suggests documentation enhancements for higher E&M levels (e.g., 99213 → 99214)
- Modifier recommendations
- Coding rationale documentation

### 7.7 MTUS Guidelines Database (`server/services/mtus-guidelines-database.ts`)
- Full MTUS and ACOEM guidelines (2018-2025)
- Body-part specific evidence levels
- Treatment algorithms with progression criteria
- Prior authorization requirements
- Return-to-work guidelines
- Cost-effectiveness criteria
- Reference file: `server/data/mtus-guidelines-reference.txt` (2,000+ lines)

### 7.8 Live Decision Support (`server/services/live-decision-support.ts`)
- Real-time clinical alerts during encounters
- Drug interaction warnings
- Guideline-based recommendations
- Documentation completeness alerts

### 7.9 Outcome Prediction (`server/services/outcome-prediction.ts`)
- AI-powered recovery timeline prediction
- Treatment success rate estimation based on historical data

### 7.10 SOAP Proofreader (`server/services/soap-proofreader.ts`)
- Medical accuracy verification
- Professional formatting checks
- Consistency validation

### 7.11 Scholar Search (`server/services/scholar-search.ts`)
- PubMed E-utilities API integration (`https://eutils.ncbi.nlm.nih.gov/entrez/eutils/`)
- AI-optimized search queries (GPT-4o refines search terms)
- Relevance ranking and scoring
- Auto-generated literature support statements with citations
- Insertable into SOAP notes (Plan section) and RFA packets

### 7.12 AI Clinical Assistant (`client/src/components/ai-assistant.tsx`)
- Always-available floating chat on all authenticated pages
- GPT-4o powered
- Can edit SOAP notes, convert ICD codes, enhance documentation, answer clinical questions
- Server-side note ownership verification
- Strict field whitelist for security

---

## 8. External Integrations

### 8.1 ElevenLabs Conversational AI

**Two voice agents:**

#### Sofia — Scheduling Agent
- **Agent ID**: `agent_2601kg6aeh48f3gbq9fa1x57n72w`
- **Env Var**: `ELEVENLABS_AGENT_ID`
- **Webhook**: `/api/elevenlabs-agent/unified-webhook`
- **Purpose**: 24/7 AI-powered appointment booking, conflict detection, human handoff
- **Tools**: Check availability, book appointment, cancel/reschedule, get patient info
- **Can be overridden per-user** via `settings.elevenLabsAgentId` in user profile

#### History-Taking Agent
- **Agent ID**: `agent_8601kjx8ycxqe669b2s6h25d1gzy`
- **Env Var**: `ELEVENLABS_HISTORY_AGENT_ID`
- **Webhook**: `/api/history-agent/unified-webhook`
- **Purpose**: Patient history collection via voice call, structures into CONEXEM template
- **Output**: Creates `patient_history_intakes` records with structured medical history
- **Fields Collected**: Chief complaint, history of injury, subsequent treatment, current subjective complaints, PMH, PSH, medications, allergies, social history, ADLs, job description, DOI, employer, claim info

Both agents mounted on `apiRouter` in `server/index.ts`.

### 8.2 OpenAI
- **GPT-4o**: Primary LLM for all clinical intelligence (SOAP generation, coding, insights, Q&A, proofreading, search optimization)
- **GPT-4o-mini**: Used for lighter tasks (coding assistance, quick summaries)
- **Whisper**: Audio transcription in `server/services/transcription.ts`
- **Realtime API**: Live voice processing via WebSocket (`wss://api.openai.com/v1/realtime`) in `server/voice-agent.ts`
- **Env Var**: `OPENAI_API_KEY`

### 8.3 Stripe
- Subscription management (Free → Pro tiers)
- Checkout sessions for Pro subscriptions
- Webhook handler for `checkout.session.completed` and `customer.subscription.deleted`
- Routes: `server/routes/stripe.ts`
- **Env Vars**: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- **Client Var**: `CLIENT_URL` (redirect URL after checkout)

### 8.4 Firebase
- **Firestore**: PHI storage, contract management
- **Admin SDK**: Server-side initialization via service account
- **Storage**: Document storage via `server/firebase-storage.ts`
- **Env Vars**: `FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY` (+ `FIREBASE_PRIVATE_KEY_COMPLETE`), `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY_ID`, `FIREBASE_CLIENT_ID`
- **Client Var**: `VITE_FIREBASE_PROJECT_ID`

### 8.5 AssemblyAI
- Alternative/primary audio transcription engine
- Speaker diarization support
- Python script: `server/services/speaker_diarization.py`
- **Env Var**: `ASSEMBLYAI_API_KEY`

### 8.6 Twilio
- Telephony integration for voice agents
- SMS appointment reminders
- **Env Vars**: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`

### 8.7 n8n (Workflow Automation)
- Scheduling and patient management webhooks
- Endpoints: `POST /api/n8n/schedule/availability`, `POST /api/n8n/appointments/book`
- Custom header auth: `x-n8n-api-key`
- **Env Vars**: `N8N_WEBHOOK_API_KEY`, `N8N_WEBHOOK_URL`

### 8.8 EMR Integration (`server/routes/emr.ts`)
- Support for major EMR systems: Epic, Cerner, Allscripts, athenahealth
- OAuth2 authentication
- FHIR R4 standard
- Patient sync, note export, bidirectional data flow

### 8.9 PubMed / NCBI E-utilities
- Medical literature search (no API key required — public access)
- Base URL: `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/`
- OpenAI used for query optimization and relevance ranking
- Available in SOAP Note Editor (Literature tab) and RFA Automation Panel (Literature tab)

---

## 9. Environment Variables Summary

### Required
| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection string |
| `OPENAI_API_KEY` | OpenAI API (GPT-4o, Whisper) |
| `ELEVENLABS_API_KEY` | ElevenLabs voice agents |
| `ELEVENLABS_AGENT_ID` | Sofia scheduling agent ID |
| `ELEVENLABS_HISTORY_AGENT_ID` | History-taking agent ID |
| `FIREBASE_PROJECT_ID` | Firebase project |
| `FIREBASE_PRIVATE_KEY` | Firebase service account key |
| `FIREBASE_CLIENT_EMAIL` | Firebase service account email |
| `STRIPE_SECRET_KEY` | Stripe payments |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook verification |
| `ENCRYPTION_KEY` | AES-256-GCM data encryption |

### Optional
| Variable | Purpose |
|----------|---------|
| `ASSEMBLYAI_API_KEY` | AssemblyAI transcription |
| `TWILIO_ACCOUNT_SID` | Twilio telephony |
| `TWILIO_AUTH_TOKEN` | Twilio auth |
| `TWILIO_PHONE_NUMBER` | Twilio outgoing number |
| `N8N_WEBHOOK_API_KEY` | n8n integration auth |
| `N8N_WEBHOOK_URL` | n8n outgoing webhook URL |
| `ELEVENLABS_WEBHOOK_SECRET` | ElevenLabs webhook verification |
| `ADMIN_KEY` / `ADMIN_SECRET_KEY` | Admin route protection |
| `PATIENT_INTAKE_WEBHOOK_API_KEY` | Patient intake webhook auth |
| `CLIENT_URL` | Stripe redirect URL |
| `FIREBASE_PRIVATE_KEY_COMPLETE` | Full Firebase key (alternative) |
| `FIREBASE_PRIVATE_KEY_ID` | Firebase key ID |
| `FIREBASE_CLIENT_ID` | Firebase client ID |
| `VITE_FIREBASE_PROJECT_ID` | Client-side Firebase project ID |

---

## 10. Scheduling System — Deep Dive

### 10.1 AI Voice Agent (Sofia)
- **24/7 availability** — handles phone calls for appointment booking
- **Conflict detection** — checks provider availability before booking
- **Human handoff** — escalates to staff when needed, logs escalation reason
- **Confirmation/reminders** — automated via SMS

### 10.2 Staff Review Workflow
- AI-booked appointments flagged for staff review (`staffReviewed: false`)
- Staff can approve, modify, or cancel AI bookings
- Staff review tracked: who, when, notes

### 10.3 Availability Management
- Day-of-week recurring availability
- Specific date overrides
- Block-out periods (vacation, surgery, meetings)
- Per-type slot management (some types only available certain days)

### 10.4 Patient Check-In
- Public route at `/checkin` (no authentication required)
- Patients look up appointments by last name + DOB
- Upload government ID and insurance cards (stored as base64 in `checkin_documents`)
- Staff see green check-in badge on calendar
- `checkedInAt` timestamp recorded on appointment

---

## 11. Billing & Revenue Cycle — Deep Dive

### 11.1 Bill Management
- Create/track bills linked to SOAP notes and patients
- ICD-10 and CPT code assignment (AI-assisted)
- E&M level determination with documentation support
- Modifier recommendations

### 11.2 Electronic Submission
- EDI 837P format for electronic billing
- ERA (Electronic Remittance Advice) parsing for payment posting

### 11.3 Denial Analysis
- AI pattern recognition for denied claims
- Root cause identification
- Remediation suggestions

### 11.4 RFA Automation
- AI generates California DWC Form RFA
- Auto-fills from patient record, SOAP note, clinic settings
- MTUS-compliant treatment justification
- Approval probability prediction via AI analysis
- PubMed literature support integration

---

## 12. Orthopedic Library

### 12.1 Condition Reference
Educational resource library for 6 body regions:
- **Shoulder**: Rotator cuff, impingement, labral tears, instability, frozen shoulder, AC joint
- **Knee**: ACL/MCL/meniscus tears, patellofemoral, arthritis, Baker's cyst
- **Hip**: Labral tears, FAI, bursitis, arthritis, AVN
- **Spine**: Herniated disc, stenosis, spondylolisthesis, radiculopathy, facet syndrome
- **Hand/Wrist**: Carpal tunnel, trigger finger, De Quervain's, fractures, tendon injuries
- **Foot/Ankle**: Plantar fasciitis, Achilles tendinopathy, ankle sprains, bunions, Morton's neuroma

Each condition includes:
- Overview, Symptoms, Diagnostic Workup, Treatment Options, Workers' Comp Notes

### 12.2 Post-Operative Paperwork
Printable instructions for common orthopedic procedures:
- Activity restrictions, Medications, PT protocols
- Red flags, Recovery timelines, Work status guidelines

---

## 13. Design & Styling

### 13.1 Theme
- Medical-themed design with professional blue/slate color palette
- Dark mode support via `ThemeProvider` with `document.documentElement` class toggle
- localStorage theme persistence
- All components use explicit light/dark variants: `className="bg-white dark:bg-black"`

### 13.2 CSS
- Custom properties in `:root` and `.dark` classes in `index.css`
- HSL format for colors: `hsl(20, 14.3%, 4.1%)`
- Tailwind CSS for utility-first styling
- shadcn/ui components for consistent design system

### 13.3 Component Library
Full shadcn/ui component set including:
- Button, Card, Dialog, Dropdown, Form, Input, Select, Table, Tabs, Toast
- Custom medical-specific components built on top of shadcn primitives

---

## 14. Data Reference Files

### `server/data/mtus-guidelines-reference.txt`
2,000+ line comprehensive MTUS guidelines document covering:
- Treatment recommendations by body part
- CPT codes for each procedure
- DME HCPCS codes
- Medication guidelines
- Referral guidelines
- Evidence levels and citations

### `server/data/elite-clinical-documentation-prompt.txt`
Reference copy of the comprehensive clinical documentation quality standards including:
- 9 note type workflows (initial_wc_eval, follow_up_soap, pr2_report, work_status_only, rfa_support_only, billing_support_only, full_note, adjuster_summary, patient_instructions)
- Quality filter checklist
- Section completeness requirements

---

## 15. Deployment & Infrastructure

### 15.1 Development
- `npm run dev` starts both Express backend and Vite frontend on the same port
- Vite handles HMR and serves the frontend; Express handles API routes
- `server/vite.ts` configures the integration (NEVER modify)

### 15.2 Database Management
- `npm run db:push` syncs Drizzle schema to PostgreSQL (use `--force` if needed)
- `drizzle.config.ts` configured (NEVER modify)
- No manual migrations — Drizzle handles schema sync

### 15.3 Production
- Published at `orthopal-prototype.replit.app`
- Stripe webhooks configured for production domain
- HTTPS enforced in production
- Security headers applied
- HIPAA-compliant infrastructure configs:
  - `deployment/aws/hipaa-compliant.yml`
  - `deployment/docker-compose.hipaa.yml`

### 15.4 Subscription Guard
- Demo/free accounts blocked past `/pricing` for certain features
- `subscriptionStatus` checked on protected routes
- Pro status required for full AI features

---

## 16. Key Architectural Decisions

1. **Frontend-Heavy Architecture**: As much logic as possible lives in the frontend. Backend is primarily for data persistence and external API calls.
2. **No Virtual Environments/Docker in Dev**: Replit environment manages dependencies natively.
3. **Shared Schema**: Single source of truth in `shared/schema.ts` for both frontend validation and backend database operations.
4. **In-Memory + DB Storage**: `IStorage` interface abstracts storage; some features use in-memory caching (e.g., `StyleProfileCache` with 15-minute TTL).
5. **Multi-Profile Support**: Users can have multiple professional profiles (different practices/specialties) with separate clinic settings, patients, and AI style profiles.
6. **Template Seeding**: 9 default templates auto-created on first `GET /api/templates`, checked by name substring match to prevent duplicates.
7. **Regex for SOAP Parsing**: Supports both `######` markdown headers and `**Section:**` bold patterns for section detection.
8. **Bearer Token Auth**: Custom session management instead of JWTs — tokens stored in database with TTL enforcement.
9. **Base64 Document Storage**: Check-in documents stored as base64 text (suitable for small documents like ID cards).
10. **Cascading Auto-Fill**: "Information Only Inputted Once" principle — data flows from patient record through all downstream documents.

---

## 17. File Structure Summary

```
orthopal-ai-pro/
├── client/src/
│   ├── App.tsx                    # Router + providers
│   ├── pages/                     # 25+ page components
│   ├── components/                # UI components
│   │   ├── ui/                    # shadcn/ui primitives
│   │   ├── sidebar.tsx            # Navigation
│   │   ├── ai-assistant.tsx       # Floating AI chat
│   │   ├── soap-note-editor.tsx   # SOAP editor
│   │   └── ...                    # Clinical/billing/scheduling components
│   ├── hooks/                     # Custom hooks (useAuth, useToast, etc.)
│   ├── contexts/                  # React contexts (PatientContext)
│   ├── lib/                       # Utilities (queryClient, theme, utils)
│   └── index.css                  # Theme variables + Tailwind
├── server/
│   ├── index.ts                   # Express app entry + webhook mounts
│   ├── routes.ts                  # Main API routes (~12,000 lines)
│   ├── routes/                    # Sub-routers (contracts, stripe, emr, compliance)
│   ├── storage.ts                 # IStorage interface + implementation
│   ├── auth.ts                    # Authentication service
│   ├── middleware.ts              # Auth middleware
│   ├── firebase-config.ts         # Firebase Admin SDK init
│   ├── firebase-storage.ts        # Firebase data operations
│   ├── voice-agent.ts             # OpenAI Realtime API voice agent
│   ├── vite.ts                    # Vite integration (DO NOT MODIFY)
│   ├── security/
│   │   ├── audit-logger.ts        # PHI access audit logging
│   │   ├── encryption.ts          # AES-256-GCM encryption
│   │   ├── rbac.ts                # Role-based access control
│   │   ├── session-manager.ts     # HIPAA-compliant sessions
│   │   ├── data-retention.ts      # 7-year retention + secure delete
│   │   └── https-enforcer.ts      # HTTPS + security headers
│   ├── services/
│   │   ├── context-aware-engine.ts    # Core SOAP generation engine
│   │   ├── advanced-ai-scribe.ts      # AI orchestration layer
│   │   ├── workflow-superpowers.ts     # Cross-visit memory + shortcuts
│   │   ├── ortho-specific-enhancements.ts  # Orthopedic domain logic
│   │   ├── physical-exam-analyzer.ts  # Physical exam parsing
│   │   ├── ai-medical-coding.ts       # ICD-10/CPT coding engine
│   │   ├── mtus-guidelines-database.ts # MTUS/ACOEM guidelines
│   │   ├── live-decision-support.ts   # Real-time clinical alerts
│   │   ├── outcome-prediction.ts      # Recovery prediction
│   │   ├── soap-proofreader.ts        # Note proofreading
│   │   ├── scholar-search.ts          # PubMed integration
│   │   ├── de-identification.ts       # PHI de-identification
│   │   └── transcription.ts          # Audio transcription
│   └── data/
│       ├── mtus-guidelines-reference.txt           # 2,000+ line MTUS reference
│       └── elite-clinical-documentation-prompt.txt # Documentation quality standards
├── shared/
│   └── schema.ts                  # Database schema + Zod schemas + types (2,488 lines)
├── drizzle.config.ts              # Drizzle ORM config (DO NOT MODIFY)
├── vite.config.ts                 # Vite config (DO NOT MODIFY)
├── package.json                   # Dependencies (DO NOT MODIFY without permission)
├── tailwind.config.ts             # Tailwind configuration
├── tsconfig.json                  # TypeScript configuration
└── replit.md                      # Project documentation (always in memory)
```

---

## 18. Recreating This Application — Quick Start Checklist

1. **Initialize** a full-stack TypeScript project with Vite (React) + Express
2. **Install** core packages: drizzle-orm, drizzle-zod, zod, openai, firebase-admin, stripe, bcrypt, wouter, @tanstack/react-query, shadcn/ui, tailwindcss
3. **Define schema** in `shared/schema.ts` — all 54 tables as described in Section 3
4. **Set up auth** — bcrypt hashing, session tokens, account lockout, HIPAA-compliant session management
5. **Build security layer** — AES-256-GCM encryption, RBAC, audit logging, HTTPS enforcement, data retention
6. **Create API routes** — All endpoints from Section 6
7. **Build AI services** — Context-aware engine with the full clinical documentation system prompt, MTUS database, physical exam analyzer, medical coding, scholar search
8. **Configure ElevenLabs** — Two agents with webhook tool configurations
9. **Build frontend** — 25+ pages with sidebar navigation, patient context, theme provider
10. **Seed templates** — 9 default templates auto-created
11. **Configure Stripe** — Subscription management with webhook handlers
12. **Set environment variables** — All variables from Section 9
13. **Deploy** — Ensure HIPAA compliance headers, HTTPS enforcement, production session management

---

*This document comprehensively describes the OrthoPal AI Pro application. It covers architecture, database, API, frontend, AI systems, integrations, security, and deployment — sufficient to recreate the entire platform from scratch.*
