import twilio from 'twilio';
import type { IStorage } from './storage';

const REMINDER_WINDOW_HOURS = 48;
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // Check every hour

export class AppointmentReminderService {
  private static instance: AppointmentReminderService | null = null;
  private storage: IStorage;
  private twilioClient: twilio.Twilio | null = null;
  private intervalId: NodeJS.Timeout | null = null;

  private constructor(storage: IStorage) {
    this.storage = storage;
    this.initializeTwilio();
  }

  public static getInstance(storage: IStorage): AppointmentReminderService {
    if (!AppointmentReminderService.instance) {
      AppointmentReminderService.instance = new AppointmentReminderService(storage);
    }
    return AppointmentReminderService.instance;
  }

  public static resetInstance() {
    if (AppointmentReminderService.instance) {
      AppointmentReminderService.instance.stop();
      AppointmentReminderService.instance = null;
    }
  }

  private initializeTwilio() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    if (accountSid && authToken) {
      this.twilioClient = twilio(accountSid, authToken);
      console.log('✅ [AppointmentReminder] Twilio initialized for SMS reminders');
    } else {
      console.log('⚠️  [AppointmentReminder] Twilio credentials not found - SMS reminders disabled');
    }
  }

  public start() {
    if (this.intervalId) {
      console.log('⚠️  [AppointmentReminder] Service already running');
      return;
    }

    console.log('🔔 [AppointmentReminder] Starting appointment reminder service');
    
    // Run immediately on start
    this.checkAndSendReminders();
    
    // Then run every hour
    this.intervalId = setInterval(() => {
      this.checkAndSendReminders();
    }, CHECK_INTERVAL_MS);
  }

  public stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('🛑 [AppointmentReminder] Service stopped');
    }
  }

  private async checkAndSendReminders() {
    try {
      console.log('[AppointmentReminder] Checking for appointments requiring reminders...');

      // Calculate the time window for 48 hours from now
      const now = new Date();
      const reminderWindowStart = new Date(now.getTime() + REMINDER_WINDOW_HOURS * 60 * 60 * 1000);
      const reminderWindowEnd = new Date(reminderWindowStart.getTime() + CHECK_INTERVAL_MS);

      // Get all appointments in the database
      // Note: Since we don't have a direct method to get all appointments, we'll need to implement this
      // For now, we'll check per user - this is a limitation we should address
      
      // Get all appointments that need reminders
      const appointmentsNeedingReminders = await this.getAppointmentsNeedingReminders(
        reminderWindowStart,
        reminderWindowEnd
      );

      console.log(`[AppointmentReminder] Found ${appointmentsNeedingReminders.length} appointments requiring reminders`);

      for (const appointment of appointmentsNeedingReminders) {
        await this.sendReminder(appointment);
      }

    } catch (error) {
      console.error('[AppointmentReminder] Error checking appointments:', error);
    }
  }

  private async getAppointmentsNeedingReminders(
    windowStart: Date,
    windowEnd: Date
  ): Promise<any[]> {
    if (this.storage.getAppointmentsNeedingReminders) {
      return await this.storage.getAppointmentsNeedingReminders(windowStart, windowEnd);
    }
    
    console.warn('[AppointmentReminder] getAppointmentsNeedingReminders not available in storage');
    return [];
  }

  private async sendReminder(appointment: any) {
    // Validate required fields
    if (!appointment || typeof appointment !== 'object') {
      console.error('[AppointmentReminder] Invalid appointment data received');
      return;
    }

    if (!appointment.id) {
      console.error('[AppointmentReminder] Skipping reminder - missing appointment ID');
      return;
    }

    if (!appointment.appointmentDate) {
      console.error(`[AppointmentReminder] Skipping reminder for ${appointment.id} - missing appointment date`);
      return;
    }

    if (!appointment.appointmentType) {
      console.error(`[AppointmentReminder] Skipping reminder for ${appointment.id} - missing appointment type`);
      return;
    }

    if (!appointment.patientPhone) {
      console.log(`[AppointmentReminder] Skipping reminder for ${appointment.id} - no phone number`);
      return;
    }

    if (!this.twilioClient) {
      console.log(`[AppointmentReminder] Skipping reminder for ${appointment.id} - Twilio not configured`);
      return;
    }

    const fromPhone = process.env.TWILIO_PHONE_NUMBER;
    if (!fromPhone) {
      console.error('[AppointmentReminder] TWILIO_PHONE_NUMBER not configured');
      return;
    }

    try {
      const appointmentDate = new Date(appointment.appointmentDate);
      const formattedDate = appointmentDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
      const formattedTime = appointmentDate.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });

      const message = `Appointment Reminder: Your ${appointment.appointmentType} appointment is scheduled for ${formattedDate} at ${formattedTime}. Please call if you need to reschedule.`;

      await this.twilioClient.messages.create({
        body: message,
        from: fromPhone,
        to: appointment.patientPhone
      });

      // Mark reminder as sent
      if (this.storage.updateAppointment) {
        await this.storage.updateAppointment(appointment.id, {
          reminderSent: true
        });
      }

      console.log(`✅ [AppointmentReminder] Reminder sent for appointment ${appointment.id} to ${appointment.patientPhone}`);
    } catch (error) {
      console.error(`[AppointmentReminder] Error sending reminder for ${appointment.id}:`, error);
    }
  }
}
