import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, CalendarCheck, Clock, Phone, Settings, Plus, Edit, Trash2, CheckCircle, X, ArrowLeft, User, Search, Eye, FileImage, Shield, Loader2, CalendarDays, Mic, MicOff, PhoneCall, PhoneOff, MessageSquare, Volume2, Save, Copy, ExternalLink } from "lucide-react";
import { format, addDays, startOfWeek, endOfWeek, isSameDay, parseISO } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Sidebar from "@/components/sidebar";
import type { Appointment, ScheduleAvailability, ScheduleBlockout, AppointmentType, VoiceCallLog } from "@shared/schema";
import { Conversation } from "@elevenlabs/client";

const DAYS_OF_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function SchedulingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isNewAppointmentOpen, setIsNewAppointmentOpen] = useState(false);
  const [isAvailabilityOpen, setIsAvailabilityOpen] = useState(false);
  const [isBlockoutOpen, setIsBlockoutOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [calendarView, setCalendarView] = useState<'week' | 'day'>('week');
  const [isTestSofiaOpen, setIsTestSofiaOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Fetch data
  const { data: appointments = [], isLoading: appointmentsLoading } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments"],
    enabled: !!user,
  });

  const { data: availability = [], isLoading: availabilityLoading } = useQuery<ScheduleAvailability[]>({
    queryKey: ["/api/schedule/availability"],
    enabled: !!user,
  });

  const { data: blockouts = [], isLoading: blockoutsLoading } = useQuery<ScheduleBlockout[]>({
    queryKey: ["/api/schedule/blockouts"],
    enabled: !!user,
  });

  const { data: appointmentTypes = [], isLoading: typesLoading } = useQuery<AppointmentType[]>({
    queryKey: ["/api/appointment-types"],
    enabled: !!user,
  });

  const { data: callLogs = [], isLoading: callLogsLoading } = useQuery<VoiceCallLog[]>({
    queryKey: ["/api/voice-calls"],
    enabled: !!user,
  });

  // Get appointments for selected week
  const weekStart = startOfWeek(selectedDate);
  const weekEnd = endOfWeek(selectedDate);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const filteredAppointments = appointments.filter(apt => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'ai_scheduled') return apt.scheduledBy === 'ai_agent' || apt.scheduledBy === 'elevenlabs_agent';
    if (statusFilter === 'needs_review') return !apt.staffReviewed && (apt.scheduledBy === 'ai_agent' || apt.scheduledBy === 'elevenlabs_agent');
    if (statusFilter === 'confirmed') return apt.status === 'confirmed';
    if (statusFilter === 'cancelled') return apt.status === 'cancelled';
    return true;
  });

  const appointmentsThisWeek = filteredAppointments.filter(apt => {
    const aptDate = new Date(apt.appointmentDate);
    return aptDate >= weekStart && aptDate <= weekEnd;
  });

  // Appointment status stats
  const statusCounts = {
    scheduled: appointments.filter(a => a.status === 'scheduled').length,
    confirmed: appointments.filter(a => a.status === 'confirmed').length,
    completed: appointments.filter(a => a.status === 'completed').length,
    needsReview: appointments.filter(a => !a.staffReviewed && (a.scheduledBy === 'ai_agent' || a.scheduledBy === 'elevenlabs_agent')).length,
  };

  // AI call stats
  const aiCallStats = {
    totalCalls: callLogs.length,
    successfulSchedules: callLogs.filter(log => log.appointmentScheduled).length,
    escalated: callLogs.filter(log => log.escalatedToStaff).length,
    avgConfidence: callLogs.length > 0
      ? (callLogs.reduce((sum, log) => sum + (log.aiConfidence || 0), 0) / callLogs.length * 100).toFixed(1)
      : 0,
  };

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50/30 dark:from-slate-950 dark:to-indigo-950/20">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-4 md:p-6 pt-16 md:pt-6">
        <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
              <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                AI Scheduling System
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-1">Manage appointments with Sofia, your AI scheduling assistant</p>
          </div>
          <Button
            onClick={() => setIsTestSofiaOpen(true)}
            className="bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700 text-white shadow-lg"
          >
            <PhoneCall className="h-4 w-4 mr-2" />
            Test Sofia
          </Button>
          <Dialog open={isNewAppointmentOpen} onOpenChange={setIsNewAppointmentOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-500 hover:bg-indigo-600" data-testid="button-new-appointment">
                <Plus className="h-4 w-4 mr-2" />
                New Appointment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create New Appointment</DialogTitle>
                <DialogDescription>Schedule a new patient appointment — fill in all required patient and case details</DialogDescription>
              </DialogHeader>
              <NewAppointmentForm 
                appointmentTypes={appointmentTypes}
                onClose={() => setIsNewAppointmentOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-indigo-500 rounded-lg">
                  <Calendar className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Scheduled</p>
                  <p className="text-2xl font-bold text-indigo-600">{statusCounts.scheduled}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-green-200 bg-gradient-to-br from-green-50 to-white">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-500 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Confirmed</p>
                  <p className="text-2xl font-bold text-green-600">{statusCounts.confirmed}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-white">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-amber-500 rounded-lg">
                  <Clock className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">Needs Review</p>
                  <p className="text-2xl font-bold text-amber-600">{statusCounts.needsReview}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-white">
            <CardContent className="p-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-violet-500 rounded-lg">
                  <Phone className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-sm text-slate-600">AI Calls</p>
                  <p className="text-2xl font-bold text-violet-600">{aiCallStats.totalCalls}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="calendar" className="space-y-6">
          <TabsList className="bg-white border-2 border-slate-200 flex-wrap h-auto gap-1 p-1">
            <TabsTrigger value="calendar" data-testid="tab-calendar">
              <Calendar className="h-4 w-4 mr-2" />
              Calendar
            </TabsTrigger>
            <TabsTrigger value="review" data-testid="tab-review">
              <CheckCircle className="h-4 w-4 mr-2" />
              Staff Review {statusCounts.needsReview > 0 && `(${statusCounts.needsReview})`}
            </TabsTrigger>
            <TabsTrigger value="availability" data-testid="tab-availability">
              <Clock className="h-4 w-4 mr-2" />
              Availability
            </TabsTrigger>
            <TabsTrigger value="ai-calls" data-testid="tab-ai-calls">
              <Phone className="h-4 w-4 mr-2" />
              AI Call Logs
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* Calendar View */}
          <TabsContent value="calendar">
            <div className="flex flex-wrap gap-2 mb-4">
              {[
                { value: 'all', label: 'All', count: appointments.length },
                { value: 'ai_scheduled', label: 'Sofia Scheduled', count: appointments.filter(a => a.scheduledBy === 'ai_agent' || a.scheduledBy === 'elevenlabs_agent').length },
                { value: 'needs_review', label: 'Needs Review', count: statusCounts.needsReview },
                { value: 'confirmed', label: 'Confirmed', count: statusCounts.confirmed },
                { value: 'cancelled', label: 'Cancelled', count: appointments.filter(a => a.status === 'cancelled').length },
              ].map(f => (
                <Button
                  key={f.value}
                  variant={statusFilter === f.value ? 'default' : 'outline'}
                  size="sm"
                  className={statusFilter === f.value ? 'bg-indigo-600 hover:bg-indigo-700' : ''}
                  onClick={() => setStatusFilter(f.value)}
                >
                  {f.label} {f.count > 0 && <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0">{f.count}</Badge>}
                </Button>
              ))}
            </div>
            <Card className="border-2">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{calendarView === 'week' ? 'Weekly Calendar' : 'Daily Schedule'}</CardTitle>
                    <CardDescription>
                      {calendarView === 'week' 
                        ? `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`
                        : format(selectedDate, 'EEEE, MMMM d, yyyy')
                      }
                    </CardDescription>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="flex border rounded-lg overflow-hidden mr-2">
                      <Button
                        variant={calendarView === 'week' ? 'default' : 'ghost'}
                        size="sm"
                        onClick={() => setCalendarView('week')}
                        className={calendarView === 'week' ? 'bg-indigo-600 hover:bg-indigo-700 rounded-none' : 'rounded-none'}
                      >
                        Week
                      </Button>
                      <Button
                        variant={calendarView === 'day' ? 'default' : 'ghost'}
                        size="sm"
                        onClick={() => setCalendarView('day')}
                        className={calendarView === 'day' ? 'bg-indigo-600 hover:bg-indigo-700 rounded-none' : 'rounded-none'}
                      >
                        Day
                      </Button>
                    </div>
                    <Button 
                      variant="outline" 
                      onClick={() => setSelectedDate(addDays(selectedDate, calendarView === 'week' ? -7 : -1))}
                      data-testid="button-prev-week"
                    >
                      Previous
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={() => setSelectedDate(new Date())}
                      data-testid="button-today"
                    >
                      Today
                    </Button>
                    <Button 
                      variant="outline"
                      onClick={() => setSelectedDate(addDays(selectedDate, calendarView === 'week' ? 7 : 1))}
                      data-testid="button-next-week"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {appointmentsLoading ? (
                  <div className="text-center py-12">
                    <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  </div>
                ) : calendarView === 'week' ? (
                  <div className="grid grid-cols-7 gap-2">
                    {weekDays.map((day, idx) => {
                      const dayAppointments = appointmentsThisWeek.filter(apt =>
                        isSameDay(new Date(apt.appointmentDate), day)
                      );
                      const isToday = isSameDay(day, new Date());

                      return (
                        <div 
                          key={idx} 
                          className={`border-2 rounded-lg p-3 min-h-[200px] cursor-pointer transition-colors ${
                            isToday ? 'border-indigo-400 bg-indigo-50 dark:bg-indigo-900/20' : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                          }`}
                          data-testid={`calendar-day-${idx}`}
                          onClick={() => {
                            setSelectedDate(day);
                            setCalendarView('day');
                          }}
                        >
                          <div className="font-semibold text-sm text-center mb-2">
                            <div>{DAYS_OF_WEEK[day.getDay()]}</div>
                            <div className={`text-xl ${isToday ? 'text-indigo-600' : 'text-slate-600 dark:text-slate-300'}`}>
                              {format(day, 'd')}
                            </div>
                          </div>
                          <div className="space-y-1">
                            {dayAppointments.map((apt) => (
                              <AppointmentCard key={apt.id} appointment={apt} onClick={(e?: any) => { e?.stopPropagation(); setSelectedAppointment(apt); }} />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <DayTimeSlotView
                    date={selectedDate}
                    appointments={appointmentsThisWeek.filter(apt =>
                      isSameDay(new Date(apt.appointmentDate), selectedDate)
                    )}
                    onSelectAppointment={setSelectedAppointment}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Staff Review Dashboard */}
          <TabsContent value="review">
            <Card className="border-2">
              <CardHeader>
                <CardTitle>AI-Scheduled Appointments Awaiting Review</CardTitle>
                <CardDescription>
                  Review and approve appointments scheduled by Sofia, the AI voice agent
                </CardDescription>
              </CardHeader>
              <CardContent>
                {appointmentsLoading ? (
                  <div className="text-center py-12">
                    <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  </div>
                ) : statusCounts.needsReview === 0 ? (
                  <div className="text-center py-12 text-slate-500">
                    <CheckCircle className="h-16 w-16 mx-auto mb-4 opacity-50 text-green-500" />
                    <p className="text-lg mb-2">All appointments reviewed</p>
                    <p className="text-sm">No AI-scheduled appointments require your attention</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {appointments
                      .filter(apt => !apt.staffReviewed && (apt.scheduledBy === 'ai_agent' || apt.scheduledBy === 'elevenlabs_agent'))
                      .map((apt) => (
                        <StaffReviewCard key={apt.id} appointment={apt} />
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Availability Management */}
          <TabsContent value="availability">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="border-2">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Weekly Availability</CardTitle>
                    <Dialog open={isAvailabilityOpen} onOpenChange={setIsAvailabilityOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm" className="bg-indigo-500 hover:bg-indigo-600" data-testid="button-add-availability">
                          <Plus className="h-4 w-4 mr-2" />
                          Add Slot
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Add Availability Slot</DialogTitle>
                          <DialogDescription>Define when you're available for appointments</DialogDescription>
                        </DialogHeader>
                        <AvailabilityForm onClose={() => setIsAvailabilityOpen(false)} />
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardHeader>
                <CardContent>
                  {availabilityLoading ? (
                    <div className="text-center py-8">
                      <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    </div>
                  ) : availability.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No availability slots configured</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(() => {
                        const recurring = availability.filter((s: any) => !s.specificDate);
                        const specific = availability.filter((s: any) => s.specificDate)
                          .sort((a: any, b: any) => (a.specificDate || '').localeCompare(b.specificDate || ''));
                        return (
                          <>
                            {recurring.length > 0 && (
                              <>
                                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Weekly Schedule</p>
                                {recurring.map((slot) => (
                                  <AvailabilityCard key={slot.id} slot={slot} />
                                ))}
                              </>
                            )}
                            {specific.length > 0 && (
                              <>
                                <p className="text-xs font-semibold text-violet-600 uppercase tracking-wide mt-4">Specific Dates</p>
                                {specific.map((slot) => (
                                  <AvailabilityCard key={slot.id} slot={slot} />
                                ))}
                              </>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-2">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Schedule Blockouts</CardTitle>
                    <Dialog open={isBlockoutOpen} onOpenChange={setIsBlockoutOpen}>
                      <DialogTrigger asChild>
                        <Button size="sm" variant="outline" data-testid="button-add-blockout">
                          <Plus className="h-4 w-4 mr-2" />
                          Add Blockout
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Add Schedule Blockout</DialogTitle>
                          <DialogDescription>Block time for vacation, meetings, or surgery</DialogDescription>
                        </DialogHeader>
                        <BlockoutForm onClose={() => setIsBlockoutOpen(false)} />
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardHeader>
                <CardContent>
                  {blockoutsLoading ? (
                    <div className="text-center py-8">
                      <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    </div>
                  ) : blockouts.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No scheduled blockouts</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {blockouts.map((blockout) => (
                        <BlockoutCard key={blockout.id} blockout={blockout} />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* AI Call Logs */}
          <TabsContent value="ai-calls">
            <Card className="border-2">
              <CardHeader>
                <CardTitle>AI Voice Agent Call Logs</CardTitle>
                <CardDescription>
                  Sofia has handled {aiCallStats.totalCalls} calls with {aiCallStats.avgConfidence}% avg confidence
                </CardDescription>
              </CardHeader>
              <CardContent>
                {callLogsLoading ? (
                  <div className="text-center py-12">
                    <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  </div>
                ) : callLogs.length === 0 ? (
                  <div className="text-center py-12 text-slate-500">
                    <Phone className="h-16 w-16 mx-auto mb-4 opacity-50" />
                    <p className="text-lg mb-2">No calls yet</p>
                    <p className="text-sm">Sofia will log all incoming appointment scheduling calls here</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {callLogs.map((log) => (
                      <CallLogCard key={log.id} log={log} />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings */}
          <TabsContent value="settings">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <AppointmentTypesCard appointmentTypes={appointmentTypes} typesLoading={typesLoading} />

              <ElevenLabsAgentCard aiCallStats={aiCallStats} />

              <BookingSettingsCard />
            </div>
          </TabsContent>
        </Tabs>

        {selectedAppointment && (
          <AppointmentDetailDialog
            appointment={selectedAppointment}
            open={!!selectedAppointment}
            onClose={() => setSelectedAppointment(null)}
          />
        )}

        <TestSofiaDialog open={isTestSofiaOpen} onClose={() => setIsTestSofiaOpen(false)} />
        </div>
      </main>
    </div>
  );
}

function CheckinStatusSection({ appointmentId, checkedInAt }: { appointmentId: string; checkedInAt?: string | null }) {
  const [showDocs, setShowDocs] = useState(false);
  const { data: docs, isLoading } = useQuery<any[]>({
    queryKey: ["/api/appointments", appointmentId, "checkin-documents"],
    queryFn: async () => {
      const res = await fetch(`/api/appointments/${appointmentId}/checkin-documents`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!checkedInAt,
  });

  if (!checkedInAt) {
    return (
      <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
        <p className="text-sm text-slate-500 flex items-center gap-2">
          <Shield className="h-4 w-4" /> Not checked in yet
        </p>
      </div>
    );
  }

  const docTypeLabels: Record<string, string> = {
    government_id: "Government ID",
    insurance_front: "Insurance Card (Front)",
    insurance_back: "Insurance Card (Back)",
  };

  return (
    <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
      <div className="flex items-center justify-between">
        <p className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2 font-semibold">
          <CheckCircle className="h-4 w-4" /> Checked in at {format(new Date(checkedInAt), 'h:mm a')}
        </p>
        {docs && docs.length > 0 && (
          <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => setShowDocs(!showDocs)}>
            <FileImage className="h-3.5 w-3.5 mr-1" />
            {showDocs ? 'Hide' : 'View'} Documents ({docs.length})
          </Button>
        )}
      </div>
      {isLoading && <Loader2 className="h-4 w-4 animate-spin mt-2" />}
      {showDocs && docs && docs.length > 0 && (
        <div className="mt-3 space-y-2">
          {docs.map((doc: any) => (
            <div key={doc.id} className="bg-white dark:bg-slate-800 rounded-lg border p-2">
              <p className="text-xs font-medium text-slate-600 mb-1">{docTypeLabels[doc.documentType] || doc.documentType}</p>
              {doc.mimeType?.startsWith('image/') ? (
                <img
                  src={`data:${doc.mimeType};base64,${doc.fileData}`}
                  alt={doc.documentType}
                  className="max-w-full max-h-48 rounded object-contain cursor-pointer"
                  onClick={() => {
                    const w = window.open();
                    if (w) {
                      w.document.write(`<img src="data:${doc.mimeType};base64,${doc.fileData}" style="max-width:100%;height:auto;" />`);
                    }
                  }}
                />
              ) : (
                <p className="text-xs text-slate-500">{doc.fileName} (PDF)</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Appointment Detail Dialog
function AppointmentDetailDialog({ appointment, open, onClose }: { appointment: Appointment; open: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    appointmentDate: format(new Date(appointment.appointmentDate), 'yyyy-MM-dd'),
    appointmentTime: format(new Date(appointment.appointmentDate), 'HH:mm'),
    status: appointment.status,
    chiefComplaint: appointment.chiefComplaint || '',
    notes: appointment.notes || '',
  });

  useEffect(() => {
    setEditData({
      appointmentDate: format(new Date(appointment.appointmentDate), 'yyyy-MM-dd'),
      appointmentTime: format(new Date(appointment.appointmentDate), 'HH:mm'),
      status: appointment.status,
      chiefComplaint: appointment.chiefComplaint || '',
      notes: appointment.notes || '',
    });
    setIsEditing(false);
  }, [appointment.id]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const dateTime = new Date(`${editData.appointmentDate}T${editData.appointmentTime}`);
      await apiRequest('PATCH', `/api/appointments/${appointment.id}`, {
        appointmentDate: dateTime.toISOString(),
        status: editData.status,
        chiefComplaint: editData.chiefComplaint,
        notes: editData.notes,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Appointment updated" });
      setIsEditing(false);
      onClose();
    },
    onError: () => {
      toast({ title: "Failed to update appointment", variant: "destructive" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('PATCH', `/api/appointments/${appointment.id}`, { status: 'cancelled' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Appointment cancelled" });
      onClose();
    },
    onError: () => {
      toast({ title: "Failed to cancel appointment", variant: "destructive" });
    },
  });

  const statusColors: Record<string, string> = {
    scheduled: 'bg-blue-100 text-blue-700 border-blue-300',
    confirmed: 'bg-green-100 text-green-700 border-green-300',
    completed: 'bg-slate-100 text-slate-700 border-slate-300',
    cancelled: 'bg-red-100 text-red-700 border-red-300',
    no_show: 'bg-amber-100 text-amber-700 border-amber-300',
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-indigo-600" />
            Appointment Details
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">{appointment.patientName}</h3>
            <Badge className={statusColors[appointment.status] || 'bg-slate-100'}>
              {appointment.status.replace('_', ' ').toUpperCase()}
            </Badge>
          </div>

          {isEditing ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Date</Label>
                  <Input
                    type="date"
                    value={editData.appointmentDate}
                    onChange={(e) => setEditData({ ...editData, appointmentDate: e.target.value })}
                  />
                </div>
                <div>
                  <Label>Time</Label>
                  <Input
                    type="time"
                    value={editData.appointmentTime}
                    onChange={(e) => setEditData({ ...editData, appointmentTime: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={editData.status} onValueChange={(v) => setEditData({ ...editData, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="confirmed">Confirmed</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                    <SelectItem value="no_show">No Show</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Chief Complaint</Label>
                <Textarea
                  value={editData.chiefComplaint}
                  onChange={(e) => setEditData({ ...editData, chiefComplaint: e.target.value })}
                />
              </div>
              <div>
                <Label>Notes</Label>
                <Textarea
                  value={editData.notes}
                  onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-500">Date & Time</p>
                  <p className="font-semibold">{format(new Date(appointment.appointmentDate), 'MMM d, yyyy')}</p>
                  <p>{format(new Date(appointment.appointmentDate), 'h:mm a')} ({appointment.duration || 30} min)</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Type</p>
                  <p className="font-semibold">{appointment.appointmentType?.replace(/_/g, ' ') || 'General'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Phone</p>
                  <p className="font-semibold">{appointment.patientPhone || 'Not provided'}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-500">Scheduled By</p>
                  <p className="font-semibold capitalize">{appointment.scheduledBy?.replace(/_/g, ' ') || 'Manual'}</p>
                </div>
              </div>

              {appointment.chiefComplaint && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <p className="text-sm text-slate-500 mb-1">Chief Complaint</p>
                  <p>{appointment.chiefComplaint}</p>
                </div>
              )}

              {appointment.notes && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <p className="text-sm text-slate-500 mb-1">Notes</p>
                  <p>{appointment.notes}</p>
                </div>
              )}

              {(appointment as any).dateOfBirth && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <p className="text-sm text-slate-500 mb-1">Date of Birth</p>
                  <p>{(appointment as any).dateOfBirth}</p>
                </div>
              )}

              {(appointment as any).patientAddress && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <p className="text-sm text-slate-500 mb-1">Address</p>
                  <p>{(appointment as any).patientAddress}</p>
                </div>
              )}

              {(appointment as any).caseType && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-slate-500">Case Type</p>
                    <p className="font-semibold capitalize">{(appointment as any).caseType?.replace(/_/g, ' ')}</p>
                  </div>
                  {(appointment as any).claimNumber && (
                    <div>
                      <p className="text-sm text-slate-500">Claim Number</p>
                      <p className="font-semibold">{(appointment as any).claimNumber}</p>
                    </div>
                  )}
                </div>
              )}

              {((appointment as any).attorneyName || (appointment as any).attorneyFirm) && (
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                  <p className="text-sm text-blue-600 dark:text-blue-400 font-semibold mb-1">Attorney</p>
                  {(appointment as any).attorneyName && <p className="font-semibold">{(appointment as any).attorneyName}</p>}
                  {(appointment as any).attorneyFirm && <p className="text-sm">{(appointment as any).attorneyFirm}</p>}
                  {(appointment as any).attorneyPhone && <p className="text-sm text-slate-600">{(appointment as any).attorneyPhone}</p>}
                </div>
              )}

              {(appointment as any).caseManagerName && (
                <div className="p-3 bg-violet-50 dark:bg-violet-900/20 rounded-lg border border-violet-200 dark:border-violet-800">
                  <p className="text-sm text-violet-600 dark:text-violet-400 font-semibold mb-1">Case Manager / Adjuster</p>
                  <p className="font-semibold">{(appointment as any).caseManagerName}</p>
                  {(appointment as any).caseManagerPhone && <p className="text-sm text-slate-600">{(appointment as any).caseManagerPhone}</p>}
                </div>
              )}

              {appointment.insuranceProvider && (
                <div>
                  <p className="text-sm text-slate-500">Insurance</p>
                  <p className="font-semibold">{appointment.insuranceProvider}</p>
                </div>
              )}

              <CheckinStatusSection appointmentId={appointment.id} checkedInAt={(appointment as any).checkedInAt} />

              {(appointment.scheduledBy === 'ai_agent' || appointment.scheduledBy === 'elevenlabs_agent') && (
                <div className="p-3 bg-violet-50 dark:bg-violet-900/20 rounded-lg border border-violet-200 dark:border-violet-800">
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-violet-600" />
                    <span className="text-violet-700 dark:text-violet-400 font-medium">Scheduled by Sofia (AI Voice Agent)</span>
                    {appointment.staffReviewed ? (
                      <Badge className="bg-green-500 text-xs ml-auto">Reviewed</Badge>
                    ) : (
                      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 text-xs ml-auto">
                        Pending Review
                      </Badge>
                    )}
                  </div>
                  {!appointment.staffReviewed && (
                    <QuickApproveButton appointmentId={appointment.id} onApproved={onClose} />
                  )}
                </div>
              )}

              {appointment.confirmationSent && (
                <p className="text-xs text-green-600 flex items-center gap-1">
                  <CheckCircle className="h-3 w-3" /> SMS confirmation sent
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex gap-2">
          {isEditing ? (
            <>
              <Button variant="outline" onClick={() => setIsEditing(false)}>Cancel Edit</Button>
              <Button
                onClick={() => updateMutation.mutate()}
                disabled={updateMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </Button>
            </>
          ) : (
            <>
              {appointment.status !== 'cancelled' && appointment.status !== 'completed' && (
                <>
                  <Button variant="outline" onClick={() => setIsEditing(true)} className="gap-1">
                    <Edit className="h-4 w-4" /> Edit
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => cancelMutation.mutate()}
                    disabled={cancelMutation.isPending}
                    className="gap-1"
                  >
                    <X className="h-4 w-4" /> {cancelMutation.isPending ? 'Cancelling...' : 'Cancel Appointment'}
                  </Button>
                </>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Day Time Slot View - shows hours 7am-7pm with appointment blocks
function DayTimeSlotView({ date, appointments, onSelectAppointment }: { date: Date; appointments: Appointment[]; onSelectAppointment: (apt: Appointment) => void }) {
  const hours = Array.from({ length: 13 }, (_, i) => i + 7);
  
  const getAppointmentsForHour = (hour: number) => {
    return appointments.filter(apt => {
      const aptDate = new Date(apt.appointmentDate);
      return aptDate.getHours() === hour;
    });
  };

  return (
    <div>
      <h3 className="text-lg font-bold mb-4 text-center">
        {format(date, 'EEEE, MMMM d, yyyy')}
      </h3>
      <div className="border rounded-lg overflow-hidden">
        {hours.map((hour) => {
          const hourAppointments = getAppointmentsForHour(hour);
          const isPast = new Date().getHours() > hour && isSameDay(date, new Date());
          const isCurrent = new Date().getHours() === hour && isSameDay(date, new Date());
          
          return (
            <div
              key={hour}
              className={`flex border-b last:border-b-0 min-h-[60px] ${
                isCurrent ? 'bg-indigo-50/50 dark:bg-indigo-900/10' : isPast ? 'bg-slate-50/50 dark:bg-slate-800/20' : ''
              }`}
            >
              <div className={`w-20 flex-shrink-0 p-2 text-sm font-medium border-r text-right ${
                isCurrent ? 'text-indigo-600 font-bold' : 'text-slate-500'
              }`}>
                {format(new Date(2000, 0, 1, hour), 'h:mm a')}
              </div>
              <div className="flex-1 p-1.5 flex flex-wrap gap-1.5">
                {hourAppointments.length === 0 && (
                  <div className="w-full h-full min-h-[44px]" />
                )}
                {hourAppointments.map((apt) => {
                  const statusColors: Record<string, string> = {
                    scheduled: 'bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-200',
                    confirmed: 'bg-green-100 text-green-800 border-green-300 hover:bg-green-200',
                    completed: 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200',
                    cancelled: 'bg-red-100 text-red-700 border-red-300 hover:bg-red-200',
                    no_show: 'bg-amber-100 text-amber-700 border-amber-300 hover:bg-amber-200',
                  };
                  return (
                    <button
                      key={apt.id}
                      className={`flex-1 min-w-[140px] rounded-lg border px-3 py-2 text-left cursor-pointer transition-all shadow-sm hover:shadow-md ${
                        statusColors[apt.status] || 'bg-slate-100 border-slate-300'
                      }`}
                      onClick={() => onSelectAppointment(apt)}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm">
                          {format(new Date(apt.appointmentDate), 'h:mm a')}
                        </span>
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {apt.status.replace('_', ' ')}
                        </Badge>
                      </div>
                      <p className="font-semibold text-sm mt-0.5">{apt.patientName}</p>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="text-xs opacity-70">{apt.appointmentType?.replace(/_/g, ' ') || 'General'}</span>
                        <span className="text-xs opacity-70">{apt.duration || 30} min</span>
                      </div>
                      {(apt.scheduledBy === 'ai_agent' || apt.scheduledBy === 'elevenlabs_agent') && !apt.staffReviewed && (
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 text-[10px] mt-1">
                          AI - Needs Review
                        </Badge>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Appointment Card Component
function AppointmentCard({ appointment, onClick }: { appointment: Appointment; onClick?: (e?: any) => void }) {
  const appointmentTime = format(new Date(appointment.appointmentDate), 'h:mm a');
  const statusColors = {
    scheduled: 'bg-blue-100 text-blue-700 border-blue-300',
    confirmed: 'bg-green-100 text-green-700 border-green-300',
    completed: 'bg-slate-100 text-slate-700 border-slate-300',
    cancelled: 'bg-red-100 text-red-700 border-red-300',
    no_show: 'bg-amber-100 text-amber-700 border-amber-300',
  };

  return (
    <div 
      className={`p-2 rounded border text-xs cursor-pointer hover:shadow-md transition-shadow ${statusColors[appointment.status as keyof typeof statusColors]}`}
      data-testid={`appointment-card-${appointment.id}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <p className="font-semibold">{appointmentTime}</p>
        <Eye className="h-3 w-3 opacity-50" />
      </div>
      <p className="truncate">{appointment.patientName}</p>
      <p className="truncate text-[10px] opacity-70">{appointment.appointmentType?.replace(/_/g, ' ') || 'General'}</p>
      {(appointment as any).checkedInAt && (
        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300 text-[10px] mt-1">
          <CheckCircle className="h-2.5 w-2.5 mr-0.5" /> Checked In
        </Badge>
      )}
      {(appointment.scheduledBy === 'ai_agent' || appointment.scheduledBy === 'elevenlabs_agent') && (
        <div className="flex flex-wrap gap-1 mt-1">
          <Badge variant="outline" className="bg-violet-50 text-violet-700 border-violet-300 text-[10px]">
            <Phone className="h-2 w-2 mr-0.5" /> Sofia
          </Badge>
          {!appointment.staffReviewed && (
            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 text-[10px]">
              Review
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}

function QuickApproveButton({ appointmentId, onApproved }: { appointmentId: string; onApproved?: () => void }) {
  const { toast } = useToast();
  const approveMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('POST', `/api/appointments/${appointmentId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Appointment approved and confirmed" });
      onApproved?.();
    },
    onError: () => {
      toast({ title: "Failed to approve", variant: "destructive" });
    },
  });

  return (
    <div className="flex gap-2 mt-2">
      <Button
        size="sm"
        onClick={() => approveMutation.mutate()}
        disabled={approveMutation.isPending}
        className="bg-green-600 hover:bg-green-700 text-white flex-1"
      >
        {approveMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle className="h-3 w-3 mr-1" />}
        {approveMutation.isPending ? 'Approving...' : 'Approve & Confirm'}
      </Button>
    </div>
  );
}

function StaffReviewCard({ appointment }: { appointment: Appointment }) {
  const { toast } = useToast();
  
  const approveMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('POST', `/api/appointments/${appointment.id}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Appointment approved successfully" });
    },
    onError: (error: any) => {
      const errorMsg = error?.response?.data?.error || "Failed to approve appointment";
      toast({ title: errorMsg, variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('POST', `/api/appointments/${appointment.id}/reject`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Appointment rejected and cancelled" });
    },
    onError: (error: any) => {
      const errorMsg = error?.response?.data?.error || "Failed to reject appointment";
      toast({ title: errorMsg, variant: "destructive" });
    },
  });

  return (
    <div className="p-6 border-2 border-amber-200 rounded-lg bg-gradient-to-br from-amber-50 to-white" data-testid={`staff-review-card-${appointment.id}`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-3">
            <Badge className="bg-violet-500">AI Scheduled</Badge>
            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
              Awaiting Review
            </Badge>
          </div>
          
          <h3 className="text-xl font-bold text-black mb-2">{appointment.patientName}</h3>
          
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <p className="text-sm text-slate-600">Date & Time</p>
              <p className="font-semibold text-black">
                {format(new Date(appointment.appointmentDate), 'MMM d, yyyy')}
              </p>
              <p className="text-black">
                {format(new Date(appointment.appointmentDate), 'h:mm a')} ({appointment.duration || 30} min)
              </p>
            </div>
            
            <div>
              <p className="text-sm text-slate-600">Contact</p>
              <p className="font-semibold text-black">{appointment.patientPhone}</p>
              {appointment.patientEmail && (
                <p className="text-sm text-slate-600">{appointment.patientEmail}</p>
              )}
            </div>
            
            <div>
              <p className="text-sm text-slate-600">Appointment Type</p>
              <p className="font-semibold text-black">{appointment.appointmentType}</p>
            </div>
            
            {appointment.insuranceProvider && (
              <div>
                <p className="text-sm text-slate-600">Insurance</p>
                <p className="font-semibold text-black">{appointment.insuranceProvider}</p>
              </div>
            )}
          </div>
          
          {appointment.chiefComplaint && (
            <div className="mb-4 p-3 bg-white rounded-lg border border-slate-200">
              <p className="text-sm text-slate-600 mb-1">Chief Complaint</p>
              <p className="text-black">{appointment.chiefComplaint}</p>
            </div>
          )}
          
          {appointment.notes && (
            <div className="mb-4 p-3 bg-white rounded-lg border border-slate-200">
              <p className="text-sm text-slate-600 mb-1">Notes</p>
              <p className="text-black">{appointment.notes}</p>
            </div>
          )}
        </div>
      </div>
      
      <div className="flex items-center space-x-3">
        <Button
          onClick={() => approveMutation.mutate()}
          disabled={approveMutation.isPending || rejectMutation.isPending}
          className="bg-green-500 hover:bg-green-600 flex-1"
          data-testid={`button-approve-${appointment.id}`}
        >
          <CheckCircle className="h-4 w-4 mr-2" />
          {approveMutation.isPending ? "Approving..." : "Approve & Confirm"}
        </Button>
        
        <Button
          variant="destructive"
          onClick={() => rejectMutation.mutate()}
          disabled={approveMutation.isPending || rejectMutation.isPending}
          className="flex-1"
          data-testid={`button-reject-${appointment.id}`}
        >
          <X className="h-4 w-4 mr-2" />
          {rejectMutation.isPending ? "Rejecting..." : "Reject & Cancel"}
        </Button>
      </div>
    </div>
  );
}

// Availability Card Component
function AvailabilityCard({ slot }: { slot: ScheduleAvailability }) {
  const { toast } = useToast();

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/schedule/availability/${slot.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule/availability"] });
      toast({ title: "Availability deleted successfully" });
    },
  });

  const isSpecific = !!(slot as any).specificDate;
  const displayLabel = isSpecific
    ? format(new Date((slot as any).specificDate + 'T00:00:00'), 'MMM d, yyyy (EEEE)')
    : DAYS_OF_WEEK[slot.dayOfWeek];

  return (
    <div className={`p-3 border-2 rounded-lg flex items-center justify-between ${isSpecific ? 'border-violet-200 bg-violet-50/50' : 'border-slate-200'}`}>
      <div>
        <div className="flex items-center gap-2">
          {isSpecific ? <CalendarCheck className="h-4 w-4 text-violet-600" /> : <CalendarDays className="h-4 w-4 text-indigo-600" />}
          <p className="font-semibold text-black">{displayLabel}</p>
        </div>
        <p className="text-sm text-slate-600 ml-6">{slot.startTime} - {slot.endTime}</p>
        <p className="text-xs text-slate-500 ml-6">{slot.slotDuration} min slots</p>
        {isSpecific && <Badge variant="outline" className="ml-6 mt-1 text-xs border-violet-300 text-violet-700">Specific Date</Badge>}
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => deleteMutation.mutate()}
        disabled={deleteMutation.isPending}
        data-testid={`button-delete-availability-${slot.id}`}
      >
        <Trash2 className="h-4 w-4 text-red-500" />
      </Button>
    </div>
  );
}

// Blockout Card Component
function BlockoutCard({ blockout }: { blockout: ScheduleBlockout }) {
  const { toast } = useToast();

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/schedule/blockouts/${blockout.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule/blockouts"] });
      toast({ title: "Blockout deleted successfully" });
    },
  });

  return (
    <div className="p-3 border-2 border-amber-200 rounded-lg bg-amber-50 flex items-center justify-between">
      <div>
        <p className="font-semibold text-black">{blockout.reason || blockout.blockType}</p>
        <p className="text-sm text-slate-600">
          {format(new Date(blockout.startDateTime), 'MMM d, h:mm a')} - {format(new Date(blockout.endDateTime), 'MMM d, h:mm a')}
        </p>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => deleteMutation.mutate()}
        disabled={deleteMutation.isPending}
        data-testid={`button-delete-blockout-${blockout.id}`}
      >
        <Trash2 className="h-4 w-4 text-red-500" />
      </Button>
    </div>
  );
}

// Call Log Card Component
function CallLogCard({ log }: { log: VoiceCallLog }) {
  const statusColors = {
    completed: 'text-green-600',
    no_answer: 'text-amber-600',
    busy: 'text-amber-600',
    failed: 'text-red-600',
    cancelled: 'text-slate-600',
  };

  return (
    <div className="p-4 border-2 border-slate-200 rounded-lg" data-testid={`call-log-${log.id}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center space-x-3">
          <Phone className="h-5 w-5 text-indigo-600" />
          <div>
            <p className="font-semibold text-black">{log.callerName || 'Unknown Caller'}</p>
            <p className="text-sm text-slate-600">{log.callerNumber}</p>
          </div>
        </div>
        <div className="text-right">
          <p className={`text-sm font-semibold ${statusColors[log.callStatus as keyof typeof statusColors]}`}>
            {log.callStatus.replace('_', ' ').toUpperCase()}
          </p>
          <p className="text-xs text-slate-500">{Math.floor(log.callDuration / 60)}:{(log.callDuration % 60).toString().padStart(2, '0')}</p>
        </div>
      </div>
      {log.callSummary && (
        <p className="text-sm text-slate-600 mb-2">{log.callSummary}</p>
      )}
      <div className="flex items-center space-x-2">
        {log.appointmentScheduled && (
          <Badge className="bg-green-500">Scheduled</Badge>
        )}
        {log.escalatedToStaff && (
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
            Escalated
          </Badge>
        )}
        {log.aiConfidence && (
          <Badge variant="outline">
            {Math.round(log.aiConfidence * 100)}% confidence
          </Badge>
        )}
      </div>
    </div>
  );
}

// New Appointment Form
const DEFAULT_APPOINTMENT_TYPES = [
  { id: 'default-1', name: 'new_patient', displayName: 'New Patient Evaluation' },
  { id: 'default-2', name: 'follow_up', displayName: 'Follow-Up Visit' },
  { id: 'default-3', name: 'post_op', displayName: 'Post-Op Check' },
  { id: 'default-4', name: 'injection', displayName: 'Injection Procedure' },
  { id: 'default-5', name: 'qme', displayName: 'QME Evaluation' },
  { id: 'default-6', name: 'ime', displayName: 'IME / AME' },
  { id: 'default-7', name: 'ptp', displayName: 'PTP Review' },
  { id: 'default-8', name: 'work_status', displayName: 'Work Status Report' },
];

function NewAppointmentForm({ appointmentTypes, onClose }: { appointmentTypes: AppointmentType[], onClose: () => void }) {
  const { toast } = useToast();
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const [formData, setFormData] = useState({
    patientName: '',
    patientPhone: '',
    patientEmail: '',
    patientAddress: '',
    dateOfBirth: '',
    caseType: '',
    attorneyName: '',
    attorneyPhone: '',
    attorneyFirm: '',
    caseManagerName: '',
    caseManagerPhone: '',
    claimNumber: '',
    appointmentType: '',
    appointmentDate: '',
    appointmentTime: '',
    chiefComplaint: '',
    notes: '',
  });

  const { data: patients = [] } = useQuery<any[]>({
    queryKey: ["/api/patients"],
  });

  const filteredPatients = useMemo(() => {
    if (!patientSearch.trim()) return patients.slice(0, 8);
    const search = patientSearch.toLowerCase();
    return patients.filter((p: any) => {
      const name = `${p.firstName || ''} ${p.lastName || ''}`.toLowerCase();
      return name.includes(search) || (p.phone || '').includes(search) || (p.dateOfBirth || '').includes(search);
    }).slice(0, 8);
  }, [patients, patientSearch]);

  const selectPatient = (patient: any) => {
    setSelectedPatientId(patient.id);
    const address = [patient.address, patient.city, patient.state, patient.zipCode].filter(Boolean).join(', ');
    setFormData({
      ...formData,
      patientName: `${patient.firstName || ''} ${patient.lastName || ''}`.trim(),
      patientPhone: patient.phone || patient.mobilePhone || '',
      patientEmail: patient.email || '',
      dateOfBirth: patient.dateOfBirth || '',
      patientAddress: address || '',
      caseType: patient.caseType || patient.injuryType || '',
      attorneyName: patient.attorneyName || '',
      attorneyPhone: patient.attorneyPhone || '',
      attorneyFirm: patient.attorneyFirm || '',
      caseManagerName: patient.caseManagerName || patient.adjusterName || '',
      caseManagerPhone: patient.caseManagerPhone || patient.adjusterPhone || '',
      claimNumber: patient.claimNumber || patient.wcClaimNumber || '',
    });
    setShowPatientSearch(false);
    setPatientSearch('');
  };

  const displayTypes = appointmentTypes.length > 0 ? appointmentTypes : DEFAULT_APPOINTMENT_TYPES;

  const createMutation = useMutation({
    mutationFn: async () => {
      const dateTime = new Date(`${formData.appointmentDate}T${formData.appointmentTime}`);
      const response = await apiRequest('POST', '/api/appointments', {
        ...formData,
        patientId: selectedPatientId || undefined,
        appointmentDate: dateTime.toISOString(),
        scheduledBy: 'manual',
      });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Appointment created successfully" });
      onClose();
    },
    onError: (error: any) => {
      const errorData = error?.response?.data;
      if (errorData?.code === 'APPOINTMENT_CONFLICT') {
        toast({ 
          title: "Schedule Conflict", 
          description: "Another appointment exists at this time. Please choose a different time slot.",
          variant: "destructive" 
        });
      } else if (errorData?.code === 'BLOCKOUT_CONFLICT') {
        toast({ 
          title: "Time Blocked", 
          description: "This time is blocked for vacation, meeting, or surgery. Please choose another time.",
          variant: "destructive" 
        });
      } else {
        toast({ 
          title: "Failed to create appointment", 
          description: errorData?.error || "An unexpected error occurred",
          variant: "destructive" 
        });
      }
    },
  });

  return (
    <form 
      onSubmit={(e) => {
        e.preventDefault();
        createMutation.mutate();
      }}
      className="space-y-4"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Patient *</Label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-xs text-indigo-600 hover:text-indigo-700"
            onClick={() => setShowPatientSearch(!showPatientSearch)}
          >
            <Search className="h-3 w-3 mr-1" />
            {showPatientSearch ? 'Type manually' : 'Search existing patients'}
          </Button>
        </div>
        
        {showPatientSearch ? (
          <div className="space-y-2">
            <Input
              placeholder="Search by name or phone..."
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              autoFocus
            />
            <div className="max-h-40 overflow-y-auto border rounded-lg divide-y">
              {filteredPatients.length === 0 ? (
                <p className="p-3 text-sm text-slate-500 text-center">No patients found</p>
              ) : (
                filteredPatients.map((p: any) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`w-full p-2.5 text-left text-sm hover:bg-indigo-50 dark:hover:bg-indigo-900/20 flex items-center gap-2 transition-colors ${selectedPatientId === p.id ? 'bg-indigo-50 dark:bg-indigo-900/30' : ''}`}
                    onClick={() => selectPatient(p)}
                  >
                    <User className="h-4 w-4 text-indigo-500 flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{p.firstName} {p.lastName}</p>
                      <p className="text-xs text-slate-500 truncate">{p.phone || 'No phone'} {p.dateOfBirth ? `• DOB: ${p.dateOfBirth}` : ''}</p>
                    </div>
                    {selectedPatientId === p.id && <CheckCircle className="h-4 w-4 text-green-500 ml-auto flex-shrink-0" />}
                  </button>
                ))
              )}
            </div>
            {selectedPatientId && (
              <p className="text-xs text-green-600 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" /> Patient linked: {formData.patientName}
              </p>
            )}
          </div>
        ) : (
          <Input
            required
            placeholder="Enter patient name"
            value={formData.patientName}
            onChange={(e) => {
              setFormData({ ...formData, patientName: e.target.value });
              setSelectedPatientId(null);
            }}
            data-testid="input-patient-name"
          />
        )}
      </div>
      <div>
        <Label>Phone Number *</Label>
        <Input
          required
          type="tel"
          value={formData.patientPhone}
          onChange={(e) => setFormData({ ...formData, patientPhone: e.target.value })}
          data-testid="input-patient-phone"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Email</Label>
          <Input
            type="email"
            value={formData.patientEmail}
            onChange={(e) => setFormData({ ...formData, patientEmail: e.target.value })}
          />
        </div>
        <div>
          <Label>Date of Birth *</Label>
          <Input
            required
            type="date"
            value={formData.dateOfBirth}
            onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
          />
        </div>
      </div>
      <div>
        <Label>Address *</Label>
        <Input
          required
          value={formData.patientAddress}
          onChange={(e) => setFormData({ ...formData, patientAddress: e.target.value })}
          placeholder="Street address, city, state, zip"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Case Type *</Label>
          <Select required value={formData.caseType} onValueChange={(value) => setFormData({ ...formData, caseType: value })}>
            <SelectTrigger><SelectValue placeholder="Select case type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="workers_comp">Workers' Compensation</SelectItem>
              <SelectItem value="personal_injury">Personal Injury</SelectItem>
              <SelectItem value="general_ortho">General Orthopedic</SelectItem>
              <SelectItem value="qme">QME Evaluation</SelectItem>
              <SelectItem value="ime">IME / AME</SelectItem>
              <SelectItem value="second_opinion">Second Opinion</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Claim Number</Label>
          <Input
            value={formData.claimNumber}
            onChange={(e) => setFormData({ ...formData, claimNumber: e.target.value })}
            placeholder="WC or PI claim #"
          />
        </div>
      </div>

      <div className="border rounded-lg p-3 space-y-3 bg-slate-50 dark:bg-slate-800/50">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Attorney Information</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Attorney Name</Label>
            <Input
              value={formData.attorneyName}
              onChange={(e) => setFormData({ ...formData, attorneyName: e.target.value })}
              placeholder="Attorney name"
            />
          </div>
          <div>
            <Label className="text-xs">Attorney Phone</Label>
            <Input
              type="tel"
              value={formData.attorneyPhone}
              onChange={(e) => setFormData({ ...formData, attorneyPhone: e.target.value })}
              placeholder="Attorney phone"
            />
          </div>
        </div>
        <div>
          <Label className="text-xs">Law Firm</Label>
          <Input
            value={formData.attorneyFirm}
            onChange={(e) => setFormData({ ...formData, attorneyFirm: e.target.value })}
            placeholder="Law firm name"
          />
        </div>
      </div>

      <div className="border rounded-lg p-3 space-y-3 bg-slate-50 dark:bg-slate-800/50">
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Case Manager / Adjuster</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Name</Label>
            <Input
              value={formData.caseManagerName}
              onChange={(e) => setFormData({ ...formData, caseManagerName: e.target.value })}
              placeholder="Case manager name"
            />
          </div>
          <div>
            <Label className="text-xs">Phone</Label>
            <Input
              type="tel"
              value={formData.caseManagerPhone}
              onChange={(e) => setFormData({ ...formData, caseManagerPhone: e.target.value })}
              placeholder="Case manager phone"
            />
          </div>
        </div>
      </div>

      <div>
        <Label>Appointment Type *</Label>
        <Select required value={formData.appointmentType} onValueChange={(value) => setFormData({ ...formData, appointmentType: value })}>
          <SelectTrigger data-testid="select-appointment-type">
            <SelectValue placeholder="Select type" />
          </SelectTrigger>
          <SelectContent>
            {displayTypes.map((type) => (
              <SelectItem key={type.id} value={type.name}>{type.displayName}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label>Date *</Label>
          <Input
            required
            type="date"
            value={formData.appointmentDate}
            onChange={(e) => setFormData({ ...formData, appointmentDate: e.target.value })}
          />
        </div>
        <div>
          <Label>Time *</Label>
          <Input
            required
            type="time"
            value={formData.appointmentTime}
            onChange={(e) => setFormData({ ...formData, appointmentTime: e.target.value })}
          />
        </div>
      </div>
      <div>
        <Label>Chief Complaint</Label>
        <Textarea
          value={formData.chiefComplaint}
          onChange={(e) => setFormData({ ...formData, chiefComplaint: e.target.value })}
          placeholder="Knee pain, shoulder injury, etc."
        />
      </div>
      <div>
        <Label>Notes</Label>
        <Textarea
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Any additional notes"
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={createMutation.isPending} className="bg-indigo-500 hover:bg-indigo-600">
          {createMutation.isPending ? "Creating..." : "Create Appointment"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// Availability Form
function AvailabilityForm({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [mode, setMode] = useState<'recurring' | 'specific'>('recurring');
  const [formData, setFormData] = useState({
    dayOfWeek: '1',
    specificDate: '',
    startTime: '09:00',
    endTime: '17:00',
    slotDuration: '30',
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        startTime: formData.startTime,
        endTime: formData.endTime,
        slotDuration: parseInt(formData.slotDuration),
      };
      if (mode === 'specific') {
        const dateObj = new Date(formData.specificDate + 'T00:00:00');
        payload.dayOfWeek = dateObj.getDay();
        payload.specificDate = formData.specificDate;
      } else {
        payload.dayOfWeek = parseInt(formData.dayOfWeek);
      }
      await apiRequest('POST', '/api/schedule/availability', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule/availability"] });
      toast({ title: "Availability added successfully" });
      onClose();
    },
  });

  return (
    <form 
      onSubmit={(e) => {
        e.preventDefault();
        if (mode === 'specific' && !formData.specificDate) {
          toast({ title: "Please select a date", variant: "destructive" });
          return;
        }
        createMutation.mutate();
      }}
      className="space-y-4"
    >
      <div>
        <Label className="mb-2 block">Availability Type</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={mode === 'recurring' ? 'default' : 'outline'}
            className={mode === 'recurring' ? 'bg-indigo-500 hover:bg-indigo-600' : ''}
            onClick={() => setMode('recurring')}
            size="sm"
          >
            <CalendarDays className="h-4 w-4 mr-1" />
            Recurring Weekly
          </Button>
          <Button
            type="button"
            variant={mode === 'specific' ? 'default' : 'outline'}
            className={mode === 'specific' ? 'bg-indigo-500 hover:bg-indigo-600' : ''}
            onClick={() => setMode('specific')}
            size="sm"
          >
            <CalendarCheck className="h-4 w-4 mr-1" />
            Specific Date
          </Button>
        </div>
      </div>

      {mode === 'recurring' ? (
        <div>
          <Label>Day of Week</Label>
          <Select value={formData.dayOfWeek} onValueChange={(value) => setFormData({ ...formData, dayOfWeek: value })}>
            <SelectTrigger data-testid="select-day-of-week">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DAYS_OF_WEEK.map((day, idx) => (
                <SelectItem key={idx} value={idx.toString()}>{day}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <div>
          <Label>Date</Label>
          <Input
            type="date"
            value={formData.specificDate}
            onChange={(e) => setFormData({ ...formData, specificDate: e.target.value })}
            min={new Date().toISOString().split('T')[0]}
            data-testid="input-specific-date"
          />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Start Time</Label>
          <Input
            type="time"
            value={formData.startTime}
            onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
            data-testid="input-start-time"
          />
        </div>
        <div>
          <Label>End Time</Label>
          <Input
            type="time"
            value={formData.endTime}
            onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
            data-testid="input-end-time"
          />
        </div>
      </div>
      <div>
        <Label>Slot Duration (minutes)</Label>
        <Input
          type="number"
          min="15"
          step="15"
          value={formData.slotDuration}
          onChange={(e) => setFormData({ ...formData, slotDuration: e.target.value })}
          data-testid="input-slot-duration"
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={createMutation.isPending} className="bg-indigo-500 hover:bg-indigo-600">
          {createMutation.isPending ? "Adding..." : "Add Availability"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// Blockout Form
function BlockoutForm({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    startDate: '',
    startTime: '',
    endDate: '',
    endTime: '',
    blockType: 'vacation',
    reason: '',
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const startDateTime = new Date(`${formData.startDate}T${formData.startTime}`);
      const endDateTime = new Date(`${formData.endDate}T${formData.endTime}`);
      await apiRequest('POST', '/api/schedule/blockouts', {
        startDateTime: startDateTime.toISOString(),
        endDateTime: endDateTime.toISOString(),
        blockType: formData.blockType,
        reason: formData.reason,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule/blockouts"] });
      toast({ title: "Blockout added successfully" });
      onClose();
    },
  });

  return (
    <form 
      onSubmit={(e) => {
        e.preventDefault();
        createMutation.mutate();
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Start Date</Label>
          <Input
            required
            type="date"
            value={formData.startDate}
            onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
            data-testid="input-start-date"
          />
        </div>
        <div>
          <Label>Start Time</Label>
          <Input
            required
            type="time"
            value={formData.startTime}
            onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
            data-testid="input-start-time-blockout"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>End Date</Label>
          <Input
            required
            type="date"
            value={formData.endDate}
            onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
            data-testid="input-end-date"
          />
        </div>
        <div>
          <Label>End Time</Label>
          <Input
            required
            type="time"
            value={formData.endTime}
            onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
            data-testid="input-end-time-blockout"
          />
        </div>
      </div>
      <div>
        <Label>Block Type</Label>
        <Select value={formData.blockType} onValueChange={(value) => setFormData({ ...formData, blockType: value })}>
          <SelectTrigger data-testid="select-block-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="vacation">Vacation</SelectItem>
            <SelectItem value="meeting">Meeting</SelectItem>
            <SelectItem value="surgery">Surgery</SelectItem>
            <SelectItem value="other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label>Reason</Label>
        <Input
          value={formData.reason}
          onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
          placeholder="Optional description"
          data-testid="input-reason"
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={createMutation.isPending} className="bg-indigo-500 hover:bg-indigo-600">
          {createMutation.isPending ? "Adding..." : "Add Blockout"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ElevenLabs Agent Card Component
function TestSofiaDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'disconnected'>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: 'agent' | 'user'; text: string; isFinal: boolean }>>([]);
  const [agentMode, setAgentMode] = useState<'speaking' | 'listening'>('listening');
  const conversationRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: agentHealth } = useQuery<any>({
    queryKey: ["/api/elevenlabs-agent/health"],
    enabled: open,
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (!open && conversationRef.current) {
      conversationRef.current.endSession().catch(() => {});
      conversationRef.current = null;
      setStatus('idle');
      setMessages([]);
    }
  }, [open]);

  const startConversation = useCallback(async () => {
    try {
      setStatus('connecting');
      setMessages([]);

      let sessionConfig: any = {};

      if (agentHealth?.configured?.elevenLabsApiKey) {
        const res = await fetch('/api/elevenlabs-agent/signed-url', { credentials: 'include' });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Failed to get signed URL');
        }
        const data = await res.json();
        sessionConfig.signedUrl = data.signedUrl;
      } else if (agentHealth?.agentId) {
        sessionConfig.agentId = agentHealth.agentId;
      } else {
        throw new Error('No ElevenLabs Agent ID configured. Go to Settings tab to configure.');
      }

      await navigator.mediaDevices.getUserMedia({ audio: true });

      const conversation = await Conversation.startSession({
        ...sessionConfig,
        onConnect: () => {
          setStatus('connected');
          setMessages(prev => [...prev, { role: 'agent', text: '', isFinal: false }]);
        },
        onDisconnect: () => {
          setStatus('disconnected');
        },
        onMessage: (message: any) => {
          const role = message.source === 'ai' ? 'agent' : 'user';
          const text = message.message || '';
          const isFinal = message.type === 'final_transcript' || message.type === 'agent_response';

          setMessages(prev => {
            const lastIdx = prev.length - 1;
            if (lastIdx >= 0 && prev[lastIdx].role === role && !prev[lastIdx].isFinal) {
              const updated = [...prev];
              updated[lastIdx] = { role, text, isFinal };
              return updated;
            }
            return [...prev, { role, text, isFinal }];
          });
        },
        onModeChange: (mode: any) => {
          const m = typeof mode === 'string' ? mode : mode?.mode || 'listening';
          setAgentMode(m === 'speaking' ? 'speaking' : 'listening');
          if (m === 'speaking') {
            setMessages(prev => {
              if (prev.length > 0 && !prev[prev.length - 1].isFinal) {
                const updated = [...prev];
                updated[updated.length - 1].isFinal = true;
                return updated;
              }
              return prev;
            });
          }
        },
        onError: (error: any) => {
          console.error('[TestSofia] Error:', error);
          toast({ title: "Connection error with Sofia", description: String(error), variant: "destructive" });
        },
      });

      conversationRef.current = conversation;
    } catch (error: any) {
      console.error('[TestSofia] Start error:', error);
      setStatus('idle');
      toast({
        title: "Could not connect to Sofia",
        description: error.message || "Check your ElevenLabs configuration in Settings",
        variant: "destructive",
      });
    }
  }, [agentHealth, toast]);

  const endConversation = useCallback(async () => {
    if (conversationRef.current) {
      await conversationRef.current.endSession();
      conversationRef.current = null;
    }
    setStatus('disconnected');
  }, []);

  const toggleMute = useCallback(async () => {
    if (conversationRef.current) {
      await conversationRef.current.setMicrophone(!isMuted);
      setIsMuted(!isMuted);
    }
  }, [isMuted]);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="p-2 bg-gradient-to-br from-violet-500 to-purple-600 rounded-lg">
              <Phone className="h-5 w-5 text-white" />
            </div>
            Test Sofia - AI Scheduling Agent
          </DialogTitle>
          <DialogDescription>
            Have a live conversation with Sofia to test appointment scheduling
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${
                status === 'connected' ? 'bg-green-500 animate-pulse' :
                status === 'connecting' ? 'bg-amber-500 animate-pulse' :
                status === 'disconnected' ? 'bg-red-500' : 'bg-slate-400'
              }`} />
              <span className="text-sm font-medium">
                {status === 'idle' && 'Ready to connect'}
                {status === 'connecting' && 'Connecting...'}
                {status === 'connected' && (agentMode === 'speaking' ? 'Sofia is speaking...' : 'Listening...')}
                {status === 'disconnected' && 'Call ended'}
              </span>
            </div>
            {status === 'connected' && (
              <Badge className={agentMode === 'speaking' ? 'bg-violet-500' : 'bg-green-500'}>
                {agentMode === 'speaking' ? 'Speaking' : 'Listening'}
              </Badge>
            )}
          </div>

          <div className="h-64 overflow-y-auto border-2 border-slate-200 dark:border-slate-700 rounded-lg p-3 space-y-3 bg-white dark:bg-slate-900">
            {messages.length === 0 && status === 'idle' && (
              <div className="flex items-center justify-center h-full text-slate-400 text-sm">
                <div className="text-center">
                  <Volume2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Click Start Call to begin talking with Sofia</p>
                </div>
              </div>
            )}
            {messages.length === 0 && status === 'connecting' && (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
              </div>
            )}
            {messages.filter(m => m.text).map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                  msg.role === 'agent'
                    ? 'bg-gradient-to-r from-violet-100 to-purple-100 dark:from-violet-900/40 dark:to-purple-900/40 text-slate-800 dark:text-slate-200'
                    : 'bg-indigo-500 text-white'
                } ${!msg.isFinal ? 'opacity-70 italic' : ''}`}>
                  <p className="text-xs font-semibold mb-0.5 opacity-70">
                    {msg.role === 'agent' ? 'Sofia' : 'You'}
                  </p>
                  {msg.text}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="flex items-center justify-center gap-3">
            {status === 'idle' || status === 'disconnected' ? (
              <Button
                onClick={startConversation}
                className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white px-8"
                disabled={!agentHealth?.agentId}
              >
                <PhoneCall className="h-4 w-4 mr-2" />
                Start Call
              </Button>
            ) : status === 'connecting' ? (
              <Button disabled className="px-8">
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Connecting...
              </Button>
            ) : (
              <>
                <Button
                  onClick={toggleMute}
                  variant="outline"
                  className={isMuted ? 'border-red-300 text-red-600' : 'border-green-300 text-green-600'}
                >
                  {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>
                <Button
                  onClick={endConversation}
                  className="bg-red-500 hover:bg-red-600 text-white px-8"
                >
                  <PhoneOff className="h-4 w-4 mr-2" />
                  End Call
                </Button>
              </>
            )}
          </div>

          {!agentHealth?.agentId && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-sm text-amber-700 dark:text-amber-400">
              Configure your ElevenLabs Agent ID in the Settings tab to enable testing.
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ElevenLabsAgentCard({ aiCallStats }: { aiCallStats: { totalCalls: number; successfulSchedules: number; escalated: number; avgConfidence: string | number } }) {
  const { toast } = useToast();
  const { data: agentHealth, isLoading: healthLoading } = useQuery<any>({
    queryKey: ["/api/elevenlabs-agent/health"],
  });

  const [copied, setCopied] = useState('');
  const [agentIdInput, setAgentIdInput] = useState('');
  const [agentIdInitialized, setAgentIdInitialized] = useState(false);
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const { data: profiles = [] } = useQuery<any[]>({
    queryKey: ["/api/profiles"],
  });
  const currentProfile = profiles.find((p: any) => p.isDefault) || profiles[0];

  useEffect(() => {
    if (agentHealth?.agentId && !agentIdInitialized) {
      setAgentIdInput(agentHealth.agentId);
      setAgentIdInitialized(true);
    }
  }, [agentHealth, agentIdInitialized]);

  const saveAgentIdMutation = useMutation({
    mutationFn: async (agentId: string) => {
      if (!currentProfile?.id) throw new Error("No profile found");
      const currentSettings = (currentProfile.settings as any) || {};
      return await apiRequest('PUT', `/api/profiles/${currentProfile.id}`, {
        settings: { ...currentSettings, elevenLabsAgentId: agentId.trim() }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
      queryClient.invalidateQueries({ queryKey: ["/api/elevenlabs-agent/health"] });
      toast({ title: "ElevenLabs Agent ID saved" });
    },
    onError: () => {
      toast({ title: "Failed to save Agent ID", variant: "destructive" });
    },
  });

  const copyEndpoint = (path: string, label: string) => {
    navigator.clipboard.writeText(`${baseUrl}${path}`);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  const copyAllEndpoints = () => {
    const allUrls = endpoints.map(ep => `${ep.label}: ${baseUrl}${ep.path}`).join('\n');
    navigator.clipboard.writeText(allUrls);
    setCopied('all');
    setTimeout(() => setCopied(''), 2000);
  };

  const endpoints = [
    { label: 'Patient Lookup', path: '/api/elevenlabs-agent/tools/patient-lookup', method: 'POST' },
    { label: 'Medical Summary', path: '/api/elevenlabs-agent/tools/patient-medical-summary', method: 'POST' },
    { label: 'Check Availability', path: '/api/elevenlabs-agent/tools/check-availability', method: 'POST' },
    { label: 'Schedule Appointment', path: '/api/elevenlabs-agent/tools/schedule-appointment', method: 'POST' },
    { label: 'Reschedule', path: '/api/elevenlabs-agent/tools/reschedule-appointment', method: 'POST' },
    { label: 'Cancel Appointment', path: '/api/elevenlabs-agent/tools/cancel-appointment', method: 'POST' },
    { label: 'Office Info', path: '/api/elevenlabs-agent/tools/office-info', method: 'POST' },
    { label: 'Transfer to Human', path: '/api/elevenlabs-agent/tools/transfer-to-human', method: 'POST' },
    { label: 'Call End Webhook', path: '/api/elevenlabs-agent/webhooks/call-end', method: 'POST' },
  ];

  return (
    <Card className="border-2 lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <div className="p-1.5 bg-gradient-to-br from-violet-500 to-purple-600 rounded-lg">
            <Phone className="h-4 w-4 text-white" />
          </div>
          ElevenLabs Agent Configuration (Sofia)
        </CardTitle>
        <CardDescription>Configure, monitor, and test your AI phone scheduling agent</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="p-4 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-900/20 dark:to-purple-900/20 border-2 border-violet-200 dark:border-violet-800 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">Agent ID</p>
                {agentHealth?.agentId && (
                  <Badge className="bg-green-500 text-xs">Configured</Badge>
                )}
              </div>
              <div className="flex gap-2">
                <Input
                  value={agentIdInput}
                  onChange={(e) => setAgentIdInput(e.target.value)}
                  placeholder="Paste your ElevenLabs Agent ID"
                  className="text-xs font-mono"
                />
                <Button
                  size="sm"
                  onClick={() => saveAgentIdMutation.mutate(agentIdInput)}
                  disabled={saveAgentIdMutation.isPending || !agentIdInput.trim()}
                  className="bg-violet-600 hover:bg-violet-700"
                >
                  {saveAgentIdMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-xs text-slate-500 mt-2">
                Find this in your ElevenLabs dashboard under Conversational AI &gt; Agents
              </p>
            </div>

            <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border-2 border-indigo-200 dark:border-indigo-800 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">System Status</p>
                {healthLoading ? (
                  <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                ) : agentHealth?.status === 'active' ? (
                  <Badge className="bg-green-500">Online</Badge>
                ) : (
                  <Badge variant="destructive">Offline</Badge>
                )}
              </div>
              {agentHealth?.configured && (
                <div className="space-y-1.5 text-xs">
                  <StatusItem ok={agentHealth.configured.elevenLabsAgentId} label="Agent ID" />
                  <StatusItem ok={agentHealth.configured.elevenLabsApiKey} label="API Key (Secret)" />
                  <StatusItem ok={agentHealth.configured.webhookAuth} label="Webhook Auth" />
                  <StatusItem ok={agentHealth.configured.twilioSms} label="SMS Confirmations" />
                  <StatusItem
                    ok={agentHealth.configured.scheduleAvailability}
                    label={agentHealth.configured.scheduleAvailability
                      ? `Availability (${agentHealth.configured.availabilitySlots} slots)`
                      : 'Availability - Add in Availability tab'}
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Performance</p>
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg text-center">
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide">Calls</p>
                  <p className="text-lg font-bold text-indigo-600">{aiCallStats.totalCalls}</p>
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg text-center">
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide">Success</p>
                  <p className="text-lg font-bold text-green-600">
                    {aiCallStats.totalCalls > 0
                      ? Math.round((aiCallStats.successfulSchedules / aiCallStats.totalCalls) * 100)
                      : 0}%
                  </p>
                </div>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg text-center">
                  <p className="text-[10px] text-slate-500 uppercase tracking-wide">Escalated</p>
                  <p className="text-lg font-bold text-amber-600">
                    {aiCallStats.totalCalls > 0
                      ? Math.round((aiCallStats.escalated / aiCallStats.totalCalls) * 100)
                      : 0}%
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Webhook Endpoints</p>
              <Button variant="ghost" size="sm" className="text-xs h-7" onClick={copyAllEndpoints}>
                {copied === 'all' ? <CheckCircle className="h-3 w-3 mr-1 text-green-600" /> : <Copy className="h-3 w-3 mr-1" />}
                {copied === 'all' ? 'Copied!' : 'Copy All'}
              </Button>
            </div>
            <p className="text-xs text-slate-500 -mt-2">
              Add these as tools in your ElevenLabs agent configuration
            </p>
            <div className="space-y-1 max-h-[320px] overflow-y-auto pr-1">
              {endpoints.map((ep) => (
                <div
                  key={ep.label}
                  className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750 cursor-pointer group transition-colors"
                  onClick={() => copyEndpoint(ep.path, ep.label)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="text-[9px] px-1 py-0 font-mono border-violet-300 text-violet-600">{ep.method}</Badge>
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{ep.label}</p>
                    </div>
                    <p className="text-[10px] text-slate-400 truncate font-mono mt-0.5">{baseUrl}{ep.path}</p>
                  </div>
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                    {copied === ep.label ? (
                      <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusItem({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex items-center gap-2">
      {ok ? (
        <CheckCircle className="h-3.5 w-3.5 text-green-600 shrink-0" />
      ) : (
        <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
      )}
      <span className="text-slate-700 dark:text-slate-300">{label}</span>
    </div>
  );
}

// Booking Settings Card Component
function BookingSettingsCard() {
  const { toast } = useToast();
  const [maxBookings, setMaxBookings] = useState<string>("1");
  const [initialized, setInitialized] = useState(false);

  // Fetch current profile settings
  const { data: profiles = [], isLoading: profilesLoading } = useQuery<any[]>({
    queryKey: ["/api/profiles"],
  });

  // Get current setting from profile
  const currentProfile = profiles.find((p: any) => p.isDefault) || profiles[0];
  const currentMaxBookings = (currentProfile?.settings as any)?.maxBookingsPerSlot || 1;

  // Update setting mutation
  const updateSettingMutation = useMutation({
    mutationFn: async (value: number) => {
      if (!currentProfile?.id) {
        throw new Error("No profile found");
      }
      const currentSettings = (currentProfile.settings as any) || {};
      return await apiRequest('PUT', `/api/profiles/${currentProfile.id}`, {
        settings: { ...currentSettings, maxBookingsPerSlot: value }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profiles"] });
      toast({ title: "Booking setting updated successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to update setting", variant: "destructive" });
    },
  });

  // Initialize local state when profile loads (using useEffect)
  useEffect(() => {
    if (currentProfile && !initialized) {
      setMaxBookings(currentMaxBookings.toString());
      setInitialized(true);
    }
  }, [currentProfile, currentMaxBookings, initialized]);

  const handleChange = (value: string) => {
    setMaxBookings(value);
    updateSettingMutation.mutate(parseInt(value));
  };

  if (profilesLoading) {
    return (
      <Card className="border-2">
        <CardHeader>
          <CardTitle>Booking Settings</CardTitle>
          <CardDescription>Configure time slot capacity</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-2">
      <CardHeader>
        <CardTitle>Booking Settings</CardTitle>
        <CardDescription>Configure time slot capacity</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="p-4 bg-violet-50 border-2 border-violet-200 rounded-lg">
            <div className="flex items-center space-x-3 mb-3">
              <Calendar className="h-5 w-5 text-violet-600" />
              <p className="font-semibold text-black">Time Slot Booking Limit</p>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              Allow multiple patients to be scheduled in the same time slot. Useful for high-volume practices.
            </p>
            <Select value={maxBookings} onValueChange={handleChange}>
              <SelectTrigger className="w-full" data-testid="select-max-bookings">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Single Booking (1 patient per slot)</SelectItem>
                <SelectItem value="2">Double Booking (2 patients per slot)</SelectItem>
                <SelectItem value="3">Triple Booking (3 patients per slot)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="text-xs text-slate-500 bg-slate-50 p-3 rounded-lg">
            <p className="font-medium mb-1">Current Setting:</p>
            <p>
              {currentMaxBookings === 1 && "Each time slot allows 1 appointment (no overlapping)"}
              {currentMaxBookings === 2 && "Each time slot allows up to 2 overlapping appointments"}
              {currentMaxBookings === 3 && "Each time slot allows up to 3 overlapping appointments"}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Appointment Types Card Component
function AppointmentTypesCard({ appointmentTypes, typesLoading }: { appointmentTypes: AppointmentType[], typesLoading: boolean }) {
  const { toast } = useToast();
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const seedMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', '/api/appointment-types/seed', {});
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointment-types"] });
      toast({ title: data.message || "Appointment types seeded successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to seed appointment types", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest('DELETE', `/api/appointment-types/${id}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointment-types"] });
      toast({ title: "Appointment type deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete appointment type", variant: "destructive" });
    },
  });

  return (
    <Card className="border-2">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Appointment Types</CardTitle>
            <CardDescription>Configure different types of appointments</CardDescription>
          </div>
          <div className="flex items-center space-x-2">
            {appointmentTypes.length === 0 && (
              <Button 
                size="sm" 
                variant="outline"
                onClick={() => seedMutation.mutate()}
                disabled={seedMutation.isPending}
              >
                {seedMutation.isPending ? "Loading..." : "Load Defaults"}
              </Button>
            )}
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="bg-indigo-500 hover:bg-indigo-600">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Type
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Appointment Type</DialogTitle>
                  <DialogDescription>Add a new type of appointment</DialogDescription>
                </DialogHeader>
                <AppointmentTypeForm onClose={() => setIsCreateOpen(false)} />
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {typesLoading ? (
          <div className="text-center py-8">
            <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
          </div>
        ) : appointmentTypes.length === 0 ? (
          <div className="text-center py-8 text-slate-500">
            <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="mb-2">No appointment types configured</p>
            <p className="text-sm">Click "Load Defaults" to add standard orthopedic appointment types</p>
          </div>
        ) : (
          <div className="space-y-3">
            {appointmentTypes.map((type) => (
              <div 
                key={type.id}
                className="p-3 border-2 border-slate-200 rounded-lg flex items-center justify-between"
                data-testid={`appointment-type-${type.id}`}
              >
                <div className="flex items-center space-x-3">
                  <div 
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: type.color }}
                  />
                  <div>
                    <p className="font-semibold text-black">{type.displayName}</p>
                    <p className="text-sm text-slate-600">{type.duration} minutes</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  {type.allowAIScheduling && (
                    <Badge variant="outline" className="bg-violet-50 text-violet-700 border-violet-300">
                      AI Enabled
                    </Badge>
                  )}
                  {type.requiresReview && (
                    <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                      Review Required
                    </Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteMutation.mutate(type.id)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-red-500" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Appointment Type Form
function AppointmentTypeForm({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    name: '',
    displayName: '',
    description: '',
    duration: '30',
    color: '#4F46E5',
    requiresReview: false,
    allowAIScheduling: true,
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('POST', '/api/appointment-types', {
        ...formData,
        duration: parseInt(formData.duration),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointment-types"] });
      toast({ title: "Appointment type created successfully" });
      onClose();
    },
    onError: (error: any) => {
      toast({ title: "Failed to create appointment type", variant: "destructive" });
    },
  });

  return (
    <form 
      onSubmit={(e) => {
        e.preventDefault();
        createMutation.mutate();
      }}
      className="space-y-4"
    >
      <div>
        <Label>Name (internal ID)</Label>
        <Input
          required
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
          placeholder="e.g., follow_up"
        />
      </div>
      <div>
        <Label>Display Name *</Label>
        <Input
          required
          value={formData.displayName}
          onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
          placeholder="e.g., Follow-Up Visit"
        />
      </div>
      <div>
        <Label>Description</Label>
        <Textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Brief description of appointment type"
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Duration (minutes)</Label>
          <Input
            required
            type="number"
            min="5"
            step="5"
            value={formData.duration}
            onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
          />
        </div>
        <div>
          <Label>Color</Label>
          <Input
            type="color"
            value={formData.color}
            onChange={(e) => setFormData({ ...formData, color: e.target.value })}
            className="h-10"
          />
        </div>
      </div>
      <div className="flex items-center space-x-4">
        <label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={formData.allowAIScheduling}
            onChange={(e) => setFormData({ ...formData, allowAIScheduling: e.target.checked })}
            className="rounded border-slate-300"
          />
          <span className="text-sm">Allow AI Scheduling</span>
        </label>
        <label className="flex items-center space-x-2">
          <input
            type="checkbox"
            checked={formData.requiresReview}
            onChange={(e) => setFormData({ ...formData, requiresReview: e.target.checked })}
            className="rounded border-slate-300"
          />
          <span className="text-sm">Requires Staff Review</span>
        </label>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={createMutation.isPending} className="bg-indigo-500 hover:bg-indigo-600">
          {createMutation.isPending ? "Creating..." : "Create Type"}
        </Button>
      </DialogFooter>
    </form>
  );
}
