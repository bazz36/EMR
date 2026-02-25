console.log('Starting server...');
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { enforceHttps, sanitizeHeaders } from "./security/https-enforcer";
import path from "path";
import { fileURLToPath } from "url";

const app = express();

// Trust proxy FIRST for Cloud Run
app.set("trust proxy", true);

// Health checks - always respond immediately with 200, no exceptions
// Must be registered BEFORE all other middleware
// Cloud Run probes: /, /healthz, /_ah/health
app.get("/healthz", (_req, res) => res.status(200).send("OK"));
app.get("/_health", (_req, res) => res.status(200).send("OK"));
app.get("/_ah/health", (_req, res) => res.status(200).send("OK"));
app.head("/", (_req, res) => res.status(200).send());
app.get("/", (req, res, next) => {
  // Cloud Run and Replit health checks use Go-http-client or GoogleHC
  const ua = req.headers['user-agent'] || '';
  if (
    ua.includes('GoogleHC') ||
    ua.includes('kube-probe') ||
    ua.includes('Go-http-client') ||
    ua.includes('curl') ||
    req.headers['x-forwarded-proto'] === undefined
  ) {
    return res.status(200).send("OK");
  }
  next();
});

// Security middleware
app.use(enforceHttps);
app.use(sanitizeHeaders);

// Mount Stripe webhook BEFORE JSON parser (needs raw body)
import stripeRoutes from "./routes/stripe";
app.use("/api/stripe", stripeRoutes);

// Mount ElevenLabs Agent webhooks (needs raw JSON body for signature verification)
import elevenlabsAgentRoutes from "./elevenlabs-agent";
app.use("/api/elevenlabs-agent", elevenlabsAgentRoutes);

// Parsers (after webhook)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: false, limit: "50mb" }));

// HIPAA-safe request logging (no payloads)
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    if (req.path.startsWith("/api")) {
      const ms = Date.now() - start;
      const line = `${req.method} ${req.path} ${res.statusCode} in ${ms}ms`;
      if (res.statusCode >= 400) console.error(line); else console.log(line);
    }
  });
  next();
});

(async () => {
  const server = await registerRoutes(app);

  // Error handler
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = status === 500 ? "Internal Server Error" : err.message;
    console.error(`[ERROR] ${JSON.stringify({
      status, method: req.method, path: req.path, message,
      timestamp: new Date().toISOString(),
      stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
    })}`);
    res.status(status).json({ message });
  });

  if (process.env.NODE_ENV === "development") {
    const vite = await (await import("vite")).createServer({
      server: {
        middlewareMode: true,
        allowedHosts: true
      }
    });
    // @ts-ignore connect middleware
    app.use(vite.middlewares);
  } else {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    const clientDist = path.resolve(__dirname, "../dist/public");
    app.use(express.static(clientDist));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        return res.status(404).json({ error: "API endpoint not found" });
      }
      res.sendFile(path.join(clientDist, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 5000;

  // Start listening FIRST so health checks pass immediately during startup
  server.listen({ port, host: "0.0.0.0" }, () => {
    console.log(`🚀 Server listening on ${port}`);

    // Initialize background services AFTER server is accepting requests
    // This ensures health checks pass even during slow initialization
    setImmediate(async () => {
      try {
        // Voice Agent WebSocket server
        const { voiceAgent } = await import("./voice-agent");
        voiceAgent.setupWebSocket(server);
        console.log('✅ [VoiceAgent] WebSocket server listening on /media-stream');

        // Appointment Reminder Service
        const { AppointmentReminderService } = await import("./appointment-reminder");
        const { storage } = await import("./storage");
        const reminderService = AppointmentReminderService.getInstance(storage);
        reminderService.start();

        // Cleanup on shutdown
        process.on('SIGTERM', () => {
          console.log('SIGTERM received, shutting down reminder service');
          AppointmentReminderService.resetInstance();
        });
      } catch (err) {
        console.error('[INIT] Background service initialization error:', err);
      }
    });
  });
})();
