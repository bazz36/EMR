# OrthoPal AI — Complete System Prompt

Build a full-stack medical transcription, scheduling, and clinical intelligence platform called **OrthoPal AI Pro** designed for orthopedic workers' compensation practices. The app runs on **Node.js/Express** (backend) with **React + TypeScript + Vite** (frontend), using **PostgreSQL** (via Drizzle ORM) and **Firebase Firestore** for data storage. It is deployed on **Replit**.

---

## TECH STACK

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix UI), wouter (routing), TanStack React Query v5, lucide-react icons
- **Backend**: Node.js, Express.js, TypeScript (ES modules), tsx runner
- **Database**: PostgreSQL (Drizzle ORM) for structured data; Firebase Firestore for PHI/EMR storage
- **AI**: OpenAI GPT-4o (clinical intelligence, SOAP notes, coding, decision support); OpenAI Realtime API (voice agent)
- **Voice/Phone**: Twilio (voice calls, SMS reminders, media streams); ElevenLabs Conversational AI (scheduling agent + history-taking agent)
- **Payments**: Stripe (subscriptions, checkout sessions, webhooks)
- **Auth**: Custom token-based sessions (bcrypt password hashing, 32-byte hex tokens, in-memory session store)
- **Security**: AES-256-GCM encryption for PHI, HIPAA audit logging, RBAC, HTTPS enforcement, CSP headers

---

## AUTHENTICATION & SECURITY

### Authentication
- Custom token-based auth (NOT standard JWT). Bearer tokens generated via `crypto.randomBytes(32)`.
- Password hashing with bcrypt (12 salt rounds).
- Account lockout after 5 failed login attempts (30-minute lockout).
- Contract-aware signup: new accounts are `pending_contracts` status and blocked from login until legal agreements (HIPAA BAA, Terms of Service, Privacy Policy) are accepted.
- Session management: 1-hour inactivity timeout, 8-hour max session duration, automatic cleanup every 5 minutes.
- Support for session revocation (logout) and global revocation (password reset invalidates all sessions).

### RBAC (Role-Based Access Control)
- Roles: `admin`, `doctor`, `nurse`, `scribe`, `viewer`
- Granular permissions: `read_own_patients`, `write_own_patients`, `manage_emr`, `view_audit_logs`, `manage_users`, `manage_billing`, `export_data`, etc.
- Ownership verification: checks if user owns the resource for "OWN" type permissions.
- Middleware: `rbac.requirePermission(Permission.X)` protects routes.

### HIPAA Compliance
- AES-256-GCM encryption for PHI fields in database
- Comprehensive audit logging: logins, logouts, failures, CRUD operations, PHI access, exports
- `logPhiAccess` middleware flags any access to Protected Health Information
- Data retention enforcement: 7-year retention for transcriptions/audit logs, 30 days for sessions
- De-identification service to scrub PII (names, DOBs, SSNs) from transcripts
- Secure patient data disposal (`secureDeletePatientData`) purges all related PHI
- Compliance dashboard at `/api/compliance/status` for monitoring
- Security headers: HSTS, CSP (including Stripe/OpenAI domains), X-Frame-Options: DENY, no X-Powered-By/Server headers

---

## DATABASE SCHEMA (PostgreSQL via Drizzle ORM)

### Users & Profiles
- **`users`**: id (varchar PK), email (unique), passwordHash, firstName, lastName, isEmailVerified, resetToken, resetTokenExpiry, stripeCustomerId, subscriptionStatus (default "free"), subscriptionId, enableAIStyleLearning, createdAt, updatedAt
- **`user_profiles`**: id, userId → users.id, profileName, specialty, licenseNumber, npiNumber, hospitalAffiliation, isDefault, settings (jsonb — stores elevenLabsAgentId, elevenLabsHistoryAgentId, and other per-user config), aiStyleLearningEnabled, createdAt, updatedAt
- **`clinic_settings`**: id, userId, profileId, clinicName, address, city, state, zipCode, phone, fax, email, website, providerName, providerTitle, providerSpecialty, providerNPI, providerLicense, providerDEA, logoUrl, letterhead, footerText, taxId, isDefault, createdAt, updatedAt

### Patient Management
- **`patients`**: id, userId, profileId, name, mrn, dateOfBirth (all not null), caseType (default "private_insurance"), claimsAdjusterContact, adjusterNumber, claimNumber, dateOfInjury, urNumber, bodyPartsOnClaim, caseStatus, settlementAmount, settlementDate, surgeryNeeded, surgeryStatus, surgeryDenialReason, surgeryApprovalDate, insuranceProvider, insurancePolicyNumber, insuranceGroupNumber, mpnName, mpnContactInfo, defaultProcedure, preferredVisitTypes, primaryAnatomicalCategory, commonChiefComplaints, lastVisitType, lastVisitCategory, lastChiefComplaint, emrSystemId, fhirId, lastSyncAt, socialHistorySummary, surgicalHistorySummary, medicalHistorySummary, habitsSummary, careSummary, supportsSummary, createdAt, updatedAt
- **`uploaded_medical_records`**: id, patientId → patients.id, userId, fileName, fileType, fileUrl, fileSize, category, documentType, providerName, recordDate, aiSummary, extractionStatus (default "pending"), extractedData (jsonb), metadata (jsonb), keyFindings (text[]), uploadedAt, processedAt
- **`lab_results`**: id, patientId, userId, uploadedRecordId, testName, testCode, value, unit, normalRangeLow, normalRangeHigh, status, category, orderedBy, labName, specimenType, notes, collectedAt, resultedAt, createdAt, updatedAt

### Clinical Documentation
- **`transcription_sessions`**: id, userId, profileId, patientId, templateId, procedure, visitType, visitCategory, chiefComplaint, clinicalSummary, status, selectedHeaders (text[]), duration, wordCount, confidence (real), createdAt, updatedAt
- **`transcriptions`**: id, sessionId → transcription_sessions.id, content, rawTranscript, medicallyEnhanced, isFinalized, createdAt, updatedAt
- **`soap_notes`**: id, sessionId, patientId, userId, status (default "draft"), title, subjective, objective, assessment, plan, primaryDiagnosis, chiefComplaint, hpi, pmh, pe, imaging, signature, signedBy, structuredNote, styleProfileId, version, styleProfileVersion, confidence (real), rfaGenerated, isFinalized, wasStyleLearned, structuredData (jsonb), vitals (jsonb), codingRationale (jsonb), detectedProcedures (jsonb), problems (jsonb string[]), examFindings (jsonb string[]), orders (jsonb string[]), procedures (jsonb string[]), medications (jsonb string[]), riskFactors (jsonb string[]), secondaryDiagnoses (jsonb string[]), cptCodes (jsonb string[]), modifiers (jsonb string[]), pertinentNegatives (jsonb string[]), medicalTermsUsed (jsonb string[]), lockedAt, signedAt, createdAt, updatedAt

### Patient Vitals & Alerts
- **`patient_vitals`**: id, userId, patientId, soapNoteId, recordedBy, bloodPressureSystolic, bloodPressureDiastolic, heartRate, respiratoryRate, oxygenSaturation, painLevel, bloodGlucose (all integer), temperature, weight, height, bmi (all real), temperatureUnit, weightUnit, heightUnit, painLocation, notes, recordedAt, createdAt
- **`patient_alerts`**: id, userId, patientId, alertType, severity, title, description, allergen, reaction, interactingDrugs, onsetDate, verifiedBy, notes, isActive, verifiedAt, createdAt, updatedAt

### DICOM Imaging
- **`dicom_studies`**: id, userId, patientId, modality, studyInstanceUID, studyDate, studyDescription, referringPhysician, institution, accessionNumber, numberOfSeries, numberOfImages, status, aiAnalysis (jsonb), createdAt
- **`dicom_series`**: id, studyId, seriesInstanceUID, modality, seriesDescription, seriesNumber, numberOfImages, bodyPart, createdAt
- **`dicom_images`**: id, studyId, seriesId, sopInstanceUID, instanceNumber, imageData (base64 text), rows, columns, bitsAllocated, windowCenter, windowWidth, rescaleSlope, rescaleIntercept, pixelSpacing, imagePositionPatient, createdAt

### Scheduling & Communication
- **`appointments`**: id, userId, patientName, patientPhone, appointmentType, scheduledBy (all not null), appointmentDate (timestamp not null), duration (integer default 30), status (default "scheduled"), patientDob, chiefComplaint, notes, attorneyInfo, caseManagerInfo, claimNumber, insuranceProvider, cancellationReason, confirmationSent, reminderSent, staffReviewed (booleans), checkedInAt, createdAt, updatedAt
- **`schedule_availability`**: id, userId, dayOfWeek, specificDate, startTime, endTime, slotDuration, appointmentTypes (text[]), isActive, createdAt
- **`schedule_blockouts`**: id, userId, startDateTime, endDateTime, reason, blockType, createdAt
- **`appointment_types`**: id, userId, name, color, duration, description, requiresReview, allowAIScheduling, isActive, createdAt
- **`voice_call_logs`**: id, userId, callerNumber, callStatus, callSid, callerName, callTranscript, callSummary, callDuration, appointmentScheduled, escalatedToStaff, errorOccurred, aiConfidence (real), metadata (jsonb), createdAt
- **`checkin_documents`**: id, appointmentId, documentType, documentData (base64 text), createdAt

### Patient History Intakes
- **`patient_history_intakes`**: id, userId, patientName, patientPhone, linkedPatientId, rawDocBody, chiefComplaint, historyOfInjury, subsequentTreatment, currentSubjectiveComplaint, pastMedicalHistory, pastSurgicalHistory, medications, allergies, socialHistory (jsonb), activitiesOfDailyLiving, jobDescription, reviewOfSystems (jsonb), dateOfInjury, employer, occupation, claimNumber, insuranceCarrier, status (default "pending"), createdAt, updatedAt

### Billing
- **`billing_records`**: id, userId, patientId, sessionId, soapNoteId, icdCodes (jsonb string[]), cptCodes (jsonb string[]), modifiers (jsonb string[]), totalAmount, status, insuranceProvider, claimNumber, submittedAt, paidAt, createdAt, updatedAt

### Collaborative Care
- **`care_team_members`**: id, userId, memberUserId, memberEmail, memberName, memberRole, permissionLevel (default "view_only"), canComment, canEditNotes, canViewBilling, status (default "active"), invitedAt, joinedAt, createdAt
- **`shared_patient_access`**: id, patientId, ownerId, sharedWithUserId, sharedWithEmail, permissionLevel (default "view_only"), canComment, canViewAllSessions, specificSessionIds (jsonb string[]), createdAt, updatedAt
- **`case_comments`**: id, sessionId, userId, userName, content, commentType, parentCommentId, isResolved, createdAt, updatedAt

### Notifications
- **`notifications`**: id, userId, type, priority (low/normal/high/critical), title, message, actionUrl, relatedEntityId, relatedEntityType, isRead, readAt, createdAt
- **`notification_preferences`**: id, userId, appointmentReminders, criticalAlerts, abnormalLabResults, sessionCompleted, soapNoteGenerated, systemUpdates, emailNotifications, reminderTimeBefore, createdAt, updatedAt

### Templates & Legal
- **`procedure_templates`**: id, userId, profileId, name, description, category, content, isDefault, createdAt, updatedAt
- **`writing_style_profiles`**: id, userId, profileName, formality, verbosity, terminology (jsonb), sectionPreferences (jsonb), commonPhrases (jsonb), confidence (real), sampleCount (integer), createdAt, updatedAt
- **`contract_templates`**: id, name, type, version, content, effectiveDate, isActive, createdAt, updatedAt
- **`contract_acceptances`**: id, userId, contractTemplateId, acceptedAt, ipAddress, userAgent, digitalSignature, createdAt

### Outcome Tracking
- **`patient_outcomes`**: id, userId, patientId, procedureType, procedureDate, preOpPainLevel, postOpPainLevel, preOpFunction, postOpFunction, complicationOccurred, complicationType, returnToWorkDate, returnToWorkType, followUpMonths, outcomeScore, notes, createdAt, updatedAt

---

## BACKEND API ROUTES

### Authentication (`/api/auth/`)
- `POST /signup-pending` — Create pending account (requires contract acceptance before login)
- `POST /activate-account` — Activate after accepting contracts
- `POST /login` — Authenticate, create session
- `POST /logout` — Revoke session
- `POST /forgot-password` — Initiate password reset
- `POST /reset-password` — Reset password with token
- `GET /me` — Get current user + profiles
- `PATCH /settings` — Update user settings

### Patients (`/api/patients/`)
- `GET /` — List all patients for authenticated user
- `POST /` — Create patient
- `GET /:id` — Get patient detail
- `PATCH /:id` — Update patient (PHI protected)
- `GET /:id/sessions` — Visit history
- `GET /:id/soap-notes` — SOAP notes for patient
- `GET /:id/lab-results` — Lab results
- `POST /:id/medical-records/process` — Upload + AI-summarize documents
- `GET /:id/compile-records` — Compile comprehensive patient history
- `POST /extract-referral` — Extract data from referral PDFs/images via AI

### Clinical Documentation
- `POST /api/transcriptions` — Create transcription session
- `POST /api/transcriptions/audio` — Process audio files
- `POST /api/transcriptions/generate-note` — Generate SOAP note from transcription
- `POST /api/transcriptions/enhance` — AI-enhance transcription text
- `POST /api/soap-notes` — Create/save SOAP note
- `POST /api/soap-notes/:id/sign` — Digitally sign note
- `POST /api/clinical/insights` — Generate clinical insights
- `POST /api/ai-assistant` — AI clinical assistant chat
- `POST /api/impairment-rating/calculate` — AMA 5th Edition impairment rating

### Billing & RFA
- `GET /api/billing/bills` — List billing records
- `POST /api/billing/bills` — Create bill
- `POST /api/billing/submit` — Submit electronically (EDI 837P)
- `POST /api/rfa/generate` — Generate RFA forms
- `POST /api/rfa/analyze-approval` — AI analysis of approval probability

### Scheduling
- Full CRUD for appointments, schedule availability, blockouts, appointment types
- `GET /api/appointments` — List appointments
- `POST /api/appointments` — Create appointment
- `PATCH /api/appointments/:id` — Update appointment
- `DELETE /api/appointments/:id` — Cancel appointment
- Staff review endpoints for AI-scheduled appointments

### Notifications
- `GET /api/notifications` — List notifications (limit 50)
- `GET /api/notifications/unread` — Unread only
- `GET /api/notifications/unread/count` — Count for badge
- `PATCH /api/notifications/:id/read` — Mark as read
- `PATCH /api/notifications/read-all` — Mark all as read
- `DELETE /api/notifications` — Clear inbox

### EMR Integration (`/api/emr/`)
- `GET /connections` — List EMR connections (Epic, Cerner, Allscripts, athenahealth)
- `POST /connections` — Create EMR connection
- `GET /connections/:id/auth-url` — OAuth2 authorization URL
- `POST /export/:sessionId` — Export notes to EMR via FHIR R4

### Contracts & Compliance
- `GET /api/contracts/public/templates` — Public contract templates
- `POST /api/contracts/accept/signup` — Bulk accept during registration
- `GET /api/contracts/required/:userId` — Pending contracts
- `GET /api/compliance/status` — System compliance status
- `GET /api/compliance/audit-logs` — PHI access and action logs
- `POST /api/compliance/cleanup` — Manual data retention cleanup

### Stripe (`/api/stripe/`)
- `POST /create-checkout-session` — Start subscription checkout
- `POST /webhook` — Handle Stripe events (checkout.session.completed, subscription.deleted)
- `GET /subscription` — Current subscription details

### Public / Check-in
- `POST /api/public/checkin/lookup` — Patient lookup by last name + DOB
- `POST /api/public/checkin/submit` — Submit check-in with document uploads
- `POST /voice` — Twilio voice webhook for incoming calls

### ElevenLabs Scheduling Agent (`/api/elevenlabs-agent/`)
- `POST /unified-webhook` — Routes by `tool` field to: patient-lookup, patient-medical-summary, check-availability, schedule-appointment, reschedule-appointment, cancel-appointment, log-patient-details, log-assessment-answers, log-admin-request
- `GET /signed-url` — Get signed WebSocket URL for browser-based agent
- `GET /health` — Agent health check

### ElevenLabs History Agent (`/api/history-agent/`)
- `POST /unified-webhook` — Routes by `tool` field to: save_history_section, finalize_intake
- `GET /signed-url` — Get signed WebSocket URL for browser-based agent
- `GET /health` — Agent health check

### n8n Integration (`/api/n8n/`)
- `POST /appointments/book` — Direct booking via n8n workflows
- `POST /patients/search` — Search patient database
- Authenticated via `N8N_WEBHOOK_API_KEY` in `x-n8n-api-key` header

---

## FRONTEND PAGES & ROUTING

Uses **wouter** for routing. Unauthenticated users redirect to `/features`. Authenticated users without pro subscription redirect to `/pricing` for most routes.

### Public Pages
- `/login` — Login form
- `/signup` — Signup form
- `/forgot-password` — Password reset
- `/features` — Product feature showcase (landing page)
- `/demo` — Interactive demo
- `/pricing` — Subscription plans
- `/contract-acceptance` — Legal agreement acceptance
- `/checkin` — Patient check-in kiosk (public, no login required)

### Authenticated Pages
- `/` — Patient selection (home)
- `/patient-summary` — Selected patient chart overview
- `/dashboard` or `/transcription` — AI scribe interface for clinic notes
- `/patients` — Patient notes listing
- `/templates` — Note template management
- `/export` — Export clinical documentation
- `/library` — Orthopedic medical library/reference
- `/analytics` — Clinical and practice analytics dashboard
- `/scheduling` — Appointment calendar and management
- `/patient-intakes` — Patient history intake management (with ElevenLabs history agent widget)
- `/compliance` — HIPAA and regulatory compliance dashboard
- `/settings` — User settings
- `/clinic-settings` — Practice-wide configuration
- `/account` — Account and subscription management
- `/billing` — Billing dashboard and agent
- `/care-team` — Team collaboration management
- `/contracts` — Contract management

### Context Providers (wrap entire app)
- `QueryClientProvider` (TanStack Query)
- `AuthProvider` (custom auth context)
- `PatientProvider` (globally selected patient)
- `ThemeProvider` (dark/light mode with localStorage sync)
- `TooltipProvider`

### Sidebar Navigation
Dynamic sidebar with permanent items (Home, Patient Chart, Scheduling, Patient Intakes, Billing, Ortho Library, Analytics, Care Team, Clinic Settings, Settings, Account) and contextual items that appear only when a patient is selected (New Clinic Note, Templates, Export). Includes a "Current Patient" widget showing MRN and DOB with options to clear or switch.

### Notification Center
Bell icon in header with red unread count badge. Popover with "All" and "Unread" tabs. Polls every 30 seconds via TanStack Query. Priority-based toast styling (critical = destructive red, 10s duration; low = 4s).

---

## AI-POWERED FEATURES

### 1. SOAP Note Generation (Advanced AI Scribe)
- Generates comprehensive orthopedic SOAP notes from raw transcriptions
- Integrates clinic settings, patient history, and physical exam data
- Context-aware transcription engine with:
  - Speaker differentiation (doctor vs patient speech patterns)
  - Real-time semantic structuring into SOAP elements
  - Medical terminology auto-correction (e.g., "rotary cuff" → "rotator cuff", "tender at G trochanter" → "tenderness over the greater trochanter")
  - Medical abbreviation expansion (ROM, SLAP, etc.) based on clinical context

### 2. Clinical Intelligence & Decision Support
- Evidence-based insights for diagnoses, drug interactions, clinical pathways
- Patient risk assessment (readmission, compliance, complications)
- Doctor-patient communication analysis (engagement, comprehension, emotional states)
- Clinical pathway generation with evidence-based next steps, guidelines, timeframes
- All recommendations cross-referenced with MTUS (Medical Treatment Utilization Schedule) guidelines with specific citations

### 3. RFA (Request for Authorization) Generation
- AI extracts medical necessity justifications, clinical findings, conservative treatment history from SOAP notes
- Auto-populates insurance RFA forms (California DWC Form RFA)
- Appeal letter generation when RFA is denied, referencing original request and addressing denial reasons
- Custom procedure-specific RFA templates learned from sample RFAs

### 4. AI Style Learning
- Analyzes physician's historical SOAP notes (minimum 5-10) to learn unique writing style
- Captures formality, verbosity, terminology preferences, section ordering
- Feeds learned preferences into AI prompt for style-consistent note generation

### 5. AMA 5th Edition Impairment Rating Calculator
- Analyzes clinical data, imaging results, physical exam findings
- Calculates Whole Person Impairment (WPI) using Combined Values formula
- Covers Spine, Upper Extremity, Lower Extremity
- Assesses Maximum Medical Improvement (MMI)

### 6. AI Clinical Assistant
- Floating chat assistant (GPT-4o) available on all authenticated pages
- SOAP note editing, ICD code conversion, documentation enhancement, clinical questions
- Server-side note ownership verification and strict field whitelist for security

### 7. Medical Coding Engine
- Suggests ICD-10 and CPT codes from documented procedures/diagnoses
- E&M level suggestion (99213 vs 99214) with justification based on clinical complexity

### 8. AI Quality Assurance / SOAP Proofreader
- Checks SOAP note completeness, clinical accuracy, internal consistency
- Ensures Plan matches Assessment, all findings are documented

### 9. Physical Exam Analyzer
- Extracts and standardizes orthopedic physical maneuver findings (Lachman's, McMurray's, etc.)

### 10. Workflow Superpowers
- Cross-visit memory: summarizes previous visits for clinical continuity
- Patient education generation: personalized discharge instructions based on diagnosis

### 11. Lab Result Extraction
- AI extracts lab values from uploaded text/documents

### 12. AI Treatment Recommendations
- Evidence-based next-step recommendations based on MTUS, ODG, and AECOM guidelines for workers' comp

---

## ELEVENLABS CONVERSATIONAL AI AGENTS

### Scheduling Agent ("Sofia")
- **Agent ID**: Configured via `ELEVENLABS_AGENT_ID` env var (or per-user in profile settings `elevenLabsAgentId`)
- **Purpose**: 24/7 AI-powered appointment booking, rescheduling, cancellation via voice
- **Tools** (all POST to `/api/elevenlabs-agent/unified-webhook`, differentiated by `tool` field):
  - `patient_lookup` — Find patients by name/DOB/phone
  - `patient_medical_summary` — Get recent SOAP notes and upcoming appointments
  - `check_availability` — Check clinic availability against `schedule_availability` and `schedule_blockouts`
  - `schedule_appointment` — Book new appointment (accepts ISO `timestamp` field)
  - `reschedule_appointment` — Reschedule existing appointment
  - `cancel_appointment` — Cancel appointment
  - `log_patient_details` — Log caller info
  - `log_assessment_answers` — Log assessment responses
  - `log_admin_request` — Log requests from attorneys/adjusters
- AI-scheduled appointments are marked `staffReviewed: false` for manual approval
- Browser-based widget on Scheduling page with signed WebSocket URL

### History-Taking Agent
- **Agent ID**: Configured via `ELEVENLABS_HISTORY_AGENT_ID` env var (or per-user `elevenLabsHistoryAgentId`)
- **Purpose**: Interviews patients before appointments to collect structured medical history
- **Tools** (all POST to `/api/history-agent/unified-webhook`, differentiated by `tool` field):
  - `save_history_section` — Body params: `patient_name` (string), `section` (string: chief_complaint, history_of_injury, work_history, past_medical_history, past_surgical_history, medications, allergies, social_history, activities_of_daily_living, current_symptoms, subsequent_treatment), `content` (string)
  - `finalize_intake` — Body params: `patient_name`, `patient_phone`, `date_of_injury`, `employer`, `occupation`, `claim_number`, `insurance_carrier`
- Uses in-memory `activeSessions` Map to accumulate sections during interview, keyed by lowercase patient name
- On finalize: creates `patient_history_intakes` record with all collected sections, sends notification to provider
- Browser-based widget on Patient Intakes page with signed WebSocket URL

---

## TWILIO VOICE AGENT

- Uses Twilio Media Streams connected to OpenAI Realtime API (`gpt-4o-realtime-preview-2024-10-01`)
- WebSocket endpoint at `/media-stream`
- Supports "scheduling" and "history_intake" modes
- Captures transcripts, extracts patient info, logs to `voice_call_logs` table
- Incoming calls handled via `POST /voice` Twilio webhook

### SMS Appointment Reminders
- Background service runs every hour
- Scans for appointments within 48-hour window
- Sends SMS via Twilio: "Appointment Reminder: Your [type] appointment is scheduled for [date] at [time]."
- Tracks `reminderSent` flag to prevent duplicates

---

## PATIENT CHECK-IN KIOSK

- Public page at `/checkin` (no login required)
- Patient lookup by last name + date of birth
- Document capture: government ID, insurance cards (front/back) — stored as base64 in `checkin_documents` table
- Insurance upload requirement varies by `caseType` (workers_comp vs private_insurance)
- Updates appointment with `checkedInAt` timestamp
- Staff see green check-in badge on calendar; can view uploaded documents in appointment detail dialog

---

## PATIENT HISTORY INTAKE SYSTEM (CONEXEM Format)

- Voice agent interviews patients and structures data into CONEXEM template format for workers' comp / personal injury
- Sections: Chief Complaint, History of Injury, Work History, Past Medical History, Past Surgical History, Medications, Allergies, Social History, Activities of Daily Living, Current Symptoms, Subsequent Treatment
- Social history parsing extracts tobacco/alcohol/recreational drug use
- Staff can link intakes to existing patient records
- Linked intakes pre-populate SOAP notes for initial consultations
- Dashboard shows available intake data when selecting a patient for transcription
- Status workflow: pending → reviewed → linked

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

---

## COLLABORATIVE CARE

- Care team management: invite members by email, assign roles (doctor, nurse, scribe, viewer)
- Permission levels: view_only, comment, edit
- Shared patient access: owner shares specific patients with team members
- Case comments on sessions with threading (parentCommentId) and resolution tracking
- Audit trail for all shared access

---

## BILLING & SUBSCRIPTION

### Stripe Integration
- Pro subscription via Stripe Checkout
- Webhooks handle `checkout.session.completed` and `customer.subscription.deleted`
- Maps Stripe `customer_id` and `subscription_id` to users table
- Subscription guard: most authenticated routes require pro status

### Medical Billing
- Billing records linked to patients, sessions, SOAP notes
- ICD-10, CPT codes, modifiers
- Electronic submission via EDI 837P format
- AI-optimized E&M level selection

---

## EMR INTEGRATION

- Support for Epic, Cerner, Allscripts, athenahealth
- OAuth2 authorization flow
- FHIR R4 data exchange
- Clinical note export to connected EMR systems

---

## DESIGN & STYLING

- Dark/light mode with class-based toggling (`darkMode: ["class"]` in Tailwind config)
- CSS variables in `:root` and `.dark` classes for color theming
- Medical-themed design with professional color palette
- All components use explicit light/dark variants: `className="bg-white dark:bg-black text-black dark:text-white"`
- shadcn/ui components throughout (Button, Card, Dialog, Select, Tabs, Badge, etc.)
- lucide-react for action icons, react-icons/si for company logos
- Responsive layout with sidebar navigation

---

## CORE DESIGN PRINCIPLE: "Information Only Inputted Once"

- All data entered anywhere auto-populates across all documents and forms
- Auto-population flow: Patient Record → SOAP Notes → Work Status Forms → RFA Forms → Billing → PDFs
- When generating any document, pull from: clinic settings (physician info), patient record (demographics, injury info, insurance), latest SOAP note (diagnosis, ICD codes, treatment plan), latest billing record (ICD/CPT codes), previous work status forms (restrictions, work status)
- Pattern: Only set fields that are currently empty (`if (!field) setField(value)`) to preserve user edits
- Auto-fill sources tracked and displayed as badges so users know data origin

---

## ENVIRONMENT VARIABLES REQUIRED

- `DATABASE_URL` — PostgreSQL connection string
- `OPENAI_API_KEY` — OpenAI API key
- `ELEVENLABS_API_KEY` — ElevenLabs API key
- `ELEVENLABS_AGENT_ID` — Scheduling agent ID
- `ELEVENLABS_HISTORY_AGENT_ID` — History-taking agent ID
- `ELEVENLABS_WEBHOOK_SECRET` — Webhook signature verification
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` — Twilio credentials
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — Stripe credentials
- `FIREBASE_SERVICE_ACCOUNT_KEY`, `FIREBASE_PROJECT_ID` — Firebase credentials
- `N8N_WEBHOOK_API_KEY` — n8n integration authentication
- `SESSION_SECRET` — Session encryption key
- `ENCRYPTION_KEY` — AES-256 key for PHI encryption

---

## SERVER ARCHITECTURE NOTES

- Server starts listening immediately on port 5000, then initializes routes asynchronously
- Health check endpoints (`/healthz`, `/_health`, `/_ah/health`, `HEAD /`) respond immediately before any async init
- `apiRouter` is mounted synchronously at `/api` before static files, ensuring API routes take priority over SPA catch-all
- Stripe webhooks mount before JSON body parser (need raw body for signature verification)
- ElevenLabs and history agent routes also mount on `apiRouter`
- In development: Vite dev server handles frontend with HMR
- In production: Static files served from `dist/public` with SPA catch-all
- Background services (voice agent WebSocket, appointment reminders) start after route initialization and don't affect request handling on failure

---

This prompt contains the complete specification for OrthoPal AI Pro. Every database table, API endpoint, frontend page, AI feature, integration, security measure, and design decision is documented above.
