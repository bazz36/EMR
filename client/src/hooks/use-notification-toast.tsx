import { useToast } from "@/hooks/use-toast";
import { Bell, AlertCircle, AlertTriangle, Info, CheckCircle } from "lucide-react";

type NotificationType = "appointment_reminder" | "critical_alert" | "abnormal_lab" | "session_completed" | "soap_note_ready" | "system_update";
type NotificationPriority = "low" | "normal" | "high" | "critical";

interface NotificationToastOptions {
  type: NotificationType;
  priority?: NotificationPriority;
  title: string;
  message: string;
  actionUrl?: string;
}

const priorityConfig = {
  critical: {
    variant: "destructive" as const,
    duration: 10000, // 10 seconds
    icon: AlertCircle,
  },
  high: {
    variant: "destructive" as const,
    duration: 7000, // 7 seconds
    icon: AlertTriangle,
  },
  normal: {
    variant: "default" as const,
    duration: 5000, // 5 seconds
    icon: Info,
  },
  low: {
    variant: "default" as const,
    duration: 4000, // 4 seconds
    icon: Bell,
  },
};

const typeConfig: Record<NotificationType, { defaultPriority: NotificationPriority; icon: typeof Bell }> = {
  appointment_reminder: { defaultPriority: "normal", icon: Bell },
  critical_alert: { defaultPriority: "critical", icon: AlertCircle },
  abnormal_lab: { defaultPriority: "high", icon: AlertTriangle },
  session_completed: { defaultPriority: "normal", icon: CheckCircle },
  soap_note_ready: { defaultPriority: "normal", icon: CheckCircle },
  system_update: { defaultPriority: "low", icon: Info },
};

export function useNotificationToast() {
  const { toast } = useToast();

  const showNotificationToast = ({
    type,
    priority,
    title,
    message,
    actionUrl,
  }: NotificationToastOptions) => {
    const effectivePriority = priority || typeConfig[type].defaultPriority;
    const config = priorityConfig[effectivePriority];

    toast({
      title,
      description: message,
      variant: config.variant,
      duration: config.duration,
      action: actionUrl ? (
        <a
          href={actionUrl}
          className="inline-flex h-8 shrink-0 items-center justify-center rounded-md border border-transparent bg-white dark:bg-slate-800 px-3 text-sm font-medium text-slate-900 dark:text-white transition-colors hover:bg-slate-100 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2"
        >
          View
        </a>
      ) : undefined,
    });
  };

  const showSuccess = (title: string, message?: string) => {
    toast({
      title,
      description: message,
      variant: "default",
      duration: 4000,
    });
  };

  const showError = (title: string, message?: string) => {
    toast({
      title,
      description: message,
      variant: "destructive",
      duration: 6000,
    });
  };

  const showInfo = (title: string, message?: string) => {
    toast({
      title,
      description: message,
      variant: "default",
      duration: 5000,
    });
  };

  const showWarning = (title: string, message?: string) => {
    toast({
      title: `⚠️ ${title}`,
      description: message,
      variant: "default",
      duration: 6000,
    });
  };

  return {
    showNotificationToast,
    showSuccess,
    showError,
    showInfo,
    showWarning,
  };
}
