import http from "http";
import express, { type Request, Response, NextFunction } from "express";
import path from "path";
import { fileURLToPath } from "url";

// Keep the process alive when the terminal detaches (Replit workflow runner
// sends SIGHUP after port detection; default Node.js behavior is to exit).
process.on("SIGHUP", () => {
  console.log("[server] SIGHUP received — staying alive");
});

process.on("uncaughtException", (err) => {
  console.error("[server] uncaughtException:", err.message);
});
process.on("unhandledRejection", (reason: any) => {
  console.error("[server] unhandledRejection:", reason?.message || reason);
});

const app = express();
app.set("trust proxy", true);

// ─── HEALTH CHECKS ────────────────────────────────────────────────────────────
// Must respond immediately — health probes fire within milliseconds of startup.
app.get("/healthz", (_req, res) => res.status(200).send("OK"));
app.get("/_health", (_req, res) => res.status(200).send("OK"));
app.get("/_ah/health", (_req, res) => res.status(200).send("OK"));
app.head("/", (_req, res) => res.status(200).end());

// ─── API ROUTER (mounted before static files so API routes take priority) ─────
// Routes are added to this router asynchronously, but it's mounted synchronously
// so Express checks it before static files for every request.
const apiRouter = express.Router();
app.use("/api", apiRouter);

// ─── STATIC FILES + SPA CATCH-ALL (registered synchronously) ─────────────────
// Registered NOW so requests are always handled even during async init.
// API routes (mounted above) are checked first due to Express ordering.
let viteReady = false;
if (process.env.NODE_ENV !== "development") {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const clientDist = path.resolve(__dirname, "../dist/public");
  app.use(express.static(clientDist));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientDist, "index.html"));
  });
} else {
  app.use((req, res, next) => {
    if (viteReady || req.path.startsWith("/api") || req.path.startsWith("/@") || req.path.startsWith("/node_modules") || req.path.startsWith("/src")) {
      return next();
    }
    res.status(200).set({ "Content-Type": "text/html" }).end(`<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Loading...</title><meta http-equiv="refresh" content="2"></head><body style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;background:#f8fafc"><div style="text-align:center"><div style="width:40px;height:40px;border:3px solid #3b82f6;border-top-color:transparent;border-radius:50%;animation:spin 1s linear infinite;margin:0 auto 16px"></div><p style="color:#64748b">Starting up...</p></div><style>@keyframes spin{to{transform:rotate(360deg)}}</style></body></html>`);
  });
}

// ─── START LISTENING IMMEDIATELY ──────────────────────────────────────────────
const port = Number(process.env.PORT) || 5000;
const server = http.createServer(app);
server.on("error", (err: any) => {
  if (err.code === "EADDRINUSE") {
    console.error(`[server] Port ${port} already in use`);
  } else {
    console.error("[server] HTTP server error:", err.message);
  }
});
server.listen({ port, host: "0.0.0.0" }, () => {
  console.log(`🚀 Server listening on ${port}`);
});

// ─── ASYNC INITIALIZATION ─────────────────────────────────────────────────────
(async () => {
  // Yield to the event loop so the listen callback fires before we continue.
  await new Promise<void>((resolve) => setImmediate(resolve));

  try {
    // Security middleware
    const { enforceHttps, sanitizeHeaders } = await import("./security/https-enforcer");
    app.use(enforceHttps);
    app.use(sanitizeHeaders);

    // Stripe webhook (must receive raw body — mount before JSON parser)
    const stripeRoutes = (await import("./routes/stripe")).default;
    app.use("/api/stripe", stripeRoutes);

    // ElevenLabs webhooks (raw body)
    const elevenlabsAgentRoutes = (await import("./elevenlabs-agent")).default;
    apiRouter.use("/elevenlabs-agent", elevenlabsAgentRoutes);

    // History-taking agent webhooks
    const historyAgentRoutes = (await import("./history-agent")).default;
    apiRouter.use("/history-agent", historyAgentRoutes);

    // JSON / URL-encoded parsers
    app.use(express.json({ limit: "50mb" }));
    app.use(express.urlencoded({ extended: false, limit: "50mb" }));

    // HIPAA-safe request logging
    app.use((req, res, next) => {
      const start = Date.now();
      res.on("finish", () => {
        if (req.path.startsWith("/api")) {
          const ms = Date.now() - start;
          const line = `${req.method} ${req.path} ${res.statusCode} in ${ms}ms`;
          if (res.statusCode >= 400) console.error(line);
          else console.log(line);
        }
      });
      next();
    });

    // All API routes (registers on both app and the apiRouter above)
    const { registerRoutes } = await import("./routes");
    await registerRoutes(app);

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

    // Development: Vite dev server (replaces static file serving)
    if (process.env.NODE_ENV === "development") {
      const { setupVite } = await import("./_vite.dev");
      await setupVite(app, server);
      viteReady = true;
    }

    console.log("✅ All routes initialized");
  } catch (err) {
    console.error("[INIT] Route initialization error:", err);
  }

  // Background services — failures here don't affect request handling
  try {
    const { voiceAgent } = await import("./voice-agent");
    voiceAgent.setupWebSocket(server);
    console.log("✅ [VoiceAgent] WebSocket server listening on /media-stream");
  } catch (err) {
    console.error("[INIT] VoiceAgent setup error:", err);
  }

  try {
    const { AppointmentReminderService } = await import("./appointment-reminder");
    const { storage } = await import("./storage");
    const reminderService = AppointmentReminderService.getInstance(storage);
    reminderService.start();

    process.on("SIGTERM", () => {
      console.log("SIGTERM received, shutting down");
      AppointmentReminderService.resetInstance();
      server.close();
    });
  } catch (err) {
    console.error("[INIT] AppointmentReminder setup error:", err);
  }
})();
