// ElevenLabs Conversational AI Agent Webhooks
// These endpoints are called by the ElevenLabs phone agent during conversations
// to access patient records, schedule appointments, and navigate the EMR

import { Router, Request, Response } from 'express';
import { storage } from './storage';
import twilio from 'twilio';

const router = Router();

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

    const allPatients = await storage.getPatients('system');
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
    const appointments = await storage.getAppointmentsByUser(patient.userId || 'system');
    const upcomingAppointments = appointments.filter((apt: any) => 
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

// ===============================
// Appointment Scheduling Tools
// ===============================

router.post('/tools/check-availability', async (req: Request, res: Response) => {
  try {
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { date } = req.body;
    const requestedDate = date ? new Date(date) : new Date();
    const dayOfWeek = requestedDate.getDay();

    // Get availability for the requested day
    const availability = await storage.getScheduleAvailability('system');
    const daySlots = availability ? [availability].filter((a: any) => a.dayOfWeek === dayOfWeek && a.isActive) : [];

    if (daySlots.length === 0) {
      return res.json({
        success: false,
        message: `We don't have any availability on ${requestedDate.toLocaleDateString('en-US', { weekday: 'long' })}. Would you like me to check a different day?`,
        availableSlots: []
      });
    }

    // Get existing appointments for that date
    const startOfDay = new Date(requestedDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(requestedDate);
    endOfDay.setHours(23, 59, 59, 999);

    const appointments = await storage.getAppointmentsByDateRange('system', startOfDay, endOfDay);
    const bookedTimes = appointments.map((apt: any) => 
      new Date(apt.appointmentDate).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
    );

    // Generate available slots
    const availableSlots: string[] = [];
    for (const slot of daySlots) {
      const startHour = parseInt((slot as any).startTime?.split(':')[0] || '9');
      const endHour = parseInt((slot as any).endTime?.split(':')[0] || '17');
      
      for (let hour = startHour; hour < endHour; hour++) {
        const timeStr = `${hour.toString().padStart(2, '0')}:00`;
        if (!bookedTimes.includes(timeStr)) {
          const displayTime = new Date(`2000-01-01T${timeStr}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
          availableSlots.push(displayTime);
        }
      }
    }

    if (availableSlots.length === 0) {
      return res.json({
        success: false,
        message: `All appointments are booked for ${requestedDate.toLocaleDateString()}. Would you like me to check the next available day?`,
        availableSlots: []
      });
    }

    res.json({
      success: true,
      date: requestedDate.toLocaleDateString(),
      dayOfWeek: requestedDate.toLocaleDateString('en-US', { weekday: 'long' }),
      availableSlots: availableSlots.slice(0, 5),
      message: `I have ${availableSlots.length} available appointment times on ${requestedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.`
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
    if (!verifyElevenLabsWebhook(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { patient_id, date, time, appointment_type, chief_complaint, caller_phone } = req.body;

    if (!patient_id || !date || !time) {
      return res.json({
        success: false,
        message: "I need the patient information, date, and time to schedule the appointment."
      });
    }

    const patient = await storage.getPatient(patient_id);
    if (!patient) {
      return res.json({
        success: false,
        message: "I couldn't find that patient in our system. Let me transfer you to verify your information."
      });
    }

    // Parse time and combine with date
    const appointmentDateTime = new Date(date);
    const [hours, minutes] = time.replace(/\s*(AM|PM)/i, '').split(':').map(Number);
    const isPM = /PM/i.test(time);
    appointmentDateTime.setHours(isPM && hours !== 12 ? hours + 12 : hours, minutes || 0, 0, 0);

    const appointment = await storage.createAppointment({
      userId: patient.userId || 'system',
      patientId: patient_id,
      patientName: patient.name,
      patientPhone: caller_phone || '',
      appointmentDate: appointmentDateTime,
      appointmentType: appointment_type || 'follow_up',
      chiefComplaint: chief_complaint,
      scheduledBy: 'elevenlabs_agent',
      status: 'scheduled',
    });

    // Send SMS confirmation
    const formattedDate = appointmentDateTime.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    const smsMessage = `OrthoPal Medical: Your ${appointment_type || 'follow-up'} appointment has been confirmed for ${formattedDate} at ${time}. Please call our office if you need to reschedule.`;
    
    let smsSent = false;
    if (caller_phone) {
      smsSent = await sendSmsConfirmation(caller_phone, smsMessage);
      if (smsSent) {
        await storage.updateAppointment(appointment.id, { confirmationSent: true });
      }
    }

    res.json({
      success: true,
      message: `I've scheduled your appointment for ${formattedDate} at ${time}.${smsSent ? ' A confirmation text has been sent to your phone.' : ''}`,
      appointmentId: appointment.id,
      smsSent,
      appointmentDetails: {
        date: appointmentDateTime.toLocaleDateString(),
        time: time,
        type: appointment_type || 'follow_up',
        patientName: patient.name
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
      const appointments = await storage.getAppointmentsByUser('system');
      const upcomingApts = appointments.filter((apt: any) => 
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
      const appointments = await storage.getAppointmentsByUser('system');
      const upcomingApts = appointments.filter((apt: any) => 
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

    const officeInfo = {
      name: "OrthoPal Medical Center",
      address: "123 Medical Center Drive, Suite 100, Los Angeles, CA 90001",
      phone: process.env.TWILIO_PHONE_NUMBER || "(555) 123-4567",
      hours: {
        monday: "8:00 AM - 5:00 PM",
        tuesday: "8:00 AM - 5:00 PM",
        wednesday: "8:00 AM - 5:00 PM",
        thursday: "8:00 AM - 5:00 PM",
        friday: "8:00 AM - 4:00 PM",
        saturday: "Closed",
        sunday: "Closed"
      },
      services: [
        "Orthopedic consultations",
        "Sports medicine",
        "Joint replacement",
        "Physical therapy referrals",
        "Workers' compensation evaluations",
        "Spine care"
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
      return res.json({
        success: true,
        message: "Our office is open Monday through Thursday from 8 AM to 5 PM, and Friday from 8 AM to 4 PM. We're closed on weekends.",
        hours: officeInfo.hours
      });
    }

    if (info_type === 'location') {
      return res.json({
        success: true,
        message: `We're located at ${officeInfo.address}. Free parking is available in front of the building.`,
        address: officeInfo.address
      });
    }

    if (info_type === 'insurance') {
      return res.json({
        success: true,
        message: "We accept most major insurance plans including Blue Cross, Aetna, UnitedHealthcare, Cigna, Medicare, and Workers' Compensation. I'd be happy to verify your specific coverage.",
        insuranceAccepted: officeInfo.insuranceAccepted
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

    try {
      await storage.createVoiceCallLog({
        userId: 'system',
        callSid: conversation_id,
        callerNumber: caller_number || '',
        callStatus: 'completed',
        aiConfidenceScore: 90,
        metadata: { duration_seconds, summary, actions_taken, transcript }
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

        const intake = await storage.createPatientHistoryIntake({
          userId: 'system',
          patientId: null,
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
