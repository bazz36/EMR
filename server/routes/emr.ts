import { Router } from 'express';
import { emrService } from '../services/emr-integration';
import { authenticateToken } from '../middleware';
import { z } from 'zod';

const router = Router();

// Schema for creating EMR connections
const createConnectionSchema = z.object({
  emrSystem: z.enum(['epic', 'cerner', 'allscripts', 'athenahealth']),
  connectionName: z.string().min(1),
  baseUrl: z.string().url().optional(),
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
  settings: z.any().optional()
});

// Get all EMR connections for a user
router.get('/connections', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.id;
    const profileId = req.query.profileId ? parseInt(req.query.profileId as string) : undefined;

    const connections = await emrService.getConnections(userId as any, profileId);
    
    // Remove sensitive data before sending to client
    const safeConnections = connections.map(conn => ({
      id: conn.id,
      emrSystem: conn.emrSystem,
      connectionName: conn.connectionName,
      baseUrl: conn.baseUrl,
      isActive: conn.isActive,
      lastSyncAt: conn.lastSyncAt,
      createdAt: conn.createdAt,
      updatedAt: conn.updatedAt
    }));

    res.json(safeConnections);
  } catch (error) {
    console.error('Failed to get EMR connections:', error);
    res.status(500).json({ message: 'Failed to get EMR connections' });
  }
});

// Create new EMR connection
router.post('/connections', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.id;
    const profileId = req.body.profileId || null;
    
    const validatedData = createConnectionSchema.parse(req.body);
    
    const connection = await emrService.createConnection(userId as any, profileId, validatedData);
    
    // Return safe connection data
    const safeConnection = {
      id: connection.id,
      emrSystem: connection.emrSystem,
      connectionName: connection.connectionName,
      baseUrl: connection.baseUrl,
      isActive: connection.isActive,
      createdAt: connection.createdAt
    };

    res.status(201).json(safeConnection);
  } catch (error) {
    console.error('Failed to create EMR connection:', error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: 'Invalid request data', errors: error.errors });
    }
    res.status(500).json({ message: 'Failed to create EMR connection' });
  }
});

// Generate OAuth2 authorization URL
router.get('/connections/:id/auth-url', authenticateToken, async (req, res) => {
  try {
    const connectionId = parseInt(req.params.id);
    const redirectUri = req.query.redirect_uri as string;

    if (!redirectUri) {
      return res.status(400).json({ message: 'redirect_uri is required' });
    }

    const authUrl = emrService.generateAuthUrl(connectionId, redirectUri);
    res.json({ authUrl });
  } catch (error) {
    console.error('Failed to generate auth URL:', error);
    res.status(500).json({ message: 'Failed to generate auth URL' });
  }
});

// Handle OAuth2 callback
router.post('/connections/:id/callback', authenticateToken, async (req, res) => {
  try {
    const connectionId = parseInt(req.params.id);
    const { code, state } = req.body;

    if (!code) {
      return res.status(400).json({ message: 'Authorization code is required' });
    }

    await emrService.handleOAuthCallback(connectionId, code, state);
    res.json({ message: 'Connection authorized successfully' });
  } catch (error) {
    console.error('Failed to handle OAuth callback:', error);
    res.status(500).json({ message: 'Failed to authorize connection' });
  }
});

// Sync patients from EMR
router.post('/connections/:id/sync/patients', authenticateToken, async (req, res) => {
  try {
    const connectionId = parseInt(req.params.id);
    
    const syncLog = await emrService.syncPatients(connectionId);
    res.json(syncLog);
  } catch (error) {
    console.error('Failed to sync patients:', error);
    res.status(500).json({ message: 'Failed to sync patients' });
  }
});

// Sync encounters from EMR
router.post('/connections/:id/sync/encounters', authenticateToken, async (req, res) => {
  try {
    const connectionId = parseInt(req.params.id);
    const patientId = req.body.patientId ? parseInt(req.body.patientId) : undefined;
    
    const syncLog = await emrService.syncEncounters(connectionId, patientId);
    res.json(syncLog);
  } catch (error) {
    console.error('Failed to sync encounters:', error);
    res.status(500).json({ message: 'Failed to sync encounters' });
  }
});

// Export session to EMR
router.post('/export/:sessionId', authenticateToken, async (req, res) => {
  try {
    const sessionId = parseInt(req.params.sessionId);
    const connectionId = parseInt(req.body.connectionId);

    if (!connectionId) {
      return res.status(400).json({ message: 'connectionId is required' });
    }

    await emrService.exportToEMR(sessionId, connectionId);
    res.json({ message: 'Session exported successfully' });
  } catch (error) {
    console.error('Failed to export session:', error);
    res.status(500).json({ message: 'Failed to export session' });
  }
});

// Get sync logs for a connection
router.get('/connections/:id/sync-logs', authenticateToken, async (req, res) => {
  try {
    const connectionId = parseInt(req.params.id);
    
    // This would be implemented in the service
    // const logs = await emrService.getSyncLogs(connectionId);
    
    res.json([]);
  } catch (error) {
    console.error('Failed to get sync logs:', error);
    res.status(500).json({ message: 'Failed to get sync logs' });
  }
});

export default router;