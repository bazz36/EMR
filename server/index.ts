console.log('Starting server...');
import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import { enforceHttps, sanitizeHeaders } from "./security/https-enforcer";
import path from "path";
import { fileURLToPath } from "url";

const app = express();

// Trust proxy FIRST for Cloud Run / Replit autoscale
app.set("trust proxy", true);

// Health checks — registered FIRST, before ALL middleware, so probes always get 200
// even during slow async initialization
app.get("/healthz", (_req, res) => res.status(200).json({ status: "ok" }));
app.get("/_health", (_req, res) => res.status(200).send("ok"));

// Create HTTP server immediately and start listening BEFORE async init
// This ensures Replit's health check on "/" gets a response right away
const port = Number(process.env.PORT) || 5000;
const server = createServer(app);
server.listen({ port, host: "0.0.0.0" }, () => {
  console.log(`🚀 Server listening on ${port}`);
});

// Security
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

// Static file serving in production — set up synchronously so "/" works immediately
if (process.env.NODE_ENV !== "development") {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const clientDist = path.resolve(__dirname, "../dist/public");
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      return next();
    }
    res.sendFile(path.join(clientDist, "index.html"));
  });
}

// Async initialization — routes, WebSocket, reminders
(async () => {
  const { registerRoutes } = await import("./routes");
  await registerRoutes(app, server);

  // Initialize Voice Agent WebSocket server
  const { voiceAgent } = await import("./voice-agent");
  voiceAgent.setupWebSocket(server);

  // Initialize Appointment Reminder Service (Singleton)
  const { AppointmentReminderService } = await import("./appointment-reminder");
  const { storage } = await import("./storage");
  const reminderService = AppointmentReminderService.getInstance(storage);
  reminderService.start();

  // Cleanup on shutdown
  process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down reminder service');
    AppointmentReminderService.resetInstance();
  });

  // Error handler — registered after all routes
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
  }

  console.log('✅ Async initialization complete');
})();
