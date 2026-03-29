import { getFirestore } from 'firebase-admin/firestore';
import { db } from './firebase-config';
import { MemoryStorage } from './memory-storage';
import { 
  type Patient, 
  type InsertPatient,
  type ProcedureTemplate,
  type InsertProcedureTemplate,
  type TranscriptionSession,
  type InsertTranscriptionSession,
  type Transcription,
  type InsertTranscription,
  type SoapNote,
  type InsertSoapNote,
  type SoapNoteVersion,
  type InsertSoapNoteVersion,
  type BillingAnalysis,
  type InsertBillingAnalysis,
  type CptCode,
  type InsertCptCode,
  type Icd10Code,
  type InsertIcd10Code,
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
  type InsertUserProfile,
  type ClinicSettings,
  type InsertClinicSettings,
  type PatientVisitHistory,
  type InsertPatientVisitHistory,
  type ContractTemplate,
  type InsertContractTemplate,
  type ContractAcceptance,
  type InsertContractAcceptance,
  type ContractVersion,
  type InsertContractVersion
} from "@shared/schema";
import { encryptionService } from "./security/encryption";
import { auditLogger } from "./security/audit-logger";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

// Storage interface that both Firebase and Memory storage implement
export interface IStorage {
  sessionStore: session.SessionStore;
  
  // User management
  getUser(id: number | string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number | string, updates: Partial<User>): Promise<User | undefined>;
  deleteUser(id: number | string): Promise<boolean>;
  
  // Contract management
  getActiveContractByType(type: string): Promise<ContractTemplate | undefined>;
  getRequiredContractsForUser(userId: string): Promise<ContractTemplate[]>;
  recordContractAcceptance(acceptance: InsertContractAcceptance): Promise<ContractAcceptance>;
  getUserContractAcceptances(userId: string): Promise<ContractAcceptance[]>;
  hasUserAcceptedContract(userId: string, contractType: string, requiredVersion?: string): Promise<boolean>;
  createContractTemplate(template: InsertContractTemplate): Promise<ContractTemplate>;
  updateContractTemplate(id: string, updates: Partial<InsertContractTemplate>): Promise<ContractTemplate | undefined>;
  
  // Patient management
  getPatient(id: number): Promise<Patient | undefined>;
  createPatient(patient: InsertPatient): Promise<Patient>;
  updatePatient(id: number, updates: Partial<Patient>): Promise<Patient | undefined>;
  deletePatient(id: number): Promise<boolean>;
  getAllPatients(): Promise<Patient[]>;
  getUserPatients(userId: string): Promise<Patient[]>;
  
  // Templates
  getTemplate(id: number): Promise<ProcedureTemplate | undefined>;
  createTemplate(template: InsertProcedureTemplate): Promise<ProcedureTemplate>;
  updateTemplate(id: number, updates: Partial<ProcedureTemplate>): Promise<ProcedureTemplate | undefined>;
  deleteTemplate(id: number): Promise<boolean>;
  getAllTemplates(): Promise<ProcedureTemplate[]>;
  getUserTemplates(userId: string): Promise<ProcedureTemplate[]>;
  
  // Sessions
  getSession(id: number): Promise<TranscriptionSession | undefined>;
  createSession(session: InsertTranscriptionSession): Promise<TranscriptionSession>;
  updateSession(id: number, updates: Partial<TranscriptionSession>): Promise<TranscriptionSession | undefined>;
  deleteSession(id: number): Promise<boolean>;
  getAllSessions(): Promise<TranscriptionSession[]>;
  getUserSessions(userId: string): Promise<TranscriptionSession[]>;
  
  // Transcriptions
  getTranscription(id: number): Promise<Transcription | undefined>;
  createTranscription(transcription: InsertTranscription): Promise<Transcription>;
  updateTranscription(id: number, updates: Partial<Transcription>): Promise<Transcription | undefined>;
  deleteTranscription(id: number): Promise<boolean>;
  getAllTranscriptions(): Promise<Transcription[]>;
  getSessionTranscriptions(sessionId: number): Promise<Transcription[]>;
  
  // Writing Style Profiles (AI Learning)
  getWritingStyleProfile(userId: string, profileId?: string): Promise<WritingStyleProfile | undefined>;
  createWritingStyleProfile(profile: InsertWritingStyleProfile): Promise<WritingStyleProfile>;
  updateWritingStyleProfile(id: string, updates: Partial<WritingStyleProfile>): Promise<WritingStyleProfile | undefined>;
  deactivateWritingStyleProfile(userId: string, profileId?: string): Promise<boolean>;
  
  // Clinic Settings
  getClinicSettings(userId: number | string): Promise<ClinicSettings | undefined>;
  
  // Appointments (for reminder system)
  getAppointmentsNeedingReminders?(windowStart: Date, windowEnd: Date): Promise<any[]>;
  updateAppointment?(id: string, updates: Partial<any>): Promise<any | undefined>;
}

export class FirebaseStorage implements IStorage {
  public sessionStore: session.SessionStore;
  
  constructor() {
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
  }

  // Helper method to generate string IDs for Firebase
  private generateId(): string {
    return (Date.now() + Math.floor(Math.random() * 1000)).toString();
  }

  // Users and Authentication
  async getUser(id: number | string): Promise<User | undefined> {
    if (!db) {
      console.warn('Firebase not configured, returning undefined for user');
      return undefined;
    }
    
    try {
      const doc = await db.collection('users').doc(id.toString()).get();
      if (!doc.exists) {
        console.log('No user found with ID:', id.toString());
        return undefined;
      }
      const userData = { id: id.toString(), ...doc.data() } as User;
      console.log('Found user with ID:', id.toString());
      return userData;
    } catch (error) {
      console.error('Error getting user:', error);
      return undefined;
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    if (!db) {
      console.warn('Firebase not configured, returning undefined for user by email');
      return undefined;
    }
    
    try {
      const snapshot = await db.collection('users').where('email', '==', email).limit(1).get();
      if (snapshot.empty) {
        console.log('No user found with email:', email);
        return undefined;
      }
      const doc = snapshot.docs[0];
      const userData = { id: doc.id, ...doc.data() } as User;
      console.log('Found user with email:', email, 'ID:', doc.id);
      console.log('User data structure:', { ...userData, passwordHash: userData.passwordHash ? '[PRESENT]' : '[MISSING]' });
      
      // Migration fix: If user has no passwordHash, delete the broken record and return undefined
      if (!userData.passwordHash) {
        console.log('User missing passwordHash, deleting broken record and returning undefined');
        await db.collection('users').doc(doc.id).delete();
        console.log('Deleted broken user record:', doc.id);
        return undefined;
      }
      return userData;
    } catch (error) {
      console.error('Error getting user by email:', error);
      return undefined;
    }
  }

  async createUser(user: InsertUser): Promise<User> {
    if (!db) {
      throw new Error('Firebase not configured. Cannot create user.');
    }
    
    try {
      const id = this.generateId();
      const userData = {
        id,
        email: user.email,
        passwordHash: user.passwordHash, // Ensure passwordHash is properly stored
        firstName: user.firstName,
        lastName: user.lastName,
        isEmailVerified: user.isEmailVerified || false,
        resetToken: user.resetToken || null,
        resetTokenExpiry: user.resetTokenExpiry || null,
        createdAt: new Date(),
        updatedAt: new Date(),
        stripeCustomerId: null,
        subscriptionStatus: "free",
        subscriptionId: null,
      };
      
      console.log('Creating user with email:', user.email);
      await db.collection('users').doc(id).set(userData);
      console.log('User created successfully in Firebase with ID:', id);
      return userData as User;
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  async getUserByResetToken(token: string): Promise<User | undefined> {
    if (!db) {
      console.warn('Firebase not configured, returning undefined for user by reset token');
      return undefined;
    }
    
    try {
      const snapshot = await db.collection('users').where('resetToken', '==', token).limit(1).get();
      if (snapshot.empty) {
        console.log('No user found with reset token:', token);
        return undefined;
      }
      const doc = snapshot.docs[0];
      const userData = { id: doc.id, ...doc.data() } as User;
      return userData;
    } catch (error) {
      console.error('Error getting user by reset token:', error);
      return undefined;
    }
  }

  async getUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined> {
    if (!db) {
      console.warn('Firebase not configured, returning undefined for user by stripe customer id');
      return undefined;
    }
    
    try {
      const snapshot = await db.collection('users').where('stripeCustomerId', '==', stripeCustomerId).limit(1).get();
      if (snapshot.empty) {
        console.log('No user found with stripe customer id:', stripeCustomerId);
        return undefined;
      }
      const doc = snapshot.docs[0];
      const userData = { id: doc.id, ...doc.data() } as User;
      return userData;
    } catch (error) {
      console.error('Error getting user by stripe customer id:', error);
      return undefined;
    }
  }

  async updateUser(id: number | string, updates: Partial<User>): Promise<User | undefined> {
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date() // Use Date object for Firestore Timestamp consistency
      };
      
      await db.collection('users').doc(id.toString()).update(updateData);
      return this.getUser(id);
    } catch (error) {
      console.error('Error updating user:', error);
      return undefined;
    }
  }

  // User Profiles
  async getUserProfile(id: number | string): Promise<UserProfile | undefined> {
    try {
      const doc = await db.collection('userProfiles').doc(id.toString()).get();
      if (!doc.exists) return undefined;
      return { id, ...doc.data() } as UserProfile;
    } catch (error) {
      console.error('Error getting user profile:', error);
      return undefined;
    }
  }

  async getUserProfilesByUserId(userId: number | string): Promise<UserProfile[]> {
    try {
      const snapshot = await db.collection('userProfiles').where('userId', '==', userId.toString()).get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserProfile));
    } catch (error) {
      console.error('Error getting user profiles:', error);
      return [];
    }
  }

  // Add alias method for backward compatibility with auth system
  async getUserProfiles(userId: number | string): Promise<UserProfile[]> {
    return this.getUserProfilesByUserId(userId);
  }

  async createUserProfile(profile: InsertUserProfile): Promise<UserProfile> {
    try {
      const id = this.generateId();
      const profileData = {
        ...profile,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('userProfiles').doc(id.toString()).set(profileData);
      return { id, ...profileData } as UserProfile;
    } catch (error) {
      console.error('Error creating user profile:', error);
      throw error;
    }
  }

  async updateUserProfile(id: number | string, updates: Partial<UserProfile>): Promise<UserProfile | undefined> {
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('userProfiles').doc(id.toString()).update(updateData);
      return this.getUserProfile(id);
    } catch (error) {
      console.error('Error updating user profile:', error);
      return undefined;
    }
  }

  async getDefaultProfile(userId: number | string): Promise<UserProfile | undefined> {
    try {
      const snapshot = await db.collection('userProfiles')
        .where('userId', '==', userId.toString())
        .where('isDefault', '==', true)
        .limit(1)
        .get();
      
      if (snapshot.empty) return undefined;
      const doc = snapshot.docs[0];
      return { id: doc.id, ...doc.data() } as UserProfile;
    } catch (error) {
      console.error('Error getting default profile:', error);
      return undefined;
    }
  }

  // Writing Style Profiles (AI Learning)
  async getWritingStyleProfile(userId: string, profileId?: string): Promise<WritingStyleProfile | undefined> {
    if (!db) return undefined;
    
    try {
      let query = db.collection('writingStyleProfiles')
        .where('userId', '==', userId)
        .where('isActive', '==', true);
      
      if (profileId) {
        query = query.where('profileId', '==', profileId) as any;
      }
      
      const snapshot = await query.limit(1).get();
      if (snapshot.empty) return undefined;
      
      const doc = snapshot.docs[0];
      const data = doc.data();
      
      // Convert ISO strings to Date objects as per schema
      return { 
        id: doc.id, 
        ...data,
        createdAt: data.createdAt ? new Date(data.createdAt) : new Date(),
        updatedAt: data.updatedAt ? new Date(data.updatedAt) : new Date(),
        lastTrainedAt: data.lastTrainedAt ? new Date(data.lastTrainedAt) : undefined
      } as WritingStyleProfile;
    } catch (error) {
      console.error('Error getting writing style profile:', error);
      return undefined;
    }
  }

  async createWritingStyleProfile(profile: InsertWritingStyleProfile): Promise<WritingStyleProfile> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const now = new Date();
      const profileData = {
        ...profile,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      };
      
      await db.collection('writingStyleProfiles').doc(id).set(profileData);
      
      // Return with Date objects as per schema
      return { 
        id, 
        ...profileData,
        createdAt: now,
        updatedAt: now
      } as WritingStyleProfile;
    } catch (error) {
      console.error('Error creating writing style profile:', error);
      throw error;
    }
  }

  async updateWritingStyleProfile(id: string, updates: Partial<WritingStyleProfile>): Promise<WritingStyleProfile | undefined> {
    if (!db) return undefined;
    
    try {
      const now = new Date();
      const updateData = {
        ...updates,
        updatedAt: now.toISOString()
      };
      
      await db.collection('writingStyleProfiles').doc(id).update(updateData);
      const doc = await db.collection('writingStyleProfiles').doc(id).get();
      if (!doc.exists) return undefined;
      
      const data = doc.data();
      // Convert ISO strings to Date objects as per schema
      return { 
        id, 
        ...data,
        createdAt: data?.createdAt ? new Date(data.createdAt) : now,
        updatedAt: now,
        lastTrainedAt: data?.lastTrainedAt ? new Date(data.lastTrainedAt) : undefined
      } as WritingStyleProfile;
    } catch (error) {
      console.error('Error updating writing style profile:', error);
      return undefined;
    }
  }

  async deactivateWritingStyleProfile(userId: string, profileId?: string): Promise<boolean> {
    if (!db) return false;
    
    try {
      let query = db.collection('writingStyleProfiles')
        .where('userId', '==', userId);
      
      if (profileId) {
        query = query.where('profileId', '==', profileId) as any;
      }
      
      const snapshot = await query.get();
      const batch = db.batch();
      const now = new Date();
      
      snapshot.docs.forEach(doc => {
        batch.update(doc.ref, { isActive: false, updatedAt: now.toISOString() });
      });
      
      await batch.commit();
      return true;
    } catch (error) {
      console.error('Error deactivating writing style profile:', error);
      return false;
    }
  }

  // Patients
  async getPatient(id: string | number): Promise<Patient | undefined> {
    try {
      const doc = await db.collection('patients').doc(id.toString()).get();
      if (!doc.exists) return undefined;
      
      const data = doc.data() as any;
      
      // For now, return data without decryption since we disabled encryption
      return { id: id.toString(), ...data } as Patient;
    } catch (error) {
      console.error('Error getting patient:', error);
      return undefined;
    }
  }

  async getPatientByMrn(mrn: string): Promise<Patient | undefined> {
    try {
      const snapshot = await db.collection('patients').where('mrn', '==', mrn).limit(1).get();
      if (snapshot.empty) return undefined;
      const doc = snapshot.docs[0];
      return this.getPatient(doc.id);
    } catch (error) {
      console.error('Error getting patient by MRN:', error);
      return undefined;
    }
  }

  async createPatient(patient: InsertPatient): Promise<Patient> {
    try {
      const id = this.generateId().toString();
      
      // Store complete patient data including visit metadata
      const finalData = {
        id,
        userId: patient.userId,
        profileId: patient.profileId || null,
        name: patient.name,
        mrn: patient.mrn,
        dateOfBirth: patient.dateOfBirth,
        // Visit metadata fields
        defaultProcedure: patient.defaultProcedure || null,
        preferredVisitTypes: patient.preferredVisitTypes || null,
        primaryAnatomicalCategory: patient.primaryAnatomicalCategory || null,
        commonChiefComplaints: patient.commonChiefComplaints || null,
        lastVisitType: patient.lastVisitType || null,
        lastVisitCategory: patient.lastVisitCategory || null,
        lastChiefComplaint: patient.lastChiefComplaint || null,
        // EMR fields
        emrSystemId: patient.emrSystemId || null,
        fhirId: patient.fhirId || null,
        lastSyncAt: patient.lastSyncAt || null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      console.log('Creating patient in Firebase with complete visit data:', finalData);
      await db.collection('patients').doc(id).set(finalData);
      console.log('Patient created successfully in Firebase with visit metadata');
      
      // Return the created patient with proper structure
      return {
        id,
        userId: finalData.userId,
        profileId: finalData.profileId,
        name: finalData.name,
        mrn: finalData.mrn,
        dateOfBirth: finalData.dateOfBirth,
        defaultProcedure: finalData.defaultProcedure,
        preferredVisitTypes: finalData.preferredVisitTypes,
        primaryAnatomicalCategory: finalData.primaryAnatomicalCategory,
        commonChiefComplaints: finalData.commonChiefComplaints,
        lastVisitType: finalData.lastVisitType,
        lastVisitCategory: finalData.lastVisitCategory,
        lastChiefComplaint: finalData.lastChiefComplaint,
        emrSystemId: finalData.emrSystemId,
        fhirId: finalData.fhirId,
        lastSyncAt: finalData.lastSyncAt ? new Date(finalData.lastSyncAt) : null,
        createdAt: new Date(finalData.createdAt),
        updatedAt: new Date(finalData.updatedAt)
      } as Patient;
    } catch (error) {
      console.error('Error creating patient with visit metadata:', error);
      throw error;
    }
  }

  async getAllPatients(userId?: string): Promise<Patient[]> {
    try {
      let query = db.collection('patients');
      if (userId) {
        query = query.where('userId', '==', userId) as any;
      }
      
      const snapshot = await query.get();
      const patients = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Patient[];
      
      return patients.filter(p => p);
    } catch (error) {
      console.error('Error getting all patients:', error);
      return [];
    }
  }

  async getPatientsByProfile(profileId: number | string): Promise<Patient[]> {
    try {
      const snapshot = await db.collection('patients').where('profileId', '==', profileId.toString()).get();
      const patients = await Promise.all(
        snapshot.docs.map(doc => this.getPatient(doc.id))
      );
      
      return patients.filter(p => p !== undefined) as Patient[];
    } catch (error) {
      console.error('Error getting patients by profile:', error);
      return [];
    }
  }

  // Templates
  async getTemplate(id: number | string): Promise<ProcedureTemplate | undefined> {
    try {
      const doc = await db.collection('templates').doc(id.toString()).get();
      if (!doc.exists) return undefined;
      return { id: id.toString(), ...doc.data() } as ProcedureTemplate;
    } catch (error) {
      console.error('Error getting template:', error);
      return undefined;
    }
  }

  async getAllTemplates(userId?: number | string): Promise<ProcedureTemplate[]> {
    try {
      let query = db.collection('templates');
      if (userId) {
        query = query.where('userId', 'in', [null, userId.toString()]) as any;
      }
      
      const snapshot = await query.get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProcedureTemplate));
    } catch (error) {
      console.error('Error getting all templates:', error);
      return [];
    }
  }

  async getSystemTemplates(): Promise<ProcedureTemplate[]> {
    try {
      const snapshot = await db.collection('templates').where('userId', '==', null).get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProcedureTemplate));
    } catch (error) {
      console.error('Error getting system templates:', error);
      return [];
    }
  }

  async getUserTemplates(userId: number | string, profileId?: number | string): Promise<ProcedureTemplate[]> {
    try {
      let query = db.collection('templates').where('userId', '==', userId.toString());
      if (profileId) {
        query = query.where('profileId', '==', profileId.toString()) as any;
      }
      
      const snapshot = await query.get();
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ProcedureTemplate));
    } catch (error) {
      console.error('Error getting user templates:', error);
      return [];
    }
  }

  async createTemplate(template: InsertProcedureTemplate): Promise<ProcedureTemplate> {
    try {
      const id = this.generateId();
      const templateData = {
        ...template,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('templates').doc(id).set(templateData);
      return templateData as ProcedureTemplate;
    } catch (error) {
      console.error('Error creating template:', error);
      throw error;
    }
  }

  async updateTemplate(id: number | string, updates: Partial<ProcedureTemplate>): Promise<ProcedureTemplate | undefined> {
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('templates').doc(id.toString()).update(updateData);
      return this.getTemplate(id);
    } catch (error) {
      console.error('Error updating template:', error);
      return undefined;
    }
  }



  async getSession(id: string | number): Promise<TranscriptionSession | undefined> {
    try {
      const doc = await db.collection('sessions').doc(id.toString()).get();
      if (!doc.exists) return undefined;

      return { id: id.toString(), ...doc.data() } as TranscriptionSession;
    } catch (error) {
      console.error('Error getting session:', error);
      return undefined;
    }
  }

  async getUserSessions(userId: string, profileId?: string): Promise<TranscriptionSession[]> { 
    if (!userId) { 
      console.log("getUserSessions called with undefined userId"); 
      return []; 
    } 
    try { 
      let query = db.collection("sessions").where("userId", "==", userId); 
      if (profileId && profileId !== "undefined") { 
        query = query.where("profileId", "==", profileId) as any; 
      } 
      const snapshot = await query.get(); 
      const sessions = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      })) as TranscriptionSession[]; 
      sessions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()); 
      console.log(`Found ${sessions.length} sessions for user ${userId}`); 
      return sessions; 
    } catch (error) { 
      console.error("Error getting user sessions:", error); 
      return []; 
    } 
  }

  async createSession(session: InsertTranscriptionSession): Promise<TranscriptionSession> {
    try {
      const id = this.generateId().toString();
      const finalData = {
        ...session,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      console.log('Creating session in Firebase with data:', finalData);
      await db.collection('sessions').doc(id).set(finalData);
      console.log('Session created successfully in Firebase');
      return finalData as TranscriptionSession;
    } catch (error) {
      console.error('Error creating session:', error);
      throw error;
    }
  }

  async updateSession(id: string | number, updates: Partial<TranscriptionSession>): Promise<TranscriptionSession | undefined> { 
    try { 
      const updateData = { 
        ...updates, 
        updatedAt: new Date().toISOString() 
      }; 
      console.log("Updating session in Firebase:", id, updateData); 
      await db.collection("sessions").doc(id.toString()).update(updateData); 
      const doc = await db.collection("sessions").doc(id.toString()).get(); 
      if (!doc.exists) return undefined; 
      return { id: id.toString(), ...doc.data() } as TranscriptionSession; 
    } catch (error) { 
      console.error("Error updating session:", error); 
      return undefined; 
    } 
  }


  async getTranscription(id: string | number): Promise<Transcription | undefined> {
    try {
      const doc = await db.collection('transcriptions').doc(id.toString()).get();
      if (!doc.exists) return undefined;
      
      return { id: id.toString(), ...doc.data() } as Transcription;
    } catch (error) {
      console.error('Error getting transcription:', error);
      return undefined;
    }
  }

  async getSessionTranscriptions(sessionId: string | number): Promise<Transcription[]> {
    try {
      const snapshot = await db.collection('transcriptions')
        .where('sessionId', '==', sessionId.toString())
        .orderBy('createdAt', 'desc')
        .get();
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Transcription[];
    } catch (error) {
      console.error('Error getting session transcriptions:', error);
      return [];
    }
  }

  async createTranscription(transcription: InsertTranscription): Promise<Transcription> {
    try {
      const id = this.generateId().toString();
      const finalData = {
        ...transcription,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      console.log('Creating transcription in Firebase with data:', finalData);
      await db.collection('transcriptions').doc(id).set(finalData);
      console.log('Transcription created successfully in Firebase');
      return finalData as Transcription;
    } catch (error) {
      console.error('Error creating transcription:', error);
      throw error;
    }
  }

  async updateTranscription(id: string | number, updates: Partial<Transcription>): Promise<Transcription | undefined> {
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date().toISOString()
      };
      
      console.log('Updating transcription in Firebase:', id, updateData);
      await db.collection('transcriptions').doc(id.toString()).update(updateData);
      
      // Return updated transcription
      const doc = await db.collection('transcriptions').doc(id.toString()).get();
      if (!doc.exists) return undefined;
      
      return { id: id.toString(), ...doc.data() } as Transcription;
    } catch (error) {
      console.error('Error updating transcription:', error);
      return undefined;
    }
  }



  async getTranscriptionBySession(sessionId: string | number): Promise<Transcription | undefined> {
    if (!db) return undefined;
    
    try {
      console.log('Fetching transcription for session:', sessionId);
      
      // Get all transcriptions for this session (without orderBy to avoid index issues)
      const snapshot = await db.collection('transcriptions')
        .where('sessionId', '==', sessionId.toString())
        .get();
      
      if (snapshot.empty) {
        console.log('No transcription found for session:', sessionId);
        return undefined;
      }
      
      // Get all transcriptions and sort them manually
      const transcriptions = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data
        } as Transcription;
      });
      
      // Sort by updatedAt, then createdAt, prioritizing most recent
      const sortedTranscriptions = transcriptions.sort((a, b) => {
        const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return bTime - aTime;
      });
      
      const mostRecent = sortedTranscriptions[0];
      
      console.log(`Found ${transcriptions.length} transcription(s) for session ${sessionId}`);
      console.log('Most recent transcription content length:', mostRecent?.content?.length || 0);
      console.log('Most recent transcription preview:', mostRecent?.content?.substring(0, 200) || 'No content');
      
      return mostRecent;
    } catch (error) {
      console.error('Error getting transcription by session:', error);
      console.error('Error details:', error);
      return undefined;
    }
  }

  // Doctor Preferences implementation
  async getDoctorPreferences(userId: number | string, profileId: number | string): Promise<DoctorPreferences | undefined> {
    if (!db) return undefined;
    
    try {
      const key = `${userId}_${profileId}`;
      const doc = await db.collection('doctorPreferences').doc(key).get();
      if (!doc.exists) return undefined;
      
      return { id: key, ...doc.data() } as DoctorPreferences;
    } catch (error) {
      console.error('Error getting doctor preferences:', error);
      return undefined;
    }
  }

  async createDoctorPreferences(preferences: InsertDoctorPreferences): Promise<DoctorPreferences> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const key = `${preferences.userId}_${preferences.profileId}`;
      const preferencesData = {
        ...preferences,
        id: key,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('doctorPreferences').doc(key).set(preferencesData);
      return preferencesData as DoctorPreferences;
    } catch (error) {
      console.error('Error creating doctor preferences:', error);
      throw error;
    }
  }

  async updateDoctorPreferences(id: string, updates: Partial<DoctorPreferences>): Promise<DoctorPreferences | undefined> {
    if (!db) return undefined;
    
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('doctorPreferences').doc(id).update(updateData);
      
      const doc = await db.collection('doctorPreferences').doc(id).get();
      return { id, ...doc.data() } as DoctorPreferences;
    } catch (error) {
      console.error('Error updating doctor preferences:', error);
      return undefined;
    }
  }

  async createOrUpdateDoctorPreferences(preferences: InsertDoctorPreferences): Promise<DoctorPreferences> {
    const existing = await this.getDoctorPreferences(preferences.userId, preferences.profileId);
    
    if (existing) {
      const updated = await this.updateDoctorPreferences(existing.id, preferences);
      return updated || existing;
    } else {
      return await this.createDoctorPreferences(preferences);
    }
  }

  // Clinic Settings implementation
  async getClinicSettings(userId: number | string): Promise<ClinicSettings | undefined> {
    if (!db) return undefined;
    
    try {
      const doc = await db.collection('clinicSettings').doc(userId.toString()).get();
      if (!doc.exists) return undefined;
      
      return { id: userId.toString(), ...doc.data() } as ClinicSettings;
    } catch (error) {
      console.error('Error fetching clinic settings:', error);
      return undefined;
    }
  }

  async createClinicSettings(settings: InsertClinicSettings): Promise<ClinicSettings> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const settingsData = {
        ...settings,
        id: settings.userId.toString(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await db.collection('clinicSettings').doc(settings.userId.toString()).set(settingsData);
      return settingsData as ClinicSettings;
    } catch (error) {
      console.error('Error creating clinic settings:', error);
      throw error;
    }
  }

  async updateClinicSettings(userId: string | number, updates: Partial<ClinicSettings>): Promise<ClinicSettings | undefined> {
    if (!db) return undefined;
    
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date()
      };

      await db.collection('clinicSettings').doc(userId.toString()).update(updateData);
      
      const doc = await db.collection('clinicSettings').doc(userId.toString()).get();
      return { id: userId.toString(), ...doc.data() } as ClinicSettings;
    } catch (error) {
      console.error('Error updating clinic settings:', error);
      return undefined;
    }
  }

  async createOrUpdateClinicSettings(settings: InsertClinicSettings): Promise<ClinicSettings> {
    const existing = await this.getClinicSettings(settings.userId);
    
    if (existing) {
      const updated = await this.updateClinicSettings(existing.id, settings);
      return updated || existing;
    } else {
      return await this.createClinicSettings(settings);
    }
  }

  async getCaseHistory(userId: number | string, patientId: number | string): Promise<CaseHistory[]> {
    if (!db) return [];
    
    try {
      const snapshot = await db.collection('caseHistory')
        .where('userId', '==', userId.toString())
        .where('patientId', '==', patientId.toString())
        .orderBy('createdAt', 'desc')
        .get();
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CaseHistory[];
    } catch (error) {
      console.error('Error getting case history:', error);
      return [];
    }
  }

  async getUserCaseHistory(userId: number | string): Promise<CaseHistory[]> {
    if (!db) return [];
    
    try {
      const snapshot = await db.collection('caseHistory')
        .where('userId', '==', userId.toString())
        .orderBy('createdAt', 'desc')
        .get();
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CaseHistory[];
    } catch (error) {
      console.error('Error getting user case history:', error);
      return [];
    }
  }

  async createCaseHistory(caseHistory: InsertCaseHistory): Promise<CaseHistory> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const caseData = {
        ...caseHistory,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('caseHistory').doc(id).set(caseData);
      return caseData as CaseHistory;
    } catch (error) {
      console.error('Error creating case history:', error);
      throw error;
    }
  }

  async updateCaseHistory(id: number | string, updates: Partial<CaseHistory>): Promise<CaseHistory | undefined> {
    if (!db) return undefined;
    
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('caseHistory').doc(id.toString()).update(updateData);
      
      const doc = await db.collection('caseHistory').doc(id.toString()).get();
      return { id: id.toString(), ...doc.data() } as CaseHistory;
    } catch (error) {
      console.error('Error updating case history:', error);
      return undefined;
    }
  }

  async getWritingStyleHistory(userId: number | string): Promise<WritingStyleHistory[]> {
    if (!db) return [];
    
    try {
      const snapshot = await db.collection('writingStyleHistory')
        .where('userId', '==', userId.toString())
        .orderBy('createdAt', 'desc')
        .get();
      
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as WritingStyleHistory[];
    } catch (error) {
      console.error('Error getting writing style history:', error);
      return [];
    }
  }

  async createWritingStyleHistory(writingStyle: InsertWritingStyleHistory): Promise<WritingStyleHistory> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const styleData = {
        ...writingStyle,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('writingStyleHistory').doc(id).set(styleData);
      return styleData as WritingStyleHistory;
    } catch (error) {
      console.error('Error creating writing style history:', error);
      throw error;
    }
  }

  async getTodayStats(userId?: string): Promise<any> {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      // Get today's sessions
      const sessionsQuery = db.collection('sessions')
        .where('userId', '==', userId)
        .where('createdAt', '>=', today)
        .where('createdAt', '<', today + 'T23:59:59.999Z');
      
      const sessionsSnapshot = await sessionsQuery.get();
      const totalSessions = sessionsSnapshot.size;
      
      // Get total patients for user
      const patientsSnapshot = await db.collection('patients')
        .where('userId', '==', userId)
        .get();
      const totalPatients = patientsSnapshot.size;
      
      return {
        totalPatients,
        totalSessions,
        totalTranscriptions: totalSessions, // Approximate
        totalMinutes: totalSessions * 15 // Approximate
      };
    } catch (error) {
      console.error('Error getting today stats:', error);
      return {
        totalPatients: 0,
        totalSessions: 0,
        totalTranscriptions: 0,
        totalMinutes: 0
      };
    }
  }

  async cleanupExpiredSessions(): Promise<void> {
    // Implement session cleanup in Firebase
    console.log('Session cleanup to be implemented with Firebase storage');
  }

  // Custom Template methods
  async getCustomTemplate(id: number | string): Promise<CustomTemplate | undefined> {
    if (!db) return undefined;
    
    try {
      const doc = await db.collection('customTemplates').doc(id.toString()).get();
      if (!doc.exists) return undefined;
      
      return { id: id.toString(), ...doc.data() } as CustomTemplate;
    } catch (error) {
      console.error('Error getting custom template:', error);
      return undefined;
    }
  }

  async getUserCustomTemplates(userId: number | string, profileId?: number | string): Promise<CustomTemplate[]> {
    if (!db) return [];
    
    try {
      let query = db.collection('customTemplates').where('userId', '==', userId.toString());
      if (profileId) {
        query = query.where('profileId', '==', profileId.toString()) as any;
      }
      
      const snapshot = await query.get();
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as CustomTemplate[];
    } catch (error) {
      console.error('Error getting user custom templates:', error);
      return [];
    }
  }

  async createCustomTemplate(template: InsertCustomTemplate): Promise<CustomTemplate> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const templateData = {
        ...template,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      await db.collection('customTemplates').doc(id).set(templateData);
      return templateData as CustomTemplate;
    } catch (error) {
      console.error('Error creating custom template:', error);
      throw error;
    }
  }

  async updateCustomTemplate(id: number | string, updates: Partial<InsertCustomTemplate>): Promise<CustomTemplate | undefined> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const docRef = db.collection('customTemplates').doc(id.toString());
      const doc = await docRef.get();
      
      if (!doc.exists) {
        return undefined;
      }
      
      const updateData = {
        ...updates,
        updatedAt: new Date().toISOString()
      };
      
      await docRef.update(updateData);
      
      const updatedDoc = await docRef.get();
      return { id: id.toString(), ...updatedDoc.data() } as CustomTemplate;
    } catch (error) {
      console.error('Error updating custom template:', error);
      throw error;
    }
  }

  async deleteCustomTemplate(id: number | string): Promise<boolean> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const docRef = db.collection('customTemplates').doc(id.toString());
      const doc = await docRef.get();
      
      if (!doc.exists) {
        return false;
      }
      
      await docRef.delete();
      return true;
    } catch (error) {
      console.error('Error deleting custom template:', error);
      throw error;
    }
  }

  // Legacy compatibility methods
  async getPatients(userId: number | string): Promise<Patient[]> {
    return this.getAllPatients(userId);
  }

  async getSessions(userId: number | string): Promise<TranscriptionSession[]> {
    return this.getUserSessions(userId);
  }

  async getTranscriptions(sessionId: number | string): Promise<Transcription[]> {
    return this.getSessionTranscriptions(sessionId);
  }

  async getTemplates(userId?: number | string): Promise<ProcedureTemplate[]> {
    return this.getAllTemplates(userId);
  }

  async deleteTemplate(id: number | string): Promise<boolean> {
    if (!db) return false;
    
    try {
      await db.collection('templates').doc(id.toString()).delete();
      return true;
    } catch (error) {
      console.error('Error deleting template:', error);
      return false;
    }
  }

  async deleteSession(id: number | string): Promise<boolean> {
    if (!db) return false;
    
    try {
      await db.collection('sessions').doc(id.toString()).delete();
      return true;
    } catch (error) {
      console.error('Error deleting session:', error);
      return false;
    }
  }

  async deleteTranscription(id: number | string): Promise<boolean> {
    if (!db) return false;
    
    try {
      await db.collection('transcriptions').doc(id.toString()).delete();
      return true;
    } catch (error) {
      console.error('Error deleting transcription:', error);
      return false;
    }
  }

  async deleteUserProfile(id: number | string): Promise<boolean> {
    if (!db) return false;
    
    try {
      await db.collection('userProfiles').doc(id.toString()).delete();
      return true;
    } catch (error) {
      console.error('Error deleting user profile:', error);
      return false;
    }
  }

  async deleteUser(id: number | string): Promise<boolean> {
    if (!db) return false;
    
    try {
      await db.collection('users').doc(id.toString()).delete();
      console.log('User deleted successfully:', id.toString());
      return true;
    } catch (error) {
      console.error('Error deleting user:', error);
      return false;
    }
  }

  async getRecentSessions(userIdOrLimit: number | string, limit?: number): Promise<TranscriptionSession[]> {
    if (!db) return [];
    
    try {
      // Handle overloaded parameters
      let userId: string;
      let actualLimit: number;
      
      if (typeof userIdOrLimit === 'number' && !limit) {
        // Old signature: getRecentSessions(limit)
        actualLimit = userIdOrLimit;
        userId = ''; // Will fetch all sessions
      } else {
        // New signature: getRecentSessions(userId, limit)
        userId = userIdOrLimit.toString();
        actualLimit = limit || 10;
      }
      
      let query = db.collection('sessions');
      if (userId) {
        query = query.where('userId', '==', userId) as any;
      }
      
      // Avoid compound index requirement by not combining where + orderBy
      const snapshot = await query.limit(actualLimit).get();
      
      // Sort in memory to avoid Firebase index requirement
      const sessions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as TranscriptionSession[];

      // Sort by createdAt in descending order
      return sessions.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } catch (error) {
      console.error('Error getting recent sessions:', error);
      return [];
    }
  }

  async getAllSessions(limit: number = 20): Promise<TranscriptionSession[]> {
    if (!db) return [];
    
    try {
      // Simple query without filtering to avoid index requirements
      const snapshot = await db.collection('sessions')
        .limit(limit)
        .get();
      
      console.log(`Found ${snapshot.docs.length} sessions in Firebase`);
      
      // Sort in memory by createdAt
      const sessions = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as TranscriptionSession[];

      console.log('Sessions data:', sessions);

      return sessions.sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } catch (error) {
      console.error('Error getting all sessions:', error);
      return [];
    }
  }
  // Clear all system templates (for reinitialization)
  async clearSystemTemplates(): Promise<void> {
    if (!db) return;
    
    try {
      const existingTemplates = await this.getSystemTemplates();
      console.log(`Clearing ${existingTemplates.length} existing system templates...`);
      
      for (const template of existingTemplates) {
        if (template.id) {
          await db.collection('templates').doc(template.id.toString()).delete();
        }
      }
      
      console.log('System templates cleared successfully');
    } catch (error) {
      console.error('Error clearing system templates:', error);
    }
  }

  // Initialize system templates
  async initializeSystemTemplates(forceReinitialize: boolean = false): Promise<void> {
    if (!db) return;
    
    try {
      // Check if system templates already exist
      const existingTemplates = await this.getSystemTemplates();
      
      if (forceReinitialize && existingTemplates.length > 0) {
        console.log('Force reinitializing system templates...');
        await this.clearSystemTemplates();
      } else if (existingTemplates.length > 0) {
        console.log(`System templates already initialized (${existingTemplates.length} templates found)`);
        return;
      }
      
      console.log('Initializing system templates in Firebase...');
      
      const systemTemplates = [
        // KNEE SURGERIES
        {
          name: "Knee Arthroscopy",
          description: "Template for knee arthroscopic procedures",
          category: "Knee Surgery",
          content: `PROCEDURE: Arthroscopic examination and [intervention] of the [left/right] knee

INDICATION: [Patient's symptoms and clinical findings]

PROCEDURE IN DETAIL:
The patient was positioned supine. The [left/right] lower extremity was prepped and draped in the usual sterile fashion. A tourniquet was applied to the proximal thigh.

Standard arthroscopic portals were established:
- Anterolateral portal
- Anteromedial portal

Systematic examination revealed:
- Medial compartment: [findings]
- Lateral compartment: [findings]
- Patellofemoral compartment: [findings]
- ACL: [findings]
- PCL: [findings]
- Menisci: [findings]

[Specific interventions performed]

The joint was irrigated and instruments removed. Portal sites were closed with simple sutures. Sterile dressing was applied.

POSTOPERATIVE PLAN:
- Weight bearing as tolerated
- Physical therapy
- Follow-up in [timeframe]`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "ACL Reconstruction",
          description: "Template for anterior cruciate ligament reconstruction",
          category: "Knee Surgery",
          content: `PROCEDURE: Arthroscopic ACL reconstruction, [left/right] knee

INDICATION: ACL tear with instability

GRAFT: [Autograft: patellar tendon/hamstring/quadriceps | Allograft]

PROCEDURE IN DETAIL:
The patient was positioned supine with a tourniquet on the proximal thigh. Standard arthroscopic portals were established.

Diagnostic arthroscopy confirmed ACL tear. The [graft type] was harvested through a [incision location] incision and prepared to appropriate length and diameter.

Femoral and tibial tunnels were drilled using [technique]. The graft was passed through the tunnels and fixed with [fixation devices] on both femoral and tibial sides. Appropriate tension was applied with the knee in [degree] of flexion.

Range of motion and stability were assessed. No impingement was noted. The wounds were irrigated and closed in layers.

POSTOPERATIVE PLAN:
- Brace locked in extension
- Weight bearing as tolerated with crutches
- Physical therapy protocol
- DVT prophylaxis
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Meniscectomy",
          description: "Template for partial/total meniscectomy",
          category: "Knee Surgery",
          content: `PROCEDURE: Arthroscopic [partial/total] [medial/lateral] meniscectomy, [left/right] knee

INDICATION: [Medial/lateral] meniscus tear

PROCEDURE IN DETAIL:
Standard knee arthroscopy was performed. Examination revealed a [description of tear] tear of the [medial/lateral] meniscus in the [anterior horn/body/posterior horn].

Using arthroscopic basket forceps and shavers, the damaged meniscal tissue was debrided to a stable rim. The remaining meniscus was probed and found to be stable. All loose bodies were removed.

The joint was thoroughly irrigated. Portal sites were closed with simple sutures.

POSTOPERATIVE PLAN:
- Weight bearing as tolerated
- Ice and elevation
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Total Knee Arthroplasty",
          description: "Template for total knee replacement",
          category: "Knee Surgery",
          content: `PROCEDURE: Total knee arthroplasty, [left/right] knee

INDICATION: [Osteoarthritis/post-traumatic arthritis/rheumatoid arthritis]

COMPONENTS: [Manufacturer] [Posterior stabilized/cruciate retaining] knee system, size [specifications]

PROCEDURE IN DETAIL:
A midline incision with medial parapatellar arthrotomy was performed. The patella was everted and the knee exposed. Measured resection technique was used.

The distal femur was resected at [degrees] of valgus. The proximal tibia was resected perpendicular to the mechanical axis. Femoral sizing and rotation were established using [technique].

Trial components showed excellent stability and range of motion with appropriate soft tissue balancing. Final components were cemented in place. The patella was [resurfaced/not resurfaced].

The wound was closed in layers over a drain. Sterile compressive dressing was applied.

POSTOPERATIVE PLAN:
- CPM machine
- Physical therapy - immediate weight bearing
- DVT prophylaxis
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Patellar Realignment",
          description: "Template for patellar instability procedures",
          category: "Knee Surgery",
          content: `PROCEDURE: [Lateral release/MPFL reconstruction/tibial tubercle osteotomy], [left/right] knee

INDICATION: Patellar instability/recurrent dislocation

PROCEDURE IN DETAIL:
The patient was positioned supine. Examination under anesthesia confirmed [findings].

[For lateral release: Arthroscopic lateral release was performed from the superior pole to the inferior pole of the patella]

[For MPFL: A graft was harvested and tunnels were created at the [medial epicondyle and medial patella]. The graft was passed and fixed with appropriate tension]

[For TTO: The tibial tubercle was osteotomized and transferred [medially/anteriorly]. Fixed with screws]

Patellar tracking was assessed and found to be improved. The wound was closed in layers.

POSTOPERATIVE PLAN:
- Brace [if applicable]
- Weight bearing restrictions
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },

        // HIP SURGERIES
        {
          name: "Total Hip Arthroplasty",
          description: "Template for total hip replacement",
          category: "Hip Surgery", 
          content: `PROCEDURE: Total hip arthroplasty, [left/right] hip

INDICATION: [Osteoarthritis/avascular necrosis/fracture]

COMPONENTS: [Manufacturer] [cemented/cementless] hip system - [cup size], [femoral head size], [stem size]

APPROACH: [Posterior/anterolateral/direct anterior]

PROCEDURE IN DETAIL:
The patient was positioned in the [lateral decubitus/supine] position. A [approach] approach was utilized.

The femoral head was dislocated and measured at [size]mm. The acetabulum was reamed to [size]mm and the acetabular component was inserted with [press-fit/cement] fixation. A [polyethylene/ceramic] liner was secured.

The femoral canal was prepared with sequential broaching. A [stem type] was inserted with [fixation method]. A [size]mm +[length] head was placed.

Trial reduction showed excellent stability and leg lengths. Final components were assembled. Range of motion was excellent without impingement. Hip precautions were reviewed.

The wound was irrigated and closed in layers over a drain.

POSTOPERATIVE PLAN:
- Hip precautions
- Weight bearing as tolerated with walker
- Physical therapy
- DVT prophylaxis
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Hip Arthroscopy",
          description: "Template for hip arthroscopic procedures",
          category: "Hip Surgery",
          content: `PROCEDURE: Hip arthroscopy, [left/right] hip

INDICATION: [Femoroacetabular impingement/labral tear/loose body]

PROCEDURE IN DETAIL:
The patient was positioned supine on a fracture table. Traction was applied with careful padding of the perineum. Fluoroscopic guidance confirmed adequate joint distraction.

Portals were established:
- Anterolateral portal
- Mid-anterior portal
- [Additional portals as needed]

Central compartment examination revealed:
- Acetabular labrum: [findings]
- Articular cartilage: [findings]
- Ligamentum teres: [findings]

Peripheral compartment examination:
- Cam/pincer lesions: [findings]

[Interventions: labral repair/debridement, femoroplasty, acetabuloplasty, microfracture, loose body removal]

The joint was thoroughly irrigated. Portal sites were closed.

POSTOPERATIVE PLAN:
- Weight bearing restrictions for [timeframe]
- Hip precautions
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Hip Fracture ORIF",
          description: "Template for hip fracture fixation",
          category: "Hip Surgery",
          content: `PROCEDURE: Open reduction internal fixation, [left/right] [femoral neck/intertrochanteric] hip fracture

FRACTURE TYPE: [Garden classification/AO classification]

IMPLANTS: [Sliding hip screw/cannulated screws/cephalomedullary nail]

PROCEDURE IN DETAIL:
The patient was positioned supine on a fracture table. Closed reduction was performed under fluoroscopy achieving [acceptable/anatomic] alignment.

Through a [lateral/anterolateral] incision, the [implant] was inserted using standard technique. Fluoroscopy confirmed excellent position in AP and lateral views.

The wound was irrigated and closed in layers. Sterile dressing was applied.

POSTOPERATIVE PLAN:
- Weight bearing: [as tolerated/partial/non-weight bearing]
- Physical therapy
- DVT prophylaxis
- Follow-up in 2 weeks with X-rays`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Hip Revision Arthroplasty",
          description: "Template for revision hip replacement",
          category: "Hip Surgery",
          content: `PROCEDURE: Revision total hip arthroplasty, [left/right] hip

INDICATION: [Aseptic loosening/infection/periprosthetic fracture/instability]

COMPONENTS REMOVED: [Previous components]

COMPONENTS INSERTED: [New components]

PROCEDURE IN DETAIL:
Previous incision was utilized. Extensive soft tissue dissection was required. The hip was dislocated.

The [femoral/acetabular] component was removed with [technique]. Significant [bone loss/osteolysis] was noted and addressed with [bone graft/augments/modular components].

The acetabulum was reamed and a [revision cup] was inserted with [supplemental screws]. The femoral canal was prepared and a [revision stem] was cemented/press-fit.

Trial reduction showed excellent stability. Final components were assembled. Abductor repair was performed with [sutures/cables].

POSTOPERATIVE PLAN:
- Hip precautions
- Weight bearing restrictions
- Extended antibiotics if infection
- Physical therapy
- Close follow-up`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },

        // SHOULDER SURGERIES
        {
          name: "Shoulder Arthroscopy",
          description: "Template for shoulder arthroscopic procedures",
          category: "Shoulder Surgery",
          content: `PROCEDURE: Arthroscopic examination and [intervention] of the [left/right] shoulder

INDICATION: [Patient's symptoms and clinical findings]

PROCEDURE IN DETAIL:
The patient was positioned in the [beach chair/lateral decubitus] position. The [left/right] upper extremity was prepped and draped in the usual sterile fashion.

Standard arthroscopic portals were established:
- Posterior portal
- Anterior portal
- [Additional portals as needed]

Diagnostic arthroscopy revealed:
- Glenohumeral joint: [findings]
- Rotator cuff: [findings]
- Labrum: [findings] 
- Biceps tendon: [findings]

Subacromial space examination:
- Bursal tissue: [findings]
- Acromion: [findings]
- Rotator cuff (bursal side): [findings]

[Specific interventions performed]

The joint was irrigated and instruments removed. Portal sites were closed with simple sutures.

POSTOPERATIVE PLAN:
- Sling immobilization
- Physical therapy
- Follow-up in [timeframe]`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Rotator Cuff Repair",
          description: "Template for rotator cuff tear repair",
          category: "Shoulder Surgery",
          content: `PROCEDURE: Arthroscopic rotator cuff repair, [left/right] shoulder

TEARS IDENTIFIED: [Supraspinatus/infraspinatus/subscapularis] - [full thickness/partial thickness]

TEAR SIZE: [small <1cm/medium 1-3cm/large 3-5cm/massive >5cm]

PROCEDURE IN DETAIL:
Standard shoulder arthroscopy was performed in beach chair position. Glenohumeral examination showed [findings].

In the subacromial space, extensive bursectomy was performed. The rotator cuff tear measured [dimensions]. The tear pattern was [crescent/L-shaped/U-shaped/massive].

The footprint was prepared with debridement and light decortication. [Number] suture anchors were placed in the footprint using [single row/double row/transosseous equivalent] technique.

The repair was tested and found to be secure with good tissue quality. An acromioplasty was [performed/not performed].

POSTOPERATIVE PLAN:
- Sling for 6 weeks
- Passive ROM only for 6 weeks
- Active ROM after 6 weeks
- Strengthening at 12 weeks
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Shoulder Labral Repair",
          description: "Template for labral tear/Bankart repair",
          category: "Shoulder Surgery",
          content: `PROCEDURE: Arthroscopic labral repair, [left/right] shoulder

INDICATION: [Anterior/posterior/superior] labral tear, [instability]

PROCEDURE IN DETAIL:
Examination under anesthesia revealed [instability findings]. Standard arthroscopy was performed.

Glenohumeral examination revealed a [Bankart/SLAP/posterior] lesion. The labrum was detached from the [anterior/posterior/superior] glenoid from [clock position] to [clock position].

The glenoid was prepared with debridement and abrasion. [Number] suture anchors were placed at the glenoid rim. The labrum was mobilized and secured with [technique].

The repair was tensioned appropriately and tested for stability. Biceps was [tenodesed/tenotomized/intact].

POSTOPERATIVE PLAN:
- Sling for 4-6 weeks
- ROM restrictions
- Physical therapy protocol
- RTP at 4-6 months
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Total Shoulder Arthroplasty",
          description: "Template for shoulder replacement",
          category: "Shoulder Surgery",
          content: `PROCEDURE: [Total/reverse] shoulder arthroplasty, [left/right] shoulder

INDICATION: [Glenohumeral arthritis/rotator cuff arthropathy/fracture]

COMPONENTS: [Manufacturer] - [specifications]

PROCEDURE IN DETAIL:
The patient was positioned in beach chair. A deltopectoral approach was performed. The rotator cuff was [intact/torn - repairable/torn - irreparable].

[For anatomic TSA: The humeral head was resected. The glenoid was prepared and a [cemented/uncemented] glenoid component was inserted. The humeral canal was prepared and a [stem] was inserted.]

[For reverse TSA: The glenoid was prepared and a baseplate with glenosphere was secured. The humeral cut was made and a reverse stem was inserted.]

Trial reduction showed excellent stability and range of motion. Final components were assembled. The subscapularis was repaired with [technique].

POSTOPERATIVE PLAN:
- Sling immobilization
- Passive ROM per protocol
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Shoulder Arthrodesis",
          description: "Template for shoulder fusion",
          category: "Shoulder Surgery",
          content: `PROCEDURE: Shoulder arthrodesis, [left/right] shoulder

INDICATION: [Failed arthroplasty/brachial plexus injury/severe bone loss]

FIXATION: [Plate/intramedullary device/external fixator]

PROCEDURE IN DETAIL:
Previous incision was utilized. The shoulder was exposed and all prosthetic components/remaining cartilage were removed.

The humeral and glenoid surfaces were prepared to bleeding bone. The shoulder was positioned in [degrees] of abduction, [degrees] of forward flexion, and [degrees] of internal rotation.

A [fixation device] was applied to achieve rigid fixation. Bone graft was [used/not used].

POSTOPERATIVE PLAN:
- Sling/brace for 12 weeks
- No motion allowed until fusion
- Serial X-rays to monitor healing
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },

        // SPINE SURGERIES
        {
          name: "Lumbar Microdiscectomy",
          description: "Template for lumbar disc herniation surgery",
          category: "Spine Surgery",
          content: `PROCEDURE: [Left/right] [level] lumbar microdiscectomy

INDICATION: Lumbar disc herniation with radiculopathy

LEVELS: [L3-4/L4-5/L5-S1]

PROCEDURE IN DETAIL:
The patient was positioned prone on a Jackson table. The [level] interspace was identified with fluoroscopy.

A midline incision was made. Subperiosteal dissection exposed the lamina. Using a microscope, a minimal laminotomy was performed.

The ligamentum flavum was removed and the nerve root was identified and protected. The disc herniation was identified and removed with pituitary rongeurs and curettes. The nerve root was decompressed and pulsatile.

The wound was irrigated and closed in layers.

POSTOPERATIVE PLAN:
- Mobilize same day
- No lifting >10 lbs for 6 weeks
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Lumbar Fusion",
          description: "Template for lumbar spinal fusion",
          category: "Spine Surgery",
          content: `PROCEDURE: [TLIF/PLIF/ALIF/posterolateral fusion] [levels]

INDICATION: [Degenerative disc disease/spondylolisthesis/stenosis]

LEVELS FUSED: [specify]

INSTRUMENTATION: [Manufacturer] pedicle screw system, [interbody cage if applicable]

PROCEDURE IN DETAIL:
[For posterior approach: Posterior midline incision, subperiosteal dissection, pedicle screws placed with fluoroscopic guidance]

[For TLIF: Laminectomy and facetectomy performed, disc space entered, discectomy completed, interbody cage packed with bone graft and inserted]

[For ALIF: Anterior retroperitoneal approach, disc removed, endplates prepared, cage inserted]

Compression/distraction applied. Final construct showed excellent alignment on fluoroscopy. Decortication and bone graft placement performed posterolaterally.

POSTOPERATIVE PLAN:
- Brace [if applicable]
- Physical therapy
- No BLT for 3 months
- Follow-up in 2 weeks with X-rays`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Cervical Fusion",
          description: "Template for cervical spine fusion",
          category: "Spine Surgery",
          content: `PROCEDURE: [ACDF/posterior cervical fusion] [levels]

INDICATION: [Cervical myelopathy/radiculopathy/instability]

LEVELS: [C3-4, C4-5, etc.]

PROCEDURE IN DETAIL:
[For ACDF: Right-sided transverse incision at [level]. Smith-Robinson approach. Discectomy performed at [levels]. Endplates prepared. [Cage type] with bone graft inserted. Plate applied with screws.]

[For posterior: Midline incision, lateral mass or pedicle screws placed at [levels]. Rods connected. Bone graft placed.]

Fluoroscopy confirmed excellent hardware position and alignment. Nerve monitoring remained stable throughout.

POSTOPERATIVE PLAN:
- Hard collar for [timeframe]
- No heavy lifting
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Laminectomy",
          description: "Template for spinal stenosis decompression",
          category: "Spine Surgery",
          content: `PROCEDURE: [Lumbar/cervical] laminectomy [levels]

INDICATION: Spinal stenosis with [neurogenic claudication/myelopathy]

LEVELS: [specify]

PROCEDURE IN DETAIL:
Midline incision centered over [levels]. Subperiosteal dissection exposed the lamina bilaterally.

Laminectomy was performed from [inferior level] to [superior level] using rongeurs and high-speed burr. The ligamentum flavum was removed. Bilateral decompression of the nerve roots and dural sac was performed.

Foraminotomies were performed as needed. The dural sac and nerve roots were well-decompressed and pulsatile.

The wound was irrigated and closed in layers over a drain.

POSTOPERATIVE PLAN:
- Mobilize post-op day 1
- Brace [if applicable]
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Vertebroplasty/Kyphoplasty",
          description: "Template for vertebral compression fracture",
          category: "Spine Surgery",
          content: `PROCEDURE: [Vertebroplasty/kyphoplasty] [level(s)]

INDICATION: Painful vertebral compression fracture

LEVELS TREATED: [specify]

PROCEDURE IN DETAIL:
The patient was positioned prone. Under fluoroscopic guidance, [level] was identified.

[For kyphoplasty: Bilateral/unilateral transpedicular approach. Balloon tamps were inflated to restore vertebral height. Bone cement was prepared and injected under fluoroscopy.]

[For vertebroplasty: Transpedicular needles were placed. PMMA cement was prepared and carefully injected under continuous fluoroscopy.]

Final fluoroscopy showed excellent fill with no extravasation. The patient was monitored for [time] before mobilization.

POSTOPERATIVE PLAN:
- Mobilize as tolerated
- Brace [if applicable]
- Pain management
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },

        // HAND & WRIST SURGERIES
        {
          name: "Carpal Tunnel Release",
          description: "Template for carpal tunnel surgery",
          category: "Hand & Wrist Surgery",
          content: `PROCEDURE: [Open/endoscopic] carpal tunnel release, [left/right] wrist

INDICATION: Carpal tunnel syndrome

PROCEDURE IN DETAIL:
[For open: A longitudinal incision was made in line with the ulnar border of the ring finger. The palmar fascia was incised and the transverse carpal ligament was identified and divided under direct vision. Complete decompression of the median nerve was confirmed. The nerve was inspected and appeared healthy.]

[For endoscopic: Single portal was created and the endoscope was inserted. The transverse carpal ligament was divided under direct vision. Complete release was confirmed.]

The wound was irrigated and closed.

POSTOPERATIVE PLAN:
- Bulky dressing for 3-5 days
- Finger motion immediately
- Wrist motion after 1 week
- Return to full activity 4-6 weeks
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Trigger Finger Release",
          description: "Template for trigger finger surgery",
          category: "Hand & Wrist Surgery",
          content: `PROCEDURE: Trigger finger release, [left/right] [finger] finger

INDICATION: Trigger finger, stenosing tenosynovitis

PROCEDURE IN DETAIL:
A transverse incision was made over the [A1 pulley]. The neurovascular bundles were identified and protected.

The A1 pulley was divided longitudinally under direct vision. The flexor tendons were inspected and glided freely. The A2 pulley was preserved.

Complete release was confirmed with full passive flexion without catching.

The wound was irrigated and closed.

POSTOPERATIVE PLAN:
- Immediate finger motion
- Soft dressing
- Return to normal activities as tolerated
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "ORIF Hand Fracture",
          description: "Template for hand fracture fixation",
          category: "Hand & Wrist Surgery",
          content: `PROCEDURE: ORIF [metacarpal/phalangeal] fracture, [left/right] hand

FRACTURE: [Location and type]

FIXATION: [K-wires/plate and screws/screws only]

PROCEDURE IN DETAIL:
A [dorsal/volar] approach was utilized over the [location]. The fracture was exposed and reduced under direct vision.

[Fixation method] was used to achieve stable fixation. Fluoroscopy confirmed anatomic reduction and appropriate hardware position.

Range of motion was tested and found to be excellent with stable fixation.

The wound was closed and a splint was applied.

POSTOPERATIVE PLAN:
- Splint for [timeframe]
- Early motion protocol
- Hand therapy
- Follow-up in 1 week`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Dupuytren's Contracture Release",
          description: "Template for Dupuytren's fasciectomy",
          category: "Hand & Wrist Surgery",
          content: `PROCEDURE: [Partial/total] palmar fasciectomy, [left/right] hand

INDICATION: Dupuytren's contracture

FINGERS INVOLVED: [specify]

PROCEDURE IN DETAIL:
Zigzag incisions were made over the involved [ray(s)]. The neurovascular bundles were carefully identified and protected throughout.

The diseased fascia was excised from the palm and involved finger(s). Care was taken to preserve the neurovascular bundles. Complete release of the contracture was achieved.

[Skin closure was performed/Z-plasty was performed to lengthen the skin]

A bulky hand dressing and splint were applied.

POSTOPERATIVE PLAN:
- Splint for 5-7 days
- Hand therapy for ROM and edema
- Night splinting for 3 months
- Follow-up in 1 week`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },

        // FOOT & ANKLE SURGERIES
        {
          name: "Ankle Arthroscopy",
          description: "Template for ankle arthroscopic procedures",
          category: "Foot & Ankle Surgery",
          content: `PROCEDURE: Ankle arthroscopy, [left/right] ankle

INDICATION: [Osteochondral lesion/impingement/synovitis]

PROCEDURE IN DETAIL:
Standard portals were established:
- Anteromedial portal
- Anterolateral portal

Diagnostic examination revealed:
- Tibiotalar joint: [findings]
- Talus: [findings]
- Tibia: [findings]
- Syndesmosis: [findings]

[Specific interventions: debridement, microfracture, loose body removal, synovectomy]

The joint was thoroughly irrigated. Portal sites were closed.

POSTOPERATIVE PLAN:
- Splint/boot
- Weight bearing [as tolerated/restricted]
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Bunion Correction",
          description: "Template for hallux valgus correction",
          category: "Foot & Ankle Surgery",
          content: `PROCEDURE: [Austin/Chevron/Scarf/Lapidus] bunionectomy, [left/right] foot

INDICATION: Hallux valgus deformity

PROCEDURE IN DETAIL:
A medial incision was made over the first MTP joint. The medial eminence was exposed and resected.

[For Austin/Chevron: A V-shaped osteotomy was made in the metatarsal head and shifted laterally. Fixed with [screws/pins].]

[For Scarf: A Z-shaped osteotomy was performed in the metatarsal shaft, shifted laterally, and fixed with screws.]

[For Lapidus: First TMT joint was prepared and fused with [plate/screws].]

The capsule was [imbricated/reefed]. Final alignment was excellent. The wound was closed and a compressive dressing applied.

POSTOPERATIVE PLAN:
- Post-op shoe/boot
- Weight bearing [status]
- Physical therapy after 6 weeks
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Ankle Fracture ORIF",
          description: "Template for ankle fracture fixation",
          category: "Foot & Ankle Surgery",
          content: `PROCEDURE: ORIF ankle fracture, [left/right] ankle

FRACTURE PATTERN: [Weber A/B/C, bimalleolar/trimalleolar]

FIXATION: [Plates and screws for lateral/medial malleolus, screw for posterior malleolus]

PROCEDURE IN DETAIL:
[For lateral malleolus: Lateral incision, fracture reduced, plate applied]
[For medial malleolus: Medial incision, fracture reduced, screws/tension band applied]
[For posterior malleolus: Fixed with [anterior/posterior] screws]

Fluoroscopy confirmed anatomic reduction and stable fixation. Syndesmosis was [stable/unstable - fixed with screw].

The wounds were closed and a splint was applied.

POSTOPERATIVE PLAN:
- Non-weight bearing for 6 weeks
- Splint → boot at 2 weeks
- Physical therapy after fracture healing
- Follow-up in 2 weeks with X-rays`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Achilles Tendon Repair",
          description: "Template for Achilles rupture repair",
          category: "Foot & Ankle Surgery",
          content: `PROCEDURE: [Open/percutaneous] Achilles tendon repair, [left/right]

INDICATION: Achilles tendon rupture

PROCEDURE IN DETAIL:
[For open: Posteromedial incision was made. The paratenon was opened and the rupture was identified at [location]. The tendon ends were debrided and repaired with [Krackow/modified Kessler] technique using #2 non-absorbable suture. The repair was augmented with [FHL transfer/turndown flap/graft].]

[For percutaneous: Multiple small incisions were used. The tendon was repaired using a [technique] with special instruments.]

The repair was tensioned with the foot in plantarflexion. The paratenon was closed. A splint was applied with the foot in plantarflexion.

POSTOPERATIVE PLAN:
- NWB in plantarflexion splint for 2 weeks
- Transition to boot with progressive dorsiflexion
- Physical therapy after 6 weeks
- Return to activity at 4-6 months
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },

        // ELBOW SURGERIES
        {
          name: "Elbow Arthroscopy",
          description: "Template for elbow arthroscopic procedures",
          category: "Elbow Surgery",
          content: `PROCEDURE: Elbow arthroscopy, [left/right] elbow

INDICATION: [Osteophytes/loose bodies/lateral epicondylitis/OCD]

PROCEDURE IN DETAIL:
The patient was positioned [supine/lateral/prone] with the arm over a bolster. Landmarks were marked.

Portals established:
- Proximal anterolateral portal
- Proximal anteromedial portal
- [Additional portals as needed]

Examination revealed:
- Radiocapitellar joint: [findings]
- Ulnohumeral joint: [findings]
- Coronoid/olecranon fossae: [findings]

[Interventions: debridement, loose body removal, osteophyte excision, synovectomy]

Ulnar nerve function was assessed after portal placement and at case conclusion - intact.

POSTOPERATIVE PLAN:
- Sling for comfort
- Early ROM
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Elbow Fracture ORIF",
          description: "Template for elbow fracture fixation",
          category: "Elbow Surgery",
          content: `PROCEDURE: ORIF [olecranon/radial head/distal humerus] fracture, [left/right] elbow

FRACTURE TYPE: [Classification]

FIXATION: [Tension band/plate/screws]

PROCEDURE IN DETAIL:
[For olecranon: Posterior approach, fracture reduced, tension band wiring/plate fixation]
[For radial head: Lateral approach, fracture reduced and fixed with screws/plate, or radial head arthroplasty]
[For distal humerus: Posterior approach with olecranon osteotomy, dual plating of columns]

Fluoroscopy confirmed anatomic reduction and stable fixation. Range of motion was tested and found acceptable.

[If olecranon osteotomy: Osteotomy was repaired with tension band]

The wound was closed and a splint was applied.

POSTOPERATIVE PLAN:
- Splint for [timeframe]
- Early ROM protocol
- Physical therapy
- Follow-up in 1 week`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "Tennis/Golfer's Elbow Release",
          description: "Template for lateral/medial epicondylitis surgery",
          category: "Elbow Surgery",
          content: `PROCEDURE: [Lateral/medial] epicondyle debridement, [left/right] elbow

INDICATION: [Lateral/medial] epicondylitis refractory to conservative treatment

PROCEDURE IN DETAIL:
A [lateral/medial] incision was made over the epicondyle. The [ECRB/flexor-pronator mass] origin was identified.

The degenerative tendinous tissue was debrided. The underlying bone was lightly decorticated with a burr. The [ECRB/flexor] was repaired with absorbable sutures.

The ulnar nerve was [identified and protected/not visualized] on the medial side.

The wound was irrigated and closed.

POSTOPERATIVE PLAN:
- Sling for comfort 1 week
- Early gentle ROM
- No strengthening for 12 weeks
- Physical therapy
- Follow-up in 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },

        // GENERAL ORTHOPEDIC
        {
          name: "Fracture Closed Reduction",
          description: "Template for closed fracture management",
          category: "Trauma Surgery",
          content: `PROCEDURE: Closed reduction and immobilization, [location] fracture

FRACTURE: [Description and classification]

PROCEDURE IN DETAIL:
Pre-reduction X-rays showed [description]. The patient received [anesthesia type].

Closed reduction was performed using [technique]. Post-reduction X-rays showed [acceptable/anatomic] alignment with [measurements].

Neurovascular exam remained intact throughout. A [cast/splint] was applied in [position].

POSTOPERATIVE PLAN:
- [Weight bearing status]
- Elevation and ice
- Follow-up in 1 week with X-rays
- Cast change at 2 weeks`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        },
        {
          name: "General Consultation",
          description: "Template for orthopedic consultation",
          category: "General Orthopedics",
          content: `CHIEF COMPLAINT: [Patient's main concern]

HISTORY OF PRESENT ILLNESS:
[Detailed description of symptoms, onset, duration, aggravating/relieving factors]

PAST MEDICAL HISTORY: [Relevant conditions]

MEDICATIONS: [Current medications]

ALLERGIES: [Drug allergies]

PHYSICAL EXAMINATION:
General: [Well-appearing, in no acute distress]
[Affected area]: 
- Inspection: [findings]
- Palpation: [findings]
- Range of motion: [findings]
- Strength: [findings]
- Neurovascular: [findings]
- Special tests: [findings]

IMAGING REVIEW: [X-ray/MRI/CT findings]

ASSESSMENT:
[Diagnosis]

PLAN:
1. [Treatment recommendations]
2. [Medications prescribed]
3. [Therapy/injections]
4. [Surgical planning if applicable]
5. Follow-up [timeframe]`,
          userId: null,
          isDefault: true,
          profileId: null,
          isCustom: false
        }
      ];
      
      // Create system templates
      for (const template of systemTemplates) {
        await this.createTemplate(template);
      }
      
      console.log('System templates initialized successfully');
    } catch (error) {
      console.error('Error initializing system templates:', error);
    }
  }

  // SOAP Notes implementation
  async getSoapNote(id: string): Promise<SoapNote | undefined> {
    if (!db) return undefined;
    
    try {
      const doc = await db.collection('soapNotes').doc(id).get();
      if (!doc.exists) return undefined;
      
      return { id, ...doc.data() } as SoapNote;
    } catch (error) {
      console.error('Error getting SOAP note:', error);
      return undefined;
    }
  }

  async getSoapNoteBySession(sessionId: string): Promise<SoapNote | undefined> {
    if (!db) return undefined;
    
    try {
      const snapshot = await db.collection('soapNotes')
        .where('sessionId', '==', sessionId)
        .limit(1)
        .get();
      
      if (snapshot.empty) return undefined;
      
      const doc = snapshot.docs[0];
      return { id: doc.id, ...doc.data() } as SoapNote;
    } catch (error) {
      console.error('Error getting SOAP note by session:', error);
      return undefined;
    }
  }

  async getSoapNotesByPatient(patientId: string): Promise<SoapNote[]> {
    if (!db) return [];
    
    try {
      // Remove orderBy to avoid Firestore composite index requirement
      // Sort in memory instead to maintain same functionality
      const snapshot = await db.collection('soapNotes')
        .where('patientId', '==', patientId)
        .get();
      
      const soapNotes = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as SoapNote[];
      
      // Sort by createdAt descending in memory
      return soapNotes.sort((a, b) => {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();
        return dateB - dateA; // Descending order (newest first)
      });
    } catch (error) {
      console.error('Error getting SOAP notes by patient:', error);
      return [];
    }
  }

  async getSoapNotesByUser(userId: string): Promise<SoapNote[]> {
    if (!db) return [];
    
    try {
      const snapshot = await db.collection('soapNotes')
        .where('userId', '==', userId)
        .get();
      
      const soapNotes = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as SoapNote[];
      
      // Sort by createdAt descending in memory (newest first)
      return soapNotes.sort((a, b) => {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();
        return dateB - dateA;
      });
    } catch (error) {
      console.error('Error getting SOAP notes by user:', error);
      return [];
    }
  }

  async createSoapNote(soapNote: InsertSoapNote): Promise<SoapNote> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId().toString();
      const soapNoteData = {
        ...soapNote,
        id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      
      console.log('Creating SOAP note in Firebase with data:', soapNoteData);
      await db.collection('soapNotes').doc(id).set(soapNoteData);
      console.log('SOAP note created successfully in Firebase with ID:', id);
      return soapNoteData as SoapNote;
    } catch (error) {
      console.error('Error creating SOAP note:', error);
      throw error;
    }
  }

  async updateSoapNote(id: string, updates: Partial<SoapNote>): Promise<SoapNote | undefined> {
    if (!db) return undefined;
    
    try {
      // Use Firebase transaction for atomicity
      const result = await db.runTransaction(async (transaction) => {
        // Get current note to check if locked and for versioning
        const noteRef = db.collection('soapNotes').doc(id);
        const noteDoc = await transaction.get(noteRef);
        
        if (!noteDoc.exists) {
          throw new Error(`SOAP note ${id} not found for update`);
        }
        
        const currentNote = { id, ...noteDoc.data() } as SoapNote;
        
        // Enforce locking - reject updates to locked notes
        if (currentNote.isLocked) {
          throw new Error('Cannot update locked SOAP note. Note has been signed and is immutable.');
        }
        
        // Check if content has changed to determine versioning
        const hasContentChanged = this.hasContentChanged(currentNote, updates);
        const newVersion = hasContentChanged ? (currentNote.version || 1) + 1 : currentNote.version || 1;
        
        const updateData = {
          ...updates,
          version: newVersion,
          updatedAt: new Date() // Use Date object for Firestore Timestamp
        };
        
        // Update the note within transaction
        transaction.update(noteRef, updateData);
        
        // Create version record if content changed - within transaction
        if (hasContentChanged) {
          const versionId = this.generateId();
          const versionRef = db.collection('soapNoteVersions').doc(versionId);
          
          transaction.set(versionRef, {
            id: versionId,
            noteId: id,
            version: newVersion,
            subjective: updates.subjective || currentNote.subjective,
            objective: updates.objective || currentNote.objective,
            assessment: updates.assessment || currentNote.assessment,
            plan: updates.plan || currentNote.plan,
            changeReason: 'Content update',
            changedBy: updates.userId || currentNote.userId,
            createdAt: new Date()
          });
        }
        
        return { hasContentChanged, newVersion, currentNote, sections: this.getModifiedSections(currentNote, updates) };
      });
      
      // Audit content change outside of transaction
      if (result.hasContentChanged) {
        await auditLogger.logAction({
          action: 'UPDATE',
          resourceType: 'soap_note',
          resourceId: id,
          userId: updates.userId,
          details: {
            version_created: result.newVersion,
            content_changed: true,
            sections_modified: result.sections,
          },
        });
      }
      
      // Return updated document
      return this.getSoapNote(id);
    } catch (error) {
      console.error('Error updating SOAP note:', error);
      throw error;
    }
  }

  // SOAP Note Versioning Implementation
  async getSoapNoteVersions(noteId: string): Promise<SoapNoteVersion[]> {
    if (!db) return [];
    
    try {
      const snapshot = await db.collection('soapNoteVersions')
        .where('noteId', '==', noteId)
        .get();
      
      const versions = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SoapNoteVersion));
      return versions.sort((a, b) => b.version - a.version);
    } catch (error) {
      console.error('Error getting SOAP note versions:', error);
      return [];
    }
  }

  async createSoapNoteVersion(version: InsertSoapNoteVersion): Promise<SoapNoteVersion> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const versionData = {
        ...version,
        id,
        createdAt: new Date()
      };
      
      await db.collection('soapNoteVersions').doc(id).set(versionData);
      return versionData as SoapNoteVersion;
    } catch (error) {
      console.error('Error creating SOAP note version:', error);
      throw error;
    }
  }

  async getSoapNoteVersion(noteId: string, version: number): Promise<SoapNoteVersion | undefined> {
    if (!db) return undefined;
    
    try {
      const snapshot = await db.collection('soapNoteVersions')
        .where('noteId', '==', noteId)
        .where('version', '==', version)
        .limit(1)
        .get();
      
      if (snapshot.empty) return undefined;
      const doc = snapshot.docs[0];
      return { id: doc.id, ...doc.data() } as SoapNoteVersion;
    } catch (error) {
      console.error('Error getting SOAP note version:', error);
      return undefined;
    }
  }

  // Electronic Signature Implementation
  async signSoapNote(noteId: string, userId: string, signature: string): Promise<SoapNote | undefined> {
    if (!db) return undefined;
    
    try {
      // Use Firebase transaction for atomic signature operation
      const result = await db.runTransaction(async (transaction) => {
        const noteRef = db.collection('soapNotes').doc(noteId);
        const noteDoc = await transaction.get(noteRef);
        
        if (!noteDoc.exists) {
          throw new Error('SOAP note not found for signing');
        }
        
        const currentNote = { id: noteId, ...doc.data() } as SoapNote;
        
        if (currentNote.isLocked) {
          throw new Error('SOAP note is already signed and locked');
        }
        
        // Create cryptographic signature hash
        const noteContent = `${currentNote.subjective}|${currentNote.objective}|${currentNote.assessment}|${currentNote.plan}`;
        const timestamp = new Date();
        const signatureData = {
          content: noteContent,
          signer: userId,
          timestamp: timestamp.toISOString(),
          version: currentNote.version || 1
        };
        
        // Generate integrity hash (in production, use proper HMAC with secret key)
        const crypto = await import('crypto');
        const signatureHash = crypto.createHash('sha256')
          .update(JSON.stringify(signatureData))
          .digest('hex');
        
        const updateData = {
          status: 'signed',
          signedAt: timestamp, // Use Date object for Firestore Timestamp
          signedBy: userId,
          // Store signature metadata, not raw signature
          signatureHash,
          signatureTimestamp: timestamp.toISOString(),
          signatureVersion: currentNote.version || 1,
          isLocked: true,
          lockedAt: timestamp,
          updatedAt: timestamp
        };
        
        // Atomic update within transaction
        transaction.update(noteRef, updateData);
        
        return { signatureHash, version: currentNote.version || 1 };
      });
      
      // Audit the signature event outside of transaction
      await auditLogger.logAction({
        action: 'SIGN',
        resourceType: 'soap_note',
        resourceId: noteId,
        userId,
        details: {
          signature_applied: true,
          note_locked: true,
          signature_hash: result.signatureHash.substring(0, 8) + '...', // Log partial hash only
          version_signed: result.version,
        },
      });
      
      console.log(`[E-SIGNATURE] SOAP note ${noteId} signed by user ${userId}`);
      return this.getSoapNote(noteId);
    } catch (error) {
      console.error('Error signing SOAP note:', error);
      throw error;
    }
  }

  async lockSoapNote(noteId: string): Promise<SoapNote | undefined> {
    if (!db) return undefined;
    
    try {
      const updateData = {
        isLocked: true,
        lockedAt: new Date(),
        updatedAt: new Date()
      };
      
      await db.collection('soapNotes').doc(noteId).update(updateData);
      return this.getSoapNote(noteId);
    } catch (error) {
      console.error('Error locking SOAP note:', error);
      return undefined;
    }
  }

  // Billing Analysis Implementation
  async getBillingAnalysis(noteId: string): Promise<BillingAnalysis | undefined> {
    if (!db) return undefined;
    
    try {
      const snapshot = await db.collection('billingAnalysis')
        .where('noteId', '==', noteId)
        .limit(1)
        .get();
      
      if (snapshot.empty) return undefined;
      const doc = snapshot.docs[0];
      return { id: doc.id, ...doc.data() } as BillingAnalysis;
    } catch (error) {
      console.error('Error getting billing analysis:', error);
      return undefined;
    }
  }

  async getBillingAnalysesByPatient(patientId: string): Promise<BillingAnalysis[]> {
    if (!db) return [];
    
    try {
      const snapshot = await db.collection('billingAnalysis')
        .where('patientId', '==', patientId)
        .get();
      
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as BillingAnalysis));
    } catch (error) {
      console.error('Error getting billing analyses by patient:', error);
      return [];
    }
  }

  async createBillingAnalysis(analysis: InsertBillingAnalysis): Promise<BillingAnalysis> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const analysisData = {
        ...analysis,
        id,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      
      await db.collection('billingAnalysis').doc(id).set(analysisData);
      return analysisData as BillingAnalysis;
    } catch (error) {
      console.error('Error creating billing analysis:', error);
      throw error;
    }
  }

  async updateBillingAnalysis(id: string, updates: Partial<BillingAnalysis>): Promise<BillingAnalysis | undefined> {
    if (!db) return undefined;
    
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date()
      };
      
      await db.collection('billingAnalysis').doc(id).update(updateData);
      return this.getBillingAnalysis(id);
    } catch (error) {
      console.error('Error updating billing analysis:', error);
      return undefined;
    }
  }

  async generateBillingAnalysis(noteId: string, patientId: string, content: string): Promise<BillingAnalysis> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      // Check if analysis already exists for this note
      const existing = await this.getBillingAnalysis(noteId);
      if (existing) {
        return existing;
      }

      // Generate basic billing analysis structure
      const analysis: InsertBillingAnalysis = {
        noteId,
        patientId,
        cptCodes: [], // Will be populated by AI service
        icd10Codes: [], // Will be populated by AI service
        emLevel: 'unknown', // Will be determined by AI service
        complexity: 'low', // Default, will be updated by AI
        rvu: 0, // Will be calculated based on codes
        recommendedLevel: 'unknown',
        compliance: {
          missingElements: [],
          recommendations: [],
          riskLevel: 'low'
        },
        mtusCompliance: {
          pathwayAlignment: 'unknown',
          utilizationStatus: 'compliant',
          priorAuthRequired: false,
          recommendations: []
        },
        revenueOptimization: {
          currentValue: 0,
          optimizedValue: 0,
          potentialIncrease: 0,
          recommendations: []
        }
      };

      return await this.createBillingAnalysis(analysis);
    } catch (error) {
      console.error('Error generating billing analysis:', error);
      throw error;
    }
  }

  // Medical Coding Reference Implementation
  async getCptCode(code: string): Promise<CptCode | undefined> {
    if (!db) return undefined;
    
    try {
      const doc = await db.collection('cptCodes').doc(code).get();
      if (!doc.exists) return undefined;
      
      return { id: code, ...doc.data() } as CptCode;
    } catch (error) {
      console.error('Error getting CPT code:', error);
      return undefined;
    }
  }

  async getIcd10Code(code: string): Promise<Icd10Code | undefined> {
    if (!db) return undefined;
    
    try {
      const doc = await db.collection('icd10Codes').doc(code).get();
      if (!doc.exists) return undefined;
      
      return { id: code, ...doc.data() } as Icd10Code;
    } catch (error) {
      console.error('Error getting ICD-10 code:', error);
      return undefined;
    }
  }

  async searchCptCodes(query: string): Promise<CptCode[]> {
    if (!db) return [];
    
    try {
      // Simple text search in Firebase - in production, use more advanced search
      const snapshot = await db.collection('cptCodes')
        .where('shortDescription', '>=', query.toLowerCase())
        .where('shortDescription', '<=', query.toLowerCase() + '')
        .limit(20)
        .get();
      
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as CptCode));
    } catch (error) {
      console.error('Error searching CPT codes:', error);
      return [];
    }
  }

  async searchIcd10Codes(query: string): Promise<Icd10Code[]> {
    if (!db) return [];
    
    try {
      // Simple text search in Firebase - in production, use more advanced search
      const snapshot = await db.collection('icd10Codes')
        .where('shortDescription', '>=', query.toLowerCase())
        .where('shortDescription', '<=', query.toLowerCase() + '')
        .limit(20)
        .get();
      
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Icd10Code));
    } catch (error) {
      console.error('Error searching ICD-10 codes:', error);
      return [];
    }
  }

  // Helper methods for SOAP note versioning and auditing
  private hasContentChanged(current: SoapNote, updates: Partial<SoapNote>): boolean {
    return !!(
      (updates.subjective && updates.subjective !== current.subjective) ||
      (updates.objective && updates.objective !== current.objective) ||
      (updates.assessment && updates.assessment !== current.assessment) ||
      (updates.plan && updates.plan !== current.plan)
    );
  }
  
  private getModifiedSections(current: SoapNote, updates: Partial<SoapNote>): string[] {
    const modified: string[] = [];
    if (updates.subjective && updates.subjective !== current.subjective) modified.push('subjective');
    if (updates.objective && updates.objective !== current.objective) modified.push('objective');
    if (updates.assessment && updates.assessment !== current.assessment) modified.push('assessment');
    if (updates.plan && updates.plan !== current.plan) modified.push('plan');
    return modified;
  }
  
  // Signature verification method
  async verifySoapNoteSignature(noteId: string): Promise<boolean> {
    if (!db) return false;
    
    try {
      const note = await this.getSoapNote(noteId);
      if (!note || !note.signatureHash || !note.isLocked) {
        return false;
      }
      
      // Recreate signature hash to verify integrity
      const noteContent = `${note.subjective}|${note.objective}|${note.assessment}|${note.plan}`;
      const signatureData = {
        content: noteContent,
        signer: note.signedBy,
        timestamp: note.signatureTimestamp,
        version: note.signatureVersion
      };
      
      const crypto = await import('crypto');
      const expectedHash = crypto.createHash('sha256')
        .update(JSON.stringify(signatureData))
        .digest('hex');
      
      return expectedHash === note.signatureHash;
    } catch (error) {
      console.error('Error verifying SOAP note signature:', error);
      return false;
    }
  }

  // Contract Management Methods
  async getContractTemplate(id: string): Promise<ContractTemplate | undefined> {
    if (!db) return undefined;
    
    try {
      const doc = await db.collection('contractTemplates').doc(id).get();
      if (!doc.exists) return undefined;
      return { id: doc.id, ...doc.data() } as ContractTemplate;
    } catch (error) {
      console.error('Error getting contract template:', error);
      return undefined;
    }
  }

  async getActiveContractByType(type: string): Promise<ContractTemplate | undefined> {
    if (!db) return undefined;
    
    try {
      // Simplified query to avoid composite index requirement
      const snapshot = await db.collection('contractTemplates')
        .where('type', '==', type)
        .where('isActive', '==', true)
        .limit(1)
        .get();
      
      if (snapshot.empty) return undefined;
      const doc = snapshot.docs[0];
      return { id: doc.id, ...doc.data() } as ContractTemplate;
    } catch (error) {
      console.error('Error getting active contract by type:', error);
      return undefined;
    }
  }

  async createContractTemplate(template: InsertContractTemplate): Promise<ContractTemplate> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const contractData = {
        ...template,
        id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      
      await db.collection('contractTemplates').doc(id).set(contractData);
      return contractData as ContractTemplate;
    } catch (error) {
      console.error('Error creating contract template:', error);
      throw error;
    }
  }

  async updateContractTemplate(id: string, updates: Partial<InsertContractTemplate>): Promise<ContractTemplate | undefined> {
    if (!db) return undefined;
    
    try {
      const updateData = {
        ...updates,
        updatedAt: new Date(),
      };
      
      await db.collection('contractTemplates').doc(id).update(updateData);
      return this.getContractTemplate(id);
    } catch (error) {
      console.error('Error updating contract template:', error);
      throw error;
    }
  }

  async recordContractAcceptance(acceptance: InsertContractAcceptance): Promise<ContractAcceptance> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const acceptanceData = {
        ...acceptance,
        id,
        createdAt: new Date(),
      };
      
      await db.collection('contractAcceptances').doc(id).set(acceptanceData);
      
      // Log the contract acceptance for audit purposes
      await auditLogger.logAction({
        userId: acceptance.userId,
        action: 'CONTRACT_ACCEPTED',
        entityType: 'contract',
        entityId: acceptance.contractTemplateId,
        details: {
          contractType: acceptance.contractType,
          contractVersion: acceptance.contractVersion,
          ipAddress: acceptance.ipAddress,
          userAgent: acceptance.userAgent,
        },
      });
      
      return acceptanceData as ContractAcceptance;
    } catch (error) {
      console.error('Error recording contract acceptance:', error);
      throw error;
    }
  }

  async getUserContractAcceptances(userId: string): Promise<ContractAcceptance[]> {
    if (!db) return [];
    
    try {
      const snapshot = await db.collection('contractAcceptances')
        .where('userId', '==', userId)
        .where('isValid', '==', true)
        .get();
      
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ContractAcceptance));
    } catch (error) {
      console.error('Error getting user contract acceptances:', error);
      return [];
    }
  }

  async hasUserAcceptedContract(userId: string, contractType: string, requiredVersion?: string): Promise<boolean> {
    if (!db) return false;
    
    try {
      let query = db.collection('contractAcceptances')
        .where('userId', '==', userId)
        .where('contractType', '==', contractType)
        .where('isValid', '==', true);
      
      if (requiredVersion) {
        query = query.where('contractVersion', '==', requiredVersion);
      }
      
      const snapshot = await query.limit(1).get();
      return !snapshot.empty;
    } catch (error) {
      console.error('Error checking contract acceptance:', error);
      return false;
    }
  }

  async getRequiredContractsForUser(userId: string): Promise<ContractTemplate[]> {
    if (!db) return [];
    
    try {
      // Get all active contract templates
      const snapshot = await db.collection('contractTemplates')
        .where('isActive', '==', true)
        .get();
      
      const allContracts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ContractTemplate));
      
      // Filter contracts that the user hasn't accepted yet
      const requiredContracts: ContractTemplate[] = [];
      
      for (const contract of allContracts) {
        const hasAccepted = await this.hasUserAcceptedContract(userId, contract.type, contract.version);
        if (!hasAccepted) {
          requiredContracts.push(contract);
        }
      }
      
      return requiredContracts;
    } catch (error) {
      console.error('Error getting required contracts:', error);
      return [];
    }
  }

  async invalidateContractAcceptance(acceptanceId: string): Promise<boolean> {
    if (!db) return false;
    
    try {
      await db.collection('contractAcceptances').doc(acceptanceId).update({
        isValid: false,
        invalidatedAt: new Date(),
      });
      return true;
    } catch (error) {
      console.error('Error invalidating contract acceptance:', error);
      return false;
    }
  }

  async createContractVersion(version: InsertContractVersion): Promise<ContractVersion> {
    if (!db) throw new Error('Firebase not configured');
    
    try {
      const id = this.generateId();
      const versionData = {
        ...version,
        id,
        createdAt: new Date(),
      };
      
      await db.collection('contractVersions').doc(id).set(versionData);
      return versionData as ContractVersion;
    } catch (error) {
      console.error('Error creating contract version:', error);
      throw error;
    }
  }

  async getContractVersions(contractTemplateId: string): Promise<ContractVersion[]> {
    if (!db) return [];
    
    try {
      const snapshot = await db.collection('contractVersions')
        .where('contractTemplateId', '==', contractTemplateId)
        .orderBy('createdAt', 'desc')
        .get();
      
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ContractVersion));
    } catch (error) {
      console.error('Error getting contract versions:', error);
      return [];
    }
  }
}

// Create a custom constructor that initializes templates
class FirebaseStorageWithTemplates extends FirebaseStorage {
  constructor() {
    super();
    // Force reinitialize system templates if FORCE_TEMPLATE_INIT env var is set
    // This ensures new templates replace old ones during migration
    const forceInit = process.env.FORCE_TEMPLATE_INIT === 'true';
    this.initializeSystemTemplates(forceInit);
  }
}

// Use Firebase if configured, otherwise fall back to memory storage
export const storage = db ? new FirebaseStorageWithTemplates() : new MemoryStorage();