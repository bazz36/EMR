import { Request, Response, NextFunction } from 'express';

/**
 * HIPAA-compliant HTTPS enforcement middleware
 */
export const enforceHttps = (req: Request, res: Response, next: NextFunction) => {
  // Skip HTTPS enforcement in development
  if (process.env.NODE_ENV === 'development') {
    return next();
  }

  // Check if request is secure
  const isSecure = req.secure || 
                   req.headers['x-forwarded-proto'] === 'https' ||
                   req.connection.encrypted;

  // Skip HTTPS redirect for internal health checks (Replit/Cloud Run probe from localhost)
  const remoteIp = req.ip || req.socket?.remoteAddress || '';
  const isLocalRequest = remoteIp === '127.0.0.1' || remoteIp === '::1' || remoteIp === '::ffff:127.0.0.1';
  if (!isSecure && !isLocalRequest) {
    // Redirect to HTTPS
    const httpsUrl = `https://${req.headers.host}${req.url}`;
    return res.redirect(301, httpsUrl);
  }

  // Set security headers for HIPAA compliance
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', 
    "default-src 'self'; " +
    "script-src 'self' https://js.stripe.com; " +
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; " +
    "img-src 'self' data: blob:; " +
    "connect-src 'self' https://api.openai.com https://accounts.google.com https://www.googleapis.com https://securetoken.googleapis.com https://identitytoolkit.googleapis.com; " +
    "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com; " +
    "frame-src 'self' https://js.stripe.com; " +
    "frame-ancestors 'none';"
  );

  next();
};

/**
 * Remove sensitive headers from responses
 */
export const sanitizeHeaders = (req: Request, res: Response, next: NextFunction) => {
  // Remove server identification headers
  res.removeHeader('X-Powered-By');
  res.removeHeader('Server');
  
  next();
};