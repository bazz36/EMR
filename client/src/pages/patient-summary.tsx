import { useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { usePatient } from "@/contexts/PatientContext";
import { Calendar, FileText, Activity, Image, TestTube, Upload, ArrowRight, ClipboardList } from "lucide-react";
import Sidebar from "@/components/sidebar";
import { format } from "date-fns";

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
    { label: "Live Transcription", path: "/dashboard", icon: Activity, color: "from-teal-500 to-teal-600" },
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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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

              {/* Diagnoses */}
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

              {/* Imaging Studies */}
              <Card className="border-2">
                <CardHeader>
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg">
                      <Image className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle>Imaging Studies</CardTitle>
                      <CardDescription>{imaging.length} imaging reports</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {soapLoading ? (
                    <div className="text-center py-8">
                      <div className="w-8 h-8 border-2 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    </div>
                  ) : imaging.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <Image className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No imaging studies documented</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {imaging.map((img) => (
                        <div key={img.id} className="p-4 border rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="flex justify-between items-start mb-2">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              Imaging Report
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {img.date ? format(new Date(img.date), 'MMM d, yyyy') : 'Recent'}
                            </p>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-line line-clamp-4">
                            {img.findings}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Lab Results - Placeholder */}
              <Card className="border-2">
                <CardHeader>
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-green-500 to-green-600 rounded-lg">
                      <TestTube className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle>Lab Results</CardTitle>
                      <CardDescription>Pertinent laboratory findings</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-8 text-slate-500">
                    <TestTube className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p className="mb-2">Lab results feature coming soon</p>
                    <p className="text-xs text-slate-400">Will display lab values, trends, and abnormal results</p>
                  </div>
                </CardContent>
              </Card>

              {/* Uploaded Medical Records - Full Width */}
              <Card className="border-2 lg:col-span-2">
                <CardHeader>
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg">
                      <Upload className="h-5 w-5 text-white" />
                    </div>
                    <div>
                      <CardTitle>Uploaded Medical Records</CardTitle>
                      <CardDescription>External records and documents</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-8 text-slate-500">
                    <Upload className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p className="mb-2">Medical record upload feature coming soon</p>
                    <p className="text-xs text-slate-400">Will support PDF, images, and document scanning</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
