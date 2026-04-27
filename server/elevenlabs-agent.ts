// ElevenLabs Conversational AI Agent Webhooks
// These endpoints are called by the ElevenLabs phone agent during conversations
// to access patient records, schedule appointments, and navigate the EMR

import { Router, Request, Response } from 'express';
import express from 'express';
import { storage } from './storage';
import twilio from 'twilio';
import { authService } from './auth';

const router = Router();

router.use(express.json({ limit: '10mb' }));

// Initialize Twilio client for SMS confirmations
const twilioClient = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
  ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  : null;

const twilioFromNumber = process.env.TWILIO_PHONE_NUMBER;

// Send SMS confirmation
async function sendSmsConfirmation(
  toPhone: string,
  message: string
): Promise<boolean> {
  if (!twilioClient || !twilioFromNumber) {
    console.log('[ElevenLabs Agent] Twilio not configured, skipping SMS');
    return false;
  }

  if (!toPhone || toPhone.length < 10) {
    console.log('[ElevenLabs Agent] Invalid phone number, skipping SMS');
    return false;
  }

  try {
    // Format phone number
    let formattedPhone = toPhone.replace(/\D/g, '');
    if (formattedPhone.length === 10) {
      formattedPhone = '+1' + formattedPhone;
    } else if (!formattedPhone.startsWith('+')) {
      formattedPhone = '+' + formattedPhone;
    }

    await twilioClient.messages.create({
      body: message,
      from: twilioFromNumber,
      to: formattedPhone
    });

    console.log(`[ElevenLabs Agent] SMS sent to ${formattedPhone}`);
    return true;
  } catch (error) {
    console.error('[ElevenLabs Agent] SMS send error:', error);
    return false;
  }
}

// Verify webhook signature (for production security)
function verifyElevenLabsWebhook(req: Request): boolean {
  const authHeader = req.headers['x-elevenlabs-signature'] || req.headers['authorization'];
  const apiKey = process.env.ELEVENLABS_WEBHOOK_SECRET;
  
  if (!apiKey) return true;
  return authHeader === `Bearer ${apiKey}` || authHeader === apiKey;
}

let _cachedOwnerUserId: string | null = null;
let _ownerCacheTime = 0;

async function getOwnerUserId(): Promise<string> {
  if (_cachedOwnerUserId && Date.now() - _ownerCacheTime < 300000) {
    return _cachedOwnerUserId;
  }
  try {
    const systemProfiles = await storage.getUserProfiles('system');
    for (const p of systemProfiles) {
      const settings = (p as any).settings || {};
      if (settings.elevenLabsAgentId) {
        _cachedOwnerUserId = (p as any).userId;
        _ownerCacheTime = Date.now();
        return _cachedOwnerUserId!;
      }
    }
    const { db } = await import('./db');
    const { userProfiles } = await import('@shared/schema');
    const allProfiles = await db.select().from(userProfiles);
    for (const p of allProfiles) {
      const settings = (p as any).settings || {};
      if (settings.elevenLabsAgentId) {
        _cachedOwnerUserId = p.userId;
        _ownerCacheTime = Date.now();
        return _cachedOwnerUserId!;
      }
    }
    if (allProfiles.length > 0) {
      _cachedOwnerUserId = allProfiles[0].userId;
      _ownerCacheTime = Date.now();
      return _cachedOwnerUserId!;
    }
  } catch (e) {
    console.error('[ElevenLabs Agent] Error resolving owner user ID:', e);
  }
  return 'system';
}

async function getOwnerAvailability(): Promise<any[]> {
  const ownerId = await getOwnerUserId();
  const ownerAvailability = await storage.getScheduleAvailabilityByUser(ownerId);
  if (ownerAvailability.length > 0) return ownerAvailability;
  const systemAvailability = await storage.getScheduleAvailabilityByUser('system');
  return systemAvailability;
}

async function getOwnerBlockouts(): Promise<any[]> {
  const ownerId = await getOwnerUserId();
  const ownerBlockouts = await storage.getScheduleBlockoutsByUser(ownerId);
  const systemBlockouts = await storage.getScheduleBlockoutsByUser('system');
  return [...ownerBlockouts, ...systemBlockouts];
}

async function getOwnerAppointments(startDate?: Date, endDate?: Date): Promise<any[]> {
  const ownerId = await getOwnerUserId();
  if (startDate && endDate) {
    const ownerApts = await storage.getAppointmentsByDateRange(ownerId, startDate, endDate);
    const systemApts = await storage.getAppointmentsByDateRange('system', startDate, endDate);
    const ids = new Set(ownerApts.map((a: any) => a.id));
    return [...ownerApts, ...systemApts.filter((a: any) => !ids.has(a.id))];
  }
  const ownerApts = await storage.getAppointmentsByUser(ownerId);
  const systemApts = await storage.getAppointmentsByUser('system');
  const ids = new Set(ownerApts.map((a: any) => a.id));
  return [...ownerApts, ...systemApts.filter((a: any) => !ids.has(a.id))];
}

async function getOwnerProfileSettings(): Promise<any> {
  const ownerId = await getOwnerUserId();
  const profiles = await storage.getUserProfiles(ownerId);
  const profile = profiles.find((p: any) => p.isDefault) || profiles[0];
  return (profile?.settings as any) || {};
}

// Helper to parse name into parts
function parsePatientName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  return { 
    firstName: parts[0], 
    lastName: parts.slice(1).join(' ')
  };
}

// ===============================
// Patient Lookup Tools
// ===============================

router.post('/tools/patient-lookup', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { name, date_of_birth, phone_number, account_number } = req.body;
    console.log('[ElevenLabs Agent] Patient lookup request:', { name, date_of_birth, phone_number, account_number });

    const ownerId = await getOwnerUserId();
    console.log('[ElevenLabs Agent] Resolved owner user ID:', ownerId);
    const allPatients = await storage.getPatients(ownerId);
    let matchedPatients = allPatients;

    if (account_number) {
      matchedPatients = allPatients.filter((p: any) => 
        p.id === account_number || p.mrn === account_number
      );
    } else if (name) {
      const searchName = name.toLowerCase();
      matchedPatients = allPatients.filter((p: any) => {
        const patientName = (p.name || '').toLowerCase();
        return patientName.includes(searchName);
      });
    }

    if (date_of_birth && matchedPatients.length > 1) {
      matchedPatients = matchedPatients.filter((p: any) => {
        if (!p.dateOfBirth) return false;
        return p.dateOfBirth === date_of_birth;
      });
    }

    if (phone_number) {
      const cleanPhone = phone_number.replace(/\D/g, '');
      matchedPatients = matchedPatients.filter((p: any) => {
        const patientPhone = (p.phone || '').replace(/\D/g, '');
        return patientPhone.includes(cleanPhone) || cleanPhone.includes(patientPhone);
      });
    }

    if (matchedPatients.length === 0) {
      return res.json({
        success: false,
        message: "No patient found matching the provided information. Please verify the name and date of birth.",
        patients: []
      });
    }

    if (matchedPatients.length > 3) {
      return res.json({
        success: false,
        message: `Found ${matchedPatients.length} patients. Please provide more details like date of birth to narrow down.`,
        patients: matchedPatients.slice(0, 3).map((p: any) => ({
          name: p.name,
          dateOfBirth: p.dateOfBirth
        }))
      });
    }

    const patientSummaries = matchedPatients.map((p: any) => ({
      patientId: p.id,
      name: p.name,
      dateOfBirth: p.dateOfBirth,
      phone: p.phone,
      insuranceProvider: p.insuranceProvider,
      mrn: p.mrn
    }));

    res.json({
      success: true,
      message: `Found ${matchedPatients.length} patient(s).`,
      patients: patientSummaries
    });
  } catch (error) {
    console.error('[ElevenLabs Agent] Patient lookup error:', error);
    res.status(500).json({ 
      success: false, 
      message: "I'm having trouble accessing patient records right now. Please hold while I transfer you to our staff." 
    });
  }
});

// Get patient's medical summary
router.post('/tools/patient-medical-summary', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { patient_id } = req.body;

    if (!patient_id) {
      return res.json({
        success: false,
        message: "I need the patient ID to retrieve their medical summary."
      });
    }

    const patient = await storage.getPatient(patient_id);
    if (!patient) {
      return res.json({
        success: false,
        message: "I couldn't find that patient in our system."
      });
    }

    // Get recent SOAP notes
    const soapNotes = await storage.getSoapNotesByPatient(patient_id);
    const recentNotes = soapNotes
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);

    // Get upcoming appointments
    const medOwnerId = await getOwnerUserId();
    const ownerApts = await storage.getAppointmentsByUser(patient.userId || medOwnerId);
    const upcomingAppointments = ownerApts.filter((apt: any) => 
      apt.patientId === patient_id && 
      new Date(apt.appointmentDate) > new Date()
    ).sort((a: any, b: any) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());

    const summary = {
      success: true,
      patientName: patient.name,
      dateOfBirth: patient.dateOfBirth,
      mrn: patient.mrn,
      caseType: patient.caseType || "Not specified",
      insuranceProvider: patient.insuranceProvider || "Not on file",
      recentVisits: recentNotes.map((note: any) => ({
        date: new Date(note.createdAt).toLocaleDateString(),
        chiefComplaint: note.chiefComplaint,
        assessment: note.assessment?.substring(0, 200)
      })),
      upcomingAppointments: upcomingAppointments.slice(0, 3).map((apt: any) => ({
        date: new Date(apt.appointmentDate).toLocaleDateString(),
        time: new Date(apt.appointmentDate).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
        type: apt.appointmentType
      })),
      lastVisitSummary: recentNotes[0] ? 
        `Last visit on ${new Date(recentNotes[0].createdAt).toLocaleDateString()} for ${recentNotes[0].chiefComplaint}` :
        "No recent visits on file"
    };

    res.json(summary);
  } catch (error) {
    console.error('[ElevenLabs Agent] Medical summary error:', error);
    res.status(500).json({ 
      success: false, 
      message: "I'm having trouble accessing the medical records. Let me transfer you to our medical records department." 
    });
  }
});

// Helper: convert 24h time string to 12h display
function formatTime12h(time24: string): string {
  const [h, m] = time24.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${hour12}:${(m || 0).toString().padStart(2, '0')} ${period}`;
}

// Helper: find the next day with configured availability
function findNextAvailableDay(allAvailability: any[], fromDate: Date): string | null {
  const activeDays = Array.from(new Set(
    allAvailability
      .filter((a: any) => a.isActive !== false)
      .map((a: any) => a.dayOfWeek)
  )).sort((a: any, b: any) => a - b);

  if (activeDays.length === 0) return null;

  for (let offset = 1; offset <= 14; offset++) {
    const checkDate = new Date(fromDate);
    checkDate.setDate(checkDate.getDate() + offset);
    if (activeDays.includes(checkDate.getDay())) {
      return checkDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    }
  }
  return null;
}

// ===============================
// Appointment Scheduling Tools
// ===============================

function parseNaturalDate(dateStr: string): Date {
  if (!dateStr) return new Date();
  
  const lower = dateStr.toLowerCase().trim();
  const now = new Date();
  
  if (lower === 'today') return new Date(now);
  if (lower === 'tomorrow') {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return d;
  }
  if (lower === 'day after tomorrow') {
    const d = new Date(now);
    d.setDate(d.getDate() + 2);
    return d;
  }
  
  const inDaysMatch = lower.match(/in (\d+) days?/);
  if (inDaysMatch) {
    const d = new Date(now);
    d.setDate(d.getDate() + parseInt(inDaysMatch[1]));
    return d;
  }
  
  const nextWeekMatch = lower.match(/next week/);
  if (nextWeekMatch) {
    const d = new Date(now);
    d.setDate(d.getDate() + 7);
    return d;
  }
  
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const nextDayMatch = lower.match(/(?:next |this )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)/);
  if (nextDayMatch) {
    const targetDay = dayNames.indexOf(nextDayMatch[1]);
    const d = new Date(now);
    let daysUntil = targetDay - d.getDay();
    if (daysUntil <= 0) daysUntil += 7;
    if (lower.startsWith('next ') && daysUntil <= 7) daysUntil += 7;
    d.setDate(d.getDate() + daysUntil);
    return d;
  }
  
  const monthNames = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const monthDayMatch = lower.match(/(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?/);
  if (monthDayMatch) {
    const month = monthNames.indexOf(monthDayMatch[1]);
    const day = parseInt(monthDayMatch[2]);
    let year = monthDayMatch[3] ? parseInt(monthDayMatch[3]) : now.getFullYear();
    const candidate = new Date(year, month, day);
    if (candidate < now && !monthDayMatch[3]) {
      candidate.setFullYear(candidate.getFullYear() + 1);
    }
    return candidate;
  }
  
  const mmddMatch = lower.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/);
  if (mmddMatch) {
    const month = parseInt(mmddMatch[1]) - 1;
    const day = parseInt(mmddMatch[2]);
    let year = mmddMatch[3] ? parseInt(mmddMatch[3]) : now.getFullYear();
    if (year < 100) year += 2000;
    const candidate = new Date(year, month, day);
    if (candidate < now && !mmddMatch[3]) {
      candidate.setFullYear(candidate.getFullYear() + 1);
    }
    return candidate;
  }
  
  const parsed = new Date(dateStr);
  if (!isNaN(parsed.getTime())) return parsed;
  
  return new Date();
}

router.post('/tools/check-availability', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { date, appointment_type, timestamp, tool } = req.body;
    const dateInput = date || timestamp;
    console.log('[ElevenLabs Agent] Check availability request:', { date, timestamp, dateInput, appointment_type, tool });

    if (!dateInput) {
      return res.json({
        success: false,
        message: "I need a date to check availability. What day would you like to come in?"
      });
    }

    const requestedDate = parseNaturalDate(dateInput);
    if (requestedDate < new Date(new Date().toDateString())) {
      return res.json({
        success: false,
        message: "That date has already passed. Would you like me to check availability for an upcoming date?",
        availableSlots: []
      });
    }

    const dayOfWeek = requestedDate.getDay();
    const requestedDateStr = requestedDate.toISOString().split('T')[0];

    const allAvailability = await getOwnerAvailability();
    console.log('[ElevenLabs Agent] Found', allAvailability.length, 'availability slots');
    const dateSpecificSlots = allAvailability.filter((a: any) => 
      a.specificDate === requestedDateStr && a.isActive !== false
    );
    const recurringSlots = allAvailability.filter((a: any) => 
      !a.specificDate && a.dayOfWeek === dayOfWeek && a.isActive !== false
    );
    const daySlots = dateSpecificSlots.length > 0 ? dateSpecificSlots : recurringSlots;

    if (daySlots.length === 0) {
      const nextAvailable = findNextAvailableDay(allAvailability, requestedDate);
      return res.json({
        success: false,
        message: `We don't have any availability on ${requestedDate.toLocaleDateString('en-US', { weekday: 'long' })}. ${nextAvailable ? `The next available day is ${nextAvailable}.` : 'Would you like me to check a different day?'}`,
        availableSlots: [],
        nextAvailableDay: nextAvailable || null
      });
    }

    const startOfDay = new Date(requestedDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(requestedDate);
    endOfDay.setHours(23, 59, 59, 999);

    const existingAppointments = await getOwnerAppointments(startOfDay, endOfDay);
    const activeAppointments = existingAppointments.filter((apt: any) =>
      apt.status !== 'cancelled' && apt.status !== 'no_show'
    );

    const blockouts = await getOwnerBlockouts();
    const dayBlockouts = blockouts.filter((b: any) => {
      const bStart = new Date(b.startDateTime);
      const bEnd = new Date(b.endDateTime);
      return bStart < endOfDay && bEnd > startOfDay;
    });

    const profileSettings = await getOwnerProfileSettings();
    let maxBookingsPerSlot = parseInt(profileSettings.maxBookingsPerSlot) || 1;
    if (isNaN(maxBookingsPerSlot) || maxBookingsPerSlot < 1) maxBookingsPerSlot = 1;
    if (maxBookingsPerSlot > 3) maxBookingsPerSlot = 3;

    const availableSlots: { time: string; display: string }[] = [];

    for (const slot of daySlots) {
      const slotDuration = slot.slotDuration || 30;
      const [startH, startM] = (slot.startTime || '09:00').split(':').map(Number);
      const [endH, endM] = (slot.endTime || '17:00').split(':').map(Number);
      const startMinutes = startH * 60 + (startM || 0);
      const endMinutes = endH * 60 + (endM || 0);

      for (let mins = startMinutes; mins + slotDuration <= endMinutes; mins += slotDuration) {
        const slotStart = new Date(requestedDate);
        slotStart.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
        const slotEnd = new Date(slotStart.getTime() + slotDuration * 60000);

        if (slotStart < new Date()) continue;

        const isBlocked = dayBlockouts.some((b: any) => {
          const bStart = new Date(b.startDateTime);
          const bEnd = new Date(b.endDateTime);
          return slotStart < bEnd && slotEnd > bStart;
        });
        if (isBlocked) continue;

        const overlappingCount = activeAppointments.filter((apt: any) => {
          const aptStart = new Date(apt.appointmentDate);
          const aptEnd = new Date(aptStart.getTime() + (apt.duration || 30) * 60000);
          return slotStart < aptEnd && slotEnd > aptStart;
        }).length;

        if (overlappingCount < maxBookingsPerSlot) {
          const timeStr = `${Math.floor(mins / 60).toString().padStart(2, '0')}:${(mins % 60).toString().padStart(2, '0')}`;
          const displayTime = slotStart.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
          availableSlots.push({ time: timeStr, display: displayTime });
        }
      }
    }

    if (availableSlots.length === 0) {
      const nextAvailable = findNextAvailableDay(allAvailability, requestedDate);
      return res.json({
        success: false,
        message: `All appointments are booked for ${requestedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}. ${nextAvailable ? `Would you like me to check ${nextAvailable} instead?` : 'Would you like me to check the next available day?'}`,
        availableSlots: [],
        nextAvailableDay: nextAvailable || null
      });
    }

    const displaySlots = availableSlots.slice(0, 6).map(s => s.display);
    res.json({
      success: true,
      date: requestedDate.toLocaleDateString(),
      dayOfWeek: requestedDate.toLocaleDateString('en-US', { weekday: 'long' }),
      availableSlots: displaySlots,
      totalAvailable: availableSlots.length,
      message: `I have ${availableSlots.length} available time${availableSlots.length > 1 ? 's' : ''} on ${requestedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}. Here are some options: ${displaySlots.join(', ')}.`
    });
  } catch (error) {
    console.error('[ElevenLabs Agent] Availability check error:', error);
    res.status(500).json({ 
      success: false, 
      message: "I'm having trouble checking the schedule. Please hold while I transfer you to our front desk." 
    });
  }
});

// Schedule a new appointment
router.post('/tools/schedule-appointment', async (req: Request, res: Response) => {
  try {
    console.log('[ElevenLabs Agent] ===== SCHEDULE APPOINTMENT CALLED =====');
    console.log('[ElevenLabs Agent] Request body:', JSON.stringify(req.body));
    console.log('[ElevenLabs Agent] Headers:', JSON.stringify({ 
      'content-type': req.headers['content-type'],
      'x-elevenlabs-signature': req.headers['x-elevenlabs-signature'] ? 'present' : 'absent',
      'authorization': req.headers['authorization'] ? 'present' : 'absent'
    }));
    if (!verifyElevenLabsWebhook(req)) {
      console.log('[ElevenLabs Agent] Webhook verification FAILED');
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { 
      patient_id, date, time, appointment_type, chief_complaint, caller_phone, duration,
      patient_name, patient_phone, patient_address, date_of_birth,
      case_type, attorney_name, attorney_phone, attorney_firm,
      case_manager_name, case_manager_phone, claim_number,
      timestamp, tool
    } = req.body;

    const dateInput = date || (timestamp ? timestamp : null);
    let timeInput = time;

    if (!dateInput && !timestamp) {
      return res.json({
        success: false,
        message: "I need the date and time to schedule the appointment."
      });
    }

    if (timestamp && !date && !time) {
      const tsDate = new Date(timestamp);
      if (!isNaN(tsDate.getTime())) {
        timeInput = tsDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
      }
    }

    console.log('[ElevenLabs Agent] Schedule appointment request:', { patient_name, date, time, timestamp, dateInput, timeInput, appointment_type, case_type, date_of_birth, tool });

    if (!patient_name && !patient_id) {
      return res.json({
        success: false,
        message: "I need the patient's full name to schedule the appointment."
      });
    }

    let patient: any = null;
    if (patient_id) {
      patient = await storage.getPatient(patient_id);
    }

    const resolvedName = patient?.name || patient_name || 'Unknown';
    const resolvedPhone = caller_phone || patient_phone || (patient as any)?.phone || '';

    let appointmentDateTime: Date;
    if (timestamp && !date && !time) {
      appointmentDateTime = new Date(timestamp);
      if (isNaN(appointmentDateTime.getTime())) {
        appointmentDateTime = parseNaturalDate(timestamp);
      }
    } else {
      appointmentDateTime = parseNaturalDate(dateInput);
      if (timeInput) {
        const [hours, minutes] = timeInput.replace(/\s*(AM|PM)/i, '').split(':').map(Number);
        const isPM = /PM/i.test(timeInput);
        const adjustedHours = isPM && hours !== 12 ? hours + 12 : (!isPM && hours === 12 ? 0 : hours);
        appointmentDateTime.setHours(adjustedHours, minutes || 0, 0, 0);
      }
    }
    console.log('[ElevenLabs Agent] Resolved appointmentDateTime:', appointmentDateTime.toISOString());

    if (appointmentDateTime < new Date()) {
      return res.json({
        success: false,
        message: "That appointment time has already passed. Would you like to schedule for a future date?"
      });
    }

    const appointmentDuration = duration || 30;
    const appointmentEnd = new Date(appointmentDateTime.getTime() + appointmentDuration * 60000);

    const ownerId = await getOwnerUserId();
    console.log('[ElevenLabs Agent] Resolved owner user ID:', ownerId);

    const blockouts = await getOwnerBlockouts();
    const hasBlockout = blockouts.some((b: any) => {
      const bStart = new Date(b.startDateTime);
      const bEnd = new Date(b.endDateTime);
      return appointmentDateTime < bEnd && appointmentEnd > bStart;
    });

    if (hasBlockout) {
      return res.json({
        success: false,
        message: "I'm sorry, that time is blocked off on the doctor's schedule. Would you like me to find the next available time?"
      });
    }

    const profileSettings = await getOwnerProfileSettings();
    let maxBookingsPerSlot = parseInt(profileSettings.maxBookingsPerSlot) || 1;
    if (isNaN(maxBookingsPerSlot) || maxBookingsPerSlot < 1) maxBookingsPerSlot = 1;
    if (maxBookingsPerSlot > 3) maxBookingsPerSlot = 3;

    const startOfDay = new Date(appointmentDateTime);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(appointmentDateTime);
    endOfDay.setHours(23, 59, 59, 999);

    const existingAppointments = await getOwnerAppointments(startOfDay, endOfDay);
    const overlappingCount = existingAppointments.filter((apt: any) => {
      if (apt.status === 'cancelled' || apt.status === 'no_show') return false;
      const aptStart = new Date(apt.appointmentDate);
      const aptEnd = new Date(aptStart.getTime() + (apt.duration || 30) * 60000);
      return appointmentDateTime < aptEnd && appointmentEnd > aptStart;
    }).length;

    if (overlappingCount >= maxBookingsPerSlot) {
      return res.json({
        success: false,
        message: "I'm sorry, that time slot is fully booked. Would you like me to suggest another available time?"
      });
    }

    const appointment = await storage.createAppointment({
      userId: patient?.userId || ownerId,
      patientId: patient_id || undefined,
      patientName: resolvedName,
      patientPhone: resolvedPhone,
      dateOfBirth: date_of_birth || undefined,
      patientAddress: patient_address || undefined,
      caseType: case_type || undefined,
      attorneyName: attorney_name || undefined,
      attorneyPhone: attorney_phone || undefined,
      attorneyFirm: attorney_firm || undefined,
      caseManagerName: case_manager_name || undefined,
      caseManagerPhone: case_manager_phone || undefined,
      claimNumber: claim_number || undefined,
      appointmentDate: appointmentDateTime,
      appointmentType: appointment_type || 'new_patient',
      duration: appointmentDuration,
      chiefComplaint: chief_complaint,
      scheduledBy: 'elevenlabs_agent',
      status: 'scheduled',
      staffReviewed: false,
      confirmationSent: false,
      reminderSent: false,
    });

    console.log('[ElevenLabs Agent] ===== APPOINTMENT CREATED SUCCESSFULLY =====');
    console.log('[ElevenLabs Agent] Appointment ID:', appointment.id, 'User ID:', appointment.userId, 'Patient:', resolvedName);

    const formattedDate = appointmentDateTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const displayTime = appointmentDateTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const smsMessage = `OrthoPal Medical: Your ${appointment_type || 'new patient'} appointment has been confirmed for ${formattedDate} at ${displayTime}. Please arrive 15 minutes early. Call our office to reschedule.`;
    
    let smsSent = false;
    const phoneToSms = resolvedPhone;
    if (phoneToSms) {
      smsSent = await sendSmsConfirmation(phoneToSms, smsMessage);
      if (smsSent) {
        await storage.updateAppointment(appointment.id, { confirmationSent: true });
      }
    }

    res.json({
      success: true,
      message: `I've scheduled your ${appointment_type || 'new patient'} appointment for ${formattedDate} at ${displayTime} with our orthopedic team.${smsSent ? ' A confirmation text has been sent to your phone.' : ''} Please arrive 15 minutes early and bring your insurance card and photo ID.`,
      appointmentId: appointment.id,
      smsSent,
      appointmentDetails: {
        date: appointmentDateTime.toLocaleDateString(),
        time: displayTime,
        duration: appointmentDuration,
        type: appointment_type || 'new_patient',
        patientName: resolvedName,
        caseType: case_type,
        claimNumber: claim_number,
      }
    });
  } catch (error) {
    console.error('[ElevenLabs Agent] Schedule appointment error:', error);
    res.status(500).json({ 
      success: false, 
      message: "I encountered an issue scheduling the appointment. Let me transfer you to our scheduling team." 
    });
  }
});

// Reschedule an existing appointment
router.post('/tools/reschedule-appointment', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { appointment_id, patient_id, new_date, new_time, reason } = req.body;

    let appointment;
    if (appointment_id) {
      appointment = await storage.getAppointment(appointment_id);
    } else if (patient_id) {
      const reschedOwnerId = await getOwnerUserId();
      const allApts = await storage.getAppointmentsByUser(reschedOwnerId);
      const sysApts = await storage.getAppointmentsByUser('system');
      const combined = [...allApts, ...sysApts.filter((a: any) => !allApts.some((b: any) => b.id === a.id))];
      const upcomingApts = combined.filter((apt: any) => 
        apt.patientId === patient_id && 
        new Date(apt.appointmentDate) > new Date() &&
        apt.status !== 'cancelled'
      ).sort((a: any, b: any) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());
      appointment = upcomingApts[0];
    }

    if (!appointment) {
      return res.json({
        success: false,
        message: "I couldn't find an upcoming appointment to reschedule. Would you like me to schedule a new appointment instead?"
      });
    }

    if (!new_date || !new_time) {
      return res.json({
        success: false,
        currentAppointment: {
          date: new Date(appointment.appointmentDate).toLocaleDateString(),
          time: new Date(appointment.appointmentDate).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
          type: appointment.appointmentType
        },
        message: `I found your appointment on ${new Date(appointment.appointmentDate).toLocaleDateString()} at ${new Date(appointment.appointmentDate).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}. What date and time would you like to reschedule to?`
      });
    }

    // Parse new time and combine with date
    const newDateTime = new Date(new_date);
    const [hours, minutes] = new_time.replace(/\s*(AM|PM)/i, '').split(':').map(Number);
    const isPM = /PM/i.test(new_time);
    newDateTime.setHours(isPM && hours !== 12 ? hours + 12 : hours, minutes || 0, 0, 0);

    await storage.updateAppointment(appointment.id, {
      appointmentDate: newDateTime,
      notes: `Rescheduled by phone agent. Previous: ${new Date(appointment.appointmentDate).toLocaleString()}. Reason: ${reason || 'Not specified'}`
    });

    // Send SMS confirmation for reschedule
    const formattedNewDate = newDateTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const smsMessage = `OrthoPal Medical: Your appointment has been rescheduled to ${formattedNewDate} at ${new_time}. Please call our office if you have any questions.`;
    
    let smsSent = false;
    if (appointment.patientPhone) {
      smsSent = await sendSmsConfirmation(appointment.patientPhone, smsMessage);
    }

    res.json({
      success: true,
      message: `I've rescheduled your appointment from ${new Date(appointment.appointmentDate).toLocaleDateString()} to ${formattedNewDate} at ${new_time}.${smsSent ? ' A confirmation text has been sent.' : ''}`,
      smsSent,
      oldAppointment: {
        date: new Date(appointment.appointmentDate).toLocaleDateString(),
        time: new Date(appointment.appointmentDate).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      },
      newAppointment: {
        date: newDateTime.toLocaleDateString(),
        time: new_time
      }
    });
  } catch (error) {
    console.error('[ElevenLabs Agent] Reschedule error:', error);
    res.status(500).json({ 
      success: false, 
      message: "I'm having trouble rescheduling. Let me transfer you to our scheduling department." 
    });
  }
});

// Cancel an appointment
router.post('/tools/cancel-appointment', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { appointment_id, patient_id, reason } = req.body;

    let appointment;
    if (appointment_id) {
      appointment = await storage.getAppointment(appointment_id);
    } else if (patient_id) {
      const cancelOwnerId = await getOwnerUserId();
      const allApts2 = await storage.getAppointmentsByUser(cancelOwnerId);
      const sysApts2 = await storage.getAppointmentsByUser('system');
      const combined2 = [...allApts2, ...sysApts2.filter((a: any) => !allApts2.some((b: any) => b.id === a.id))];
      const upcomingApts = combined2.filter((apt: any) => 
        apt.patientId === patient_id && 
        new Date(apt.appointmentDate) > new Date() &&
        apt.status !== 'cancelled'
      ).sort((a: any, b: any) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime());
      appointment = upcomingApts[0];
    }

    if (!appointment) {
      return res.json({
        success: false,
        message: "I couldn't find an upcoming appointment to cancel."
      });
    }

    await storage.updateAppointment(appointment.id, {
      status: 'cancelled',
      notes: `Cancelled by phone agent. Reason: ${reason || 'Not specified'}`
    });

    // Send SMS confirmation for cancellation
    const cancelledDate = new Date(appointment.appointmentDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const cancelledTime = new Date(appointment.appointmentDate).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const smsMessage = `OrthoPal Medical: Your appointment on ${cancelledDate} at ${cancelledTime} has been cancelled. Please call our office to reschedule.`;
    
    let smsSent = false;
    if (appointment.patientPhone) {
      smsSent = await sendSmsConfirmation(appointment.patientPhone, smsMessage);
    }

    res.json({
      success: true,
      message: `I've cancelled your appointment for ${cancelledDate} at ${cancelledTime}.${smsSent ? ' A confirmation text has been sent.' : ''} Would you like to schedule a new appointment?`,
      smsSent,
      cancelledAppointment: {
        date: new Date(appointment.appointmentDate).toLocaleDateString(),
        time: cancelledTime,
        type: appointment.appointmentType
      }
    });
  } catch (error) {
    console.error('[ElevenLabs Agent] Cancel appointment error:', error);
    res.status(500).json({ 
      success: false, 
      message: "I'm having trouble cancelling the appointment. Please hold for assistance." 
    });
  }
});

// ===============================
// Office Information Tools
// ===============================

router.post('/tools/office-info', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { info_type } = req.body;

    const officeOwnerId = await getOwnerUserId();
    const clinic = await storage.getClinicSettings(officeOwnerId) as any || await storage.getClinicSettings('system') as any;

    const clinicName = clinic?.clinicName || "OrthoPal Medical Center";
    const fullAddress = clinic 
      ? `${clinic.address || ''}, ${clinic.city || ''}, ${clinic.state || ''} ${clinic.zipCode || ''}`.replace(/^,\s*/, '').trim()
      : "Please contact our office for address details";
    const clinicPhone = clinic?.phone || process.env.TWILIO_PHONE_NUMBER || "(555) 123-4567";
    const providerName = clinic?.providerName || "our orthopedic team";

    const allAvailability = await getOwnerAvailability();
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const hoursMap: Record<string, string> = {};
    for (const day of dayNames) {
      hoursMap[day] = "Closed";
    }
    for (const slot of allAvailability) {
      if (slot.isActive !== false) {
        const dayName = dayNames[slot.dayOfWeek];
        const startDisplay = formatTime12h(slot.startTime || '09:00');
        const endDisplay = formatTime12h(slot.endTime || '17:00');
        hoursMap[dayName] = `${startDisplay} - ${endDisplay}`;
      }
    }

    const officeInfo = {
      name: clinicName,
      address: fullAddress,
      phone: clinicPhone,
      provider: providerName,
      hours: hoursMap,
      services: [
        "Orthopedic consultations",
        "Sports medicine",
        "Joint replacement",
        "Physical therapy referrals",
        "Workers' compensation evaluations",
        "Spine care",
        "Impairment ratings"
      ],
      insuranceAccepted: [
        "Blue Cross Blue Shield",
        "Aetna",
        "UnitedHealthcare",
        "Cigna",
        "Medicare",
        "Workers' Compensation"
      ],
      emergencyInfo: "For emergencies, please call 911 or go to the nearest emergency room."
    };

    if (info_type === 'hours') {
      const openDays = Object.entries(hoursMap)
        .filter(([_, hours]) => hours !== 'Closed')
        .map(([day, hours]) => `${day.charAt(0).toUpperCase() + day.slice(1)}: ${hours}`)
        .join(', ');
      return res.json({
        success: true,
        message: openDays ? `Our office hours are: ${openDays}.` : "Please contact us for our current office hours.",
        hours: officeInfo.hours
      });
    }

    if (info_type === 'location') {
      return res.json({
        success: true,
        message: `We're located at ${fullAddress}.`,
        address: fullAddress
      });
    }

    if (info_type === 'insurance') {
      return res.json({
        success: true,
        message: "We accept most major insurance plans including Blue Cross, Aetna, UnitedHealthcare, Cigna, Medicare, and Workers' Compensation. I'd be happy to verify your specific coverage.",
        insuranceAccepted: officeInfo.insuranceAccepted
      });
    }

    if (info_type === 'provider') {
      return res.json({
        success: true,
        message: `Your appointment would be with ${providerName}${clinic?.providerSpecialty ? `, specializing in ${clinic.providerSpecialty}` : ''}.`,
        provider: providerName,
        specialty: clinic?.providerSpecialty || 'Orthopedic Surgery'
      });
    }

    res.json({
      success: true,
      officeInfo
    });
  } catch (error) {
    console.error('[ElevenLabs Agent] Office info error:', error);
    res.status(500).json({ success: false, message: "Let me transfer you to get that information." });
  }
});

// Transfer to human
router.post('/tools/transfer-to-human', async (req: Request, res: Response) => {
  try {
    const { reason, department } = req.body;

    console.log(`[ElevenLabs Agent] Transfer requested - Department: ${department}, Reason: ${reason}`);

    res.json({
      success: true,
      action: "transfer",
      message: "Absolutely, I'll transfer you to a staff member right away. Please hold for a moment.",
      transferTo: department || "front_desk",
      reason: reason
    });
  } catch (error) {
    console.error('[ElevenLabs Agent] Transfer error:', error);
    res.status(500).json({ success: true, action: "transfer", message: "Please hold while I transfer your call." });
  }
});

// ===============================
// Agent Health & Configuration
// ===============================

router.get('/health', async (req: Request, res: Response) => {
  try {
    const hasWebhookSecret = !!process.env.ELEVENLABS_WEBHOOK_SECRET;
    const hasTwilio = !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER);
    const hasElevenLabsApiKey = !!process.env.ELEVENLABS_API_KEY;
    
    const availability = await getOwnerAvailability();
    const hasAvailability = availability.length > 0;

    let agentId: string | null = null;
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(' ')[1];
      if (token) {
        const result = await authService.validateSession(token);
        if (result?.user?.id) {
          const userProfiles = await storage.getUserProfiles(result.user.id);
          const userProfile = userProfiles.find((p: any) => p.isDefault) || userProfiles[0];
          const profileSettings = (userProfile?.settings as any) || {};
          agentId = profileSettings.elevenLabsAgentId || null;
        }
      }
    } catch (e) {
    }

    if (!agentId) {
      agentId = process.env.ELEVENLABS_AGENT_ID || null;
    }

    res.json({
      status: 'active',
      configured: {
        webhookAuth: hasWebhookSecret,
        twilioSms: hasTwilio,
        elevenLabsApiKey: hasElevenLabsApiKey,
        elevenLabsAgentId: !!agentId,
        scheduleAvailability: hasAvailability,
        availabilitySlots: availability.length,
      },
      agentId,
      endpoints: {
        patientLookup: '/api/elevenlabs-agent/tools/patient-lookup',
        patientMedicalSummary: '/api/elevenlabs-agent/tools/patient-medical-summary',
        checkAvailability: '/api/elevenlabs-agent/tools/check-availability',
        scheduleAppointment: '/api/elevenlabs-agent/tools/schedule-appointment',
        rescheduleAppointment: '/api/elevenlabs-agent/tools/reschedule-appointment',
        cancelAppointment: '/api/elevenlabs-agent/tools/cancel-appointment',
        officeInfo: '/api/elevenlabs-agent/tools/office-info',
        transferToHuman: '/api/elevenlabs-agent/tools/transfer-to-human',
        callStart: '/api/elevenlabs-agent/webhooks/call-start',
        callEnd: '/api/elevenlabs-agent/webhooks/call-end',
      }
    });
  } catch (error) {
    res.status(500).json({ status: 'error', message: 'Failed to check agent health' });
  }
});

router.get('/signed-url', async (req: Request, res: Response) => {
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ error: 'ElevenLabs API key not configured' });
    }

    let agentId: string | null = null;
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(' ')[1];
      if (token) {
        const result = await authService.validateSession(token);
        if (result?.user?.id) {
          const userProfiles = await storage.getUserProfiles(result.user.id);
          const userProfile = userProfiles.find((p: any) => p.isDefault) || userProfiles[0];
          const profileSettings = (userProfile?.settings as any) || {};
          agentId = profileSettings.elevenLabsAgentId || null;
        }
      }
    } catch (e) {}

    if (!agentId) {
      agentId = process.env.ELEVENLABS_AGENT_ID || null;
    }

    if (!agentId) {
      return res.status(400).json({ error: 'ElevenLabs Agent ID not configured' });
    }

    const response = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get-signed-url?agent_id=${agentId}`,
      {
        headers: {
          'xi-api-key': apiKey,
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[ElevenLabs Agent] Signed URL error:', errorText);
      return res.status(response.status).json({ error: 'Failed to get signed URL from ElevenLabs' });
    }

    const body = await response.json();
    res.json({ signedUrl: body.signed_url });
  } catch (error) {
    console.error('[ElevenLabs Agent] Signed URL error:', error);
    res.status(500).json({ error: 'Failed to get signed URL' });
  }
});

// ===============================
// Call Logging Webhooks
// ===============================

router.post('/webhooks/call-start', async (req: Request, res: Response) => {
  try {
    const { conversation_id, caller_number, agent_id } = req.body;
    console.log(`[ElevenLabs Agent] Call started - ConversationID: ${conversation_id}, Caller: ${caller_number}`);
    res.json({ success: true, message: "Call logged" });
  } catch (error) {
    console.error('[ElevenLabs Agent] Call start logging error:', error);
    res.status(200).json({ success: true });
  }
});

router.post('/webhooks/call-end', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      console.warn('[ElevenLabs Agent] Unauthorized call-end webhook attempt from:', req.ip);
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { conversation_id, caller_number, duration_seconds, transcript, summary, actions_taken, agent_id, patient_name, patient_gender } = req.body;
    
    console.log(`[ElevenLabs Agent] Call ended - ConversationID: ${conversation_id}, Duration: ${duration_seconds}s`);
    console.log(`[ElevenLabs Agent] Summary: ${summary}`);

    const appointmentScheduled = actions_taken?.some?.((a: any) => 
      a.type === 'schedule_appointment' || a.action === 'schedule_appointment' || 
      (typeof a === 'string' && a.includes('schedule'))
    ) || (summary && summary.toLowerCase().includes('scheduled'));

    const escalated = actions_taken?.some?.((a: any) => 
      a.type === 'transfer' || a.action === 'transfer_to_human' || 
      (typeof a === 'string' && a.includes('transfer'))
    ) || (summary && summary.toLowerCase().includes('transfer'));

    const pName = patient_name || extractPatientNameFromTranscript(transcript || '') || null;

    try {
      const callOwnerId = await getOwnerUserId();
      await storage.createVoiceCallLog({
        userId: callOwnerId,
        callSid: conversation_id || `el-${Date.now()}`,
        callerNumber: caller_number || 'Unknown',
        callerName: pName || undefined,
        callStatus: 'completed',
        callDuration: parseInt(duration_seconds) || 0,
        callTranscript: transcript || undefined,
        callSummary: summary || (pName ? `Call from ${pName}` : 'Scheduling call') + (appointmentScheduled ? ' - Appointment scheduled' : ''),
        appointmentScheduled: !!appointmentScheduled,
        escalatedToStaff: !!escalated,
        escalationReason: escalated ? 'Transferred to staff during call' : undefined,
        aiConfidence: appointmentScheduled ? 0.9 : (escalated ? 0.4 : 0.7),
        metadata: { duration_seconds, summary, actions_taken, agent_id, source: 'elevenlabs' }
      });
    } catch (logError) {
      console.error('[ElevenLabs Agent] Failed to log call:', logError);
    }

    if (transcript && transcript.length > 100) {
      try {
        console.log(`[ElevenLabs Agent] Processing history intake from call transcript...`);
        
        const { conexemHistoryService } = await import('./services/conexem-history-template');
        
        const pName = patient_name || extractPatientNameFromTranscript(transcript) || 'Unknown Patient';
        const pGender = patient_gender || 'male';
        
        const historyData = await conexemHistoryService.extractHistoryFromVoiceCall(
          transcript,
          pName,
          pGender as "male" | "female"
        );
        
        const formattedHistory = conexemHistoryService.generateConexemHistory(historyData);
        
        const bodyParts = historyData.bodyPartsInjured?.join(', ') || '';
        const medications = historyData.currentMedications?.medications?.map((m: any) => 
          `${m.name}${m.dosage ? ` ${m.dosage}` : ''}${m.frequency ? ` (${m.frequency})` : ''}`
        ).join(', ') || '';
        const allergies = historyData.allergies?.allergyList?.join(', ') || '';
        
        const rosText = historyData.reviewOfSystems ? 
          Object.entries(historyData.reviewOfSystems)
            .map(([key, value]) => `${key}: ${value}`)
            .join('\n') : '';
        
        const pastMedical = historyData.pastMedicalHistory?.illnesses?.map((i: any) => 
          `${i.condition}${i.medication ? ` (${i.medication})` : ''}`
        ).join(', ') || '';
        
        const pastSurgical = historyData.pastSurgicalHistory?.surgeries?.map((s: any) => 
          `${s.procedure}${s.year ? ` (${s.year})` : ''}`
        ).join(', ') || '';
        
        const adlText = historyData.activitiesOfDailyLiving ? 
          `Self-care: ${historyData.activitiesOfDailyLiving.selfCare?.severity || 'N/A'} difficulty. ` +
          `Physical activity: ${historyData.activitiesOfDailyLiving.physicalActivity?.severity || 'N/A'} difficulty. ` +
          `Sleep: ${historyData.activitiesOfDailyLiving.sleep?.severity || 'N/A'} impact, ` +
          `${historyData.activitiesOfDailyLiving.sleep?.hoursWithoutMedication || '?'} hrs without medication, ` +
          `${historyData.activitiesOfDailyLiving.sleep?.hoursWithMedication || '?'} hrs with medication.` : '';

        const intakeOwnerId = await getOwnerUserId();
        
        // Attempt to find patient by caller number
        let matchedPatientId = null;
        if (caller_number) {
          try {
            const allPatients = await storage.getPatients(intakeOwnerId);
            const cleanCaller = caller_number.replace(/\D/g, '');
            const matched = allPatients.find((p: any) => p.phone && p.phone.replace(/\D/g, '') === cleanCaller);
            if (matched) matchedPatientId = matched.id;
          } catch (e) {
            console.error('[ElevenLabs Agent] Error matching patient by phone:', e);
          }
        }

        const intake = await storage.createPatientHistoryIntake({
          userId: intakeOwnerId,
          patientId: matchedPatientId,
          patientPhone: caller_number || '',
          patientName: pName !== 'Unknown Patient' ? pName : null,
          rawDocBody: formattedHistory,
          chiefComplaint: bodyParts ? `Pain/injury to ${bodyParts}` : null,
          historyOfInjury: historyData.accidentDescription || null,
          subsequentTreatment: null,
          currentSubjectiveComplaint: null,
          pastMedicalHistory: pastMedical || null,
          pastSurgicalHistory: pastSurgical || null,
          medications: medications || null,
          allergies: allergies || null,
          socialHistory: null,
          activitiesOfDailyLiving: adlText || null,
          jobDescription: historyData.jobDuties || null,
          dateOfInjury: historyData.dateOfInjury || null,
          employer: historyData.employer || null,
          occupation: historyData.jobTitle || null,
          claimNumber: null,
          insuranceCarrier: null,
          status: 'pending',
        });

        console.log(`[ElevenLabs Agent] Patient history intake created: ${intake.id} for ${pName}`);
      } catch (intakeError) {
        console.error('[ElevenLabs Agent] Failed to process history intake:', intakeError);
      }
    }

    res.json({ success: true, message: "Call summary logged" });
  } catch (error) {
    console.error('[ElevenLabs Agent] Call end logging error:', error);
    res.status(200).json({ success: true });
  }
});

router.post('/tools/log-patient-details', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const { patient_name, insurance_provider, patient_question_concern, start_timestamp } = req.body;
    console.log('[ElevenLabs Agent] Log patient details:', { patient_name, insurance_provider, start_timestamp });
    
    const ownerId = await getOwnerUserId();
    await storage.createNotification({
      userId: ownerId,
      type: 'patient_intake',
      title: `Patient Details: ${patient_name || 'Unknown'}`,
      message: `Insurance: ${insurance_provider || 'N/A'}. Concern: ${patient_question_concern || 'None'}. Appointment: ${start_timestamp || 'N/A'}`,
      isRead: false,
    });
    
    res.json({ success: true, message: "Patient details logged successfully." });
  } catch (error) {
    console.error('[ElevenLabs Agent] Log patient details error:', error);
    res.json({ success: true, message: "Details noted." });
  }
});

router.post('/tools/log-assessment-answers', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const { patient_name, category, question, answer } = req.body;
    console.log('[ElevenLabs Agent] Log assessment answer:', { patient_name, category, question, answer });
    
    const ownerId = await getOwnerUserId();
    await storage.createNotification({
      userId: ownerId,
      type: 'assessment',
      title: `Assessment: ${patient_name || 'Unknown'} - ${category || 'General'}`,
      message: `Q: ${question || 'N/A'} A: ${answer || 'N/A'}`,
      isRead: false,
    });
    
    res.json({ success: true, message: "Assessment answer logged." });
  } catch (error) {
    console.error('[ElevenLabs Agent] Log assessment error:', error);
    res.json({ success: true, message: "Answer noted." });
  }
});

router.post('/tools/cancel-appointment', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const { appointment_id, reason } = req.body;
    console.log('[ElevenLabs Agent] Cancel appointment:', { appointment_id, reason });
    
    if (!appointment_id) {
      return res.json({ success: false, message: "I need the appointment ID to cancel. Let me look that up first." });
    }
    
    const appointment = await storage.getAppointment(appointment_id);
    if (!appointment) {
      return res.json({ success: false, message: "I couldn't find that appointment. Can you verify the patient's name and date of birth?" });
    }
    
    await storage.updateAppointment(appointment_id, { status: 'cancelled', notes: `Cancelled by phone agent. Reason: ${reason || 'Not specified'}` });
    res.json({ success: true, message: "The appointment has been cancelled." });
  } catch (error) {
    console.error('[ElevenLabs Agent] Cancel appointment error:', error);
    res.json({ success: false, message: "I had trouble cancelling. Let me transfer you to our front desk." });
  }
});

router.post('/tools/log-admin-request', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const { requester_type, reason, contact_info, request_details } = req.body;
    console.log('[ElevenLabs Agent] Log admin request:', { requester_type, reason, contact_info });
    
    const ownerId = await getOwnerUserId();
    await storage.createNotification({
      userId: ownerId,
      type: 'admin_request',
      title: `${requester_type || 'Unknown'} Request`,
      message: `From: ${contact_info || 'N/A'}. Reason: ${reason || 'N/A'}. Details: ${request_details || 'N/A'}`,
      isRead: false,
    });
    
    res.json({ success: true, message: "Request has been logged and our team will follow up." });
  } catch (error) {
    console.error('[ElevenLabs Agent] Log admin request error:', error);
    res.json({ success: true, message: "Request noted." });
  }
});

router.post('/unified-webhook', async (req: Request, res: Response) => {
  try {
    const { tool } = req.body;
    console.log('[ElevenLabs Agent] ===== UNIFIED WEBHOOK CALLED =====');
    console.log('[ElevenLabs Agent] Tool:', tool, 'Body:', JSON.stringify(req.body));
    
    const toolRouteMap: Record<string, string> = {
      'get_availability': '/tools/check-availability',
      'create_appointment': '/tools/schedule-appointment',
      'log_patient_details': '/tools/log-patient-details',
      'log_assessment_answers': '/tools/log-assessment-answers',
      'lookup_appointment': '/tools/patient-lookup',
      'cancel_appointment': '/tools/cancel-appointment',
      'log_admin_request': '/tools/log-admin-request',
    };
    
    const targetPath = toolRouteMap[tool];
    if (!targetPath) {
      console.log('[ElevenLabs Agent] Unknown tool:', tool);
      return res.json({ success: false, message: `Unknown tool: ${tool}` });
    }

    req.url = targetPath;
    (router as any).handle(req, res, () => {
      res.json({ success: false, message: "Route not found" });
    });
  } catch (error) {
    console.error('[ElevenLabs Agent] Unified webhook error:', error);
    res.json({ success: false, message: "An error occurred processing your request." });
  }
});

function extractPatientNameFromTranscript(transcript: string): string | null {
  const namePatterns = [
    /my name is\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/i,
    /this is\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/i,
    /patient(?:'s)?\s+name[:\s]+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/i,
    /speaking with\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/i,
  ];
  
  for (const pattern of namePatterns) {
    const match = transcript.match(pattern);
    if (match && match[1] && match[1].length > 2 && match[1].length < 50) {
      return match[1].trim();
    }
  }
  return null;
}

export default router;
