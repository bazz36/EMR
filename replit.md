# OrthoPal AI Pro (Beta) - Medical Transcription Platform

## Overview
OrthoPal AI Pro (Beta) is a comprehensive medical transcription platform for orthopedic practices. It provides real-time speech-to-text with medical terminology enhancement, structured note generation, and advanced clinical intelligence. The platform aims to improve documentation efficiency and clinical accuracy for orthopedic procedures, offering significant market potential in healthcare by streamlining workflows and enhancing clinical decision-making.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **UI Framework**: shadcn/ui built on Radix UI primitives
- **Styling**: Tailwind CSS with custom medical-themed design system
- **State Management**: TanStack React Query for server state, React hooks for local state
- **Routing**: Wouter

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ES modules
- **Database**: Firebase Firestore for PHI storage and contract management
- **Authentication**: Custom JWT-based session management
- **Audio Processing Pipeline**: Browser Speech Recognition API with medical term correction, speaker diarization, audio enhancement, dictionary-based medical term enhancement, and continuous long-session support with auto-restart technology and progressive error recovery.

### Core Modules & Features
- **Live Transcription Engine**: Real-time speech-to-text with medical terminology enhancement.
- **Patient Management System**: CRUD operations for patient records.
- **Template System**: Comprehensive procedure-specific template library (30+ orthopedic surgery templates) with intelligent detection, automatic suggestions, and one-click application.
- **Clinical Intelligence**: AI-powered insights, risk assessment, billing optimization, live decision support, pre-visit screening, speaker diarization, anatomical region detection, pertinent negatives.
- **Structured Note Generation**: Automatic SOAP note creation with advanced pertinent negatives logic.
- **RFA Generator**: Generates Request for Authorization documents (California DWC Form RFA) with AI-powered auto-filling from SOAP notes and professional PDF output.
- **Authentication System**: User registration, login, multi-profile support, password reset, secure session management.
- **UI/UX Decisions**: Professional medical interface with markdown rendering, color-coded sections, clinical analysis sidebar, two-column layout, live decision support panel, urgency indicators, responsive design.
- **Workflow Automation**: Complete RFA automation, custom note templates, advanced medical coding, real-time collaboration, AI quality assurance, advanced analytics.
- **Advanced AI Scribe Features**: Context-aware transcription, accent-neutral voice recognition, medical terminology auto-correction, real-time semantic structuring, AI-generated human-level SOAP notes, Ortho-specific enhancements (procedure macros, injury mechanism interpretation, work comp mode, surgical decision support), workflow superpowers (cross-visit memory, patient education, dynamic SOAP preview, smart shortcuts), ambient listening, AI-powered scribe Q&A system.
- **MTUS Integration & Compliance**: Comprehensive Medical Treatment Utilization Schedule (MTUS) compliance for all clinical documentation, including pathway references, treatment algorithm positioning, utilization review optimization, prior authorization readiness, and evidence-based guideline integration, especially for workers' compensation.
- **Automated Physical Exam Recognition**: AI identifies physical exam types from dictation, applies standardized checklists, logs positive findings, infers normal/negative for unmentioned tests, and provides completeness scoring with MTUS functional capacity indicators.
- **Enhanced SOAP Note Structure**: Optimized for doctor review with separate Imaging section, doctor-optimized Assessment and Plan, and medical terminology accuracy verification.
- **Contract Management System**: Comprehensive legal contract management with electronic acceptance tracking for HIPAA compliance, including Terms of Service, Business Associate Agreement, Pilot Agreement. Features multi-step signup, contract versioning, admin-only template management, audit trail, and enterprise-ready security.
- **AI Style Learning System (Beta)**: User-specific AI learning that adapts SOAP note generation to each physician's unique documentation style (writing style, formatting preferences) without influencing clinical decision-making. Requires a minimum of 10 quality SOAP notes, features style extraction, background processing, caching, auto-retrain logic, user-controlled toggle, and medical compliance guardrails.
- **HIPAA Compliance**: End-to-end PHI encryption (AES-256-GCM), comprehensive audit logging, session management with timeouts, role-based access control (RBAC), automated data retention policies, HTTPS enforcement, secure deletion procedures, secure API endpoints.
- **Customizable Notification System**: In-app notifications for appointment reminders, critical alerts, and activity updates with user-customizable preferences, real-time polling, and priority-based display.
- **RFA Approval Analyzer**: Pre-submission RFA analysis tool using AI to evaluate SOAP notes and provide recommendations to reduce authorization denial risk, assessing medical necessity, documentation completeness, and MTUS compliance.
- **Collaborative Care Network**: Multi-provider care coordination system enabling seamless patient sharing and team collaboration. Features include: care team management with role-based permissions (primary care, specialist, consultant, resident), secure email-based invitation system with status tracking, patient sharing with granular access controls (view/comment/edit), case-level collaborative discussions with private notes and @mentions, real-time updates across care team, comprehensive audit trail, and HIPAA-compliant access management. Fully secured with Zod schema validation, ownership verification, and authorization controls.
- **Outcome Tracking & Physician-Specific AI**: Comprehensive treatment outcome tracking and predictive analytics system. Features include: patient outcome recording (pain levels, functional status, return-to-work tracking, patient satisfaction, complications), treatment protocol documentation with MTUS compliance tracking, physician decision pattern logging, anonymized outcome database for cross-patient analysis, AI-powered success rate calculation and outcome prediction based on historical treatment patterns, treatment effectiveness analytics, complication rate tracking, and data-driven clinical recommendations. Fully secured with patient ownership verification, Zod validation on all endpoints, and authorization controls for read/write operations.
- **AI Scheduling System with Voice Agent**: Comprehensive appointment scheduling system with AI-powered voice agent "Sofia" for 24/7 phone-based appointment booking. Features include: weekly calendar view with drag-and-drop support, flexible availability management with slot configuration, schedule blockouts for vacations/meetings/surgery, appointment type configuration with duration and AI scheduling permissions, voice call logging with transcripts and AI confidence scores, automatic conflict detection and resolution, staff review dashboard for AI-scheduled appointments, real-time appointment status tracking (scheduled/confirmed/completed/cancelled/no-show), patient contact information management, chief complaint and notes capture, insurance provider tracking, SMS/email confirmation and reminders, comprehensive call analytics (success rate, escalation rate, AI confidence), and HIPAA-compliant PHI handling. The AI voice agent ("Sofia") provides empathetic healthcare-appropriate conversation, intelligent triage for acute injuries, workers' comp case handling, emergency situation detection with appropriate escalation, and seamless human handoff when needed. Backend includes 5 database tables (appointments, scheduleAvailability, scheduleBlockouts, voiceCallLogs, appointmentTypes) with full CRUD operations, Zod validation, and audit logging. **Voice Agent Integration (PRODUCTION-READY)**: Live phone integration using Twilio + OpenAI Realtime API with bidirectional WebSocket audio streaming (Twilio Media Streams ↔ OpenAI GPT-4o), custom Sofia prompt for orthopedic scheduling, real-time conversation transcription, automatic call logging with confidence tracking, TwiML webhook handlers at `/voice` and `/voice/status`, WebSocket server at `/media-stream` for audio proxy, comprehensive error handling and fallback mechanisms. Patients can call Twilio phone number to reach Sofia 24/7 for scheduling.
- **AI-Powered Treatment Recommendations for Workers' Comp**: Intelligent treatment pathway analysis system that automatically generates evidence-based next-step recommendations for Workers' Compensation cases. After a clinic note is finalized, the system analyzes the current SOAP note, all previous notes, and uploaded medical records from other providers to identify the optimal next treatment step using MTUS (Medical Treatment Utilization Schedule), ODG (Official Disability Guidelines), and AECOM guidelines. Features include: automatic trigger on SOAP note finalization, comprehensive clinical context analysis (current visit + treatment history + external records), AI-powered guideline compliance engine with specialized OpenAI GPT-4o prompt, structured recommendation output with next-step guidance and clinical reasoning, color-coded guideline references (MTUS/blue, ODG/green, AECOM/purple), estimated treatment duration and required prior authorizations, alternative treatment options, confidence scoring, physician review tracking, and beautiful UI integration in SOAP note viewer. Backend includes `treatmentRecommendations` database table, dedicated AI analysis service (`server/treatment-recommendations.ts`), full REST API endpoints for generation and retrieval, comprehensive PHI audit logging, and HIPAA-compliant data handling. The system ensures guideline-based care progression (conservative → advanced diagnostics → interventional → surgical) while documenting medical necessity and utilization review requirements for California Workers' Comp cases.

## External Dependencies

- **Database**: PostgreSQL via Replit (PHI storage, patient records, outcome tracking) with Firebase Firestore (contract management).
- **AI Services**: OpenAI GPT-4o (medical enhancement, clinical insights, structured note generation).
- **Audio Processing**: Browser native APIs (MediaRecorder, Speech Recognition).
- **UI Components**: Radix UI primitives.
- **Development Tools**: TypeScript, Drizzle Kit (migrations), Zod (type validation), ESBuild (build optimization).
- **EMR Integration**: Support for major EMR systems (Epic, Cerner, Allscripts, athenahealth) via OAuth2 and FHIR R4 standard compliance.