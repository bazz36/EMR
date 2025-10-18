import { VercelRequest, VercelResponse } from '@vercel/node';
import express from 'express';
import { registerRoutes } from '../server/routes-vercel';
import { enforceHttps, sanitizeHeaders } from '../server/security/https-enforcer';

// Create app instance once and reuse
let app: express.Application | null = null;

function createApp() {
  if (app) return app;
  
  app = express();

  // Security middleware first
  app.use(enforceHttps);
  app.use(sanitizeHeaders);

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: false, limit: '50mb' }));

  app.set('trust proxy', true);

  // Initialize routes without HTTP server
  registerRoutes(app);
  
  return app;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const app = createApp();
  return app(req, res);
}