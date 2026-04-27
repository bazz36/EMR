import bcrypt from 'bcrypt';
import crypto from 'crypto';
// Firebase-based auth no longer needs direct db import
import { storage } from './storage';
import type { User, InsertUser, AuthSession, UserProfile } from '@shared/schema';
import { encryptionService } from './security/encryption';
import { auditLogger } from './security/audit-logger';
import { sessionManager } from './security/session-manager';

export class AuthService {
  private readonly saltRounds = 12;
  private readonly maxLoginAttempts = 5;
  private readonly lockoutDuration = 30 * 60 * 1000; // 30 minutes
  private loginAttempts = new Map<string, { count: number; lastAttempt: Date; lockedUntil?: Date }>();

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.saltRounds);
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  generateResetToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  async createUser(userData: Omit<InsertUser, "passwordHash"> & { password?: string; passwordHash?: string }): Promise<User> {
    const passwordHash = await this.hashPassword(userData.password || "");

    const user = await storage.createUser({
      ...userData,
      email: userData.email.toLowerCase(),
      passwordHash,
    });

    // Create default profile
    await storage.createUserProfile({
      userId: user.id,
      profileName: 'Default Profile',
      specialty: 'General Medicine',
      isDefault: true,
    });

    return user;
  }

  async authenticateUser(email: string, password: string, ipAddress?: string, userAgent?: string): Promise<User | null> {
    const normalizedEmail = email.toLowerCase();
    
    // Check if account is locked
    if (this.isAccountLocked(normalizedEmail)) {
      await auditLogger.logAuth({
        action: 'LOGIN_FAILED',
        email: normalizedEmail,
        ipAddress,
        userAgent,
        details: { reason: 'Account locked due to multiple failed attempts' },
      });
      return null;
    }

    const user = await storage.getUserByEmail(normalizedEmail);

    if (!user) {
      this.recordFailedAttempt(normalizedEmail);
      await auditLogger.logAuth({
        action: 'LOGIN_FAILED',
        email: normalizedEmail,
        ipAddress,
        userAgent,
        details: { reason: 'User not found' },
      });
      return null;
    }

    // Check if passwordHash exists
    if (!user.passwordHash) {
      console.error('User has no passwordHash stored:', user.email);
      await auditLogger.logAuth({
        userId: user.id.toString(),
        action: 'LOGIN_FAILED',
        email: normalizedEmail,
        ipAddress,
        userAgent,
        details: { reason: 'Missing password hash in database' },
      });
      return null;
    }

    const isValid = await this.verifyPassword(password, user.passwordHash);
    
    if (!isValid) {
      this.recordFailedAttempt(normalizedEmail);
      await auditLogger.logAuth({
        userId: user.id.toString(),
        action: 'LOGIN_FAILED',
        email: normalizedEmail,
        ipAddress,
        userAgent,
        details: { reason: 'Invalid password' },
      });
      return null;
    }

    // Check if user has completed contract acceptance
    if (user.subscriptionStatus === 'pending_contracts') {
      await auditLogger.logAuth({
        userId: user.id.toString(),
        action: 'LOGIN_BLOCKED',
        email: normalizedEmail,
        ipAddress,
        userAgent,
        details: { reason: 'Contract acceptance required - account activation pending' },
      });
      return null;
    }

    // Reset failed attempts on successful login
    this.loginAttempts.delete(normalizedEmail);
    
    await auditLogger.logAuth({
      userId: user.id.toString(),
      action: 'LOGIN',
      email: normalizedEmail,
      ipAddress,
      userAgent,
      details: { login_method: 'email_password' },
    });

    return user;
  }

  async createSession(userId: string, ipAddress?: string, userAgent?: string): Promise<AuthSession> {
    return sessionManager.createSession(userId, ipAddress, userAgent);
  }

  async validateSession(token: string, ipAddress?: string): Promise<{ user: User; session: AuthSession } | null> {
    return sessionManager.validateSession(token, ipAddress);
  }

  async revokeSession(token: string, userId?: number, ipAddress?: string): Promise<void> {
    return sessionManager.revokeSession(token, userId, ipAddress);
  }

  async revokeAllUserSessions(userId: string): Promise<void> {
    return sessionManager.revokeUserSessions(userId);
  }

  async initiatePasswordReset(email: string): Promise<{ user: User; resetToken: string } | null> {
    const user = await storage.getUserByEmail(email.toLowerCase());

    if (!user) return null;

    const resetToken = this.generateResetToken();
    const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await storage.updateUser(user.id, {
      resetToken,
      resetTokenExpiry,
    });

    await auditLogger.logAuth({
      userId: user.id,
      action: 'RESET_PASSWORD_REQUESTED',
      email: user.email,
      details: { resetToken },
    });

    return { user, resetToken };
  }

  /**
   * Check if account is locked due to failed login attempts
   */
  private isAccountLocked(email: string): boolean {
    const attempts = this.loginAttempts.get(email);
    if (!attempts) return false;

    const now = new Date();
    if (attempts.lockedUntil && now < attempts.lockedUntil) {
      return true;
    }

    // Clean up expired lockout
    if (attempts.lockedUntil && now >= attempts.lockedUntil) {
      this.loginAttempts.delete(email);
      return false;
    }

    return false;
  }

  /**
   * Record failed login attempt
   */
  private recordFailedAttempt(email: string): void {
    const now = new Date();
    const attempts = this.loginAttempts.get(email) || { count: 0, lastAttempt: now };

    attempts.count++;
    attempts.lastAttempt = now;

    if (attempts.count >= this.maxLoginAttempts) {
      attempts.lockedUntil = new Date(now.getTime() + this.lockoutDuration);
    }

    this.loginAttempts.set(email, attempts);
  }

  /**
   * Clear failed login attempts for an email
   */
  public clearFailedAttempts(email: string): void {
    const normalizedEmail = email.toLowerCase();
    this.loginAttempts.delete(normalizedEmail);
    console.log('Cleared failed login attempts for:', normalizedEmail);
  }

  /**
   * Check user permissions for RBAC
   */
  async checkPermission(userId: string, resource: string, action: string): Promise<boolean> {
    // Basic implementation - would be expanded with proper role management
    const user = await storage.getUser(userId);
    if (!user) return false;

    // For now, all authenticated users have basic permissions
    // This would be expanded with proper role-based access control
    return true; // Simplified for Firebase implementation
  }

  async resetPassword(token: string, newPassword: string): Promise<User | null> {
    const user = await storage.getUserByResetToken(token);

    if (!user || !user.resetTokenExpiry) {
      return null;
    }

    if (new Date() > new Date(user.resetTokenExpiry)) {
      return null;
    }

    const passwordHash = await this.hashPassword(newPassword);

    const updatedUser = await storage.updateUser(user.id, {
      passwordHash,
      resetToken: null,
      resetTokenExpiry: null,
    });

    if (updatedUser) {
      await auditLogger.logAuth({
        userId: updatedUser.id,
        action: 'RESET_PASSWORD_SUCCESS',
        email: updatedUser.email,
      });
    }

    return updatedUser || null;
  }

  async getUserProfiles(userId: number | string): Promise<UserProfile[]> {
    return storage.getUserProfiles(userId);
  }

  async createUserProfile(profileData: {
    userId: number | string;
    profileName: string;
    specialty: string;
    licenseNumber?: string;
    npiNumber?: string;
    hospitalAffiliation?: string;
    isDefault?: boolean;
  }): Promise<UserProfile> {
    return storage.createUserProfile({
      userId: profileData.userId.toString(),
      profileName: profileData.profileName,
      specialty: profileData.specialty,
      licenseNumber: profileData.licenseNumber,
      npiNumber: profileData.npiNumber,
      hospitalAffiliation: profileData.hospitalAffiliation,
      isDefault: profileData.isDefault || false,
    });
  }

  async updateUserProfile(profileId: number | string, userId: number | string, updates: Partial<UserProfile>): Promise<UserProfile | null> {
    const result = await storage.updateUserProfile(profileId, updates);
    return result || null;
  }

  async deleteUserProfile(profileId: number | string, userId: number | string): Promise<boolean> {
    return storage.deleteUserProfile(profileId);
  }
}

export const authService = new AuthService();