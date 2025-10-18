// Temporarily disabled database sessions until Firebase migration is complete
import { storage } from '../storage';
import { auditLogger } from './audit-logger';
import { db } from '../firebase-config';
import crypto from 'crypto';

export class SessionManager {
  // Extended session timeout for payment flow
  private readonly sessionTimeout = 60 * 60 * 1000; // 1 hour
  private readonly maxSessionDuration = 8 * 60 * 60 * 1000; // 8 hours maximum
  private readonly cleanupInterval = 5 * 60 * 1000; // Cleanup every 5 minutes
  private sessions = new Map<string, any>(); // In-memory session storage (aligned with cleanup logic)

  constructor() {
    // Start automatic session cleanup
    this.startSessionCleanup();
  }

  /**
   * Validate session with HIPAA-compliant timeout
   */
  async validateSession(token: string, ipAddress?: string): Promise<any> {
    const now = new Date();

    try {
      const sessionData = this.sessions.get(token);

      if (!sessionData) {
        await auditLogger.logAuth({
          action: 'LOGIN_FAILED',
          details: { reason: 'Invalid or expired session', token: token.substring(0, 8) + '...' },
          ipAddress,
        });
        return null;
      }

      // Check if session has expired
      const expiresAt = new Date(sessionData.expiresAt);
      if (now > expiresAt) {
        this.sessions.delete(token);
        await auditLogger.logAuth({
          action: 'LOGIN_FAILED',
          details: { reason: 'Session expired', token: token.substring(0, 8) + '...' },
          ipAddress,
        });
        return null;
      }

      // Get user data
      const user = await storage.getUser(sessionData.userId);
      if (!user) {
        this.sessions.delete(token);
        return null;
      }

      // Update last activity time
      await this.updateSessionActivity(token);

      return { user, session: sessionData };
    } catch (error) {
      console.error('Session validation error:', error);
      return null;
    }
  }

  /**
   * Update session activity timestamp
   */
  async updateSessionActivity(token: string): Promise<void> {
    const session = this.sessions.get(token);
    if (session) {
      const newExpiry = new Date(Date.now() + this.sessionTimeout);
      session.expiresAt = newExpiry.toISOString();
      this.sessions.set(token, session);
    }
  }

  /**
   * Create session with HIPAA-compliant expiration
   */
  async createSession(userId: number | string, ipAddress?: string, userAgent?: string): Promise<any> {
    const token = this.generateSecureToken();
    const expiresAt = new Date(Date.now() + this.sessionTimeout);
    
    // Don't revoke existing sessions - allow multiple sessions for better UX
    // await this.revokeUserSessions(userId);

    // Create simple session object for now
    const session = {
      id: Date.now().toString(),
      userId,
      token,
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString(),
    };

    // Store session in memory for now (would be replaced with Firebase implementation)
    this.sessions.set(token, session);

    await auditLogger.logAuth({
      userId,
      action: 'LOGIN',
      ipAddress,
      userAgent,
      details: { session_id: session.id },
    });

    return session;
  }

  /**
   * Revoke session with audit logging
   */
  async revokeSession(token: string, userId?: number, ipAddress?: string): Promise<void> {
    // Remove from memory storage
    this.sessions.delete(token);

    await auditLogger.logAuth({
      userId,
      action: 'LOGOUT',
      ipAddress,
      details: { token: token.substring(0, 8) + '...' },
    });
  }

  /**
   * Revoke all sessions for a user
   */
  async revokeUserSessions(userId: number | string): Promise<void> {
    let sessionsRevoked = 0;
    
    // Revoke all sessions for this user from in-memory Map
    for (const [token, session] of this.sessions.entries()) {
      if (session.userId === userId || session.userId.toString() === userId.toString()) {
        this.sessions.delete(token);
        sessionsRevoked++;
      }
    }

    await auditLogger.logAuth({
      userId,
      action: 'LOGOUT',
      details: { reason: 'All sessions revoked', sessions_revoked: sessionsRevoked },
    });
    
    console.log(`[SESSION] Revoked ${sessionsRevoked} sessions for user ${userId}`);
  }

  /**
   * Automatic cleanup of expired sessions
   */
  private startSessionCleanup(): void {
    setInterval(async () => {
      try {
        const now = new Date();
        let sessionsDeleted = 0;
        
        // Clean up expired sessions from in-memory Map
        for (const [token, session] of this.sessions.entries()) {
          const expiresAt = new Date(session.expiresAt);
          if (now > expiresAt) {
            this.sessions.delete(token);
            sessionsDeleted++;
          }
        }
        
        if (sessionsDeleted > 0) {
          await auditLogger.logAction({
            action: 'DELETE',
            resourceType: 'session',
            details: { expired_sessions_cleaned: sessionsDeleted },
          });
          console.log(`[SESSION] Cleaned up ${sessionsDeleted} expired sessions`);
        }
      } catch (error) {
        console.error('Session cleanup error:', error);
      }
    }, this.cleanupInterval);
  }

  /**
   * Generate cryptographically secure token
   */
  private generateSecureToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Get active sessions for compliance monitoring
   */
  async getActiveSessions(): Promise<any[]> {
    try {
      const now = new Date();
      const activeSessions: any[] = [];
      
      // Get active sessions from in-memory Map
      for (const [token, session] of this.sessions.entries()) {
        const expiresAt = new Date(session.expiresAt);
        if (now <= expiresAt) {
          activeSessions.push({ ...session, token: token.substring(0, 8) + '...' }); // Partial token for security
        }
      }
      
      return activeSessions;
    } catch (error) {
      console.error('Error getting active sessions:', error);
      return [];
    }
  }
}

export const sessionManager = new SessionManager();