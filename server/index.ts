import http from "http";
import express, { type Request, Response, NextFunction } from "express";
import { enforceHttps, sanitizeHeaders } from "./security/https-enforcer";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
app.set("trust proxy", true);

// ─── HEALTH CHECKS ────────────────────────────────────────────────────────────
// Registered synchronously and server started BEFORE any async init.
// This is the critical fix: health check probes fire within milliseconds of
// startup - the server must be listening and responding before Firebase,
// Stripe, routes, etc. are initialized.
app.get("/healthz", (_req, res) => res.status(200).send("OK"));
app.get("/_health", (_req, res) => res.status(200).send("OK"));
app.get("/_ah/health", (_req, res) => res.status(200).send("OK"));
app.head("/", (_req, res) => res.status(200).end());
app.get("/", (req, res, next) => {
  const ua = req.headers["user-agent"] || "";
  if (
    ua.includes("GoogleHC") ||
    ua.includes("kube-probe") ||
    ua.includes("Go-http-client") ||
    !req.headers["x-forwarded-proto"]
  ) {
    return res.status(200).send("OK");
  }
  next();
});

// ─── START LISTENING IMMEDIATELY ──────────────────────────────────────────────
const port = Number(process.env.PORT) || 5000;
const server = http.createServer(app);
server.listen({ port, host: "0.0.0.0" }, () => {
  console.log(`🚀 Server listening on ${port}`);
});

// ─── ASYNC INITIALIZATION (after port is open) ────────────────────────────────
(async () => {
  try {
    // Security middleware
    app.use(enforceHttps);
    app.use(sanitizeHeaders);

    // Stripe webhook (needs raw body - before JSON parser)
    const stripeRoutes = (await import("./routes/stripe")).default;
    app.use("/api/stripe", stripeRoutes);

    // ElevenLabs webhooks (needs raw body)
    const elevenlabsAgentRoutes = (await import("./elevenlabs-agent")).default;
    app.use("/api/elevenlabs-agent", elevenlabsAgentRoutes);

    // JSON parsers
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

    // Register all API routes (routes.ts creates its own internal server,
    // but we only need the route registrations on `app` — our server above
    // already listens on port 5000 using the same Express app instance)
    const { registerRoutes } = await import("./routes");
    await registerRoutes(app);

    // Error handler
    app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
      const status = err.status || err.statusCode || 500;
      const message = status === 500 ? "Internal Server Error" : err.message;
      console.error(
        `[ERROR] ${JSON.stringify({
          status,
          method: req.method,
          path: req.path,
          message,
          timestamp: new Date().toISOString(),
          stack:
            process.env.NODE_ENV === "development" ? err.stack : undefined,
        })}`
      );
      res.status(status).json({ message });
    });

    // Serve frontend
    if (process.env.NODE_ENV === "development") {
      const vite = await (
        await import("vite")
      ).createServer({
        server: { middlewareMode: true, allowedHosts: true as any },
      });
      app.use(vite.middlewares as any);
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

    // Voice Agent WebSocket
    const { voiceAgent } = await import("./voice-agent");
    voiceAgent.setupWebSocket(server);
    console.log("✅ [VoiceAgent] WebSocket server listening on /media-stream");

    // Appointment Reminder Service
    const { AppointmentReminderService } = await import(
      "./appointment-reminder"
    );
    const { storage } = await import("./storage");
    const reminderService = AppointmentReminderService.getInstance(storage);
    reminderService.start();

    process.on("SIGTERM", () => {
      console.log("SIGTERM received, shutting down reminder service");
      AppointmentReminderService.resetInstance();
      server.close();
    });

    console.log("✅ All services initialized");
  } catch (err) {
    console.error("[INIT] Fatal initialization error:", err);
  }
})();
