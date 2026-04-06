# OrthoPal AI Pro (Beta) - Medical Transcription Platform

## Overview
OrthoPal AI Pro (Beta) is a comprehensive medical transcription platform designed for orthopedic practices. Its primary purpose is to enhance documentation efficiency and clinical accuracy for orthopedic procedures through real-time speech-to-text transcription, medical terminology enhancement, structured note generation, and advanced clinical intelligence. The platform aims to streamline workflows and improve clinical decision-making, offering significant market potential in healthcare.

## User Preferences
Preferred communication style: Simple, everyday language.

### Core Design Principle: "Information Only Inputted Once"
- All data entered anywhere in the system should auto-populate across all documents and forms
- Auto-population data flow: Patient Record → SOAP Notes → Work Status Forms → RFA Forms → Billing → PDFs
- When generating any document (PDF, form), pull from: clinic settings (physician info), patient record (demographics, injury info, insurance), latest SOAP note (diagnosis, ICD codes, treatment plan), latest billing record (ICD/CPT codes), and previous work status forms (restrictions, work status)
- Pattern: Only set fields that are currently empty (`if (!field) setField(value)`) to not overwrite user edits
- Auto-fill sources should be tracked and displayed as badges so users know where data came from

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript and Vite.
- **UI/Styling**: shadcn/ui (Radix UI) and Tailwind CSS with a medical-themed design.
- **State Management**: TanStack React Query for server state; React hooks for local state.
- **Routing**: Wouter.

### Backend
- **Runtime**: Node.js with Express.js (TypeScript, ES modules).
- **Database**: Firebase Firestore for PHI storage and contract management; PostgreSQL for other data.
- **Authentication**: Custom JWT-based session management.
- **Audio Processing**: Browser Speech Recognition API with medical term correction, speaker diarization, audio enhancement, and continuous long-session support.

### Core Features
- **Transcription**: Real-time speech-to-text with AI-powered medical terminology enhancement and context awareness.
- **Patient Management**: CRUD operations for patient records.
- **Note Generation**: Automated SOAP note creation with advanced pertinent negatives logic, procedure-specific templates, **Last-Visit Summary** (HPI, Imaging, Assessment, Plan from previous visit auto-populated), and **diagnosis carry-forward** from prior visits.
- **Clinical Intelligence**: AI-powered insights, risk assessment, billing optimization, live decision support, and anatomical region detection.
- **RFA Generator**: AI-powered generation of Request for Authorization documents (e.g., California DWC Form RFA) with auto-filling.
- **AI Scribe**: Features like accent-neutral voice recognition, real-time semantic structuring, cross-visit memory, and ambient listening.
- **MTUS Compliance**: Integration of Medical Treatment Utilization Schedule guidelines for clinical documentation and prior authorization readiness, including pre-written authorization request templates for various body parts and treatments.
- **Automated Physical Exam Recognition**: AI identification and logging of physical exam findings from dictation, with completeness scoring.
- **Contract Management**: Comprehensive system for legal contracts, including HIPAA-compliant electronic acceptance tracking and versioning.
- **AI Style Learning (Beta)**: User-specific AI adaptation to physician documentation styles while maintaining clinical neutrality. Includes **Bulk Note Training Pipeline** — physicians can upload hundreds of existing clinic notes (PDFs or pasted text) via Settings to teach the AI their writing style from day one. Supports PDF upload (up to 50 files, pdf-parse extraction), text paste (separator-delimited), background AI analysis with progress tracking, style preview with confidence scores, and one-click acceptance that activates the learned profile for all future SOAP notes. Data stored in `training_batches` and `training_notes` tables; API routes at `/api/training/*`.
- **HIPAA Compliance**: End-to-end PHI encryption, audit logging, RBAC, and secure data handling.
- **RFA Approval Analyzer**: AI tool to assess medical necessity and documentation completeness for RFA pre-submission.
- **Medical Literature Search (PubMed)**: Search PubMed for peer-reviewed articles to support clinical notes and RFA requests. AI-ranked results with relevance scores, auto-generated literature support statements with proper citations, insertable into SOAP notes (Plan section) and RFA packets. Available in both the SOAP Note Editor (Literature tab) and RFA Automation Panel (Literature tab). Uses NCBI E-utilities API for search and OpenAI for query optimization and relevance ranking.
- **Collaborative Care Network**: Multi-provider coordination with secure patient sharing, role-based permissions, and audit trails.
- **Outcome Tracking & Physician-Specific AI**: Patient outcome recording, treatment protocol documentation, and AI-powered success rate prediction and clinical recommendations.
- **AI Scheduling System with Voice Agent ("Sofia")**: 24/7 AI-powered voice agent for appointment booking, conflict detection, and seamless human handoff.
- **AI-Powered Treatment Recommendations for Workers' Comp**: Generates evidence-based next-step recommendations based on MTUS, ODG, and AECOM guidelines.
- **AMA 5th Edition Impairment Rating Calculator**: Automatically calculates whole person impairment using AMA Guides, 5th Edition, from clinical data.
- **Patient Check-In System**: Self-service check-in kiosk accessible at `/checkin` (public, no login required). Patients look up appointments by last name + DOB, upload government ID and insurance cards (for commercial/Medicare), and check in. Staff see check-in status with green badge on calendar and can view uploaded documents in appointment detail dialog. Files stored as base64 in `checkin_documents` table. Appointments get `checkedInAt` timestamp on check-in.
- **CONEXEM Patient History Intake System**: Voice agent-powered patient history collection that structures intake data into the CONEXEM template format for workers' compensation and personal injury cases. ElevenLabs history agent call transcripts are automatically processed into intake records. Staff can link intakes to patients and generate initial consultation SOAP notes pre-populated from intake data. The dashboard shows available intake data when selecting a patient for transcription.
- **AI Clinical Assistant**: Always-available floating chat assistant (GPT-4o) for editing SOAP notes, ICD code conversion, documentation enhancement, and clinical questions. Verifies note ownership server-side and uses a strict field whitelist for security. Available on all authenticated pages. **Proactive Note Analysis**: Automatically analyzes every SOAP note when created — the assistant opens itself, reviews the note for missing elements, clinical concerns, coding issues, Workers' Comp/PI compliance gaps, and documentation quality. Displays color-coded findings (critical/warning/info) with a quality score. For PI cases, validates against the required 20-section format. Users can say "fix all" to apply suggestions. Triggered via `soapNoteCreated` custom event from all note creation paths (editor, AI scribe, simplified transcription, transcription area, telehealth). Backend endpoint: `POST /api/ai-assistant/analyze-note`.
- **Personal Injury Note Format**: Comprehensive 20-section PI note template integrated into the AI scribe pipeline. When visit type is "Personal Injury" or patient caseType is `personal_injury`, notes follow a strict format: Document Header, Visit Metadata, Note Title (Initial/Follow-Up PI Evaluation), Chief Complaint, History of Present Illness (physician-authored, causation-aware narrative), Mechanism of Injury (separate section), Prior/Post-Injury Treatment, Review of Systems, Past Medical History (pre-existing vs post-injury distinction), Past Surgical History, Medications, Allergies, Social/Functional History (impairment establishment), Physical Examination (region-based), Diagnostic Data/Imaging Review, Assessment (numbered diagnoses with causation language), Medical Decision Making/Causation Narrative (critical section), Plan (modular recommendations), Follow-Up, and Signature Block. Auto-detection: route checks patient's `caseType` and applies PI format automatically even without explicit visit type selection. Template defined in `server/services/context-aware-engine.ts`.
- **Telehealth Video Platform**: Integrated WebRTC video calling for telehealth visits. Doctors select a patient, start a video call, and share a join link with the patient. During the call, audio is recorded (with gain/compression for clarity) and live-transcribed via Web Speech API. When the call ends, the recording is sent to AssemblyAI/Whisper for high-accuracy transcription, and a SOAP note is automatically generated. Data stored in `telehealth_sessions` table; API routes at `/api/telehealth/*`. Accessible from sidebar at `/telehealth`.
- **Orthopedic Library**: Educational resource library with condition information (overview, symptoms, diagnostic workup, treatment options, workers' comp notes) for 6 body regions (shoulder, knee, hip, spine, hand/wrist, foot/ankle) and printable post-operative paperwork with instructions, activity restrictions, medications, PT protocols, red flags, recovery timelines, and work status guidelines.

## External Dependencies

- **Database**: PostgreSQL (via Replit) and Firebase Firestore.
- **AI Services**: OpenAI GPT-4o.
- **Audio Processing**: Browser native APIs.
- **UI Components**: Radix UI.
- **Development Tools**: TypeScript, Drizzle Kit, Zod, ESBuild.
- **EMR Integration**: Support for major EMR systems (Epic, Cerner, Allscripts, athenahealth) via OAuth2 and FHIR R4.
- **Voice Agent Integration**: Twilio + OpenAI Realtime API for live phone integration.
- **ElevenLabs Conversational AI**: Two agents - Sofia (scheduling, `agent_2601kg6aeh48f3gbq9fa1x57n72w`) and History-Taking Agent (`agent_8601kjx8ycxqe669b2s6h25d1gzy`). Scheduling tools use `/api/elevenlabs-agent/unified-webhook`; history tools use `/api/history-agent/unified-webhook`. Both mounted on `apiRouter` in `server/index.ts`.