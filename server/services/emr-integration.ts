import axios, { AxiosInstance } from 'axios';
// Temporarily disabled database operations until Firebase migration is complete
import { storage } from '../storage';
import type { EmrConnection, EmrSyncLog, FhirEncounter } from '@shared/schema';

export interface FHIRPatient {
  resourceType: 'Patient';
  id: string;
  identifier?: Array<{
    use?: string;
    type?: {
      coding?: Array<{
        system?: string;
        code?: string;
        display?: string;
      }>;
    };
    system?: string;
    value: string;
  }>;
  active?: boolean;
  name?: Array<{
    use?: string;
    family?: string;
    given?: string[];
  }>;
  telecom?: Array<{
    system?: string;
    value?: string;
    use?: string;
  }>;
  gender?: 'male' | 'female' | 'other' | 'unknown';
  birthDate?: string;
  address?: Array<{
    use?: string;
    line?: string[];
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  }>;
}

export interface FHIREncounter {
  resourceType: 'Encounter';
  id: string;
  identifier?: Array<{
    system?: string;
    value: string;
  }>;
  status: 'planned' | 'arrived' | 'triaged' | 'in-progress' | 'onleave' | 'finished' | 'cancelled';
  class: {
    system?: string;
    code: string;
    display?: string;
  };
  type?: Array<{
    coding?: Array<{
      system?: string;
      code?: string;
      display?: string;
    }>;
  }>;
  subject: {
    reference: string;
    display?: string;
  };
  participant?: Array<{
    type?: Array<{
      coding?: Array<{
        system?: string;
        code?: string;
        display?: string;
      }>;
    }>;
    individual?: {
      reference: string;
      display?: string;
    };
  }>;
  period?: {
    start?: string;
    end?: string;
  };
  location?: Array<{
    location: {
      reference: string;
      display?: string;
    };
    status?: string;
  }>;
  serviceProvider?: {
    reference: string;
    display?: string;
  };
}

export interface FHIRObservation {
  resourceType: 'Observation';
  id: string;
  status: 'registered' | 'preliminary' | 'final' | 'amended' | 'corrected' | 'cancelled';
  category?: Array<{
    coding?: Array<{
      system?: string;
      code?: string;
      display?: string;
    }>;
  }>;
  code: {
    coding?: Array<{
      system?: string;
      code?: string;
      display?: string;
    }>;
    text?: string;
  };
  subject: {
    reference: string;
    display?: string;
  };
  encounter?: {
    reference: string;
  };
  effectiveDateTime?: string;
  valueString?: string;
  valueQuantity?: {
    value?: number;
    unit?: string;
    system?: string;
    code?: string;
  };
  component?: Array<{
    code: {
      coding?: Array<{
        system?: string;
        code?: string;
        display?: string;
      }>;
    };
    valueString?: string;
    valueQuantity?: {
      value?: number;
      unit?: string;
    };
  }>;
}

export class EMRIntegrationService {
  private connections: Map<number, AxiosInstance> = new Map();

  // EMR System Configurations
  private emrConfigs = {
    epic: {
      name: 'Epic Systems',
      baseUrl: 'https://fhir.epic.com/interconnect-fhir-oauth',
      tokenEndpoint: '/oauth2/token',
      fhirVersion: 'R4',
      scopes: ['patient/Patient.read', 'patient/Encounter.read', 'patient/Observation.read']
    },
    cerner: {
      name: 'Oracle Cerner',
      baseUrl: 'https://fhir-ehr-code.cerner.com/r4',
      tokenEndpoint: '/token',
      fhirVersion: 'R4',
      scopes: ['patient/Patient.read', 'patient/Encounter.read', 'patient/Observation.read']
    },
    allscripts: {
      name: 'Allscripts',
      baseUrl: 'https://fhir.allscripts.com/r4',
      tokenEndpoint: '/oauth/token',
      fhirVersion: 'R4',
      scopes: ['patient/Patient.read', 'patient/Encounter.read', 'patient/Observation.read']
    },
    athenahealth: {
      name: 'athenahealth',
      baseUrl: 'https://api.athenahealth.com/fhir/r4',
      tokenEndpoint: '/oauth2/v1/token',
      fhirVersion: 'R4',
      scopes: ['patient/Patient.read', 'patient/Encounter.read', 'patient/Observation.read']
    }
  };

  constructor() {
    this.initializeConnections();
  }

  private async initializeConnections() {
    try {
      // Skip database initialization for now - Firebase doesn't have drizzle setup
      console.log('EMR connections initialized (Firebase mode)');
    } catch (error) {
      console.error('Failed to initialize EMR connections:', error);
    }
  }

  private async setupConnection(connection: EmrConnection) {
    try {
      const config = this.emrConfigs[connection.emrSystem as keyof typeof this.emrConfigs];
      if (!config) {
        throw new Error(`Unsupported EMR system: ${connection.emrSystem}`);
      }

      const axiosInstance = axios.create({
        baseURL: connection.baseUrl || config.baseUrl,
        timeout: 30000,
        headers: {
          'Accept': 'application/fhir+json',
          'Content-Type': 'application/fhir+json',
        }
      });

      // Add token refresh interceptor
      axiosInstance.interceptors.request.use(async (config) => {
        const token = await this.getValidToken(connection);
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      });

      // Add response interceptor for error handling
      axiosInstance.interceptors.response.use(
        (response) => response,
        async (error) => {
          if (error.response?.status === 401) {
            // Token expired, try to refresh
            await this.refreshToken(connection);
            return axiosInstance.request(error.config);
          }
          return Promise.reject(error);
        }
      );

      this.connections.set(connection.id, axiosInstance);
    } catch (error) {
      console.error(`Failed to setup connection for ${connection.connectionName}:`, error);
    }
  }

  private async getValidToken(connection: EmrConnection): Promise<string | null> {
    if (!connection.accessToken || !connection.tokenExpiresAt) {
      return null;
    }

    const now = new Date();
    const expiresAt = new Date(connection.tokenExpiresAt);

    if (now >= expiresAt) {
      // Token expired, try to refresh
      return await this.refreshToken(connection);
    }

    return connection.accessToken;
  }

  private async refreshToken(connection: EmrConnection): Promise<string | null> {
    try {
      if (!connection.refreshToken) {
        throw new Error('No refresh token available');
      }

      const config = this.emrConfigs[connection.emrSystem as keyof typeof this.emrConfigs];
      const tokenUrl = `${connection.baseUrl || config.baseUrl}${config.tokenEndpoint}`;

      const response = await axios.post(tokenUrl, {
        grant_type: 'refresh_token',
        refresh_token: connection.refreshToken,
        client_id: connection.clientId,
        client_secret: connection.clientSecret,
      }, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });

      const { access_token, refresh_token, expires_in } = response.data;

      // Update connection with new tokens
      const expiresAt = new Date(Date.now() + (expires_in * 1000));
      
      await db.update(emrConnections)
        .set({
          accessToken: access_token,
          refreshToken: refresh_token || connection.refreshToken,
          tokenExpiresAt: expiresAt,
          updatedAt: new Date()
        })
        .where(eq(emrConnections.id, connection.id));

      return access_token;
    } catch (error) {
      console.error(`Failed to refresh token for ${connection.connectionName}:`, error);
      return null;
    }
  }

  async createConnection(userId: number, profileId: number | null, connectionData: {
    emrSystem: string;
    connectionName: string;
    baseUrl?: string;
    clientId: string;
    clientSecret: string;
    settings?: any;
  }) {
    try {
      const [connection] = await db.insert(emrConnections).values({
        userId,
        profileId,
        emrSystem: connectionData.emrSystem,
        connectionName: connectionData.connectionName,
        baseUrl: connectionData.baseUrl || '',
        clientId: connectionData.clientId,
        clientSecret: connectionData.clientSecret,
        settings: connectionData.settings,
        isActive: false, // Will be activated after OAuth flow
      }).returning();

      return connection;
    } catch (error) {
      console.error('Failed to create EMR connection:', error);
      throw error;
    }
  }

  async getConnections(userId: number, profileId?: number) {
    try {
      // Return empty array for Firebase mode - EMR connections need separate implementation
      return [];
    } catch (error) {
      console.error('Failed to get EMR connections:', error);
      return [];
    }
  }

  async syncPatients(connectionId: number): Promise<EmrSyncLog> {
    const syncLog = await this.startSyncLog(connectionId, 'patients');

    try {
      const connection = await this.getConnection(connectionId);
      const client = this.connections.get(connectionId);

      if (!client) {
        throw new Error('EMR connection not initialized');
      }

      // Fetch patients from FHIR endpoint
      const response = await client.get('/Patient', {
        params: {
          _count: 100, // Pagination
          _include: 'Patient:general-practitioner'
        }
      });

      const bundle = response.data;
      let processed = 0;
      let successful = 0;

      if (bundle.resourceType === 'Bundle' && bundle.entry) {
        for (const entry of bundle.entry) {
          processed++;
          try {
            if (entry.resource?.resourceType === 'Patient') {
              await this.syncPatient(connection, entry.resource as FHIRPatient);
              successful++;
            }
          } catch (error) {
            console.error(`Failed to sync patient ${entry.resource?.id}:`, error);
          }
        }
      }

      return await this.completeSyncLog(syncLog.id, 'completed', processed, successful);
    } catch (error) {
      console.error('Patient sync failed:', error);
      return await this.completeSyncLog(syncLog.id, 'failed', 0, 0, error);
    }
  }

  async syncEncounters(connectionId: number, patientId?: number): Promise<EmrSyncLog> {
    const syncLog = await this.startSyncLog(connectionId, 'encounters');

    try {
      const connection = await this.getConnection(connectionId);
      const client = this.connections.get(connectionId);

      if (!client) {
        throw new Error('EMR connection not initialized');
      }

      // Build query parameters
      const params: any = {
        _count: 100,
        _include: 'Encounter:participant'
      };

      if (patientId) {
        const patient = await db.select().from(patients).where(eq(patients.id, patientId)).limit(1);
        if (patient.length > 0 && patient[0].fhirId) {
          params.subject = `Patient/${patient[0].fhirId}`;
        }
      }

      const response = await client.get('/Encounter', { params });
      const bundle = response.data;
      let processed = 0;
      let successful = 0;

      if (bundle.resourceType === 'Bundle' && bundle.entry) {
        for (const entry of bundle.entry) {
          processed++;
          try {
            if (entry.resource?.resourceType === 'Encounter') {
              await this.syncEncounter(connection, entry.resource as FHIREncounter);
              successful++;
            }
          } catch (error) {
            console.error(`Failed to sync encounter ${entry.resource?.id}:`, error);
          }
        }
      }

      return await this.completeSyncLog(syncLog.id, 'completed', processed, successful);
    } catch (error) {
      console.error('Encounter sync failed:', error);
      return await this.completeSyncLog(syncLog.id, 'failed', 0, 0, error);
    }
  }

  async exportToEMR(sessionId: number, connectionId: number): Promise<void> {
    try {
      const connection = await this.getConnection(connectionId);
      const client = this.connections.get(connectionId);

      if (!client) {
        throw new Error('EMR connection not initialized');
      }

      // Get session data
      const sessionData = await this.getSessionForExport(sessionId);
      
      // Create FHIR resources
      const fhirResources = await this.createFHIRResources(sessionData);

      // Export each resource
      for (const resource of fhirResources) {
        await client.post(`/${resource.resourceType}`, resource);
      }

      console.log(`Successfully exported session ${sessionId} to ${connection.connectionName}`);
    } catch (error) {
      console.error(`Failed to export session ${sessionId}:`, error);
      throw error;
    }
  }

  private async syncPatient(connection: EmrConnection, fhirPatient: FHIRPatient) {
    const mrn = fhirPatient.identifier?.find(id => 
      id.type?.coding?.some(coding => coding.code === 'MR')
    )?.value || fhirPatient.id;

    const name = fhirPatient.name?.[0];
    const fullName = name ? `${name.given?.join(' ') || ''} ${name.family || ''}`.trim() : 'Unknown';

    // Check if patient already exists
    const existingPatient = await db.select()
      .from(patients)
      .where(and(
        eq(patients.userId, connection.userId),
        eq(patients.fhirId, fhirPatient.id)
      ))
      .limit(1);

    if (existingPatient.length === 0) {
      await db.insert(patients).values({
        userId: connection.userId,
        profileId: connection.profileId,
        name: fullName,
        mrn: mrn || `FHIR-${fhirPatient.id}`,
        dateOfBirth: fhirPatient.birthDate || '1900-01-01',
        emrSystemId: fhirPatient.id,
        fhirId: fhirPatient.id,
        lastSyncAt: new Date()
      });
    } else {
      await db.update(patients)
        .set({
          name: fullName,
          lastSyncAt: new Date()
        })
        .where(eq(patients.id, existingPatient[0].id));
    }
  }

  private async syncEncounter(connection: EmrConnection, fhirEncounter: FHIREncounter) {
    // Find the patient
    const patientReference = fhirEncounter.subject.reference;
    const patientId = patientReference.replace('Patient/', '');
    
    const patient = await db.select()
      .from(patients)
      .where(and(
        eq(patients.userId, connection.userId),
        eq(patients.fhirId, patientId)
      ))
      .limit(1);

    if (patient.length === 0) {
      console.warn(`Patient not found for encounter ${fhirEncounter.id}`);
      return;
    }

    // Check if encounter already exists
    const existingEncounter = await db.select()
      .from(fhirEncounters)
      .where(and(
        eq(fhirEncounters.connectionId, connection.id),
        eq(fhirEncounters.fhirId, fhirEncounter.id)
      ))
      .limit(1);

    const encounterData = {
      patientId: patient[0].id,
      connectionId: connection.id,
      fhirId: fhirEncounter.id,
      status: fhirEncounter.status,
      encounterClass: fhirEncounter.class.code,
      encounterType: fhirEncounter.type?.[0]?.coding?.[0]?.display || null,
      startDate: fhirEncounter.period?.start ? new Date(fhirEncounter.period.start) : null,
      endDate: fhirEncounter.period?.end ? new Date(fhirEncounter.period.end) : null,
      location: fhirEncounter.location?.[0]?.location.display || null,
      practitioner: fhirEncounter.participant?.[0]?.individual?.display || null,
      fhirData: fhirEncounter,
      lastSyncAt: new Date()
    };

    if (existingEncounter.length === 0) {
      await db.insert(fhirEncounters).values(encounterData);
    } else {
      await db.update(fhirEncounters)
        .set(encounterData)
        .where(eq(fhirEncounters.id, existingEncounter[0].id));
    }
  }

  private async startSyncLog(connectionId: number, syncType: string): Promise<EmrSyncLog> {
    const [syncLog] = await db.insert(emrSyncLogs).values({
      connectionId,
      syncType,
      status: 'started',
      recordsProcessed: 0,
      recordsSuccessful: 0,
      recordsFailed: 0
    }).returning();

    return syncLog;
  }

  private async completeSyncLog(
    syncLogId: number, 
    status: string, 
    processed: number, 
    successful: number, 
    error?: any
  ): Promise<EmrSyncLog> {
    const startTime = await db.select().from(emrSyncLogs).where(eq(emrSyncLogs.id, syncLogId));
    const duration = Math.floor((Date.now() - startTime[0].createdAt.getTime()) / 1000);

    const [updatedLog] = await db.update(emrSyncLogs)
      .set({
        status,
        recordsProcessed: processed,
        recordsSuccessful: successful,
        recordsFailed: processed - successful,
        syncDuration: duration,
        errorDetails: error ? { message: error.message, stack: error.stack } : null
      })
      .where(eq(emrSyncLogs.id, syncLogId))
      .returning();

    return updatedLog;
  }

  private async getConnection(connectionId: number): Promise<EmrConnection> {
    const [connection] = await db.select()
      .from(emrConnections)
      .where(eq(emrConnections.id, connectionId))
      .limit(1);

    if (!connection) {
      throw new Error(`Connection ${connectionId} not found`);
    }

    return connection;
  }

  private async getSessionForExport(sessionId: number) {
    // This would fetch the transcription session data, patient info, etc.
    // Implementation depends on your existing session structure
    return {};
  }

  private async createFHIRResources(sessionData: any): Promise<any[]> {
    // Convert transcription session to FHIR resources
    // This would create Encounter, Observation, and other relevant resources
    return [];
  }

  // OAuth2 authorization URL generation
  generateAuthUrl(connectionId: number, redirectUri: string): string {
    // This would generate the OAuth2 authorization URL for the EMR system
    // Implementation would depend on the specific EMR system
    return '';
  }

  // Handle OAuth2 callback
  async handleOAuthCallback(connectionId: number, code: string, state: string) {
    // Exchange authorization code for access token
    // Implementation would depend on the specific EMR system
  }
}

export const emrService = new EMRIntegrationService();