import { storage } from "../storage";
import type { InsertNotification, NotificationPreferences } from "@shared/schema";

export class NotificationService {
  /**
   * Create a notification for a user
   */
  async createNotification(data: InsertNotification) {
    return await storage.createNotification(data);
  }

  /**
   * Create a notification with preference checking
   */
  async createNotificationWithPreference(
    userId: string,
    preferenceKey: keyof NotificationPreferences,
    notificationData: Omit<InsertNotification, "userId">
  ) {
    const prefs = await storage.getNotificationPreferences(userId);
    
    // If preferences don't exist, create default ones
    if (!prefs) {
      await storage.createNotificationPreferences({
        userId,
        appointmentReminders: true,
        reminderTimeBefore: 24,
        criticalAlerts: true,
        abnormalLabResults: true,
        sessionCompleted: true,
        soapNoteGenerated: true,
        systemUpdates: false,
        emailNotifications: false,
      });
    }

    // Check if the user has enabled this type of notification
    const prefValue = prefs?.[preferenceKey];
    if (prefValue === false && preferenceKey !== "criticalAlerts") {
      // Skip notification if user has disabled it (except critical alerts which are always sent)
      return null;
    }

    return await this.createNotification({
      userId,
      ...notificationData,
    });
  }

  /**
   * Notify when a SOAP note is generated
   */
  async notifySoapNoteGenerated(userId: string, patientName: string, sessionId: string) {
    return await this.createNotificationWithPreference(userId, "soapNoteGenerated", {
      type: "soap_note_ready",
      priority: "normal",
      title: "SOAP Note Ready",
      message: `AI-generated SOAP note for ${patientName} is ready for review.`,
      actionUrl: `/patients`,
      relatedEntityId: sessionId,
      relatedEntityType: "session",
    });
  }

  /**
   * Notify when a transcription session is completed
   */
  async notifySessionCompleted(userId: string, patientName: string, sessionId: string) {
    return await this.createNotificationWithPreference(userId, "sessionCompleted", {
      type: "session_completed",
      priority: "normal",
      title: "Session Completed",
      message: `Transcription session for ${patientName} has been completed successfully.`,
      actionUrl: `/patients`,
      relatedEntityId: sessionId,
      relatedEntityType: "session",
    });
  }

  /**
   * Notify when abnormal lab results are detected
   */
  async notifyAbnormalLabResults(userId: string, patientName: string, testName: string, labResultId: string) {
    return await this.createNotificationWithPreference(userId, "abnormalLabResults", {
      type: "abnormal_lab",
      priority: "high",
      title: "Abnormal Lab Results",
      message: `Abnormal ${testName} results detected for ${patientName}. Review required.`,
      actionUrl: `/patients`,
      relatedEntityId: labResultId,
      relatedEntityType: "lab_result",
    });
  }

  /**
   * Notify when critical lab results are detected
   */
  async notifyCriticalLabResults(userId: string, patientName: string, testName: string, labResultId: string) {
    return await this.createNotificationWithPreference(userId, "criticalAlerts", {
      type: "critical_alert",
      priority: "critical",
      title: "Critical Lab Results",
      message: `CRITICAL: ${testName} results for ${patientName} require immediate attention.`,
      actionUrl: `/patients`,
      relatedEntityId: labResultId,
      relatedEntityType: "lab_result",
    });
  }

  /**
   * Create a system update notification
   */
  async notifySystemUpdate(userId: string, updateTitle: string, updateMessage: string) {
    return await this.createNotificationWithPreference(userId, "systemUpdates", {
      type: "system_update",
      priority: "low",
      title: updateTitle,
      message: updateMessage,
    });
  }

  /**
   * Create an appointment reminder notification
   */
  async notifyAppointmentReminder(
    userId: string,
    patientName: string,
    appointmentDate: Date,
    appointmentId?: string
  ) {
    const prefs = await storage.getNotificationPreferences(userId);
    const reminderTime = prefs?.reminderTimeBefore || 24;

    return await this.createNotificationWithPreference(userId, "appointmentReminders", {
      type: "appointment_reminder",
      priority: "normal",
      title: "Upcoming Appointment",
      message: `Appointment with ${patientName} scheduled in ${reminderTime} hours at ${appointmentDate.toLocaleString()}.`,
      actionUrl: `/dashboard`,
      relatedEntityId: appointmentId,
      relatedEntityType: "appointment",
    });
  }

  /**
   * Create a critical alert notification (always sent, regardless of preferences)
   */
  async notifyCriticalAlert(userId: string, alertTitle: string, alertMessage: string, actionUrl?: string) {
    return await this.createNotification({
      userId,
      type: "critical_alert",
      priority: "critical",
      title: alertTitle,
      message: alertMessage,
      actionUrl,
    });
  }

  /**
   * Bulk create notifications for multiple users
   */
  async bulkCreateNotifications(notifications: InsertNotification[]) {
    const results = [];
    for (const notification of notifications) {
      try {
        const result = await this.createNotification(notification);
        results.push(result);
      } catch (error) {
        console.error("Failed to create notification:", error);
      }
    }
    return results;
  }
}

export const notificationService = new NotificationService();
