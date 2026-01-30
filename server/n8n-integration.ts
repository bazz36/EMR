import { Express, Request, Response, NextFunction } from "express";
import { storage } from "./db-storage";
import { format, addDays, startOfDay, endOfDay, parseISO, isWithinInterval, setHours, setMinutes, addMinutes } from "date-fns";

interface N8nAuthenticatedRequest extends Request {
  n8nApiKey?: string;
}

// Middleware to authenticate n8n webhook requests
export function authenticateN8nWebhook(req: N8nAuthenticatedRequest, res: Response, next: NextFunction) {
  const apiKey = req.headers["x-n8n-api-key"] || req.headers["authorization"]?.replace("Bearer ", "");
  const expectedApiKey = process.env.N8N_WEBHOOK_API_KEY;

  if (!expectedApiKey) {
    console.error("[N8N] N8N_WEBHOOK_API_KEY not configured");
    return res.status(500).json({ error: "N8N integration not configured" });
  }

  if (!apiKey || apiKey !== expectedApiKey) {
    console.warn("[N8N] Unauthorized webhook request");
    return res.status(401).json({ error: "Unauthorized" });
  }

  req.n8nApiKey = apiKey as string;
  next();
}

// Helper function to generate available time slots for a given date
function generateTimeSlots(
  date: Date,
  availability: any[],
  existingAppointments: any[],
  blockouts: any[],
  slotDuration: number = 30
): { time: string; datetime: string; available: boolean }[] {
  const slots: { time: string; datetime: string; available: boolean }[] = [];
  const dayOfWeek = date.getDay();
  
  // Find availability for this day of week
  const dayAvailability = availability.filter(a => a.dayOfWeek === dayOfWeek && a.isActive);
  
  if (dayAvailability.length === 0) {
    return slots;
  }

  for (const avail of dayAvailability) {
    const [startHour, startMin] = avail.startTime.split(":").map(Number);
    const [endHour, endMin] = avail.endTime.split(":").map(Number);
    
    let currentSlot = setMinutes(setHours(date, startHour), startMin);
    const endTime = setMinutes(setHours(date, endHour), endMin);
    const duration = avail.slotDuration || slotDuration;

    while (currentSlot < endTime) {
      const slotEnd = addMinutes(currentSlot, duration);
      
      // Check if slot is blocked by a blockout
      const isBlocked = blockouts.some(block => {
        const blockStart = new Date(block.startDateTime);
        const blockEnd = new Date(block.endDateTime);
        return currentSlot >= blockStart && currentSlot < blockEnd;
      });

      // Check if slot is already booked
      const isBooked = existingAppointments.some(apt => {
        const aptTime = new Date(apt.appointmentDate);
        const aptEnd = addMinutes(aptTime, apt.duration || 30);
        return (currentSlot >= aptTime && currentSlot < aptEnd) || 
               (slotEnd > aptTime && slotEnd <= aptEnd);
      });

      slots.push({
        time: format(currentSlot, "h:mm a"),
        datetime: currentSlot.toISOString(),
        available: !isBlocked && !isBooked
      });

      currentSlot = slotEnd;
    }
  }

  return slots;
}

export function registerN8nRoutes(app: Express) {
  // ===== N8N WEBHOOK ENDPOINTS =====

  // Health check endpoint (no auth required)
  app.get("/api/n8n/health", (req, res) => {
    res.json({ 
      status: "ok", 
      service: "OrthoPal N8N Integration",
      timestamp: new Date().toISOString()
    });
  });

  // Get available appointment slots
  // POST /api/n8n/schedule/availability
  app.post("/api/n8n/schedule/availability", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const { 
        userId, 
        startDate, 
        endDate, 
        appointmentType,
        daysToCheck = 14 
      } = req.body;

      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }

      const start = startDate ? parseISO(startDate) : new Date();
      const end = endDate ? parseISO(endDate) : addDays(start, daysToCheck);

      // Get schedule availability for this user
      const availabilityRecord = await storage.getScheduleAvailability(userId);
      const availability = availabilityRecord ? [availabilityRecord] : [];
      
      // Get existing appointments in the date range
      const allAppointments = await storage.getAppointmentsByUser(userId);
      const appointmentsInRange = allAppointments.filter((apt: any) => {
        const aptDate = new Date(apt.appointmentDate);
        return aptDate >= startOfDay(start) && aptDate <= endOfDay(end) && 
               apt.status !== 'cancelled';
      });

      // Get blockouts in the date range
      const allBlockouts = await storage.getScheduleBlockoutsByUser(userId);
      const blockoutsInRange = allBlockouts.filter((block: any) => {
        const blockStart = new Date(block.startDateTime);
        const blockEnd = new Date(block.endDateTime);
        return blockEnd >= start && blockStart <= end;
      });

      // Generate available slots for each day
      const availableSlots: {
        date: string;
        dayName: string;
        slots: { time: string; datetime: string; available: boolean }[];
      }[] = [];

      let currentDate = startOfDay(start);
      while (currentDate <= end) {
        const slots = generateTimeSlots(
          currentDate, 
          availability, 
          appointmentsInRange, 
          blockoutsInRange
        ).filter(s => s.available);

        if (slots.length > 0) {
          availableSlots.push({
            date: format(currentDate, "yyyy-MM-dd"),
            dayName: format(currentDate, "EEEE, MMMM d"),
            slots: slots
          });
        }

        currentDate = addDays(currentDate, 1);
      }

      console.log(`[N8N] Schedule availability request for user ${userId}: ${availableSlots.length} days with slots`);

      res.json({
        success: true,
        userId,
        dateRange: {
          start: format(start, "yyyy-MM-dd"),
          end: format(end, "yyyy-MM-dd")
        },
        totalAvailableDays: availableSlots.length,
        availability: availableSlots
      });
    } catch (error) {
      console.error("[N8N] Error getting schedule availability:", error);
      res.status(500).json({ error: "Failed to get schedule availability" });
    }
  });

  // Book an appointment
  // POST /api/n8n/appointments/book
  app.post("/api/n8n/appointments/book", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const {
        userId,
        patientName,
        patientPhone,
        patientEmail,
        dateOfBirth,
        appointmentDateTime,
        appointmentType,
        duration = 30,
        chiefComplaint,
        insuranceProvider,
        notes
      } = req.body;

      // Validate required fields
      if (!userId || !patientName || !patientPhone || !appointmentDateTime || !appointmentType) {
        return res.status(400).json({ 
          error: "Missing required fields", 
          required: ["userId", "patientName", "patientPhone", "appointmentDateTime", "appointmentType"] 
        });
      }

      // Check if slot is still available
      const appointmentDate = parseISO(appointmentDateTime);
      const existingAppointments = await storage.getAppointmentsByUser(userId);
      const conflictingAppointment = existingAppointments.find((apt: any) => {
        const aptTime = new Date(apt.appointmentDate);
        const aptEnd = addMinutes(aptTime, apt.duration || 30);
        const newEnd = addMinutes(appointmentDate, duration);
        return apt.status !== 'cancelled' &&
               ((appointmentDate >= aptTime && appointmentDate < aptEnd) || 
                (newEnd > aptTime && newEnd <= aptEnd));
      });

      if (conflictingAppointment) {
        return res.status(409).json({ 
          error: "Time slot no longer available",
          conflictWith: format(new Date(conflictingAppointment.appointmentDate), "h:mm a")
        });
      }

      // Create the appointment
      const appointment = await storage.createAppointment({
        userId,
        patientName,
        patientPhone,
        patientEmail: patientEmail || null,
        dateOfBirth: dateOfBirth || null,
        appointmentDate,
        appointmentType,
        duration,
        chiefComplaint: chiefComplaint || null,
        insuranceProvider: insuranceProvider || null,
        notes: notes ? `[Booked via N8N Email Agent] ${notes}` : "[Booked via N8N Email Agent]",
        scheduledBy: "n8n_email_agent",
        status: "scheduled",
        staffReviewed: false
      });

      console.log(`[N8N] Appointment booked: ${appointment.id} for ${patientName} on ${format(appointmentDate, "PPpp")}`);

      res.json({
        success: true,
        appointment: {
          id: appointment.id,
          patientName: appointment.patientName,
          appointmentDate: appointment.appointmentDate,
          appointmentType: appointment.appointmentType,
          duration: appointment.duration,
          status: appointment.status,
          formattedDateTime: format(appointmentDate, "EEEE, MMMM d 'at' h:mm a")
        }
      });
    } catch (error) {
      console.error("[N8N] Error booking appointment:", error);
      res.status(500).json({ error: "Failed to book appointment" });
    }
  });

  // Search for patient by name, phone, or email
  // POST /api/n8n/patients/search
  app.post("/api/n8n/patients/search", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const { userId, searchTerm, searchBy = "name" } = req.body;

      if (!userId || !searchTerm) {
        return res.status(400).json({ error: "userId and searchTerm are required" });
      }

      // Get all patients for this user
      const allPatients = await storage.getPatients(userId);
      
      // Filter based on search criteria
      let matchedPatients = allPatients.filter((patient: any) => {
        const searchLower = searchTerm.toLowerCase();
        switch (searchBy) {
          case "name":
            return patient.name?.toLowerCase().includes(searchLower);
          case "phone":
            return patient.phone?.includes(searchTerm);
          case "email":
            return patient.email?.toLowerCase().includes(searchLower);
          case "dateOfBirth":
            return patient.dateOfBirth === searchTerm;
          default:
            return patient.name?.toLowerCase().includes(searchLower) ||
                   patient.phone?.includes(searchTerm) ||
                   patient.email?.toLowerCase().includes(searchLower);
        }
      });

      console.log(`[N8N] Patient search for "${searchTerm}" (${searchBy}): ${matchedPatients.length} results`);

      res.json({
        success: true,
        count: matchedPatients.length,
        patients: matchedPatients.map((p: any) => ({
          id: p.id,
          name: p.name,
          dateOfBirth: p.dateOfBirth,
          phone: p.phone,
          email: p.email,
          caseType: p.caseType,
          chiefComplaint: p.chiefComplaint,
          insuranceProvider: p.insuranceProvider
        }))
      });
    } catch (error) {
      console.error("[N8N] Error searching patients:", error);
      res.status(500).json({ error: "Failed to search patients" });
    }
  });

  // Get patient medical records (SOAP notes, documents, etc.)
  // POST /api/n8n/patients/:patientId/records
  app.post("/api/n8n/patients/:patientId/records", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const { patientId } = req.params;
      const { userId, recordTypes = ["soap_notes", "summary"] } = req.body;

      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }

      // Verify patient belongs to this user
      const patient = await storage.getPatient(patientId);
      if (!patient || patient.userId !== userId) {
        return res.status(404).json({ error: "Patient not found" });
      }

      const result: any = {
        success: true,
        patientId,
        patientName: patient.name,
        dateOfBirth: patient.dateOfBirth,
        records: {}
      };

      // Get SOAP notes
      if (recordTypes.includes("soap_notes") || recordTypes.includes("all")) {
        const allSessions = await storage.getSessions(userId);
        const sessions = allSessions.filter((s: any) => s.patientId === patientId);
        result.records.soapNotes = sessions.map((session: any) => ({
          id: session.id,
          visitDate: session.visitDate,
          visitType: session.visitType,
          chiefComplaint: session.chiefComplaint,
          subjective: session.subjective,
          objective: session.objective,
          assessment: session.assessment,
          plan: session.plan,
          icdCodes: session.icdCodes,
          cptCodes: session.cptCodes,
          createdAt: session.createdAt
        }));
      }

      // Get patient summary
      if (recordTypes.includes("summary") || recordTypes.includes("all")) {
        result.records.summary = {
          name: patient.name,
          dateOfBirth: patient.dateOfBirth,
          mrn: patient.mrn,
          caseType: patient.caseType,
          insuranceProvider: patient.insuranceProvider,
          dateOfInjury: patient.dateOfInjury,
          lastChiefComplaint: patient.lastChiefComplaint,
          bodyPartsOnClaim: patient.bodyPartsOnClaim,
          caseStatus: patient.caseStatus
        };
      }

      // Get alerts
      if (recordTypes.includes("alerts") || recordTypes.includes("all")) {
        const alerts = await storage.getPatientAlerts(patientId);
        result.records.alerts = alerts.map((a: any) => ({
          type: a.alertType,
          severity: a.severity,
          title: a.title,
          description: a.description,
          isActive: a.isActive
        }));
      }

      // Get vitals history
      if (recordTypes.includes("vitals") || recordTypes.includes("all")) {
        const vitals = await storage.getPatientVitals(patientId);
        result.records.vitals = vitals.slice(0, 10).map((v: any) => ({
          recordedAt: v.recordedAt,
          bloodPressureSystolic: v.bloodPressureSystolic,
          bloodPressureDiastolic: v.bloodPressureDiastolic,
          heartRate: v.heartRate,
          temperature: v.temperature,
          weight: v.weight,
          height: v.height,
          bmi: v.bmi,
          painLevel: v.painLevel
        }));
      }

      // Get referrals
      if (recordTypes.includes("referrals") || recordTypes.includes("all")) {
        const referrals = await storage.getPatientReferrals(patientId);
        result.records.referrals = referrals.map((r: any) => ({
          specialistName: r.specialistName,
          specialty: r.specialistSpecialty,
          status: r.status,
          urgency: r.urgency,
          reason: r.reasonForReferral,
          referralDate: r.referralDate
        }));
      }

      // Get prescriptions
      if (recordTypes.includes("prescriptions") || recordTypes.includes("all")) {
        const prescriptions = await storage.getPatientPrescriptions(patientId);
        result.records.prescriptions = prescriptions.map((rx: any) => ({
          medicationName: rx.medicationName,
          dosage: rx.dosage,
          frequency: rx.frequency,
          status: rx.status,
          prescribedDate: rx.prescribedDate,
          physician: rx.prescribingPhysician
        }));
      }

      console.log(`[N8N] Medical records retrieved for patient ${patientId}: ${Object.keys(result.records).join(", ")}`);

      res.json(result);
    } catch (error) {
      console.error("[N8N] Error getting patient records:", error);
      res.status(500).json({ error: "Failed to get patient records" });
    }
  });

  // Get upcoming appointments for a patient
  // POST /api/n8n/patients/:patientId/appointments
  app.post("/api/n8n/patients/:patientId/appointments", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const { patientId } = req.params;
      const { userId, includeHistory = false } = req.body;

      if (!userId) {
        return res.status(400).json({ error: "userId is required" });
      }

      // Get all appointments and filter by patient
      const allAppointments = await storage.getAppointmentsByUser(userId);
      const patientAppointments = allAppointments.filter((apt: any) => apt.patientId === patientId);

      const now = new Date();
      const upcoming = patientAppointments.filter((apt: any) => 
        new Date(apt.appointmentDate) >= now && apt.status !== 'cancelled'
      ).sort((a: any, b: any) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());

      const result: any = {
        success: true,
        patientId,
        upcomingAppointments: upcoming.map((apt: any) => ({
          id: apt.id,
          appointmentDate: apt.appointmentDate,
          formattedDate: format(new Date(apt.appointmentDate), "EEEE, MMMM d 'at' h:mm a"),
          appointmentType: apt.appointmentType,
          duration: apt.duration,
          status: apt.status,
          chiefComplaint: apt.chiefComplaint
        }))
      };

      if (includeHistory) {
        const history = patientAppointments.filter((apt: any) => 
          new Date(apt.appointmentDate) < now || apt.status === 'cancelled'
        ).sort((a: any, b: any) => new Date(b.appointmentDate).getTime() - new Date(a.appointmentDate).getTime());

        result.appointmentHistory = history.slice(0, 10).map((apt: any) => ({
          id: apt.id,
          appointmentDate: apt.appointmentDate,
          formattedDate: format(new Date(apt.appointmentDate), "MMMM d, yyyy 'at' h:mm a"),
          appointmentType: apt.appointmentType,
          status: apt.status
        }));
      }

      console.log(`[N8N] Appointments retrieved for patient ${patientId}: ${result.upcomingAppointments.length} upcoming`);

      res.json(result);
    } catch (error) {
      console.error("[N8N] Error getting patient appointments:", error);
      res.status(500).json({ error: "Failed to get patient appointments" });
    }
  });

  console.log("✅ [N8N] Integration routes registered");
}
