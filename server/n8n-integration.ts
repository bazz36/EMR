import { Express, Request, Response, NextFunction } from "express";
import { storage } from "./db-storage";
import { format, addDays, startOfDay, endOfDay, parseISO, setHours, setMinutes, addMinutes } from "date-fns";

interface N8nAuthenticatedRequest extends Request {
  n8nApiKey?: string;
}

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

let _cachedOwnerUserId: string | null = null;
let _ownerCacheTime = 0;

async function getOwnerUserId(): Promise<string> {
  if (_cachedOwnerUserId && Date.now() - _ownerCacheTime < 300000) {
    return _cachedOwnerUserId;
  }
  try {
    const { db } = await import('./db');
    const { userProfiles } = await import('@shared/schema');
    const allProfiles = await db.select().from(userProfiles);
    for (const p of allProfiles) {
      const settings = (p as any).settings || {};
      if (settings.elevenLabsAgentId) {
        _cachedOwnerUserId = p.userId;
        _ownerCacheTime = Date.now();
        console.log(`[N8N] Resolved owner user ID: ${_cachedOwnerUserId}`);
        return _cachedOwnerUserId!;
      }
    }
    if (allProfiles.length > 0) {
      _cachedOwnerUserId = allProfiles[0].userId;
      _ownerCacheTime = Date.now();
      console.log(`[N8N] Using first profile as owner: ${_cachedOwnerUserId}`);
      return _cachedOwnerUserId!;
    }
  } catch (e) {
    console.error('[N8N] Error resolving owner user ID:', e);
  }
  return 'system';
}

async function resolveUserId(requestUserId?: string): Promise<string> {
  if (requestUserId && requestUserId !== 'auto') return requestUserId;
  return await getOwnerUserId();
}

async function getOwnerAvailability(userId: string): Promise<any[]> {
  const ownerAvailability = await storage.getScheduleAvailabilityByUser(userId);
  if (ownerAvailability.length > 0) return ownerAvailability;
  const systemAvailability = await storage.getScheduleAvailabilityByUser('system');
  return systemAvailability;
}

async function getOwnerBlockouts(userId: string): Promise<any[]> {
  const ownerBlockouts = await storage.getScheduleBlockoutsByUser(userId);
  const systemBlockouts = await storage.getScheduleBlockoutsByUser('system');
  return [...ownerBlockouts, ...systemBlockouts];
}

function generateTimeSlots(
  date: Date,
  availability: any[],
  existingAppointments: any[],
  blockouts: any[],
  slotDuration: number = 30
): { time: string; datetime: string; available: boolean }[] {
  const slots: { time: string; datetime: string; available: boolean }[] = [];
  const dayOfWeek = date.getDay();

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

      const isBlocked = blockouts.some(block => {
        const blockStart = new Date(block.startDateTime);
        const blockEnd = new Date(block.endDateTime);
        return currentSlot >= blockStart && currentSlot < blockEnd;
      });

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

  app.get("/api/n8n/health", (req, res) => {
    res.json({
      status: "ok",
      service: "OrthoPal N8N Integration",
      timestamp: new Date().toISOString(),
      endpoints: [
        "POST /api/n8n/schedule/availability",
        "POST /api/n8n/appointments/book",
        "POST /api/n8n/appointments/reschedule",
        "POST /api/n8n/appointments/cancel",
        "POST /api/n8n/patients/search",
        "POST /api/n8n/patients/create",
        "POST /api/n8n/patients/:patientId/records",
        "POST /api/n8n/patients/:patientId/appointments"
      ],
      notes: "All endpoints accept optional 'userId' in body. If omitted or set to 'auto', the system auto-resolves the clinic owner."
    });
  });

  app.post("/api/n8n/schedule/availability", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const {
        userId: requestUserId,
        startDate,
        endDate,
        appointmentType,
        daysToCheck = 14
      } = req.body;

      const userId = await resolveUserId(requestUserId);
      console.log(`[N8N] Schedule availability request - resolved userId: ${userId}`);

      const start = startDate ? parseISO(startDate) : new Date();
      const end = endDate ? parseISO(endDate) : addDays(start, daysToCheck);

      const availability = await getOwnerAvailability(userId);

      const allAppointments = await storage.getAppointmentsByUser(userId);
      const appointmentsInRange = allAppointments.filter((apt: any) => {
        const aptDate = new Date(apt.appointmentDate);
        return aptDate >= startOfDay(start) && aptDate <= endOfDay(end) &&
               apt.status !== 'cancelled';
      });

      const blockouts = await getOwnerBlockouts(userId);
      const blockoutsInRange = blockouts.filter((block: any) => {
        const blockStart = new Date(block.startDateTime);
        const blockEnd = new Date(block.endDateTime);
        return blockEnd >= start && blockStart <= end;
      });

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

      console.log(`[N8N] Found ${availableSlots.length} days with available slots`);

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

  app.post("/api/n8n/appointments/book", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const {
        userId: requestUserId,
        patientName,
        patientPhone,
        patientEmail,
        dateOfBirth,
        appointmentDateTime,
        appointmentType,
        duration = 30,
        chiefComplaint,
        insuranceProvider,
        caseType,
        notes
      } = req.body;

      const userId = await resolveUserId(requestUserId);
      console.log(`[N8N] Book appointment request - resolved userId: ${userId}, patient: ${patientName}`);

      if (!patientName || !appointmentDateTime || !appointmentType) {
        return res.status(400).json({
          error: "Missing required fields",
          required: ["patientName", "appointmentDateTime", "appointmentType"],
          optional: ["patientPhone", "patientEmail", "dateOfBirth", "duration", "chiefComplaint", "insuranceProvider", "caseType", "notes", "userId"]
        });
      }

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

      let patientId: string | undefined;
      if (patientName) {
        const existingPatients = await storage.getPatients(userId);
        const match = existingPatients.find((p: any) => {
          const nameMatch = p.name?.toLowerCase() === patientName.toLowerCase();
          if (dateOfBirth && p.dateOfBirth) {
            return nameMatch && p.dateOfBirth === dateOfBirth;
          }
          return nameMatch;
        });
        if (match) {
          patientId = match.id;
          console.log(`[N8N] Matched existing patient: ${match.id} (${match.name})`);
        }
      }

      const appointment = await storage.createAppointment({
        userId,
        patientId: patientId || null,
        patientName,
        patientPhone: patientPhone || "N/A",
        patientEmail: patientEmail || "",
        dateOfBirth: dateOfBirth || "",
        appointmentDate,
        appointmentType,
        duration,
        chiefComplaint: chiefComplaint || null,
        insuranceProvider: insuranceProvider || null,
        caseType: caseType || null,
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
          patientId: patientId || null,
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

  app.post("/api/n8n/appointments/reschedule", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const {
        userId: requestUserId,
        appointmentId,
        patientName,
        newDateTime,
        reason
      } = req.body;

      const userId = await resolveUserId(requestUserId);
      console.log(`[N8N] Reschedule request - resolved userId: ${userId}`);

      if (!newDateTime || (!appointmentId && !patientName)) {
        return res.status(400).json({
          error: "Missing required fields",
          required: ["newDateTime", "appointmentId OR patientName"],
          optional: ["reason", "userId"]
        });
      }

      let appointment: any = null;

      if (appointmentId) {
        appointment = await storage.getAppointment(appointmentId);
        if (appointment && appointment.userId !== userId) {
          return res.status(404).json({ error: "Appointment not found" });
        }
      } else if (patientName) {
        const allAppointments = await storage.getAppointmentsByUser(userId);
        const now = new Date();
        const upcoming = allAppointments
          .filter((apt: any) =>
            apt.patientName?.toLowerCase().includes(patientName.toLowerCase()) &&
            new Date(apt.appointmentDate) >= now &&
            apt.status !== 'cancelled'
          )
          .sort((a: any, b: any) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());
        appointment = upcoming[0];
      }

      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      const newDate = parseISO(newDateTime);

      const existingAppointments = await storage.getAppointmentsByUser(userId);
      const conflicting = existingAppointments.find((apt: any) => {
        if (apt.id === appointment.id) return false;
        const aptTime = new Date(apt.appointmentDate);
        const aptEnd = addMinutes(aptTime, apt.duration || 30);
        const newEnd = addMinutes(newDate, appointment.duration || 30);
        return apt.status !== 'cancelled' &&
               ((newDate >= aptTime && newDate < aptEnd) ||
                (newEnd > aptTime && newEnd <= aptEnd));
      });

      if (conflicting) {
        return res.status(409).json({
          error: "New time slot not available",
          conflictWith: format(new Date(conflicting.appointmentDate), "h:mm a")
        });
      }

      const oldDate = format(new Date(appointment.appointmentDate), "EEEE, MMMM d 'at' h:mm a");
      const rescheduledNote = `[Rescheduled via N8N] From ${oldDate}${reason ? ` - Reason: ${reason}` : ''}`;

      await storage.updateAppointment(appointment.id, {
        appointmentDate: newDate,
        notes: appointment.notes ? `${appointment.notes}\n${rescheduledNote}` : rescheduledNote,
        status: "scheduled"
      });

      console.log(`[N8N] Appointment ${appointment.id} rescheduled to ${format(newDate, "PPpp")}`);

      res.json({
        success: true,
        appointment: {
          id: appointment.id,
          patientName: appointment.patientName,
          previousDateTime: oldDate,
          newDateTime: format(newDate, "EEEE, MMMM d 'at' h:mm a"),
          appointmentType: appointment.appointmentType,
          status: "scheduled"
        }
      });
    } catch (error) {
      console.error("[N8N] Error rescheduling appointment:", error);
      res.status(500).json({ error: "Failed to reschedule appointment" });
    }
  });

  app.post("/api/n8n/appointments/cancel", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const {
        userId: requestUserId,
        appointmentId,
        patientName,
        reason
      } = req.body;

      const userId = await resolveUserId(requestUserId);
      console.log(`[N8N] Cancel request - resolved userId: ${userId}`);

      if (!appointmentId && !patientName) {
        return res.status(400).json({
          error: "Missing required fields",
          required: ["appointmentId OR patientName"],
          optional: ["reason", "userId"]
        });
      }

      let appointment: any = null;

      if (appointmentId) {
        appointment = await storage.getAppointment(appointmentId);
        if (appointment && appointment.userId !== userId) {
          return res.status(404).json({ error: "Appointment not found" });
        }
      } else if (patientName) {
        const allAppointments = await storage.getAppointmentsByUser(userId);
        const now = new Date();
        const upcoming = allAppointments
          .filter((apt: any) =>
            apt.patientName?.toLowerCase().includes(patientName.toLowerCase()) &&
            new Date(apt.appointmentDate) >= now &&
            apt.status !== 'cancelled'
          )
          .sort((a: any, b: any) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());
        appointment = upcoming[0];
      }

      if (!appointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }

      const cancelNote = `[Cancelled via N8N]${reason ? ` Reason: ${reason}` : ''}`;

      await storage.updateAppointment(appointment.id, {
        status: "cancelled",
        notes: appointment.notes ? `${appointment.notes}\n${cancelNote}` : cancelNote
      });

      console.log(`[N8N] Appointment ${appointment.id} cancelled for ${appointment.patientName}`);

      res.json({
        success: true,
        appointment: {
          id: appointment.id,
          patientName: appointment.patientName,
          appointmentDate: format(new Date(appointment.appointmentDate), "EEEE, MMMM d 'at' h:mm a"),
          status: "cancelled",
          reason: reason || "Not specified"
        }
      });
    } catch (error) {
      console.error("[N8N] Error cancelling appointment:", error);
      res.status(500).json({ error: "Failed to cancel appointment" });
    }
  });

  app.post("/api/n8n/patients/create", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const {
        userId: requestUserId,
        name,
        dateOfBirth,
        caseType,
        chiefComplaint,
        insuranceProvider,
        insuranceId,
        dateOfInjury,
        attorney,
        bodyPartsOnClaim
      } = req.body;

      const userId = await resolveUserId(requestUserId);
      console.log(`[N8N] Create patient request - resolved userId: ${userId}, name: ${name}`);

      if (!name) {
        return res.status(400).json({
          error: "Patient name is required",
          required: ["name"],
          optional: ["dateOfBirth", "caseType", "chiefComplaint", "insuranceProvider", "insuranceId", "dateOfInjury", "attorney", "bodyPartsOnClaim", "userId"]
        });
      }

      const existingPatients = await storage.getPatients(userId);
      const duplicate = existingPatients.find((p: any) => {
        const nameMatch = p.name?.toLowerCase() === name.toLowerCase();
        if (dateOfBirth && p.dateOfBirth) {
          return nameMatch && p.dateOfBirth === dateOfBirth;
        }
        return nameMatch;
      });

      if (duplicate) {
        console.log(`[N8N] Patient already exists: ${duplicate.id} (${duplicate.name})`);
        return res.json({
          success: true,
          isExisting: true,
          patient: {
            id: duplicate.id,
            name: duplicate.name,
            dateOfBirth: duplicate.dateOfBirth,
            caseType: duplicate.caseType,
            insuranceProvider: duplicate.insuranceProvider
          }
        });
      }

      const patient = await storage.createPatient({
        userId,
        name,
        mrn: `N8N-${Date.now()}`,
        dateOfBirth: dateOfBirth || "01/01/1900",
        caseType: caseType || null,
        lastChiefComplaint: chiefComplaint || null,
        insuranceProvider: insuranceProvider || null,
        insurancePolicyNumber: insuranceId || null,
        dateOfInjury: dateOfInjury || null,
        bodyPartsOnClaim: bodyPartsOnClaim || null,
        claimsAdjusterContact: attorney || null
      });

      console.log(`[N8N] Patient created: ${patient.id} (${name})`);

      res.json({
        success: true,
        isExisting: false,
        patient: {
          id: patient.id,
          name: patient.name,
          dateOfBirth: patient.dateOfBirth,
          caseType: patient.caseType,
          insuranceProvider: patient.insuranceProvider
        }
      });
    } catch (error) {
      console.error("[N8N] Error creating patient:", error);
      res.status(500).json({ error: "Failed to create patient" });
    }
  });

  app.post("/api/n8n/patients/search", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const { userId: requestUserId, searchTerm, searchBy = "name" } = req.body;

      if (!searchTerm) {
        return res.status(400).json({ error: "searchTerm is required" });
      }

      const userId = await resolveUserId(requestUserId);
      console.log(`[N8N] Patient search - resolved userId: ${userId}, term: "${searchTerm}" (${searchBy})`);

      const allPatients = await storage.getPatients(userId);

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

      console.log(`[N8N] Patient search results: ${matchedPatients.length} matches`);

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

  app.post("/api/n8n/patients/:patientId/records", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const { patientId } = req.params;
      const { userId: requestUserId, recordTypes = ["soap_notes", "summary"] } = req.body;

      const userId = await resolveUserId(requestUserId);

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

      console.log(`[N8N] Records retrieved for patient ${patientId}: ${Object.keys(result.records).join(", ")}`);

      res.json(result);
    } catch (error) {
      console.error("[N8N] Error getting patient records:", error);
      res.status(500).json({ error: "Failed to get patient records" });
    }
  });

  app.post("/api/n8n/patients/:patientId/appointments", authenticateN8nWebhook, async (req: N8nAuthenticatedRequest, res) => {
    try {
      const { patientId } = req.params;
      const { userId: requestUserId, includeHistory = false } = req.body;

      const userId = await resolveUserId(requestUserId);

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

      console.log(`[N8N] Appointments for patient ${patientId}: ${result.upcomingAppointments.length} upcoming`);

      res.json(result);
    } catch (error) {
      console.error("[N8N] Error getting patient appointments:", error);
      res.status(500).json({ error: "Failed to get patient appointments" });
    }
  });

  console.log("✅ [N8N] Integration routes registered");
}
