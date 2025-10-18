// In-memory storage implementation for development/fallback
import { 
  type Patient, 
  type InsertPatient,
  type ProcedureTemplate,
  type InsertProcedureTemplate,
  type TranscriptionSession,
  type InsertTranscriptionSession,
  type Transcription,
  type InsertTranscription,
  type DoctorPreferences,
  type InsertDoctorPreferences,
  type CustomTemplate,
  type InsertCustomTemplate,
  type CaseHistory,
  type InsertCaseHistory,
  type WritingStyleHistory,
  type InsertWritingStyleHistory,
  type WritingStyleProfile,
  type InsertWritingStyleProfile,
  type User,
  type InsertUser,
  type UserProfile,
  type InsertUserProfile
} from "@shared/schema";
import { IStorage } from "./firebase-storage";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export class MemoryStorage implements IStorage {
  private users: Map<number, User> = new Map();
  private patients: Map<number, Patient> = new Map();
  private templates: Map<number, ProcedureTemplate> = new Map();
  private sessions: Map<number, TranscriptionSession> = new Map();
  private transcriptions: Map<number, Transcription> = new Map();
  private userProfiles: Map<number, UserProfile> = new Map();
  private customTemplates: Map<number, CustomTemplate> = new Map();
  private caseHistory: Map<number, CaseHistory> = new Map();
  private writingStyleHistory: Map<number, WritingStyleHistory> = new Map();
  private writingStyleProfiles: Map<string, WritingStyleProfile> = new Map();
  private doctorPreferences: Map<string, DoctorPreferences> = new Map();
  
  public sessionStore: session.SessionStore;
  private nextId = 1;

  constructor() {
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
    
    // Initialize with some system templates
    this.initializeSystemTemplates();
  }

  private generateId(): number {
    return this.nextId++;
  }

  private initializeSystemTemplates() {
    const systemTemplates = [
      {
        id: 1,
        name: "Knee Arthroscopy",
        category: "Orthopedic Surgery",
        content: "Procedure: Knee Arthroscopy\n\nIndication: [INDICATION]\n\nProcedure Details:\n- Patient positioned supine\n- Standard arthroscopic portals established\n- Systematic examination of joint\n\nFindings:\n[FINDINGS]\n\nProcedure:\n[PROCEDURE_DETAILS]\n\nComplications: None\n\nDisposition: [DISPOSITION]",
        userId: null,
        profileId: null,
        isSystem: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 2,
        name: "Hip Replacement",
        category: "Orthopedic Surgery", 
        content: "Procedure: Total Hip Arthroplasty\n\nIndication: [INDICATION]\n\nApproach: [APPROACH]\n\nImplants Used:\n- Acetabular component: [ACETABULAR]\n- Femoral component: [FEMORAL]\n\nComplications: None\n\nEstimated Blood Loss: [EBL]\n\nDisposition: [DISPOSITION]",
        userId: null,
        profileId: null,
        isSystem: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];

    systemTemplates.forEach(template => {
      this.templates.set(template.id, template as ProcedureTemplate);
    });
  }

  // Users and Authentication
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return user;
      }
    }
    return undefined;
  }

  async getUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined> {
    for (const user of this.users.values()) {
      if (user.stripeCustomerId === stripeCustomerId) {
        return user;
      }
    }
    return undefined;
  }

  async createUser(user: InsertUser): Promise<User> {
    const id = this.generateId();
    const newUser: User = {
      id,
      ...user,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.users.set(id, newUser);
    return newUser;
  }

  async updateUser(id: number, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = {
      ...user,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  // User Profiles
  async getUserProfile(id: number): Promise<UserProfile | undefined> {
    return this.userProfiles.get(id);
  }

  async getUserProfiles(userId: number): Promise<UserProfile[]> {
    return Array.from(this.userProfiles.values()).filter(profile => profile.userId === userId);
  }

  async createUserProfile(profile: InsertUserProfile): Promise<UserProfile> {
    const id = this.generateId();
    const newProfile: UserProfile = {
      id,
      ...profile,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.userProfiles.set(id, newProfile);
    return newProfile;
  }

  async updateUserProfile(id: number, updates: Partial<UserProfile>): Promise<UserProfile | undefined> {
    const profile = this.userProfiles.get(id);
    if (!profile) return undefined;
    
    const updatedProfile = {
      ...profile,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.userProfiles.set(id, updatedProfile);
    return updatedProfile;
  }

  async getDefaultProfile(userId: number): Promise<UserProfile | undefined> {
    return Array.from(this.userProfiles.values()).find(
      profile => profile.userId === userId && profile.isDefault
    );
  }

  // Writing Style Profiles (AI Learning)
  async getWritingStyleProfile(userId: string, profileId?: string): Promise<WritingStyleProfile | undefined> {
    return Array.from(this.writingStyleProfiles.values()).find(
      profile => profile.userId === userId && 
                 profile.isActive && 
                 (!profileId || profile.profileId === profileId)
    );
  }

  async createWritingStyleProfile(profile: InsertWritingStyleProfile): Promise<WritingStyleProfile> {
    const id = this.generateId().toString();
    const newProfile: WritingStyleProfile = {
      id,
      ...profile,
      createdAt: new Date(),
      updatedAt: new Date()
    } as WritingStyleProfile;
    this.writingStyleProfiles.set(id, newProfile);
    return newProfile;
  }

  async updateWritingStyleProfile(id: string, updates: Partial<WritingStyleProfile>): Promise<WritingStyleProfile | undefined> {
    const profile = this.writingStyleProfiles.get(id);
    if (!profile) return undefined;
    
    const updatedProfile = {
      ...profile,
      ...updates,
      updatedAt: new Date()
    } as WritingStyleProfile;
    this.writingStyleProfiles.set(id, updatedProfile);
    return updatedProfile;
  }

  async deactivateWritingStyleProfile(userId: string, profileId?: string): Promise<boolean> {
    let deactivated = false;
    
    for (const [id, profile] of this.writingStyleProfiles.entries()) {
      if (profile.userId === userId && (!profileId || profile.profileId === profileId)) {
        const updatedProfile = {
          ...profile,
          isActive: false,
          updatedAt: new Date()
        } as WritingStyleProfile;
        this.writingStyleProfiles.set(id, updatedProfile);
        deactivated = true;
      }
    }
    
    return deactivated;
  }

  // Patients
  async getPatient(id: number): Promise<Patient | undefined> {
    return this.patients.get(id);
  }

  async getPatientByMrn(mrn: string): Promise<Patient | undefined> {
    return Array.from(this.patients.values()).find(patient => patient.mrn === mrn);
  }

  async createPatient(patient: InsertPatient): Promise<Patient> {
    const id = this.generateId();
    const newPatient: Patient = {
      id,
      ...patient,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.patients.set(id, newPatient);
    return newPatient;
  }

  async getAllPatients(userId?: number): Promise<Patient[]> {
    const allPatients = Array.from(this.patients.values());
    if (userId) {
      return allPatients.filter(patient => patient.userId === userId);
    }
    return allPatients;
  }

  async getPatientsByProfile(profileId: number): Promise<Patient[]> {
    return Array.from(this.patients.values()).filter(patient => patient.profileId === profileId);
  }

  // Templates
  async getTemplate(id: number): Promise<ProcedureTemplate | undefined> {
    return this.templates.get(id);
  }

  async getAllTemplates(userId?: number): Promise<ProcedureTemplate[]> {
    const allTemplates = Array.from(this.templates.values());
    if (userId) {
      return allTemplates.filter(template => !template.userId || template.userId === userId);
    }
    return allTemplates;
  }

  async getSystemTemplates(): Promise<ProcedureTemplate[]> {
    return Array.from(this.templates.values()).filter(template => template.isSystem);
  }

  async getUserTemplates(userId: number, profileId?: number): Promise<ProcedureTemplate[]> {
    let userTemplates = Array.from(this.templates.values()).filter(template => template.userId === userId);
    if (profileId) {
      userTemplates = userTemplates.filter(template => template.profileId === profileId);
    }
    return userTemplates;
  }

  async createTemplate(template: InsertProcedureTemplate): Promise<ProcedureTemplate> {
    const id = this.generateId();
    const newTemplate: ProcedureTemplate = {
      id,
      ...template,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.templates.set(id, newTemplate);
    return newTemplate;
  }

  async updateTemplate(id: number, updates: Partial<ProcedureTemplate>): Promise<ProcedureTemplate | undefined> {
    const template = this.templates.get(id);
    if (!template) return undefined;
    
    const updatedTemplate = {
      ...template,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.templates.set(id, updatedTemplate);
    return updatedTemplate;
  }

  // Legacy aliases for compatibility
  async getPatients(userId: number): Promise<Patient[]> {
    return this.getAllPatients(userId);
  }

  async getSessions(userId: number): Promise<TranscriptionSession[]> {
    return this.getUserSessions(userId);
  }

  async getTranscriptions(sessionId: number): Promise<Transcription[]> {
    return this.getSessionTranscriptions(sessionId);
  }

  async getTemplates(userId?: number): Promise<ProcedureTemplate[]> {
    return this.getAllTemplates(userId);
  }

  // Transcription Sessions - Handle both string and number IDs for compatibility
  async getSession(id: string | number): Promise<TranscriptionSession | undefined> {
    const numId = typeof id === 'string' ? parseInt(id) : id;
    return this.sessions.get(numId);
  }

  async getUserSessions(userId: number, profileId?: number): Promise<TranscriptionSession[]> {
    let userSessions = Array.from(this.sessions.values()).filter(session => session.userId === userId);
    if (profileId) {
      userSessions = userSessions.filter(session => session.profileId === profileId);
    }
    return userSessions;
  }

  async createSession(session: InsertTranscriptionSession): Promise<TranscriptionSession> {
    const id = this.generateId();
    const newSession: TranscriptionSession = {
      id: id.toString(), // Convert to string for compatibility with Firebase-style IDs
      ...session,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.sessions.set(id, newSession);
    return newSession;
  }

  async updateSession(id: string | number, updates: Partial<TranscriptionSession>): Promise<TranscriptionSession | undefined> {
    const numId = typeof id === 'string' ? parseInt(id) : id;
    const session = this.sessions.get(numId);
    if (!session) return undefined;
    
    const updatedSession = {
      ...session,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.sessions.set(numId, updatedSession);
    return updatedSession;
  }

  async deleteSession(id: string | number): Promise<boolean> {
    const numId = typeof id === 'string' ? parseInt(id) : id;
    return this.sessions.delete(numId);
  }

  async getRecentSessions(userId: number, limit: number = 10): Promise<TranscriptionSession[]> {
    const userSessions = Array.from(this.sessions.values())
      .filter(session => session.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
    return userSessions;
  }

  // Transcriptions
  async getTranscription(id: string | number): Promise<Transcription | undefined> {
    const numId = typeof id === 'string' ? parseInt(id) : id;
    return this.transcriptions.get(numId);
  }

  async getSessionTranscriptions(sessionId: string | number): Promise<Transcription[]> {
    const sessionIdStr = sessionId.toString();
    return Array.from(this.transcriptions.values()).filter(transcription => transcription.sessionId === sessionIdStr);
  }

  async createTranscription(transcription: InsertTranscription): Promise<Transcription> {
    const id = this.generateId();
    const newTranscription: Transcription = {
      id: id.toString(), // Convert to string for compatibility
      ...transcription,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.transcriptions.set(id, newTranscription);
    return newTranscription;
  }

  async updateTranscription(id: string | number, updates: Partial<Transcription>): Promise<Transcription | undefined> {
    const numId = typeof id === 'string' ? parseInt(id) : id;
    const transcription = this.transcriptions.get(numId);
    if (!transcription) return undefined;
    
    const updatedTranscription = {
      ...transcription,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.transcriptions.set(numId, updatedTranscription);
    return updatedTranscription;
  }

  async deleteTranscription(id: string | number): Promise<boolean> {
    const numId = typeof id === 'string' ? parseInt(id) : id;
    return this.transcriptions.delete(numId);
  }

  async getTranscriptionBySession(sessionId: string | number): Promise<Transcription | undefined> {
    const sessionIdStr = sessionId.toString();
    return Array.from(this.transcriptions.values()).find(transcription => transcription.sessionId === sessionIdStr);
  }



  async getSoapNote(id: string): Promise<any | undefined> {
    const numId = parseInt(id);
    return this.soapNotes.get(numId);
  }

  async getSoapNoteBySession(sessionId: string): Promise<any | undefined> {
    return Array.from(this.soapNotes.values()).find(note => note.sessionId === sessionId);
  }

  async getSoapNotesByPatient(patientId: string): Promise<any[]> {
    return Array.from(this.soapNotes.values()).filter(note => note.patientId === patientId);
  }

  async getSoapNotesByUser(userId: string): Promise<any[]> {
    return Array.from(this.soapNotes.values())
      .filter(note => note.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createSoapNote(soapNote: any): Promise<any> {
    const id = this.generateId();
    const newSoapNote = {
      id: id.toString(),
      ...soapNote,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.soapNotes.set(id, newSoapNote);
    return newSoapNote;
  }

  async updateSoapNote(id: string, updates: any): Promise<any | undefined> {
    const numId = parseInt(id);
    const soapNote = this.soapNotes.get(numId);
    if (!soapNote) return undefined;
    
    const updatedSoapNote = {
      ...soapNote,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.soapNotes.set(numId, updatedSoapNote);
    return updatedSoapNote;
  }

  // Additional missing methods
  async deleteUser(id: string): Promise<boolean> {
    const numId = parseInt(id);
    return this.users.delete(numId);
  }

  async deleteUserProfile(id: string): Promise<boolean> {
    const numId = parseInt(id);
    return this.userProfiles.delete(numId);
  }

  async getUserCaseHistory(userId: number, patientId: number): Promise<any[]> {
    return this.getCaseHistory(userId, patientId);
  }

  async getAllSessions(userId: number): Promise<TranscriptionSession[]> {
    return this.getUserSessions(userId);
  }

  // Stats
  async getTodayStats(userId?: number): Promise<any> {
    const today = new Date().toDateString();
    
    let patients = Array.from(this.patients.values());
    let sessions = Array.from(this.sessions.values());
    let transcriptions = Array.from(this.transcriptions.values());
    
    if (userId) {
      patients = patients.filter(p => p.userId === userId);
      sessions = sessions.filter(s => s.userId === userId);
    }
    
    const todayPatients = patients.filter(p => new Date(p.createdAt).toDateString() === today);
    const todaySessions = sessions.filter(s => new Date(s.createdAt).toDateString() === today);
    const todayTranscriptions = transcriptions.filter(t => new Date(t.createdAt).toDateString() === today);
    
    const totalMinutes = todaySessions.reduce((sum, session) => sum + (session.duration || 0), 0);

    return {
      totalPatients: todayPatients.length,
      totalSessions: todaySessions.length,
      totalTranscriptions: todayTranscriptions.length,
      totalMinutes: Math.round(totalMinutes)
    };
  }

  async cleanupExpiredSessions(): Promise<void> {
    // Implement cleanup logic if needed
  }

  // Stub implementations for other methods
  async getCustomTemplate(id: number): Promise<CustomTemplate | undefined> {
    return undefined;
  }

  async getUserCustomTemplates(userId: number, profileId?: number): Promise<CustomTemplate[]> {
    return [];
  }

  async createCustomTemplate(template: InsertCustomTemplate): Promise<CustomTemplate> {
    throw new Error('Not implemented');
  }

  async updateCustomTemplate(id: number, updates: Partial<CustomTemplate>): Promise<CustomTemplate | undefined> {
    return undefined;
  }

  async deleteCustomTemplate(id: number): Promise<boolean> {
    return false;
  }

  async getDoctorPreferences(userId: number, profileId: number): Promise<DoctorPreferences | undefined> {
    return this.doctorPreferences.get(`${userId}-${profileId}`);
  }

  async createOrUpdateDoctorPreferences(preferences: InsertDoctorPreferences): Promise<DoctorPreferences> {
    const key = `${preferences.userId}-${preferences.profileId}`;
    const existing = this.doctorPreferences.get(key);
    const newPreferences: DoctorPreferences = {
      id: existing?.id || this.generateId(),
      ...preferences,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    this.doctorPreferences.set(key, newPreferences);
    return newPreferences;
  }

  async getCaseHistory(userId: number, patientId: number): Promise<CaseHistory[]> {
    return [];
  }

  async createCaseHistory(caseHistory: InsertCaseHistory): Promise<CaseHistory> {
    throw new Error('Not implemented');
  }

  async updateCaseHistory(id: number, updates: Partial<CaseHistory>): Promise<CaseHistory | undefined> {
    return undefined;
  }

  async getWritingStyleHistory(userId: number): Promise<WritingStyleHistory[]> {
    return [];
  }

  async createWritingStyleHistory(writingStyle: InsertWritingStyleHistory): Promise<WritingStyleHistory> {
    throw new Error('Not implemented');
  }

  // SOAP Note Versioning Methods
  async getSoapNoteVersions(noteId: string): Promise<any[]> {
    return Array.from(this.soapNoteVersions.values()).filter(version => version.noteId === noteId);
  }

  async createSoapNoteVersion(version: any): Promise<any> {
    const id = this.generateId();
    const newVersion = {
      id: id.toString(),
      ...version,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.soapNoteVersions.set(id, newVersion);
    return newVersion;
  }

  async getSoapNoteVersion(noteId: string, version: number): Promise<any | undefined> {
    return Array.from(this.soapNoteVersions.values()).find(v => v.noteId === noteId && v.version === version);
  }

  // SOAP Note Electronic Signatures
  async signSoapNote(noteId: string, userId: string, signature?: string): Promise<any | undefined> {
    const numId = parseInt(noteId);
    const soapNote = this.soapNotes.get(numId);
    if (!soapNote) return undefined;

    // Generate server-side signature hash (simplified for in-memory implementation)
    const contentHash = this.generateSignatureHash(soapNote);
    
    const signedNote = {
      ...soapNote,
      isSigned: true,
      signedBy: userId,
      signedAt: new Date(),
      signatureHash: contentHash,
      updatedAt: new Date()
    };
    
    this.soapNotes.set(numId, signedNote);
    return signedNote;
  }

  async lockSoapNote(noteId: string): Promise<any | undefined> {
    const numId = parseInt(noteId);
    const soapNote = this.soapNotes.get(numId);
    if (!soapNote) return undefined;

    const lockedNote = {
      ...soapNote,
      isLocked: true,
      lockedAt: new Date(),
      updatedAt: new Date()
    };
    
    this.soapNotes.set(numId, lockedNote);
    return lockedNote;
  }

  async verifySoapNoteSignature(noteId: string): Promise<boolean> {
    const numId = parseInt(noteId);
    const soapNote = this.soapNotes.get(numId);
    if (!soapNote || !soapNote.isSigned) return false;

    // Verify signature hash matches current content
    const currentHash = this.generateSignatureHash(soapNote);
    return currentHash === soapNote.signatureHash;
  }

  // Billing Analysis Methods
  async getBillingAnalysis(noteId: string): Promise<any | undefined> {
    return Array.from(this.billingAnalysis.values()).find(analysis => analysis.noteId === noteId);
  }

  async getBillingAnalysesByPatient(patientId: string): Promise<any[]> {
    return Array.from(this.billingAnalysis.values()).filter(analysis => analysis.patientId === patientId);
  }

  async createBillingAnalysis(analysis: any): Promise<any> {
    const id = this.generateId();
    const newAnalysis = {
      id: id.toString(),
      ...analysis,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.billingAnalysis.set(id, newAnalysis);
    return newAnalysis;
  }

  async generateBillingAnalysis(noteId: string, analysisType: string = 'comprehensive'): Promise<any> {
    const soapNote = await this.getSoapNote(noteId);
    if (!soapNote) throw new Error('SOAP note not found');

    // Simplified billing analysis for in-memory implementation
    const analysis = {
      noteId,
      patientId: soapNote.patientId,
      analysisType,
      cptCodes: ['99213'], // Basic office visit
      icd10Codes: ['M25.9'], // Joint disorder, unspecified
      revenueEstimate: 150.0,
      complianceScore: 85,
      documentationGaps: [],
      recommendations: ['Consider more specific diagnosis codes']
    };

    return this.createBillingAnalysis(analysis);
  }

  // Helper Methods
  private generateSignatureHash(soapNote: any): string {
    // Simplified hash generation for in-memory implementation
    const content = JSON.stringify({
      subjective: soapNote.subjective,
      objective: soapNote.objective,
      assessment: soapNote.assessment,
      plan: soapNote.plan,
      patientId: soapNote.patientId,
      sessionId: soapNote.sessionId
    });
    
    // Simple hash (in production, use proper crypto)
    return Buffer.from(content).toString('base64').slice(0, 32);
  }

  // Initialize missing collections
  private soapNotes: Map<number, any> = new Map();
  private soapNoteVersions: Map<number, any> = new Map();
  private billingAnalysis: Map<number, any> = new Map();
}