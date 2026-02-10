import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, Clock, Phone, Settings, Plus, Edit, Trash2, CheckCircle, X, ArrowLeft } from "lucide-react";
import { format, addDays, startOfWeek, endOfWeek, isSameDay, parseISO } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Appointment, ScheduleAvailability, ScheduleBlockout, AppointmentType, VoiceCallLog } from "@shared/schema";

const DAYS_OF_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function SchedulingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isNewAppointmentOpen, setIsNewAppointmentOpen] = useState(false);
  const [isAvailabilityOpen, setIsAvailabilityOpen] = useState(false);
  const [isBlockoutOpen, setIsBlockoutOpen] = useState(false);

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

  const appointmentsThisWeek = appointments.filter(apt => {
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
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-violet-50">
      <div className="container mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation("/dashboard")}
              className="hover:bg-indigo-100"
              data-testid="button-back"
            >
              <ArrowLeft className="h-5 w-5 text-indigo-600" />
            </Button>
            <div>
              <h1 className="text-4xl font-bold text-black bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                AI Scheduling System
              </h1>
              <p className="text-slate-600 mt-2">Manage appointments with Sofia, your AI scheduling assistant</p>
            </div>
          </div>
          <Dialog open={isNewAppointmentOpen} onOpenChange={setIsNewAppointmentOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-500 hover:bg-indigo-600" data-testid="button-new-appointment">
                <Plus className="h-4 w-4 mr-2" />
                New Appointment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create New Appointment</DialogTitle>
                <DialogDescription>Schedule a new patient appointment manually</DialogDescription>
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
          <TabsList className="bg-white border-2 border-slate-200">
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
            <Card className="border-2">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Weekly Calendar</CardTitle>
                    <CardDescription>
                      {format(weekStart, 'MMM d')} - {format(weekEnd, 'MMM d, yyyy')}
                    </CardDescription>
                  </div>
                  <div className="flex space-x-2">
                    <Button 
                      variant="outline" 
                      onClick={() => setSelectedDate(addDays(selectedDate, -7))}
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
                      onClick={() => setSelectedDate(addDays(selectedDate, 7))}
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
                ) : (
                  <div className="grid grid-cols-7 gap-2">
                    {weekDays.map((day, idx) => {
                      const dayAppointments = appointmentsThisWeek.filter(apt =>
                        isSameDay(new Date(apt.appointmentDate), day)
                      );
                      const isToday = isSameDay(day, new Date());

                      return (
                        <div 
                          key={idx} 
                          className={`border-2 rounded-lg p-3 min-h-[200px] ${
                            isToday ? 'border-indigo-400 bg-indigo-50' : 'border-slate-200'
                          }`}
                          data-testid={`calendar-day-${idx}`}
                        >
                          <div className="font-semibold text-sm text-center mb-2">
                            <div className="text-black">{DAYS_OF_WEEK[day.getDay()]}</div>
                            <div className={`text-xl ${isToday ? 'text-indigo-600' : 'text-slate-600'}`}>
                              {format(day, 'd')}
                            </div>
                          </div>
                          <div className="space-y-1">
                            {dayAppointments.map((apt) => (
                              <AppointmentCard key={apt.id} appointment={apt} />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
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
                      {availability.map((slot) => (
                        <AvailabilityCard key={slot.id} slot={slot} />
                      ))}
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
      </div>
    </div>
  );
}

// Appointment Card Component
function AppointmentCard({ appointment }: { appointment: Appointment }) {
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
      className={`p-2 rounded border text-xs ${statusColors[appointment.status as keyof typeof statusColors]}`}
      data-testid={`appointment-card-${appointment.id}`}
    >
      <p className="font-semibold">{appointmentTime}</p>
      <p className="truncate">{appointment.patientName}</p>
      {(appointment.scheduledBy === 'ai_agent' || appointment.scheduledBy === 'elevenlabs_agent') && !appointment.staffReviewed && (
        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300 text-xs mt-1">
          Needs Review
        </Badge>
      )}
    </div>
  );
}

// Staff Review Card Component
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

  return (
    <div className="p-3 border-2 border-slate-200 rounded-lg flex items-center justify-between">
      <div>
        <p className="font-semibold text-black">{DAYS_OF_WEEK[slot.dayOfWeek]}</p>
        <p className="text-sm text-slate-600">{slot.startTime} - {slot.endTime}</p>
        <p className="text-xs text-slate-500">{slot.slotDuration} min slots</p>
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
  const [formData, setFormData] = useState({
    patientName: '',
    patientPhone: '',
    patientEmail: '',
    appointmentType: '',
    appointmentDate: '',
    appointmentTime: '',
    chiefComplaint: '',
    notes: '',
  });

  const displayTypes = appointmentTypes.length > 0 ? appointmentTypes : DEFAULT_APPOINTMENT_TYPES;

  const createMutation = useMutation({
    mutationFn: async () => {
      const dateTime = new Date(`${formData.appointmentDate}T${formData.appointmentTime}`);
      const response = await apiRequest('POST', '/api/appointments', {
        ...formData,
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
      <div>
        <Label>Patient Name *</Label>
        <Input
          required
          value={formData.patientName}
          onChange={(e) => setFormData({ ...formData, patientName: e.target.value })}
          data-testid="input-patient-name"
        />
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
      <div>
        <Label>Email</Label>
        <Input
          type="email"
          value={formData.patientEmail}
          onChange={(e) => setFormData({ ...formData, patientEmail: e.target.value })}
          data-testid="input-patient-email"
        />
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
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Date *</Label>
          <Input
            required
            type="date"
            value={formData.appointmentDate}
            onChange={(e) => setFormData({ ...formData, appointmentDate: e.target.value })}
            data-testid="input-appointment-date"
          />
        </div>
        <div>
          <Label>Time *</Label>
          <Input
            required
            type="time"
            value={formData.appointmentTime}
            onChange={(e) => setFormData({ ...formData, appointmentTime: e.target.value })}
            data-testid="input-appointment-time"
          />
        </div>
      </div>
      <div>
        <Label>Chief Complaint</Label>
        <Textarea
          value={formData.chiefComplaint}
          onChange={(e) => setFormData({ ...formData, chiefComplaint: e.target.value })}
          placeholder="Knee pain, shoulder injury, etc."
          data-testid="textarea-chief-complaint"
        />
      </div>
      <div>
        <Label>Notes</Label>
        <Textarea
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          placeholder="Any additional notes"
          data-testid="textarea-notes"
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
  const [formData, setFormData] = useState({
    dayOfWeek: '1',
    startTime: '09:00',
    endTime: '17:00',
    slotDuration: '30',
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('POST', '/api/schedule/availability', {
        ...formData,
        dayOfWeek: parseInt(formData.dayOfWeek),
        slotDuration: parseInt(formData.slotDuration),
      });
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
        createMutation.mutate();
      }}
      className="space-y-4"
    >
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
function ElevenLabsAgentCard({ aiCallStats }: { aiCallStats: { totalCalls: number; successfulSchedules: number; escalated: number; avgConfidence: string | number } }) {
  const { data: agentHealth, isLoading: healthLoading } = useQuery<any>({
    queryKey: ["/api/elevenlabs-agent/health"],
  });

  const [copied, setCopied] = useState('');
  const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const copyEndpoint = (path: string, label: string) => {
    navigator.clipboard.writeText(`${baseUrl}${path}`);
    setCopied(label);
    setTimeout(() => setCopied(''), 2000);
  };

  const endpoints = [
    { label: 'Patient Lookup', path: '/api/elevenlabs-agent/tools/patient-lookup' },
    { label: 'Check Availability', path: '/api/elevenlabs-agent/tools/check-availability' },
    { label: 'Schedule Appointment', path: '/api/elevenlabs-agent/tools/schedule-appointment' },
    { label: 'Reschedule', path: '/api/elevenlabs-agent/tools/reschedule-appointment' },
    { label: 'Cancel Appointment', path: '/api/elevenlabs-agent/tools/cancel-appointment' },
    { label: 'Office Info', path: '/api/elevenlabs-agent/tools/office-info' },
    { label: 'Transfer to Human', path: '/api/elevenlabs-agent/tools/transfer-to-human' },
    { label: 'Call End Webhook', path: '/api/elevenlabs-agent/webhooks/call-end' },
  ];

  return (
    <Card className="border-2 lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Phone className="h-5 w-5 text-violet-600" />
          ElevenLabs Scheduling Agent (Sofia)
        </CardTitle>
        <CardDescription>Configure and monitor your AI phone scheduling agent</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="p-4 bg-indigo-50 border-2 border-indigo-200 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-3">
                  <Phone className="h-5 w-5 text-indigo-600" />
                  <p className="font-semibold text-black">Agent Status</p>
                </div>
                {healthLoading ? (
                  <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                ) : agentHealth?.status === 'active' ? (
                  <Badge className="bg-green-500">Active</Badge>
                ) : (
                  <Badge variant="destructive">Offline</Badge>
                )}
              </div>
              <p className="text-sm text-slate-600 mb-3">
                Sofia handles incoming scheduling calls 24/7 via ElevenLabs
              </p>
              {agentHealth?.configured && (
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    {agentHealth.configured.webhookAuth ? (
                      <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-amber-500" />
                    )}
                    <span>Webhook Authentication {agentHealth.configured.webhookAuth ? 'Configured' : 'Not Set'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {agentHealth.configured.twilioSms ? (
                      <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-amber-500" />
                    )}
                    <span>SMS Confirmations {agentHealth.configured.twilioSms ? 'Active' : 'Not Configured'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {agentHealth.configured.scheduleAvailability ? (
                      <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 text-amber-500" />
                    )}
                    <span>Schedule Availability {agentHealth.configured.scheduleAvailability ? `(${agentHealth.configured.availabilitySlots} slots)` : 'Not Set - Add in Availability tab'}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-black">Performance Metrics</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-xs text-slate-600">Success Rate</p>
                  <p className="text-lg font-bold text-green-600">
                    {aiCallStats.totalCalls > 0
                      ? Math.round((aiCallStats.successfulSchedules / aiCallStats.totalCalls) * 100)
                      : 0}%
                  </p>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <p className="text-xs text-slate-600">Escalation Rate</p>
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
            <div>
              <p className="text-sm font-semibold text-black mb-2">Webhook URLs for ElevenLabs</p>
              <p className="text-xs text-slate-500 mb-3">
                Copy these URLs into your ElevenLabs agent's tool configuration
              </p>
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                {endpoints.map((ep) => (
                  <div
                    key={ep.label}
                    className="flex items-center justify-between p-2 bg-slate-50 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer group"
                    onClick={() => copyEndpoint(ep.path, ep.label)}
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-black">{ep.label}</p>
                      <p className="text-xs text-slate-500 truncate font-mono">{ep.path}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      {copied === ep.label ? (
                        <CheckCircle className="h-3.5 w-3.5 text-green-600" />
                      ) : (
                        <Edit className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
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
