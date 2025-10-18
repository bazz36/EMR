import { Router } from 'express';
import { authenticateToken, logPhiAccess, type AuthenticatedRequest } from '../middleware';
import { auditLogger } from '../security/audit-logger';
import { dataRetentionManager } from '../security/data-retention';
import { rbac, Permission } from '../security/rbac';

const router = Router();

/**
 * Get compliance status and audit information
 */
router.get('/status', 
  authenticateToken, 
  rbac.requirePermission(Permission.VIEW_AUDIT_LOGS),
  async (req: AuthenticatedRequest, res) => {
    try {
      const retentionStatus = await dataRetentionManager.getRetentionStatus();
      const recentAudits = await auditLogger.getAuditLogs({
        limit: 50,
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
      });

      await auditLogger.logAction({
        userId: req.user.id,
        action: 'READ',
        resourceType: 'system',
        details: { compliance_status_accessed: true },
        ipAddress: req.ipAddress,
        userAgent: req.headers['user-agent'],
      });

      res.json({
        status: 'compliant',
        lastAuditCheck: new Date().toISOString(),
        retentionStatus,
        recentAudits: recentAudits.length,
        securityFeatures: {
          encryption: 'enabled',
          auditLogging: 'enabled',
          sessionTimeout: '15 minutes',
          dataRetention: '7 years',
          httpsEnforcement: 'enabled',
          roleBasedAccess: 'enabled',
        },
      });
    } catch (error) {
      console.error('Compliance status error:', error);
      res.status(500).json({ message: 'Failed to get compliance status' });
    }
  }
);

/**
 * Get audit logs for compliance reporting
 */
router.get('/audit-logs', 
  authenticateToken,
  rbac.requirePermission(Permission.VIEW_AUDIT_LOGS),
  async (req: AuthenticatedRequest, res) => {
    try {
      const { startDate, endDate, userId, resourceType, limit = 100 } = req.query;
      
      const filters = {
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        userId: userId ? parseInt(userId as string) : undefined,
        resourceType: resourceType as string,
        limit: parseInt(limit as string),
      };

      const auditLogs = await auditLogger.getAuditLogs(filters);

      await auditLogger.logAction({
        userId: req.user.id,
        action: 'READ',
        resourceType: 'system',
        details: { 
          audit_logs_accessed: true, 
          filters,
          records_returned: auditLogs.length 
        },
        ipAddress: req.ipAddress,
        userAgent: req.headers['user-agent'],
      });

      res.json({
        auditLogs,
        filters,
        total: auditLogs.length,
      });
    } catch (error) {
      console.error('Audit logs error:', error);
      res.status(500).json({ message: 'Failed to get audit logs' });
    }
  }
);

/**
 * Trigger manual data retention cleanup
 */
router.post('/cleanup', 
  authenticateToken,
  rbac.requirePermission(Permission.MANAGE_USERS),
  async (req: AuthenticatedRequest, res) => {
    try {
      await auditLogger.logAction({
        userId: req.user.id,
        action: 'DELETE',
        resourceType: 'system',
        details: { manual_cleanup_initiated: true },
        ipAddress: req.ipAddress,
        userAgent: req.headers['user-agent'],
      });

      await dataRetentionManager.performRetentionCleanup();

      res.json({ message: 'Data retention cleanup completed' });
    } catch (error) {
      console.error('Manual cleanup error:', error);
      res.status(500).json({ message: 'Failed to perform cleanup' });
    }
  }
);

/**
 * Secure patient data deletion
 */
router.delete('/patient/:patientId', 
  authenticateToken,
  rbac.requirePermission(Permission.DELETE_PATIENTS),
  logPhiAccess('patient'),
  async (req: AuthenticatedRequest, res) => {
    try {
      const patientId = parseInt(req.params.patientId);
      
      if (!patientId) {
        return res.status(400).json({ message: 'Invalid patient ID' });
      }

      await dataRetentionManager.secureDeletePatientData(patientId, req.user.id);

      res.json({ message: 'Patient data securely deleted' });
    } catch (error) {
      console.error('Secure deletion error:', error);
      res.status(500).json({ message: 'Failed to delete patient data' });
    }
  }
);

export default router;