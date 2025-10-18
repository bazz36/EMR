# Firebase Setup Guide for OrthoMate AI Pro

## Overview
OrthoMate AI Pro now uses Firebase Firestore as its primary database, providing a modern, scalable, serverless database solution perfect for medical applications.

## Firebase Project Setup

### 1. Create Firebase Project
1. Go to https://console.firebase.google.com
2. Click "Create a project"
3. Enter project name: `orthomate-ai-pro` (or your preferred name)
4. Choose whether to enable Google Analytics (optional)
5. Click "Create project"

### 2. Enable Firestore Database
1. In your Firebase console, click "Firestore Database"
2. Click "Create database"
3. Choose "Start in production mode" for security
4. Select a database location (choose closest to your users)
5. Click "Done"

### 3. Set Up Authentication (Optional)
1. Click "Authentication" in the left sidebar
2. Click "Get started"
3. Go to "Settings" tab and note your project configuration
4. This is optional as OrthoMate uses custom authentication

### 4. Generate Service Account Key
1. Click the gear icon → "Project settings"
2. Go to "Service accounts" tab
3. Click "Generate new private key"
4. Download the JSON file and keep it secure
5. Extract the following values for environment variables:

```json
{
  "type": "service_account",
  "project_id": "your-project-id",
  "private_key_id": "your-private-key-id", 
  "private_key": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",
  "client_email": "firebase-adminsdk-xxxxx@your-project-id.iam.gserviceaccount.com",
  "client_id": "your-client-id",
  "auth_uri": "https://accounts.google.com/o/oauth2/auth",
  "token_uri": "https://oauth2.googleapis.com/token"
}
```

## Environment Variables

### For Local Development
Create a `.env` file in your project root:

```bash
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY_ID=your-private-key-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_FULL_PRIVATE_KEY_HERE\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-project-id.iam.gserviceaccount.com
FIREBASE_CLIENT_ID=your-client-id

# Required for all deployments
ENCRYPTION_KEY=your_32_character_encryption_key
SESSION_SECRET=your_session_secret_key
NODE_ENV=development

# Optional for AI features
OPENAI_API_KEY=your_openai_api_key
```

### For Vercel Production
In your Vercel dashboard (Project Settings → Environment Variables):

- `FIREBASE_PROJECT_ID` = Extract from JSON file
- `FIREBASE_PRIVATE_KEY_ID` = Extract from JSON file  
- `FIREBASE_PRIVATE_KEY` = Extract from JSON file (keep the \n characters)
- `FIREBASE_CLIENT_EMAIL` = Extract from JSON file
- `FIREBASE_CLIENT_ID` = Extract from JSON file
- `ENCRYPTION_KEY` = Generate 32-character random string
- `SESSION_SECRET` = Generate random session secret
- `NODE_ENV=production`

## Database Collections Structure

Firebase will automatically create these collections when data is first inserted:

### Core Collections
- `users` - User accounts and authentication
- `userProfiles` - User profiles and specialties  
- `patients` - Patient records (PHI encrypted)
- `templates` - Procedure templates (system and custom)
- `sessions` - Transcription sessions
- `transcriptions` - Transcription content
- `customTemplates` - User-created templates
- `doctorPreferences` - User preferences and settings

### Compliance Collections  
- `auditLogs` - HIPAA audit logging
- `caseHistory` - Patient case history
- `writingStyleHistory` - AI writing style learning

## Security Features

### PHI Encryption
- Patient names and DOB are encrypted before storage
- Encryption keys managed separately from database
- Complies with HIPAA encryption requirements

### Access Control
- Firebase Admin SDK used for server-side operations
- Client apps never have direct database access
- All operations go through authenticated API endpoints

### Audit Logging
- All PHI access logged to Firebase
- Audit logs retained for 7 years (HIPAA requirement)
- Real-time monitoring capabilities

## Advantages of Firebase for Medical Apps

### Scalability
- Automatic scaling without server management
- Real-time updates and synchronization
- Global CDN for fast access worldwide

### Security
- Built-in security rules and authentication
- Automatic backups and disaster recovery
- SOC 2 Type II compliant infrastructure

### Cost-Effectiveness
- Pay-as-you-go pricing model
- Generous free tier for development
- No server maintenance costs

### Developer Experience
- Real-time database updates
- Offline support capabilities
- Excellent monitoring and analytics

## Migration from PostgreSQL

The application includes automatic fallback mechanisms:
- Uses Firebase when properly configured
- Falls back to in-memory storage for development
- Maintains API compatibility across database types
- No changes needed to frontend code

## Monitoring and Maintenance

### Firebase Console
- Monitor database usage and performance
- View real-time data and user activity  
- Set up alerts for quota limits
- Export data for backup/compliance

### Cost Monitoring
- Track database reads/writes/storage
- Set up billing alerts
- Optimize queries for cost efficiency
- Use Firebase Analytics for insights

## Backup and Recovery

### Automatic Backups
- Firebase automatically backs up data
- Point-in-time recovery available
- Cross-region replication options
- Export capabilities for compliance

### Manual Exports
- Use Firebase CLI for data exports
- Schedule regular backups for compliance
- Store exports in secure cloud storage
- Test restore procedures regularly

This Firebase setup provides a robust, scalable, and HIPAA-compliant database solution for OrthoMate AI Pro while maintaining all existing functionality and security features.