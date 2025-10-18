// Temporarily disabled database operations until Firebase migration is complete
import { auditLogger } from './audit-logger';
import { db } from '../firebase-config';

export class DataRetentionManager {
  // HIPAA-compliant retention periods
  private readonly retentionPeriods = {
    transcriptions: 7 * 365 * 24 * 60 * 60 * 1000, // 7 years
    sessions: 30 * 24 * 60 * 60 * 1000, // 30 days
    auditLogs: 7 * 365 * 24 * 60 * 60 * 1000, // 7 years (HIPAA requirement)
    inactiveSessions: 24 * 60 * 60 * 1000, // 24 hours
  };

  constructor() {
    // Start automatic cleanup processes
    this.startRetentionTasks();
  }

  /**
   * Start automated data retention tasks
   */
  private startRetentionTasks(): void {
    // Run daily at 2 AM
    setInterval(() => {
      this.performRetentionCleanup();
    }, 24 * 60 * 60 * 1000);

    // Initial cleanup on startup
    setTimeout(() => {
      this.performRetentionCleanup();
    }, 60000); // 1 minute after startup
  }

  /**
   * Perform comprehensive data retention cleanup
   */
  async performRetentionCleanup(): Promise<void> {
    try {
      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'system',
        details: { task: 'data_retention_cleanup_started' },
      });

      // Clean expired sessions
      await this.cleanupExpiredSessions();
      
      // Clean old transcriptions (after retention period)
      await this.cleanupOldTranscriptions();
      
      // Clean old audit logs (keep for 7 years as required by HIPAA)
      await this.cleanupOldAuditLogs();

      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'system',
        details: { task: 'data_retention_cleanup_completed' },
      });

    } catch (error) {
      console.error('Data retention cleanup error:', error);
      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'system',
        details: { task: 'data_retention_cleanup_failed', error: error.message },
      });
    }
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<void> {
    if (!db) {
      console.log('[RETENTION] Database not configured, skipping session cleanup');
      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'session',
        details: { 
          expired_sessions_deleted: 0,
          retention_policy: 'expired_sessions',
          note: 'Database not configured',
        },
      });
      return;
    }
    
    const now = new Date();
    
    try {
      // Find expired sessions using Firebase query
      const expiredSessionsSnapshot = await db.collection('sessions')
        .where('expiresAt', '<=', now)
        .get();
      
      if (expiredSessionsSnapshot.empty) {
        console.log('[RETENTION] No expired sessions to delete');
        await auditLogger.logAction({
          action: 'DELETE',
          resourceType: 'session',
          details: { 
            expired_sessions_deleted: 0,
            retention_policy: 'expired_sessions',
            cutoff_time: now.toISOString(),
          },
        });
        return;
      }
      
      // Delete expired sessions in batches for efficiency
      let sessionsDeleted = 0;
      const batch = db.batch();
      
      expiredSessionsSnapshot.docs.forEach(doc => {
        batch.delete(doc.ref);
        sessionsDeleted++;
      });
      
      // Commit the batch delete
      await batch.commit();
      
      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'session',
        details: {
          expired_sessions_deleted: sessionsDeleted,
          retention_policy: 'expired_sessions',
          cutoff_time: now.toISOString(),
          phi_disposed: false, // Sessions don't contain PHI
        },
      });
      
      console.log(`[RETENTION] Deleted ${sessionsDeleted} expired sessions`);
      
    } catch (error) {
      console.error('[RETENTION] Error during session cleanup:', error);
      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'session',
        details: {
          session_cleanup_error: error.message,
          cutoff_time: now.toISOString(),
        },
      });
    }
  }

  /**
   * Clean up old transcriptions (after 7 years)
   */
  async cleanupOldTranscriptions(): Promise<void> {
    // Check if database is available
    if (!db) {
      console.log('[RETENTION] Database not configured, skipping transcription cleanup');
      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'transcription',
        details: {
          old_transcriptions_deleted: 0,
          retention_policy: 'transcriptions_cleanup',
          note: 'Database not configured'
        }
      });
      return;
    }
    
    const cutoffDate = new Date(Date.now() - this.retentionPeriods.transcriptions);
    
    try {
      // Use Firebase query instead of Drizzle ORM
      const sessionsSnapshot = await db.collection('sessions')
        .where('createdAt', '<=', cutoffDate)
        .get();
      
      const oldSessions = sessionsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      if (oldSessions.length === 0) {
        console.log('[RETENTION] No old sessions to delete');
        return;
      }

      // Delete transcriptions first (due to foreign key constraints) 
      let transcriptionsDeleted = 0;
      for (const session of oldSessions) {
        const transcriptionsSnapshot = await db.collection('transcriptions')
          .where('sessionId', '==', session.id)
          .get();
          
        for (const transcriptionDoc of transcriptionsSnapshot.docs) {
          await transcriptionDoc.ref.delete();
          transcriptionsDeleted++;
        }
      }

      // Then delete sessions
      let sessionsDeleted = 0;
      for (const session of oldSessions) {
        await db.collection('sessions').doc(session.id).delete();
        sessionsDeleted++;
      }

      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'transcription',
        details: {
          old_transcriptions_deleted: transcriptionsDeleted,
          old_sessions_deleted: sessionsDeleted,
          retention_policy: '7_years',
          cutoff_date: cutoffDate.toISOString(),
          phi_disposed: true,
        },
      });
      
      console.log(`[RETENTION] Deleted ${transcriptionsDeleted} old transcriptions and ${sessionsDeleted} old sessions`);
      
    } catch (error) {
      console.error('[RETENTION] Error during transcription cleanup:', error);
      await auditLogger.logAction({
        action: 'DELETE',
        resourceType: 'transcription',
        details: {
          retention_cleanup_error: error.message,
          cutoff_date: cutoffDate.toISOString(),
        },
      });
    }
  }

  /**
   * Clean up old audit logs (after 7 years - HIPAA requirement)
   */
  async cleanupOldAuditLogs(): Promise<void> {
    // Check if database is available
    if (!db) {
      console.log('[RETENTION] Database not configured, skipping audit log cleanup');
      return;
    }
    
    const cutoffDate = new Date(Date.now() - this.retentionPeriods.auditLogs);
    
    try {
      // Use Firebase query instead of Drizzle ORM
      const auditLogsSnapshot = await db.collection('auditLogs')
        .where('timestamp', '<=', cutoffDate)
        .get();
      
      if (auditLogsSnapshot.empty) {
        console.log('[RETENTION] No old audit logs to delete');
        return;
      }
      
      // Delete old audit logs
      let logsDeleted = 0;
      for (const logDoc of auditLogsSnapshot.docs) {
        await logDoc.ref.delete();
        logsDeleted++;
      }
      
      // Log this in a new audit entry (before cleanup)
      if (logsDeleted > 0) {
        console.log(`[COMPLIANCE] Disposed of ${logsDeleted} audit logs older than 7 years`);
      }
      
    } catch (error) {
      console.error('[RETENTION] Error during audit log cleanup:', error);
    }
  }

  /**
   * Secure deletion of specific patient data
   */
  async secureDeletePatientData(patientId: number | string, userId: number | string): Promise<void> {
    try {
      // Check if database is available
      if (!db) {
        console.log('[RETENTION] Database not configured, cannot securely delete patient data');
        throw new Error('Database not available for secure data deletion');
      }
      
      // Get all sessions for this patient using Firebase query
      const sessionsSnapshot = await db.collection('sessions')
        .where('patientId', '==', patientId.toString())
        .get();
      
      const patientSessions = sessionsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      // Delete transcriptions using Firebase queries
      let transcriptionsDeleted = 0;
      for (const session of patientSessions) {
        const transcriptionsSnapshot = await db.collection('transcriptions')
          .where('sessionId', '==', session.id)
          .get();
          
        for (const transcriptionDoc of transcriptionsSnapshot.docs) {
          await transcriptionDoc.ref.delete();
          transcriptionsDeleted++;
        }
      }

      // Delete sessions
      let sessionsDeleted = 0;
      for (const session of patientSessions) {
        await db.collection('sessions').doc(session.id).delete();
        sessionsDeleted++;
      }
      
      // Delete SOAP notes for this patient
      const soapNotesSnapshot = await db.collection('soapNotes')
        .where('patientId', '==', patientId.toString())
        .get();
      
      let soapNotesDeleted = 0;
      let soapNoteVersionsDeleted = 0;
      let billingAnalysesDeleted = 0;
      
      // For each SOAP note, delete associated versions and billing analyses
      for (const noteDoc of soapNotesSnapshot.docs) {
        const noteId = noteDoc.id;
        
        // Delete SOAP note versions
        const versionsSnapshot = await db.collection('soapNoteVersions')
          .where('noteId', '==', noteId)
          .get();
        
        for (const versionDoc of versionsSnapshot.docs) {
          await versionDoc.ref.delete();
          soapNoteVersionsDeleted++;
        }
        
        // Delete billing analyses for this note
        const billingSnapshot = await db.collection('billingAnalysis')
          .where('noteId', '==', noteId)
          .get();
        
        for (const billingDoc of billingSnapshot.docs) {
          await billingDoc.ref.delete();
          billingAnalysesDeleted++;
        }
        
        // Delete the SOAP note itself
        await noteDoc.ref.delete();
        soapNotesDeleted++;
      }
      
      // Delete any remaining billing analyses by patient ID
      const remainingBillingSnapshot = await db.collection('billingAnalysis')
        .where('patientId', '==', patientId.toString())
        .get();
      
      for (const billingDoc of remainingBillingSnapshot.docs) {
        await billingDoc.ref.delete();
        billingAnalysesDeleted++;
      }

      // Comprehensive audit of the secure deletion
      await auditLogger.logPhiAccess({
        userId: userId.toString(),
        patientId: patientId.toString(),
        action: 'DELETE',
        details: {
          secure_deletion: true,
          complete_phi_purge: true,
          sessions_deleted: sessionsDeleted,
          transcriptions_deleted: transcriptionsDeleted,
          soap_notes_deleted: soapNotesDeleted,
          soap_note_versions_deleted: soapNoteVersionsDeleted,
          billing_analyses_deleted: billingAnalysesDeleted,
          compliance_reason: 'patient_data_disposal',
          hipaa_compliant: true,
        },
      });
      
      console.log(`[SECURE DELETE] Complete PHI purge for patient ${patientId}: ${sessionsDeleted} sessions, ${transcriptionsDeleted} transcriptions, ${soapNotesDeleted} SOAP notes, ${soapNoteVersionsDeleted} versions, ${billingAnalysesDeleted} billing analyses`);

    } catch (error) {
      console.error('Secure deletion error:', error);
      throw new Error('Failed to securely delete patient data');
    }
  }

  /**
   * Get retention policy status for compliance reporting
   */
  async getRetentionStatus(): Promise<any> {
    const now = new Date();
    
    const stats = {
      activeSessions: await this.getActiveSessionCount(),
      oldTranscriptions: await this.getOldTranscriptionCount(),
      auditLogCount: await this.getAuditLogCount(),
      lastCleanup: await this.getLastCleanupTime(),
      retentionPolicies: {
        transcriptions: '7 years',
        auditLogs: '7 years',
        sessions: '30 days',
      },
    };

    return stats;
  }

  private async getActiveSessionCount(): Promise<number> {
    const result = await db.select().from(sessions);
    return result.length;
  }

  private async getOldTranscriptionCount(): Promise<number> {
    const cutoffDate = new Date(Date.now() - this.retentionPeriods.transcriptions);
    const result = await db
      .select()
      .from(transcriptionSessions)
      .where(lt(transcriptionSessions.createdAt, cutoffDate));
    return result.length;
  }

  private async getAuditLogCount(): Promise<number> {
    const result = await db.select().from(auditLogs);
    return result.length;
  }

  private async getLastCleanupTime(): Promise<string> {
    // This would be stored in a system settings table in a real implementation
    return new Date().toISOString();
  }
}

export const dataRetentionManager = new DataRetentionManager();