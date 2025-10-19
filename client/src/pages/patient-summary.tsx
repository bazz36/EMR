import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePatient } from "@/contexts/PatientContext";
import { Calendar, FileText, Activity, Image, TestTube, Upload, ArrowRight, ClipboardList, User, Shield, Briefcase, AlertTriangle, CalendarCheck, Stethoscope, Mail, Pill } from "lucide-react";
import Sidebar from "@/components/sidebar";
import { format } from "date-fns";
import LabResultsDisplay from "@/components/lab-results-display";

interface VisitSummary {
  id: string;
  visitDate: string;
  visitType: string;
  visitCategory: string;
  chiefComplaint: string;
  procedure: string;
  status: string;
}

interface DiagnosisInfo {
  id: string;
  date: string;
  primaryDiagnosis: string;
  secondaryDiagnoses: string[];
  cptCodes: string[];
}

interface ImagingInfo {
  id: string;
  date: string;
  findings: string;
  sessionId: string;
}

export default function PatientSummary() {
  const [, setLocation] = useLocation();
  const { selectedPatient } = usePatient();
  const [activeTab, setActiveTab] = useState("general");

  useEffect(() => {
    if (!selectedPatient) {
      setLocation("/");
    }
  }, [selectedPatient, setLocation]);

  // Fetch patient's visit history
  const { data: sessions = [], isLoading: sessionsLoading } = useQuery<VisitSummary[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "sessions"],
    enabled: !!selectedPatient,
  });

  // Fetch patient's SOAP notes for diagnoses and imaging
  const { data: soapNotes = [], isLoading: soapLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "soap-notes"],
    enabled: !!selectedPatient,
  });

  if (!selectedPatient) {
    return null;
  }

  // Extract diagnoses from SOAP notes
  const diagnoses: DiagnosisInfo[] = soapNotes
    .filter(note => note.primaryDiagnosis)
    .map(note => ({
      id: note.id,
      date: note.createdAt,
      primaryDiagnosis: note.primaryDiagnosis || "Not documented",
      secondaryDiagnoses: note.secondaryDiagnoses || [],
      cptCodes: note.cptCodes || [],
    }));

  // Extract imaging from SOAP notes
  const imaging: ImagingInfo[] = soapNotes
    .filter(note => note.imaging)
    .map(note => ({
      id: note.id,
      date: note.createdAt,
      findings: note.imaging,
      sessionId: note.sessionId,
    }));

  const quickActions = [
    { label: "New Clinic Note", path: "/dashboard", icon: Activity, color: "from-teal-500 to-teal-600" },
    { label: "Patient Notes", path: "/patients", icon: FileText, color: "from-blue-500 to-blue-600" },
    { label: "Billing Dashboard", path: "/billing", icon: ClipboardList, color: "from-purple-500 to-purple-600" },
    { label: "Export", path: "/export", icon: Upload, color: "from-green-500 to-green-600" },
  ];

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden md:ml-0">
        {/* Header */}
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-lg border-b border-slate-200/60 dark:border-slate-700/60 px-4 md:px-8 py-6 pt-20 md:pt-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-3xl md:text-4xl font-bold gradient-text">
                    {selectedPatient.name}
                  </h1>
                  <div className="flex items-center space-x-4 mt-2 text-sm text-slate-600 dark:text-slate-400">
                    <span><strong>MRN:</strong> {selectedPatient.mrn}</span>
                    {selectedPatient.dateOfBirth && (
                      <>
                        <span>•</span>
                        <span><strong>DOB:</strong> {selectedPatient.dateOfBirth}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 overflow-auto bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
            
            {/* Quick Actions */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {quickActions.map((action) => (
                <Button
                  key={action.path}
                  onClick={() => setLocation(action.path)}
                  className={`h-24 flex flex-col items-center justify-center space-y-2 bg-gradient-to-br ${action.color} hover:opacity-90 transition-all shadow-lg hover:shadow-xl`}
                  data-testid={`action-${action.label.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <action.icon className="h-6 w-6" />
                  <span className="text-sm font-medium">{action.label}</span>
                </Button>
              ))}
            </div>

            {/* Tabbed Navigation */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-5 lg:grid-cols-10 mb-6">
                <TabsTrigger value="general" className="text-xs md:text-sm">
                  <User className="h-4 w-4 mr-1" />
                  General
                </TabsTrigger>
                <TabsTrigger value="insurance" className="text-xs md:text-sm">
                  <Shield className="h-4 w-4 mr-1" />
                  Insurance
                </TabsTrigger>
                <TabsTrigger value="cases" className="text-xs md:text-sm">
                  <Briefcase className="h-4 w-4 mr-1" />
                  Cases
                </TabsTrigger>
                <TabsTrigger value="alerts" className="text-xs md:text-sm">
                  <AlertTriangle className="h-4 w-4 mr-1" />
                  Alerts
                </TabsTrigger>
                <TabsTrigger value="visits" className="text-xs md:text-sm">
                  <Calendar className="h-4 w-4 mr-1" />
                  Visits
                </TabsTrigger>
                <TabsTrigger value="appointments" className="text-xs md:text-sm">
                  <CalendarCheck className="h-4 w-4 mr-1" />
                  Appointments
                </TabsTrigger>
                <TabsTrigger value="diagnoses" className="text-xs md:text-sm">
                  <FileText className="h-4 w-4 mr-1" />
                  Diagnoses
                </TabsTrigger>
                <TabsTrigger value="vitals" className="text-xs md:text-sm">
                  <Stethoscope className="h-4 w-4 mr-1" />
                  Vitals
                </TabsTrigger>
                <TabsTrigger value="referrals" className="text-xs md:text-sm">
                  <Mail className="h-4 w-4 mr-1" />
                  Referrals
                </TabsTrigger>
                <TabsTrigger value="eprescribe" className="text-xs md:text-sm">
                  <Pill className="h-4 w-4 mr-1" />
                  E-Prescribe
                </TabsTrigger>
              </TabsList>

              {/* General Tab */}
              <TabsContent value="general">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card className="border-2">
                    <CardHeader>
                      <CardTitle>Patient Information</CardTitle>
                      <CardDescription>Demographics and contact details</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Full Name</p>
                          <p className="font-semibold">{selectedPatient.name}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">MRN</p>
                          <p className="font-semibold">{selectedPatient.mrn}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Date of Birth</p>
                          <p className="font-semibold">{selectedPatient.dateOfBirth || 'Not provided'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Gender</p>
                          <p className="font-semibold">{selectedPatient.gender || 'Not provided'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Phone</p>
                          <p className="font-semibold">{selectedPatient.phone || 'Not provided'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Email</p>
                          <p className="font-semibold text-xs">{selectedPatient.email || 'Not provided'}</p>
                        </div>
                      </div>
                      {selectedPatient.address && (
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Address</p>
                          <p className="font-semibold">{selectedPatient.address}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                  
                  <Card className="border-2 lg:col-span-2">
                    <CardContent className="pt-6">
                      <LabResultsDisplay patientId={selectedPatient.id} />
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Insurance Tab */}
              <TabsContent value="insurance">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle>Insurance Information</CardTitle>
                    <CardDescription>Coverage and policy details</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-slate-500">
                      <Shield className="h-16 w-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg mb-2">Insurance information coming soon</p>
                      <p className="text-sm text-slate-400">Primary, secondary, and tertiary coverage details</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Cases Tab */}
              <TabsContent value="cases">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle>Active Cases</CardTitle>
                    <CardDescription>Workers' comp and personal injury cases</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-slate-500">
                      <Briefcase className="h-16 w-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg mb-2">Case management coming soon</p>
                      <p className="text-sm text-slate-400">Track workers' compensation and PI cases</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Alerts Tab */}
              <TabsContent value="alerts">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle>Patient Alerts</CardTitle>
                    <CardDescription>Important clinical alerts and warnings</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-slate-500">
                      <AlertTriangle className="h-16 w-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg mb-2">No active alerts</p>
                      <p className="text-sm text-slate-400">Allergies, drug interactions, and clinical warnings</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Previous Visits Tab */}
              <TabsContent value="visits">
                <div className="grid grid-cols-1 gap-6">
              {/* Previous Office Visits */}
              <Card className="border-2">
                <CardHeader>
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-teal-500 to-teal-600 rounded-lg">
                      <Calendar className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle>Previous Office Visits</CardTitle>
                      <CardDescription>{sessions.length} visits on record</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {sessionsLoading ? (
                    <div className="text-center py-8">
                      <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    </div>
                  ) : sessions.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No previous visits</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {sessions.map((visit) => (
                        <div key={visit.id} className="p-4 border rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-1">
                                <Badge variant="outline" className="text-xs">
                                  {visit.visitType?.replace(/_/g, ' ') || 'Visit'}
                                </Badge>
                                <Badge variant="secondary" className="text-xs">
                                  {visit.visitCategory || 'General'}
                                </Badge>
                              </div>
                              <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {visit.procedure || 'General Consultation'}
                              </p>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {visit.visitDate ? format(new Date(visit.visitDate), 'MMM d, yyyy') : 'Recent'}
                            </p>
                          </div>
                          {visit.chiefComplaint && (
                            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                              <strong>Chief Complaint:</strong> {visit.chiefComplaint}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
                </div>
              </TabsContent>

              {/* Appointments Tab */}
              <TabsContent value="appointments">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle>Appointments</CardTitle>
                    <CardDescription>Scheduled and past appointments</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-slate-500">
                      <CalendarCheck className="h-16 w-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg mb-2">No upcoming appointments</p>
                      <p className="text-sm text-slate-400">Schedule and manage patient appointments</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Diagnoses Tab */}
              <TabsContent value="diagnoses">
                <div className="grid grid-cols-1 gap-6">
              <Card className="border-2">
                <CardHeader>
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
                      <FileText className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle>Diagnoses</CardTitle>
                      <CardDescription>{diagnoses.length} diagnoses documented</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {soapLoading ? (
                    <div className="text-center py-8">
                      <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    </div>
                  ) : diagnoses.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No diagnoses documented</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {diagnoses.map((dx) => (
                        <div key={dx.id} className="p-4 border rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="flex justify-between items-start mb-2">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {dx.primaryDiagnosis}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {dx.date ? format(new Date(dx.date), 'MMM d, yyyy') : 'Recent'}
                            </p>
                          </div>
                          {dx.secondaryDiagnoses.length > 0 && (
                            <div className="mt-2">
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Secondary:</p>
                              <div className="flex flex-wrap gap-1">
                                {dx.secondaryDiagnoses.map((sec, idx) => (
                                  <Badge key={idx} variant="secondary" className="text-xs">
                                    {sec}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                          {dx.cptCodes.length > 0 && (
                            <div className="mt-2">
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">CPT Codes:</p>
                              <div className="flex flex-wrap gap-1">
                                {dx.cptCodes.map((code, idx) => (
                                  <Badge key={idx} variant="outline" className="text-xs">
                                    {code}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

                </div>
              </TabsContent>

              {/* Vitals Tab */}
              <TabsContent value="vitals">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle>Vital Signs</CardTitle>
                    <CardDescription>Blood pressure, heart rate, temperature, and more</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-slate-500">
                      <Stethoscope className="h-16 w-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg mb-2">No vitals recorded</p>
                      <p className="text-sm text-slate-400">Track patient vital signs over time</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Referrals Tab */}
              <TabsContent value="referrals">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle>Referrals</CardTitle>
                    <CardDescription>Specialist referrals and consultations</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-slate-500">
                      <Mail className="h-16 w-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg mb-2">No active referrals</p>
                      <p className="text-sm text-slate-400">Manage referrals to specialists</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* E-Prescribe Tab */}
              <TabsContent value="eprescribe">
                <Card className="border-2">
                  <CardHeader>
                    <CardTitle>E-Prescribe</CardTitle>
                    <CardDescription>Electronic prescriptions and medication management</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-12 text-slate-500">
                      <Pill className="h-16 w-16 mx-auto mb-4 opacity-50" />
                      <p className="text-lg mb-2">No prescriptions</p>
                      <p className="text-sm text-slate-400">Electronic prescription management coming soon</p>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
