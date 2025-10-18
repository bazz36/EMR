import { auditLogger } from './audit-logger';

export enum Role {
  ADMIN = 'admin',
  DOCTOR = 'doctor', 
  NURSE = 'nurse',
  SCRIBE = 'scribe',
  VIEWER = 'viewer'
}

export enum Permission {
  // Patient data permissions
  READ_ALL_PATIENTS = 'read_all_patients',
  READ_OWN_PATIENTS = 'read_own_patients',
  CREATE_PATIENTS = 'create_patients',
  UPDATE_PATIENTS = 'update_patients',
  DELETE_PATIENTS = 'delete_patients',
  
  // Transcription permissions
  READ_ALL_TRANSCRIPTIONS = 'read_all_transcriptions',
  READ_OWN_TRANSCRIPTIONS = 'read_own_transcriptions',
  CREATE_TRANSCRIPTIONS = 'create_transcriptions',
  UPDATE_TRANSCRIPTIONS = 'update_transcriptions',
  DELETE_TRANSCRIPTIONS = 'delete_transcriptions',
  
  // Template permissions
  READ_TEMPLATES = 'read_templates',
  CREATE_TEMPLATES = 'create_templates',
  UPDATE_TEMPLATES = 'update_templates',
  DELETE_TEMPLATES = 'delete_templates',
  
  // System permissions
  MANAGE_USERS = 'manage_users',
  VIEW_AUDIT_LOGS = 'view_audit_logs',
  EXPORT_DATA = 'export_data',
  MANAGE_EMR = 'manage_emr',
}

const RolePermissions: Record<Role, Permission[]> = {
  [Role.ADMIN]: [
    Permission.READ_ALL_PATIENTS,
    Permission.CREATE_PATIENTS,
    Permission.UPDATE_PATIENTS,
    Permission.DELETE_PATIENTS,
    Permission.READ_ALL_TRANSCRIPTIONS,
    Permission.CREATE_TRANSCRIPTIONS,
    Permission.UPDATE_TRANSCRIPTIONS,
    Permission.DELETE_TRANSCRIPTIONS,
    Permission.READ_TEMPLATES,
    Permission.CREATE_TEMPLATES,
    Permission.UPDATE_TEMPLATES,
    Permission.DELETE_TEMPLATES,
    Permission.MANAGE_USERS,
    Permission.VIEW_AUDIT_LOGS,
    Permission.EXPORT_DATA,
    Permission.MANAGE_EMR,
  ],
  [Role.DOCTOR]: [
    Permission.READ_OWN_PATIENTS,
    Permission.CREATE_PATIENTS,
    Permission.UPDATE_PATIENTS,
    Permission.READ_OWN_TRANSCRIPTIONS,
    Permission.CREATE_TRANSCRIPTIONS,
    Permission.UPDATE_TRANSCRIPTIONS,
    Permission.READ_TEMPLATES,
    Permission.CREATE_TEMPLATES,
    Permission.UPDATE_TEMPLATES,
    Permission.EXPORT_DATA,
    Permission.MANAGE_EMR,
  ],
  [Role.NURSE]: [
    Permission.READ_OWN_PATIENTS,
    Permission.UPDATE_PATIENTS,
    Permission.READ_OWN_TRANSCRIPTIONS,
    Permission.CREATE_TRANSCRIPTIONS,
    Permission.UPDATE_TRANSCRIPTIONS,
    Permission.READ_TEMPLATES,
  ],
  [Role.SCRIBE]: [
    Permission.READ_OWN_PATIENTS,
    Permission.CREATE_TRANSCRIPTIONS,
    Permission.UPDATE_TRANSCRIPTIONS,
    Permission.READ_TEMPLATES,
  ],
  [Role.VIEWER]: [
    Permission.READ_OWN_PATIENTS,
    Permission.READ_OWN_TRANSCRIPTIONS,
    Permission.READ_TEMPLATES,
  ],
};

export class RoleBasedAccessControl {
  /**
   * Check if user has specific permission
   */
  async hasPermission(
    userId: number, 
    permission: Permission,
    resourceOwnerId?: number,
    ipAddress?: string
  ): Promise<boolean> {
    try {
      // Get user role (simplified - would come from user profile in real implementation)
      const userRole = await this.getUserRole(userId);
      
      // Check if role has permission
      const rolePermissions = RolePermissions[userRole];
      const hasRolePermission = rolePermissions.includes(permission);
      
      // For "own" permissions, check ownership
      if (permission.includes('_OWN_') && resourceOwnerId) {
        const hasOwnership = userId === resourceOwnerId;
        const result = hasRolePermission && hasOwnership;
        
        await auditLogger.logAction({
          userId,
          action: 'ACCESS',
          resourceType: 'permission',
          details: {
            permission,
            granted: result,
            reason: result ? 'role_and_ownership' : 'insufficient_permissions',
            role: userRole,
            resourceOwnerId
          },
          ipAddress,
        });
        
        return result;
      }
      
      await auditLogger.logAction({
        userId,
        action: 'ACCESS',
        resourceType: 'permission',
        details: {
          permission,
          granted: hasRolePermission,
          reason: hasRolePermission ? 'role_permission' : 'insufficient_role',
          role: userRole
        },
        ipAddress,
      });
      
      return hasRolePermission;
    } catch (error) {
      console.error('Permission check error:', error);
      return false;
    }
  }

  /**
   * Middleware to require specific permission
   */
  requirePermission(permission: Permission) {
    return async (req: any, res: any, next: any) => {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const resourceOwnerId = req.params.userId || req.body.userId || req.user.id;
      const hasPermission = await this.hasPermission(
        req.user.id, 
        permission, 
        resourceOwnerId,
        req.ipAddress
      );

      if (!hasPermission) {
        await auditLogger.logAction({
          userId: req.user.id,
          action: 'ACCESS',
          resourceType: 'permission',
          details: {
            permission,
            granted: false,
            reason: 'permission_denied',
            path: req.path,
            method: req.method
          },
          ipAddress: req.ipAddress,
        });

        return res.status(403).json({ message: 'Insufficient permissions' });
      }

      next();
    };
  }

  /**
   * Get user role (simplified implementation)
   */
  private async getUserRole(userId: number): Promise<Role> {
    // TODO: This would query the user's role from the database. This is a critical step for HIPAA compliance.
    // For now, returning doctor as default
    return Role.DOCTOR;
  }

  /**
   * Check if user can access specific patient data
   */
  async canAccessPatient(userId: number, patientId: number, ipAddress?: string): Promise<boolean> {
    // Check if user has permission to read all patients or their own patients
    const canReadAll = await this.hasPermission(userId, Permission.READ_ALL_PATIENTS, undefined, ipAddress);
    if (canReadAll) return true;

    // Check if patient belongs to user
    const canReadOwn = await this.hasPermission(userId, Permission.READ_OWN_PATIENTS, undefined, ipAddress);
    if (canReadOwn) {
      // TODO: Would check patient ownership in real implementation. This is a critical step for HIPAA compliance.
      return true;
    }

    return false;
  }
}

export const rbac = new RoleBasedAccessControl();