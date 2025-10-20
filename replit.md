# OrthoPal AI Pro (Beta) - Medical Transcription Platform

## Overview
OrthoPal AI Pro (Beta) is a comprehensive medical transcription platform designed for orthopedic practices. It offers real-time speech-to-text with medical terminology enhancement, structured note generation, and advanced clinical intelligence. The platform aims to improve documentation efficiency and clinical accuracy for orthopedic procedures, providing significant market potential in healthcare technology by streamlining workflows and enhancing clinical decision-making.

## User Preferences
Preferred communication style: Simple, everyday language.

## Recent Features (October 2025)

### RFA Approval Analyzer (NEW - October 20, 2025)
- **Feature**: Comprehensive pre-submission RFA analysis tool that evaluates SOAP notes and provides specific recommendations to reduce authorization denial risk
- **Implementation**: 
  - Backend service (`server/services/rfa-approval-analyzer.ts`) uses OpenAI GPT-4o to analyze documentation completeness, medical necessity, MTUS compliance, and common denial factors
  - Frontend component (`client/src/components/rfa-approval-analyzer.tsx`) displays analysis results with tabbed interface showing risks, improvements, recommendations, strengths, and common denial reasons
  - API endpoint (`/api/rfa/analyze-approval`) provides secure access to analysis functionality
  - Integrated into Patient Notes page as third tab in SOAP note viewer
- **Analysis Criteria**:
  - Overall approval score (0-100) with likelihood rating (very-high to very-low)
  - Medical necessity documentation review
  - Documentation completeness scoring
  - MTUS (Medical Treatment Utilization Schedule) compliance verification
  - Denial risk factor identification with severity ratings
  - Specific, actionable recommendations for improvement
- **Key Metrics**:
  - Medical Necessity Score: Evaluates strength of medical necessity documentation
  - Documentation Completeness: Identifies missing required elements
  - MTUS Compliance Score: Verifies alignment with workers' comp treatment guidelines
- **User Experience**: 
  - One-click analysis from Patient Notes page
  - Color-coded severity indicators (critical, high, medium, low)
  - Prioritized action items (urgent, high, medium, low priority)
  - Comprehensive guidance on common denial reasons and mitigation strategies
- **Impact**: Significantly reduces RFA denial risk through AI-powered pre-submission review and specific improvement recommendations
- **Files Created**: 
  - `server/services/rfa-approval-analyzer.ts`
  - `client/src/components/rfa-approval-analyzer.tsx`
- **Files Modified**: 
  - `server/routes.ts` (added `/api/rfa/analyze-approval` endpoint)
  - `client/src/pages/patient-notes.tsx` (integrated analyzer as new tab)

## Recent Bug Fixes (October 2025)

### Speech Recognition Stop Bug (Fixed)
- **Issue**: Words continued appearing in transcription box after clicking "Stop Recording"
- **Root Cause**: Chrome's Speech Recognition API sent late-arriving result events from audio buffer even after abort() was called
- **Solution**: Implemented timestamp-based guard in `use-speech-recognition.ts` hook
  - Added `stopTimestampRef` to track exact moment stop is called
  - Enhanced result event handler to reject any results arriving after stop timestamp
  - Properly sequenced stop operations: timestamp → flags → abort
  - Reset timestamp on start/resume to allow new results
- **Impact**: Users now experience immediate stop with no late transcription updates
- **Files Modified**: `client/src/hooks/use-speech-recognition.ts`

### Session Storage Mismatch (Fixed)
- **Issue**: Session cleanup and queries failed due to storage mechanism mismatch
- **Root Cause**: Sessions stored in in-memory Map but cleanup logic queried Firebase (which had no sessions)
- **Solution**: Aligned all session operations with in-memory storage
  - Updated `startSessionCleanup()` to iterate over in-memory Map instead of Firebase queries
  - Fixed `getActiveSessions()` to read from in-memory Map
  - Implemented `revokeUserSessions()` to work with in-memory storage
- **Impact**: Session cleanup now works properly, expired sessions are removed, user session revocation functional
- **Files Modified**: `server/security/session-manager.ts`

### Hardcoded Admin Key Security Vulnerability (Fixed)
- **Issue**: Admin endpoints used hardcoded key 'orthomate-test-2024' exposing security risk
- **Root Cause**: API keys should never be hardcoded in source code
- **Solution**: Replaced hardcoded keys with environment variable checks
  - Both admin routes now read from `ADMIN_KEY` or `ADMIN_SECRET_KEY` environment variables
  - Added proper error handling when environment variable is not configured
  - Returns 500 error with clear message if admin key not set in environment
- **Impact**: Admin endpoints now secure, keys can be rotated without code changes
- **Files Modified**: `server/routes.ts` (2 admin endpoints)

### Memory Leak in Speech Recognition Hook (Fixed)
- **Issue**: Potential memory leak from uncleaned timeout in continuous speech hook
- **Root Cause**: `nestedRestartTimeoutRef` was not cleared on component unmount
- **Solution**: Added cleanup for nested restart timeout
  - Extended unmount cleanup effect to clear `nestedRestartTimeoutRef`
  - All intervals and timeouts now properly cleaned on component unmount
- **Impact**: No memory leaks from long recording sessions, improved performance
- **Files Modified**: `client/src/hooks/use-continuous-speech.ts`

## Demo Accounts
Two demo accounts are available for testing (both with Pro access, no payment required):

1. **Primary Demo Account**
   - Email: demo@orthomate.ai
   - Password: Demo123!

2. **Public Demo Account** (for public testing)
   - Email: public@orthomate.ai
   - Password: PublicDemo2024!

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
- **Audio Processing Pipeline**: Browser Speech Recognition API with medical term correction, speaker diarization, audio enhancement (speakerphone mode), dictionary-based medical term enhancement, and continuous long-session support for extended clinic visits with auto-restart technology and progressive error recovery.

### Core Modules & Features
- **Live Transcription Engine**: Real-time speech-to-text with medical terminology enhancement.
- **Patient Management System**: CRUD operations for patient records.
- **Template System**: Comprehensive procedure-specific template library with 30+ orthopedic surgery templates covering all major specialties (knee, hip, shoulder, spine, hand/wrist, foot/ankle, elbow, trauma, general). Features intelligent template detection using keyword matching (30% threshold), automatic template suggestions during transcription, and one-click template application. Templates include detailed procedure descriptions, anatomically accurate terminology, and standard postoperative plans.
- **Clinical Intelligence**: AI-powered insights, risk assessment, and billing optimization. Includes live decision support, pre-visit screening, and enhanced clinical intelligence (speaker diarization, anatomical region detection, pertinent negatives, billing optimization).
- **Structured Note Generation**: Automatic SOAP note creation (Sully AI-level formatting, advanced pertinent negatives logic).
- **RFA Generator**: Complete Request for Authorization document generation that replicates the exact California Division of Workers' Compensation DWC Form RFA. Features auto-filling from SOAP notes using AI, professional PDF generation matching the official form layout, and integrated workflow within the Export section.
- **Authentication System**: User registration, login, multi-profile support, password reset, secure session management.
- **Data Models**: Users, Patients, Sessions, Templates, Transcriptions.
- **Data Flow**: Real-time audio capture and transcription, medical term enhancement, speaker diarization, AI-powered structured note generation, transcript analysis, risk assessment, CPT code recommendations.
- **UI/UX Decisions**: Professional medical interface with markdown rendering, color-coded sections, clinical analysis sidebar, professional two-column layout, live decision support panel, urgency indicators, responsive design.
- **Workflow Automation**: Complete RFA automation with AI-powered form auto-filling from SOAP notes, custom note templates, advanced medical coding, real-time collaboration, AI quality assurance, advanced analytics. The RFA system replicates the exact California DWC Form RFA with professional PDF output and integrated submission workflow.
- **Advanced AI Scribe Features**: Context-aware transcription, accent-neutral voice recognition, medical terminology auto-correction, real-time semantic structuring, AI-generated human-level and audit-ready SOAP notes (Subjective, Objective, Assessment, Plan), Ortho-specific enhancements (procedure macros, injury mechanism interpretation, work comp mode, surgical decision support), workflow superpowers (cross-visit memory, patient education, dynamic SOAP preview, smart shortcuts), ambient listening, AI-powered scribe Q&A system.
- **MTUS Integration & Compliance**: Comprehensive Medical Treatment Utilization Schedule (MTUS) compliance throughout all clinical documentation. Every SOAP note includes detailed MTUS pathway references, treatment algorithm positioning, utilization review optimization, prior authorization readiness, formulary compliance analysis, functional capacity indicators, return-to-work considerations, and cost-effectiveness analysis within MTUS framework. Specialized for workers' compensation and personal injury documentation with extensive evidence-based guideline integration.
- **Automated Physical Exam Recognition**: AI automatically identifies physical exam types (hand, knee, shoulder, spine, ankle, hip) from physician dictation and applies standardized examination checklists. System logs positive findings as documented, infers standard tests as normal/negative when not mentioned, and provides comprehensive examination completeness scoring with MTUS functional capacity indicators.
- **Enhanced SOAP Note Structure**: Optimized for doctor review with separate Imaging section, doctor-optimized Assessment and Plan section with comprehensive clinical reasoning, and medical terminology accuracy verification (e.g., "medial" not "medium" meniscus). Critical medical term corrections applied to prevent transcription errors.
- **Contract Management System**: Comprehensive legal contract management with electronic acceptance tracking for HIPAA compliance and business operations. Includes three contract types (Terms of Service, Business Associate Agreement, Pilot Agreement), multi-step signup with required contract acceptance, contract versioning and user acceptance history, admin-only contract template management with role-based access control, contract management dashboard accessible from user account, complete audit trail for contract acceptances with IP address and user agent logging, and enterprise-ready security with authentication protection on all endpoints.
- **AI Style Learning System (Beta)**: User-specific AI learning that adapts SOAP note generation to each physician's unique documentation style over time. Uses hybrid approach - learns writing style/formatting preferences (formality, verbosity, terminology, section ordering, common phrases, sentence patterns) but NOT clinical decision-making for medical-legal safety. Requires minimum 10 quality SOAP notes before personalization activates. Features include: (1) Style extraction service that analyzes SOAP notes using OpenAI to identify writing patterns; (2) Background job infrastructure for async profile learning without blocking requests; (3) In-memory caching (15-min TTL) for optimal performance (+1-2 seconds per SOAP generation); (4) Auto-retrain logic that triggers every 5 notes after reaching 10-note threshold; (5) User-controlled toggle in settings to enable/disable AI learning; (6) Medical compliance guardrails ensuring style preferences maintain MTUS compliance and clinical accuracy; (7) Fallback to standard generation if profile unavailable, note count < 10, or confidence < 70%. All style profiles stored in Firebase with version control and quality scoring.
- **HIPAA Compliance**: End-to-end PHI encryption (AES-256-GCM), comprehensive audit logging, session management with timeouts, role-based access control (RBAC), automated data retention policies, HTTPS enforcement, secure deletion procedures, secure API endpoints.

## External Dependencies

- **Database**: Firebase Firestore (PHI storage and contract management) with comprehensive security and audit logging.
- **AI Services**: OpenAI GPT-4o (medical enhancement, clinical insights, structured note generation).
- **Audio Processing**: Browser native APIs (MediaRecorder, Speech Recognition).
- **UI Components**: Radix UI primitives.
- **Development Tools**: TypeScript, Drizzle Kit (migrations), Zod (type validation), ESBuild (build optimization).
- **EMR Integration**: Support for major EMR systems (Epic, Cerner, Allscripts, athenahealth) via OAuth2 and FHIR R4 standard compliance.