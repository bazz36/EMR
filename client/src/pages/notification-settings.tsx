import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Bell, Save, ArrowLeft, Clock, AlertTriangle, FileText, Activity, Mail, Info } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { AnimatedWrapper } from "@/components/ui/animated-wrapper";
import type { NotificationPreferences } from "@shared/schema";
import { useState, useEffect } from "react";

export default function NotificationSettings() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: preferences, isLoading } = useQuery<NotificationPreferences>({
    queryKey: ["/api/notification-preferences"],
  });

  const [localPrefs, setLocalPrefs] = useState<Partial<NotificationPreferences>>({});

  useEffect(() => {
    if (preferences) {
      setLocalPrefs(preferences);
    }
  }, [preferences]);

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<NotificationPreferences>) => {
      return apiRequest("/api/notification-preferences", {
        method: "PATCH",
        body: JSON.stringify(updates),
        headers: {
          "Content-Type": "application/json",
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notification-preferences"] });
      toast({
        title: "Preferences saved",
        description: "Your notification settings have been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update notification preferences. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updateMutation.mutate(localPrefs);
  };

  const updatePreference = (key: keyof NotificationPreferences, value: boolean | number) => {
    setLocalPrefs((prev) => ({ ...prev, [key]: value }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <AnimatedWrapper variant="fadeIn">
          <div className="mb-8">
            <Button
              variant="ghost"
              onClick={() => setLocation("/")}
              className="mb-4"
              data-testid="button-back"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 dark:from-indigo-400 dark:to-purple-400 bg-clip-text text-transparent mb-2">
              Notification Settings
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Customize how and when you receive notifications
            </p>
          </div>
        </AnimatedWrapper>

        <div className="space-y-6">
          <AnimatedWrapper variant="slideUp" delay={0.1}>
            <Card variant="glass">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                    <Clock className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <CardTitle>Appointment Reminders</CardTitle>
                    <CardDescription>Get notified before scheduled appointments</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Label htmlFor="appointment-reminders" className="text-base font-medium">
                      Enable appointment reminders
                    </Label>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Receive notifications for upcoming appointments
                    </p>
                  </div>
                  <Switch
                    id="appointment-reminders"
                    checked={localPrefs.appointmentReminders ?? true}
                    onCheckedChange={(checked) => updatePreference("appointmentReminders", checked)}
                    data-testid="switch-appointment-reminders"
                  />
                </div>

                {localPrefs.appointmentReminders && (
                  <div className="pl-4 border-l-2 border-blue-200 dark:border-blue-800">
                    <Label htmlFor="reminder-time" className="text-sm font-medium">
                      Reminder time (hours before)
                    </Label>
                    <div className="flex items-center gap-3 mt-2">
                      <Input
                        id="reminder-time"
                        type="number"
                        min="1"
                        max="168"
                        value={localPrefs.reminderTimeBefore ?? 24}
                        onChange={(e) => updatePreference("reminderTimeBefore", parseInt(e.target.value) || 24)}
                        className="w-24"
                        data-testid="input-reminder-time"
                      />
                      <span className="text-sm text-gray-600 dark:text-gray-400">hours before appointment</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </AnimatedWrapper>

          <AnimatedWrapper variant="slideUp" delay={0.2}>
            <Card variant="glass">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg">
                    <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
                  </div>
                  <div>
                    <CardTitle>Critical Alerts</CardTitle>
                    <CardDescription>Important notifications that require immediate attention</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Label htmlFor="critical-alerts" className="text-base font-medium">
                      Critical alerts
                    </Label>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Get notified for urgent medical or system alerts
                    </p>
                  </div>
                  <Switch
                    id="critical-alerts"
                    checked={localPrefs.criticalAlerts ?? true}
                    onCheckedChange={(checked) => updatePreference("criticalAlerts", checked)}
                    data-testid="switch-critical-alerts"
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Label htmlFor="abnormal-labs" className="text-base font-medium">
                      Abnormal lab results
                    </Label>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Get notified when lab results show abnormal values
                    </p>
                  </div>
                  <Switch
                    id="abnormal-labs"
                    checked={localPrefs.abnormalLabResults ?? true}
                    onCheckedChange={(checked) => updatePreference("abnormalLabResults", checked)}
                    data-testid="switch-abnormal-labs"
                  />
                </div>
              </CardContent>
            </Card>
          </AnimatedWrapper>

          <AnimatedWrapper variant="slideUp" delay={0.3}>
            <Card variant="glass">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg">
                    <Activity className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <CardTitle>Activity Notifications</CardTitle>
                    <CardDescription>Updates on your clinical documentation activities</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Label htmlFor="session-completed" className="text-base font-medium">
                      Session completed
                    </Label>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Get notified when transcription sessions are completed
                    </p>
                  </div>
                  <Switch
                    id="session-completed"
                    checked={localPrefs.sessionCompleted ?? true}
                    onCheckedChange={(checked) => updatePreference("sessionCompleted", checked)}
                    data-testid="switch-session-completed"
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Label htmlFor="soap-note-ready" className="text-base font-medium">
                      SOAP note generated
                    </Label>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Get notified when AI-generated SOAP notes are ready
                    </p>
                  </div>
                  <Switch
                    id="soap-note-ready"
                    checked={localPrefs.soapNoteGenerated ?? true}
                    onCheckedChange={(checked) => updatePreference("soapNoteGenerated", checked)}
                    data-testid="switch-soap-note-ready"
                  />
                </div>
              </CardContent>
            </Card>
          </AnimatedWrapper>

          <AnimatedWrapper variant="slideUp" delay={0.4}>
            <Card variant="glass">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-purple-100 dark:bg-purple-900/30 rounded-lg">
                    <Bell className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div>
                    <CardTitle>System & Updates</CardTitle>
                    <CardDescription>Product updates and system announcements</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Label htmlFor="system-updates" className="text-base font-medium">
                      System updates
                    </Label>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Get notified about new features and system maintenance
                    </p>
                  </div>
                  <Switch
                    id="system-updates"
                    checked={localPrefs.systemUpdates ?? false}
                    onCheckedChange={(checked) => updatePreference("systemUpdates", checked)}
                    data-testid="switch-system-updates"
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <Label htmlFor="email-notifications" className="text-base font-medium">
                      Email notifications
                    </Label>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Receive notifications via email (coming soon)
                    </p>
                  </div>
                  <Switch
                    id="email-notifications"
                    checked={localPrefs.emailNotifications ?? false}
                    onCheckedChange={(checked) => updatePreference("emailNotifications", checked)}
                    disabled
                    data-testid="switch-email-notifications"
                  />
                </div>
              </CardContent>
            </Card>
          </AnimatedWrapper>

          <AnimatedWrapper variant="slideUp" delay={0.5}>
            <Card variant="glass" className="bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <Info className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                  <div className="flex-1">
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-1">
                      About Notifications
                    </h4>
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      Notifications help you stay informed about important events in your practice. 
                      Critical alerts are always enabled for patient safety. You can customize other 
                      notification types based on your preferences.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </AnimatedWrapper>

          <AnimatedWrapper variant="fadeIn" delay={0.6}>
            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setLocation("/")}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={updateMutation.isPending}
                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700"
                data-testid="button-save"
              >
                <Save className="h-4 w-4 mr-2" />
                {updateMutation.isPending ? "Saving..." : "Save Preferences"}
              </Button>
            </div>
          </AnimatedWrapper>
        </div>
      </div>
    </div>
  );
}
