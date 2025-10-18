import type { Express } from "express";
import { storage } from "./storage";
import { transcriptionService } from "./services/transcription";
import { authService } from "./auth";
import { authenticateToken, optionalAuth, logPhiAccess, type AuthenticatedRequest } from "./middleware";
import emrRoutes from "./routes/emr";
import complianceRoutes from "./routes/compliance";
import { rbac, Permission } from "./security/rbac";
import { 
  insertPatientSchema,
  insertTemplateSchema, 
  insertSessionSchema,
  insertTranscriptionSchema,
  loginSchema, 
  signupSchema, 
  forgotPasswordSchema, 
  resetPasswordSchema,
  insertUserProfileSchema 
} from "@shared/schema";
import { z } from "zod";
import { ZodError } from "zod";
import { auditLogger } from "./security/audit-logger";

export function registerRoutes(app: Express): void {
  
  // Authentication routes
  app.post("/api/auth/signup", async (req, res) => {
    try {
      const data = signupSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await authService.authenticateUser(data.email, "dummy");
      if (existingUser) {
        return res.status(400).json({ message: "Email already registered" });
      }

      const user = await authService.createUser({
        email: data.email,
        password: data.password,
        firstName: data.firstName,
        lastName: data.lastName,
      });

      const session = await authService.createSession(user.id);

      res.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        token: session.token,
        expiresAt: session.expiresAt,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Signup error:", error);
      res.status(500).json({ message: "Failed to create account" });
    }
  });

  // Add all other routes here without the HTTP server creation
  // This is a simplified version - you'll need to copy all routes from the original file
  
  // Authentication routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const data = loginSchema.parse(req.body);
      const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
      const userAgent = req.headers['user-agent'] || 'unknown';
      
      const user = await authService.authenticateUser(data.email, data.password, ipAddress, userAgent);
      if (!user) {
        return res.status(401).json({ message: "Invalid email or password" });
      }

      const session = await authService.createSession(user.id, ipAddress, userAgent);

      res.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        token: session.token,
        expiresAt: session.expiresAt,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.get("/api/auth/me", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const profiles = await authService.getUserProfiles(req.user.id);
      res.json({
        user: {
          id: req.user.id,
          email: req.user.email,
          firstName: req.user.firstName,
          lastName: req.user.lastName,
        },
        profiles,
      });
    } catch (error) {
      console.error("Get user error:", error);
      res.status(500).json({ message: "Failed to fetch user data" });
    }
  });

  // Essential API routes for core functionality
  
  // Logout route
  app.post("/api/auth/logout", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
      await authService.revokeSession(req.session.token, req.user.id, ipAddress);
      res.json({ message: "Logged out successfully" });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ message: "Logout failed" });
    }
  });

  // Patient routes
  app.get("/api/patients", authenticateToken, logPhiAccess, async (req: AuthenticatedRequest, res) => {
    try {
      const patients = await storage.getPatients(req.user.id);
      res.json(patients);
    } catch (error) {
      console.error("Get patients error:", error);
      res.status(500).json({ message: "Failed to fetch patients" });
    }
  });

  app.post("/api/patients", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const patientData = insertPatientSchema.parse({
        ...req.body,
        userId: req.user.id,
      });
      
      const patient = await storage.createPatient(patientData);
      res.json(patient);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Invalid input", errors: error.errors });
      }
      console.error("Create patient error:", error);
      res.status(500).json({ message: "Failed to create patient" });
    }
  });

  // Templates route
  app.get("/api/templates", optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const templates = await storage.getTemplates(req.user?.id);
      res.json(templates);
    } catch (error) {
      console.error("Get templates error:", error);
      res.status(500).json({ message: "Failed to fetch templates" });
    }
  });

  // Sessions routes  
  app.get("/api/sessions/recent", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const sessions = await storage.getRecentSessions(req.user.id);
      res.json(sessions);
    } catch (error) {
      console.error("Get recent sessions error:", error);
      res.status(500).json({ message: "Failed to fetch recent sessions" });
    }
  });

  // Stats route
  app.get("/api/stats/today", optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const stats = await storage.getTodayStats(req.user?.id);
      res.json(stats);
    } catch (error) {
      console.error("Get today stats error:", error);
      res.status(500).json({ message: "Failed to fetch today's stats" });
    }
  });

  // Session cleanup
  app.post("/api/sessions/cleanup", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      await storage.cleanupExpiredSessions();
      res.json({ message: "Cleanup completed" });
    } catch (error) {
      console.error("Session cleanup error:", error);
      res.status(500).json({ message: "Failed to cleanup sessions" });
    }
  });
  
  // EMR routes
  app.use("/api/emr", emrRoutes);
  
  // Compliance routes  
  app.use("/api/compliance", complianceRoutes);
}