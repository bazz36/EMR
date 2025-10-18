# OrthoMate AI Pro - Complete Technical Specification

## System Overview

OrthoMate AI Pro is a comprehensive medical transcription platform designed specifically for orthopedic healthcare providers. The system handles Protected Health Information (PHI) with full HIPAA compliance, providing real-time speech-to-text capabilities, AI-powered clinical intelligence, and seamless EMR integration.

## Architecture Overview

### Technology Stack
- **Frontend**: React 18 with TypeScript, Vite build system
- **Backend**: Node.js with Express.js, TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **UI Framework**: shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with custom medical-themed design system
- **State Management**: TanStack React Query for server state
- **Routing**: Wouter for lightweight client-side routing
- **Authentication**: Custom JWT-based session management with bcrypt
- **External APIs**: OpenAI GPT-4o for medical enhancement and clinical intelligence

### Core Features
1. **Live Medical Transcription** - Real-time speech-to-text with medical terminology enhancement
2. **Clinical Intelligence** - AI-powered insights, risk assessment, and billing optimization
3. **Patient Management** - CRUD operations with encrypted PHI storage
4. **Template System** - Procedure-specific templates for common orthopedic surgeries
5. **EMR Integration** - HL7 FHIR-compliant data exchange with major EMR systems
6. **HIPAA Compliance** - Complete security infrastructure with audit logging
7. **RFA Automation** - Request for Authorization document generation
8. **Custom Note Generation** - AI learns doctor's writing style for personalized documentation

## Database Schema

### Core Tables

```sql
-- Users and Authentication
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  is_verified BOOLEAN DEFAULT false,
  reset_token VARCHAR(255),
  reset_token_expires TIMESTAMP,
  failed_login_attempts INTEGER DEFAULT 0,
  locked_until TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- User Profiles (Multi-specialty support)
CREATE TABLE user_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  profile_name VARCHAR(100) NOT NULL,
  specialty VARCHAR(100) NOT NULL,
  license_number VARCHAR(50),
  npi_number VARCHAR(20),
  organization VARCHAR(200),
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Patients (PHI encrypted at application level)
CREATE TABLE patients (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES user_profiles(id),
  name TEXT NOT NULL, -- Encrypted
  date_of_birth TEXT NOT NULL, -- Encrypted
  mrn VARCHAR(50) UNIQUE,
  gender VARCHAR(20),
  phone_number VARCHAR(20),
  email VARCHAR(255),
  address TEXT,
  emergency_contact TEXT,
  insurance_info TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Transcription Sessions
CREATE TABLE transcription_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  patient_id INTEGER REFERENCES patients(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES user_profiles(id),
  session_name VARCHAR(200),
  duration INTEGER DEFAULT 0,
  status VARCHAR(50) DEFAULT 'active',
  audio_quality_score DECIMAL(3,2),
  speaker_diarization_confidence DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Transcriptions
CREATE TABLE transcriptions (
  id SERIAL PRIMARY KEY,
  session_id INTEGER REFERENCES transcription_sessions(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  raw_transcript TEXT,
  enhanced_transcript TEXT,
  speaker_labels JSONB,
  confidence_scores JSONB,
  medical_terms_corrected JSONB,
  timestamp_markers JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Procedure Templates
CREATE TABLE procedure_templates (
  id SERIAL PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  category VARCHAR(100) NOT NULL,
  body_region VARCHAR(100),
  template_content TEXT NOT NULL,
  required_fields JSONB,
  cpt_codes TEXT[],
  icd_codes TEXT[],
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Custom Templates (User-created)
CREATE TABLE custom_templates (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES user_profiles(id),
  name VARCHAR(200) NOT NULL,
  category VARCHAR(100),
  template_content TEXT NOT NULL,
  usage_count INTEGER DEFAULT 0,
  is_favorite BOOLEAN DEFAULT false,
  tags TEXT[],
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Doctor Preferences
CREATE TABLE doctor_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES user_profiles(id),
  ui_preferences JSONB DEFAULT '{}',
  documentation_preferences JSONB DEFAULT '{}',
  voice_commands JSONB DEFAULT '{}',
  note_format_preferences JSONB DEFAULT '{}',
  live_support_enabled BOOLEAN DEFAULT true,
  auto_save_interval INTEGER DEFAULT 30,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Case History
CREATE TABLE case_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  patient_id INTEGER REFERENCES patients(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES user_profiles(id),
  session_id INTEGER REFERENCES transcription_sessions(id),
  diagnosis_codes TEXT[],
  procedure_codes TEXT[],
  case_notes TEXT,
  outcome_metrics JSONB,
  follow_up_required BOOLEAN DEFAULT false,
  case_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Writing Style Learning
CREATE TABLE writing_style_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES user_profiles(id),
  sample_content TEXT NOT NULL,
  style_analysis JSONB,
  feedback_provided TEXT,
  improvement_suggestions JSONB,
  confidence_score DECIMAL(3,2),
  created_at TIMESTAMP DEFAULT NOW()
);

-- HIPAA Audit Logs
CREATE TABLE audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER,
  action VARCHAR(50) NOT NULL,
  resource_type VARCHAR(50) NOT NULL,
  resource_id TEXT,
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  timestamp TIMESTAMP DEFAULT NOW()
);

-- EMR Connections
CREATE TABLE emr_connections (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES user_profiles(id),
  emr_system VARCHAR(100) NOT NULL,
  connection_name VARCHAR(200) NOT NULL,
  fhir_endpoint TEXT NOT NULL,
  client_id TEXT,
  encrypted_credentials TEXT, -- Encrypted OAuth tokens
  connection_status VARCHAR(50) DEFAULT 'active',
  last_sync TIMESTAMP,
  sync_frequency INTEGER DEFAULT 3600, -- seconds
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- EMR Sync Logs
CREATE TABLE emr_sync_logs (
  id SERIAL PRIMARY KEY,
  connection_id INTEGER REFERENCES emr_connections(id) ON DELETE CASCADE,
  sync_type VARCHAR(50) NOT NULL, -- 'patients', 'encounters', 'export'
  status VARCHAR(50) NOT NULL, -- 'success', 'failed', 'partial'
  records_processed INTEGER DEFAULT 0,
  records_synced INTEGER DEFAULT 0,
  error_details JSONB,
  sync_started TIMESTAMP DEFAULT NOW(),
  sync_completed TIMESTAMP
);
```

## Backend API Endpoints

### Authentication & User Management
```
POST   /api/auth/register          # User registration
POST   /api/auth/login             # User login
POST   /api/auth/logout            # User logout
GET    /api/auth/me                # Get current user
POST   /api/auth/forgot-password   # Initiate password reset
POST   /api/auth/reset-password    # Complete password reset

GET    /api/profiles               # Get user profiles
POST   /api/profiles               # Create new profile
PUT    /api/profiles/:id           # Update profile
DELETE /api/profiles/:id           # Delete profile
```

### Patient Management (HIPAA Protected)
```
GET    /api/patients               # List patients (filtered by user)
POST   /api/patients               # Create patient (with PHI encryption)
GET    /api/patients/:id           # Get patient details
PUT    /api/patients/:id           # Update patient
DELETE /api/patients/:id           # Secure patient deletion
```

### Transcription Services
```
POST   /api/transcription/start    # Start transcription session
POST   /api/transcription/process  # Process audio chunk
PUT    /api/transcription/:id/stop # Stop session
GET    /api/transcription/sessions # List sessions
DELETE /api/transcription/:id      # Delete session

POST   /api/voice-commands/process # Process voice command
GET    /api/voice-commands/list    # List available commands
```

### Clinical Intelligence
```
POST   /api/clinical/analyze       # Analyze transcript for insights
POST   /api/clinical/risk-assess   # Perform risk assessment
POST   /api/clinical/billing-optimize # Optimize billing codes
POST   /api/clinical/generate-notes # Generate structured notes
GET    /api/clinical/suggestions/:sessionId # Get live suggestions
```

### Template Management
```
GET    /api/templates              # List procedure templates
GET    /api/templates/:id          # Get template details
POST   /api/custom-templates       # Create custom template
GET    /api/custom-templates       # List user templates
PUT    /api/custom-templates/:id   # Update custom template
DELETE /api/custom-templates/:id   # Delete custom template
```

### EMR Integration
```
GET    /api/emr/connections        # List EMR connections
POST   /api/emr/connections        # Create EMR connection
PUT    /api/emr/connections/:id    # Update connection
DELETE /api/emr/connections/:id    # Delete connection
POST   /api/emr/connections/:id/sync/patients    # Sync patients
POST   /api/emr/connections/:id/sync/encounters  # Sync encounters
POST   /api/emr/export/:sessionId  # Export session to EMR
GET    /api/emr/sync-logs/:id      # Get sync history
```

### RFA Automation
```
POST   /api/rfa/generate           # Generate RFA document
GET    /api/rfa/templates          # List RFA templates
POST   /api/rfa/submit             # Submit RFA to payer
GET    /api/rfa/status/:rfaId      # Track RFA status
POST   /api/rfa/appeal             # Generate appeal letter
GET    /api/rfa/patient/:patientId # Get patient RFAs
```

### HIPAA Compliance
```
GET    /api/compliance/status      # Get compliance status
GET    /api/compliance/audit-logs  # Get audit logs
POST   /api/compliance/cleanup     # Manual data cleanup
DELETE /api/compliance/patient/:id # Secure patient deletion
```

### User Preferences & Analytics
```
GET    /api/preferences            # Get doctor preferences
PUT    /api/preferences            # Update preferences
GET    /api/case-history           # Get case history
POST   /api/case-history           # Add case record
GET    /api/writing-style          # Get writing style analysis
POST   /api/writing-style/learn    # Learn from sample content
```

## Frontend Components Architecture

### Page Components
```
/pages/
├── dashboard.tsx              # Main dashboard with live transcription
├── patient-notes.tsx          # Patient management interface  
├── templates.tsx              # Template management
├── settings.tsx               # User settings and preferences
├── export.tsx                 # Data export functionality
├── compliance-dashboard.tsx   # HIPAA compliance monitoring
├── login.tsx                  # Authentication
├── signup.tsx                 # User registration
├── forgot-password.tsx        # Password reset
└── not-found.tsx             # 404 page
```

### Core Components
```
/components/
├── ui/                        # shadcn/ui components
│   ├── button.tsx
│   ├── input.tsx
│   ├── card.tsx
│   ├── dialog.tsx
│   ├── form.tsx
│   └── ...
├── patient-card.tsx           # Patient information display
├── transcription-panel.tsx    # Live transcription interface
├── voice-commands.tsx         # Voice command processor
├── clinical-insights.tsx      # AI insights display
├── template-editor.tsx        # Template creation/editing
├── audio-recorder.tsx         # Audio recording controls
├── speaker-diarization.tsx    # Speaker identification
└── compliance-monitor.tsx     # Security status display
```

### Hooks and Utilities
```
/hooks/
├── useAuth.tsx               # Authentication state management
├── useAudio.tsx              # Audio recording and processing
├── useTranscription.tsx      # Transcription state management
├── useVoiceCommands.tsx      # Voice command recognition
├── usePatients.tsx           # Patient data management
└── useCompliance.tsx         # HIPAA compliance monitoring

/lib/
├── queryClient.ts            # TanStack React Query setup
├── auth.ts                   # Authentication utilities
├── audio-processing.ts       # Audio enhancement and processing
├── medical-terminology.ts    # Medical term correction
├── fhir-client.ts           # FHIR standard implementation
└── encryption.ts            # Client-side encryption utilities
```

## Security Implementation

### HIPAA Compliance Features

**1. End-to-End Encryption**
- AES-256-GCM encryption for all PHI data
- Encrypted storage of patient names and dates of birth
- TLS 1.2+ for all network communications
- Encrypted database connections with SSL

**2. Comprehensive Audit Logging**
```typescript
interface AuditLog {
  id: number;
  userId: number;
  action: string;        // CREATE, READ, UPDATE, DELETE, LOGIN, LOGOUT
  resourceType: string;  // patient, transcription, template, etc.
  resourceId: string;
  details: object;       // Additional context
  ipAddress: string;
  userAgent: string;
  timestamp: Date;
}
```

**3. Session Management**
- 15-minute automatic timeout
- Secure JWT tokens with rotation
- Account lockout after 5 failed attempts
- IP address and user agent tracking

**4. Role-Based Access Control**
```typescript
enum Role {
  ADMIN = 'admin',
  DOCTOR = 'doctor', 
  NURSE = 'nurse',
  SCRIBE = 'scribe',
  VIEWER = 'viewer'
}

enum Permission {
  READ_ALL_PATIENTS = 'read_all_patients',
  READ_OWN_PATIENTS = 'read_own_patients',
  CREATE_PATIENTS = 'create_patients',
  UPDATE_PATIENTS = 'update_patients',
  DELETE_PATIENTS = 'delete_patients',
  // ... additional permissions
}
```

**5. Data Retention Policies**
- 7-year retention for medical records and audit logs
- Automated cleanup of expired sessions
- Secure deletion procedures with audit trail
- Regular data retention status reporting

## AI and Medical Intelligence

### Speech Recognition Pipeline
1. **Audio Capture** - MediaRecorder API with real-time processing
2. **Speech-to-Text** - Browser Speech Recognition API
3. **Medical Term Correction** - Custom dictionary-based enhancement
4. **Speaker Diarization** - Distinguish doctor vs patient speech
5. **Confidence Scoring** - Track accuracy of transcription

### Clinical Intelligence Features
```typescript
interface ClinicalInsight {
  type: 'risk_flag' | 'suggestion' | 'billing_optimization';
  urgency: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  evidence: string[];
  confidence: number;
  recommendations: string[];
}
```

### AI-Powered Note Generation
- Learn individual doctor's writing patterns
- Generate SOAP notes in authentic doctor's voice
- Maintain consistency across all documentation
- Adaptive style refinement based on feedback

## EMR Integration Architecture

### FHIR R4 Compliance
```typescript
interface FHIRResource {
  resourceType: string;
  id?: string;
  meta?: {
    versionId?: string;
    lastUpdated?: string;
  };
  // Resource-specific fields
}

// Supported FHIR Resources:
// - Patient
// - Encounter  
// - Observation
// - Procedure
// - DiagnosticReport
// - DocumentReference
```

### Supported EMR Systems
- Epic (MyChart integration)
- Cerner PowerChart
- Allscripts Professional
- athenahealth athenaClinicals
- Custom FHIR-compliant systems

### Data Synchronization
- Bidirectional patient data sync
- Real-time encounter updates
- Conflict resolution for duplicate records
- Incremental sync for performance optimization

## Deployment Architecture

### HIPAA-Compliant Infrastructure Options

**AWS Deployment**
- VPC with private subnets
- RDS PostgreSQL with encryption at rest
- ECS Fargate for container orchestration
- Application Load Balancer with WAF
- CloudWatch logging with 7-year retention
- KMS encryption for all data

**Google Cloud Deployment**
- VPC with private networks
- Cloud SQL with regional high availability
- GKE or Compute Engine deployment
- Cloud Load Balancing with Cloud Armor
- Cloud KMS for encryption
- Extended logging retention

**Azure Deployment**
- Virtual Network with private subnets
- Azure Database for PostgreSQL
- Virtual Machine Scale Sets
- Application Gateway with WAF
- Key Vault for secrets management
- Log Analytics with extended retention

### Container Configuration
```dockerfile
# Security-hardened container
FROM node:18-alpine
RUN addgroup -g 1001 -S nodejs && adduser -S orthomate -u 1001
USER orthomate
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=10s CMD node -e "require('http').get('http://localhost:5000/api/health')"
```

## Environment Variables

### Required Configuration
```env
# Database
DATABASE_URL=postgresql://user:pass@host:5432/orthomate?sslmode=require

# Security
ENCRYPTION_KEY=32_byte_encryption_key_for_phi_data
SESSION_SECRET=secure_session_secret_key
JWT_SECRET=jwt_signing_secret

# External Services
OPENAI_API_KEY=openai_api_key_for_clinical_intelligence

# HIPAA Compliance
AUDIT_LOG_RETENTION_DAYS=2557  # 7 years
SESSION_TIMEOUT_MINUTES=15
MAX_LOGIN_ATTEMPTS=5

# EMR Integration
FHIR_CLIENT_ID=fhir_client_credentials
FHIR_CLIENT_SECRET=fhir_client_secret

# Application
NODE_ENV=production
PORT=5000
```

## Performance Requirements

### System Performance
- Sub-100ms response time for transcription processing
- Support for 1000+ concurrent users
- 99.9% uptime availability
- Real-time audio processing with <500ms latency

### Scalability Targets
- Handle 10,000+ patients per practice
- Process 100+ hours of transcription daily
- Store 7 years of audit logs (millions of records)
- Support multi-tenant architecture

## Compliance Requirements

### HIPAA Technical Safeguards
- ✅ Access control (unique user identification, emergency access)
- ✅ Audit controls (hardware, software, procedural mechanisms)
- ✅ Integrity (PHI must not be improperly altered or destroyed)
- ✅ Person or entity authentication (verify user identity)
- ✅ Transmission security (guard against unauthorized access)

### Business Associate Requirements
- Signed Business Associate Agreements with all vendors
- HIPAA-eligible cloud infrastructure
- Regular security risk assessments
- Incident response procedures
- Employee training and certification

## Development Workflow

### Build Process
```bash
# Install dependencies
npm install

# Database setup
npm run db:push

# Development server
npm run dev

# Production build
npm run build

# Security scanning
npm audit
```

### Testing Requirements
- Unit tests for all security functions
- Integration tests for EMR connectivity
- End-to-end tests for transcription workflow
- Security penetration testing
- HIPAA compliance validation

This specification provides complete technical details for rebuilding OrthoMate AI Pro with full HIPAA compliance, EMR integration, and advanced clinical intelligence capabilities.