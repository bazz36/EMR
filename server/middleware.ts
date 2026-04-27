import { Request, Response, NextFunction } from 'express';
import { authService } from './auth';
import { auditLogger } from './security/audit-logger';

export interface AuthenticatedRequest extends Request {
  user?: any;
  session: any;
  userId?: string;
  ipAddress?: string;
}

export const authenticateToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
  const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
  const userAgent = req.headers['user-agent'] || 'unknown';

  req.ipAddress = ipAddress;

  if (!token) {
    await auditLogger.logAuth({
      action: 'LOGIN_FAILED',
      details: { reason: 'No access token provided' },
      ipAddress,
      userAgent,
    });
    return res.status(401).json({ message: 'Access token required' });
  }

  try {
    const sessionData = await authService.validateSession(token, ipAddress);
    
    if (!sessionData) {
      await auditLogger.logAuth({
        action: 'LOGIN_FAILED',
        details: { reason: 'Invalid or expired token', token: token.substring(0, 8) + '...' },
        ipAddress,
        userAgent,
      });
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    req.user = sessionData.user;
    req.session = sessionData.session;
    req.userId = sessionData.user.id;
    next();
  } catch (error) {
    await auditLogger.logAction({
      action: 'ACCESS',
      resourceType: 'system',
      details: { error: 'Token validation failed', message: error instanceof Error ? error.message : 'Unknown error' },
      ipAddress,
      userAgent,
    });
    return res.status(500).json({ message: 'Authentication error' });
  }
};

export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1];
  const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';

  req.ipAddress = ipAddress;

  if (token) {
    try {
      const sessionData = await authService.validateSession(token, ipAddress);
      if (sessionData) {
        req.user = sessionData.user;
        req.session = sessionData.session;
        req.userId = sessionData.user.id;
      }
    } catch (error) {
      // Silently fail for optional auth
    }
  }

  next();
};

/**
 * Middleware to log PHI access for HIPAA compliance
 */
export const logPhiAccess = (resourceType: string) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (req.user) {
      await auditLogger.logAction({
        userId: req.user.id,
        action: 'ACCESS',
        resourceType: resourceType as any,
        resourceId: req.params.id || req.params.patientId || 'bulk',
        ipAddress: req.ipAddress,
        userAgent: req.headers['user-agent'],
        details: {
          method: req.method,
          path: req.path,
          phi_access: true,
        },
      });
    }
    next();
  };
};

export const requireSubscription = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  if (req.user && req.user.subscriptionStatus === 'pro') {
    next();
  } else {
    res.status(402).json({ message: 'A subscription is required to access this feature.' });
  }
};