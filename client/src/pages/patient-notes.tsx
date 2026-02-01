import { useState, Fragment } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { usePatient } from "@/contexts/PatientContext";
import { Calendar, Clock, Phone, User, CheckCircle2, XCircle, AlertCircle, ChevronLeft, ChevronRight, Plus, PhoneCall, ArrowLeft } from "lucide-react";
import { format, startOfWeek, addDays, isSameDay, parseISO, addWeeks, subWeeks } from "date-fns";
import Sidebar from "@/components/sidebar";

interface Appointment {
  id: string;
  patientId?: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string;
  appointmentType: string;
  appointmentDate: Date;
  chiefComplaint?: string;
  status: string;
  scheduledByAI: boolean;
  aiConfidenceScore?: number;
  notes?: string;
}

interface VoiceCallLog {
  id: string;
  callSid: string;
  fromNumber: string;
  appointmentId?: string;
  callStatus: string;
  conversationTranscript?: string;
  aiConfidenceScore?: number;
  schedulingOutcome: string;
  createdAt: Date;
}

const APPOINTMENT_TYPES = [
  { value: "Initial Consultation", label: "Initial Consultation", duration: 45 },
  { value: "Follow-Up", label: "Follow-Up", duration: 30 },
  { value: "Post-Op Check", label: "Post-Op Check", duration: 20 },
  { value: "Injection", label: "Injection", duration: 15 },
  { value: "X-Ray Review", label: "X-Ray Review", duration: 15 },
  { value: "Workers Comp", label: "Workers Comp", duration: 60 }
];

const APPOINTMENT_STATUS_COLORS = {
  scheduled: "bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30",
  confirmed: "bg-green-500/20 text-green-700 dark:text-green-300 border-green-500/30",
  completed: "bg-slate-500/20 text-slate-700 dark:text-slate-300 border-slate-500/30",
  cancelled: "bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/30",
  "no-show": "bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/30"
};

export default function PatientNotes() {
  const { selectedPatient, setSelectedPatient } = usePatient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isNewAppointmentOpen, setIsNewAppointmentOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);

  // Form state for new appointment
  const [newAppointment, setNewAppointment] = useState({
    patientName: "",
    patientPhone: "",
    patientEmail: "",
    appointmentType: "",
    appointmentDate: new Date(),
    appointmentTime: "09:00",
    chiefComplaint: "",
    notes: ""
  });

  // Fetch all patients so we can navigate to them
  const { data: allPatients = [] } = useQuery<any[]>({
    queryKey: ["/api/patients"]
  });

  // Fetch appointments
  const { data: appointments = [], isLoading: appointmentsLoading } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments"],
    select: (data: any[]) => data.map(apt => ({
      ...apt,
      appointmentDate: parseISO(apt.appointmentDate)
    }))
  });

  // Fetch voice call logs
  const { data: voiceCallLogs = [] } = useQuery<VoiceCallLog[]>({
    queryKey: ["/api/voice-calls"],
    select: (data: any[]) => data.map(call => ({
      ...call,
      createdAt: parseISO(call.createdAt)
    }))
  });

  // Create appointment mutation
  const createAppointmentMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/appointments", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({
        title: "Appointment Created",
        description: "The appointment has been scheduled successfully.",
      });
      setIsNewAppointmentOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create appointment. Please try again.",
        variant: "destructive",
      });
    }
  });

  // Update appointment status mutation
  const updateAppointmentMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await apiRequest("PATCH", `/api/appointments/${id}`, { status });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({
        title: "Appointment Updated",
        description: "The appointment status has been updated.",
      });
    }
  });

  const resetForm = () => {
    setNewAppointment({
      patientName: selectedPatient?.name || "",
      patientPhone: "",
      patientEmail: "",
      appointmentType: "",
      appointmentDate: selectedDate,
      appointmentTime: "09:00",
      chiefComplaint: "",
      notes: ""
    });
  };

  const handleCreateAppointment = () => {
    const [hours, minutes] = newAppointment.appointmentTime.split(':');
    const appointmentDateTime = new Date(newAppointment.appointmentDate);
    appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

    createAppointmentMutation.mutate({
      patientId: selectedPatient?.id,
      patientName: newAppointment.patientName,
      patientPhone: newAppointment.patientPhone,
      patientEmail: newAppointment.patientEmail || undefined,
      appointmentType: newAppointment.appointmentType,
      appointmentDate: appointmentDateTime.toISOString(),
      chiefComplaint: newAppointment.chiefComplaint || undefined,
      notes: newAppointment.notes || undefined,
      status: "scheduled",
      scheduledByAI: false
    });
  };

  // Navigate to patient chart when appointment is clicked
  const handleAppointmentClick = (appointment: Appointment) => {
    // Find the patient by patientId
    const patient = allPatients.find(p => p.id === appointment.patientId);
    
    if (patient) {
      // Select the patient
      setSelectedPatient(patient);
      // Navigate to dashboard
      setLocation('/dashboard');
    } else {
      // If no patientId, just show appointment details
      setSelectedAppointment(appointment);
    }
  };

  // Calendar helper functions
  const weekStart = startOfWeek(currentWeek, { weekStartsOn: 0 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const getAppointmentsForDate = (date: Date) => {
    return appointments.filter(apt => 
      isSameDay(apt.appointmentDate, date)
    ).sort((a, b) => a.appointmentDate.getTime() - b.appointmentDate.getTime());
  };

  const getAppointmentsForTime = (date: Date, hour: number) => {
    return appointments.filter(apt => 
      isSameDay(apt.appointmentDate, date) && 
      apt.appointmentDate.getHours() === hour
    );
  };

  const timeSlots = Array.from({ length: 12 }, (_, i) => i + 8); // 8 AM to 7 PM

  const upcomingAppointments = appointments
    .filter(apt => apt.appointmentDate >= new Date() && apt.status !== "cancelled" && apt.status !== "completed")
    .sort((a, b) => a.appointmentDate.getTime() - b.appointmentDate.getTime())
    .slice(0, 10);

  const aiScheduledAppointments = appointments.filter(apt => apt.scheduledByAI);

  return (
    <div className="flex h-screen bg-gradient-to-br from-slate-50 to-indigo-50 dark:from-slate-950 dark:to-indigo-950">
      <Sidebar />
      
      <div className="flex-1 overflow-auto">
        <div className="max-w-[1800px] mx-auto p-6 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLocation("/dashboard")}
                className="hover:bg-indigo-100 dark:hover:bg-slate-800"
                data-testid="button-back"
              >
                <ArrowLeft className="h-5 w-5 text-indigo-600" />
              </Button>
              <div>
                <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-3">
                  <Calendar className="h-8 w-8 text-indigo-600" />
                  Scheduling
                </h1>
                <p className="text-slate-600 dark:text-slate-400 mt-1">
                  Manage appointments and view Sofia AI scheduling activity
                </p>
              </div>
            </div>
            
            <Dialog open={isNewAppointmentOpen} onOpenChange={setIsNewAppointmentOpen}>
              <DialogTrigger asChild>
                <Button 
                  className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white"
                  onClick={() => {
                    resetForm();
                    setIsNewAppointmentOpen(true);
                  }}
                  data-testid="button-new-appointment"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  New Appointment
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Schedule New Appointment</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                        Patient Name
                      </label>
                      <Input
                        value={newAppointment.patientName}
                        onChange={(e) => setNewAppointment({ ...newAppointment, patientName: e.target.value })}
                        placeholder="John Doe"
                        data-testid="input-patient-name"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                        Phone Number
                      </label>
                      <Input
                        value={newAppointment.patientPhone}
                        onChange={(e) => setNewAppointment({ ...newAppointment, patientPhone: e.target.value })}
                        placeholder="(555) 123-4567"
                        data-testid="input-patient-phone"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Email (Optional)
                    </label>
                    <Input
                      type="email"
                      value={newAppointment.patientEmail}
                      onChange={(e) => setNewAppointment({ ...newAppointment, patientEmail: e.target.value })}
                      placeholder="john@example.com"
                      data-testid="input-patient-email"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Appointment Type
                    </label>
                    <Select 
                      value={newAppointment.appointmentType}
                      onValueChange={(value) => setNewAppointment({ ...newAppointment, appointmentType: value })}
                    >
                      <SelectTrigger data-testid="select-appointment-type">
                        <SelectValue placeholder="Select type..." />
                      </SelectTrigger>
                      <SelectContent>
                        {APPOINTMENT_TYPES.map(type => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label} ({type.duration} min)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                        Date
                      </label>
                      <Input
                        type="date"
                        value={format(newAppointment.appointmentDate, 'yyyy-MM-dd')}
                        onChange={(e) => setNewAppointment({ ...newAppointment, appointmentDate: new Date(e.target.value) })}
                        data-testid="input-appointment-date"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                        Time
                      </label>
                      <Input
                        type="time"
                        value={newAppointment.appointmentTime}
                        onChange={(e) => setNewAppointment({ ...newAppointment, appointmentTime: e.target.value })}
                        data-testid="input-appointment-time"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Chief Complaint
                    </label>
                    <Input
                      value={newAppointment.chiefComplaint}
                      onChange={(e) => setNewAppointment({ ...newAppointment, chiefComplaint: e.target.value })}
                      placeholder="e.g., Knee pain"
                      data-testid="input-chief-complaint"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
                      Notes (Optional)
                    </label>
                    <Textarea
                      value={newAppointment.notes}
                      onChange={(e) => setNewAppointment({ ...newAppointment, notes: e.target.value })}
                      placeholder="Additional notes..."
                      rows={3}
                      data-testid="input-notes"
                    />
                  </div>

                  <div className="flex gap-2 justify-end pt-4 border-t">
                    <Button 
                      variant="outline" 
                      onClick={() => setIsNewAppointmentOpen(false)}
                      data-testid="button-cancel"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleCreateAppointment}
                      disabled={!newAppointment.patientName || !newAppointment.patientPhone || !newAppointment.appointmentType || createAppointmentMutation.isPending}
                      className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700"
                      data-testid="button-create-appointment"
                    >
                      {createAppointmentMutation.isPending ? "Creating..." : "Create Appointment"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          <Tabs defaultValue="calendar" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3 max-w-md">
              <TabsTrigger value="calendar" data-testid="tab-calendar">
                <Calendar className="h-4 w-4 mr-2" />
                Calendar
              </TabsTrigger>
              <TabsTrigger value="upcoming" data-testid="tab-upcoming">
                <Clock className="h-4 w-4 mr-2" />
                Upcoming
              </TabsTrigger>
              <TabsTrigger value="ai-activity" data-testid="tab-ai-activity">
                <PhoneCall className="h-4 w-4 mr-2" />
                Sofia AI
              </TabsTrigger>
            </TabsList>

            {/* Calendar View */}
            <TabsContent value="calendar" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      Week of {format(weekStart, 'MMM d, yyyy')}
                    </CardTitle>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentWeek(subWeeks(currentWeek, 1))}
                        data-testid="button-previous-week"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentWeek(new Date())}
                        data-testid="button-today"
                      >
                        Today
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))}
                        data-testid="button-next-week"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-8 gap-2">
                    {/* Time column header */}
                    <div className="font-medium text-sm text-slate-600 dark:text-slate-400">
                      Time
                    </div>
                    
                    {/* Day headers */}
                    {weekDays.map((day) => (
                      <div
                        key={day.toISOString()}
                        className={`text-center p-3 rounded-lg ${
                          isSameDay(day, new Date())
                            ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-bold'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="text-xs font-medium">{format(day, 'EEE')}</div>
                        <div className="text-lg">{format(day, 'd')}</div>
                      </div>
                    ))}

                    {/* Time slots */}
                    {timeSlots.map((hour) => (
                      <Fragment key={`hour-${hour}`}>
                        <div 
                          className="text-xs text-slate-500 dark:text-slate-400 py-2"
                        >
                          {format(new Date().setHours(hour, 0, 0, 0), 'h:00 a')}
                        </div>
                        
                        {weekDays.map((day) => {
                          const dayAppointments = getAppointmentsForTime(day, hour);
                          return (
                            <div
                              key={`${day.toISOString()}-${hour}`}
                              className="min-h-[60px] border border-slate-200 dark:border-slate-700 rounded-lg p-1 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                            >
                              {dayAppointments.map((apt) => (
                                <button
                                  key={apt.id}
                                  onClick={() => handleAppointmentClick(apt)}
                                  className={`w-full text-left p-2 rounded text-xs ${APPOINTMENT_STATUS_COLORS[apt.status as keyof typeof APPOINTMENT_STATUS_COLORS]} border mb-1 hover:opacity-80 transition-opacity cursor-pointer`}
                                  data-testid={`appointment-${apt.id}`}
                                >
                                  <div className="font-semibold truncate">{apt.patientName}</div>
                                  <div className="text-xs opacity-80">{apt.appointmentType}</div>
                                  {apt.scheduledByAI && (
                                    <Badge className="text-[10px] px-1 py-0 mt-1 bg-violet-500/20 text-violet-700 dark:text-violet-300">
                                      AI
                                    </Badge>
                                  )}
                                </button>
                              ))}
                            </div>
                          );
                        })}
                      </Fragment>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Upcoming Appointments */}
            <TabsContent value="upcoming" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Upcoming Appointments</CardTitle>
                </CardHeader>
                <CardContent>
                  {upcomingAppointments.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                      <Calendar className="h-12 w-12 mx-auto mb-3 opacity-30" />
                      <p>No upcoming appointments</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {upcomingAppointments.map((apt) => (
                        <div
                          key={apt.id}
                          onClick={() => handleAppointmentClick(apt)}
                          className="flex items-center justify-between p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:shadow-md transition-shadow cursor-pointer"
                          data-testid={`upcoming-appointment-${apt.id}`}
                        >
                          <div className="flex items-start gap-4 flex-1">
                            <div className="p-3 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
                              <User className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                                  {apt.patientName}
                                </h3>
                                {apt.scheduledByAI && (
                                  <Badge className="bg-violet-500/20 text-violet-700 dark:text-violet-300 border-violet-500/30">
                                    Scheduled by Sofia AI
                                  </Badge>
                                )}
                              </div>
                              <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                                <div className="flex items-center gap-2">
                                  <Calendar className="h-3 w-3" />
                                  {format(apt.appointmentDate, 'EEEE, MMMM d, yyyy')}
                                </div>
                                <div className="flex items-center gap-2">
                                  <Clock className="h-3 w-3" />
                                  {format(apt.appointmentDate, 'h:mm a')} - {apt.appointmentType}
                                </div>
                                {apt.chiefComplaint && (
                                  <div className="text-xs mt-1 text-slate-500 dark:text-slate-400">
                                    Chief Complaint: {apt.chiefComplaint}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge className={APPOINTMENT_STATUS_COLORS[apt.status as keyof typeof APPOINTMENT_STATUS_COLORS]}>
                              {apt.status}
                            </Badge>
                            {apt.status === "scheduled" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateAppointmentMutation.mutate({ id: apt.id, status: "confirmed" });
                                }}
                                className="text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/20"
                                data-testid={`button-confirm-${apt.id}`}
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Sofia AI Activity */}
            <TabsContent value="ai-activity" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <div className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                        {aiScheduledAppointments.length}
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                        AI Scheduled
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <div className="text-3xl font-bold text-violet-600 dark:text-violet-400">
                        {voiceCallLogs.length}
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                        Total Calls
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <div className="text-3xl font-bold text-lime-600 dark:text-lime-400">
                        {voiceCallLogs.filter(c => c.schedulingOutcome === "scheduled").length}
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                        Successful
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <PhoneCall className="h-5 w-5 text-violet-600" />
                    Recent Voice Calls
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {voiceCallLogs.length === 0 ? (
                    <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                      <Phone className="h-12 w-12 mx-auto mb-3 opacity-30" />
                      <p>No voice call activity yet</p>
                      <p className="text-sm mt-2">Sofia will appear here when patients call</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {voiceCallLogs.slice(0, 20).map((call) => (
                        <div
                          key={call.id}
                          className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                          data-testid={`voice-call-${call.id}`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4 text-violet-600" />
                              <span className="font-medium text-slate-900 dark:text-slate-100">
                                {call.fromNumber}
                              </span>
                              <Badge
                                className={
                                  call.schedulingOutcome === "scheduled"
                                    ? "bg-green-500/20 text-green-700 dark:text-green-300"
                                    : call.schedulingOutcome === "escalated"
                                    ? "bg-orange-500/20 text-orange-700 dark:text-orange-300"
                                    : "bg-slate-500/20 text-slate-700 dark:text-slate-300"
                                }
                              >
                                {call.schedulingOutcome}
                              </Badge>
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {format(call.createdAt, 'MMM d, h:mm a')}
                            </div>
                          </div>
                          {call.aiConfidenceScore !== undefined && (
                            <div className="mb-2">
                              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                                <span>AI Confidence:</span>
                                <div className="flex-1 max-w-[200px] bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
                                  <div
                                    className="bg-violet-600 h-1.5 rounded-full"
                                    style={{ width: `${call.aiConfidenceScore}%` }}
                                  />
                                </div>
                                <span className="font-medium">{call.aiConfidenceScore}%</span>
                              </div>
                            </div>
                          )}
                          {call.conversationTranscript && (
                            <div className="text-sm text-slate-600 dark:text-slate-400 mt-2 p-3 bg-slate-50 dark:bg-slate-900/50 rounded">
                              <div className="font-medium mb-1">Conversation:</div>
                              <div className="text-xs whitespace-pre-wrap max-h-32 overflow-y-auto">
                                {call.conversationTranscript}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Appointment Details Dialog */}
      {selectedAppointment && (
        <Dialog open={!!selectedAppointment} onOpenChange={() => setSelectedAppointment(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Appointment Details</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-slate-400">Patient</label>
                <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {selectedAppointment.patientName}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-400">Date</label>
                  <p className="text-slate-900 dark:text-slate-100">
                    {format(selectedAppointment.appointmentDate, 'MMM d, yyyy')}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-400">Time</label>
                  <p className="text-slate-900 dark:text-slate-100">
                    {format(selectedAppointment.appointmentDate, 'h:mm a')}
                  </p>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-slate-400">Type</label>
                <p className="text-slate-900 dark:text-slate-100">{selectedAppointment.appointmentType}</p>
              </div>
              {selectedAppointment.chiefComplaint && (
                <div>
                  <label className="text-sm font-medium text-slate-600 dark:text-slate-400">Chief Complaint</label>
                  <p className="text-slate-900 dark:text-slate-100">{selectedAppointment.chiefComplaint}</p>
                </div>
              )}
              <div>
                <label className="text-sm font-medium text-slate-600 dark:text-slate-400">Status</label>
                <div className="mt-1">
                  <Badge className={APPOINTMENT_STATUS_COLORS[selectedAppointment.status as keyof typeof APPOINTMENT_STATUS_COLORS]}>
                    {selectedAppointment.status}
                  </Badge>
                </div>
              </div>
              
              <div className="flex gap-2 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => updateAppointmentMutation.mutate({ id: selectedAppointment.id, status: "confirmed" })}
                  disabled={selectedAppointment.status === "confirmed"}
                  className="flex-1"
                  data-testid="button-confirm-appointment"
                >
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Confirm
                </Button>
                <Button
                  variant="outline"
                  onClick={() => updateAppointmentMutation.mutate({ id: selectedAppointment.id, status: "cancelled" })}
                  disabled={selectedAppointment.status === "cancelled"}
                  className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                  data-testid="button-cancel-appointment"
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
