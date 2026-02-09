import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { type Patient, type TranscriptionSession } from "@shared/schema";
import { format, subDays, subWeeks, subMonths } from "date-fns";
import { ArrowLeft, Download, ClipboardList, FileText, Printer } from "lucide-react";
import Sidebar from "@/components/sidebar";
import jsPDF from 'jspdf';
import { apiRequest } from "@/lib/queryClient";
import RFAForm from "../components/rfa-form";

interface SessionWithPatient extends TranscriptionSession {
  patient?: Patient;
  content?: string;
  rawTranscript?: string;
}

export default function Export() {
  const [, setLocation] = useLocation();
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: subWeeks(new Date(), 1),
    to: new Date()
  });
  const [selectedPatients, setSelectedPatients] = useState<number[]>([]);
  const [exportFormat, setExportFormat] = useState<string>("pdf");
  const [includeRawTranscript, setIncludeRawTranscript] = useState(false);
  const [includeEnhanced, setIncludeEnhanced] = useState(true);
  const [groupByPatient, setGroupByPatient] = useState(true);
  const { toast } = useToast();

  // Work Status Form state
  const [wsSelectedPatient, setWsSelectedPatient] = useState<string>("");
  const [wsFormDate, setWsFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [wsStatus, setWsStatus] = useState("modified_duty");
  const [wsRestrictions, setWsRestrictions] = useState("");
  const [wsReturnDate, setWsReturnDate] = useState("");
  const [wsDuration, setWsDuration] = useState("");
  const [wsPhysician, setWsPhysician] = useState("");
  const [wsClinicName, setWsClinicName] = useState("");
  const [wsClinicAddress, setWsClinicAddress] = useState("");
  const [wsClinicPhone, setWsClinicPhone] = useState("");
  const [wsClinicFax, setWsClinicFax] = useState("");
  const [wsNpi, setWsNpi] = useState("");
  const [wsLicenseNo, setWsLicenseNo] = useState("");
  const [wsDiagnosis, setWsDiagnosis] = useState("");
  const [wsIcdCodes, setWsIcdCodes] = useState("");
  const [wsTreatmentPlan, setWsTreatmentPlan] = useState("");
  const [wsLiftingLimit, setWsLiftingLimit] = useState("");
  const [wsStandingLimit, setWsStandingLimit] = useState("");
  const [wsSittingLimit, setWsSittingLimit] = useState("");
  const [wsWalkingLimit, setWsWalkingLimit] = useState("");
  const [wsAdditionalNotes, setWsAdditionalNotes] = useState("");
  const [wsNextAppt, setWsNextAppt] = useState("");
  const [wsAutoFillSources, setWsAutoFillSources] = useState<string[]>([]);

  const { data: sessions = [] } = useQuery<SessionWithPatient[]>({
    queryKey: ["/api/sessions/recent"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/sessions/recent?limit=100");
      const sessionsData = await response.json();
      
      // Fetch transcription content for each session
      const sessionsWithContent = await Promise.all(
        sessionsData.map(async (session: SessionWithPatient) => {
          try {
            // Try to get transcription content from multiple sources
            let transcriptionData = null;
            
            // First try getting from transcriptions endpoint
            try {
              const transcriptionResponse = await apiRequest("GET", `/api/transcriptions/session/${session.id}`);
              const transcriptions = await transcriptionResponse.json();
              transcriptionData = transcriptions[0]; // Get most recent transcription
            } catch (error) {
              console.log(`No transcriptions found for session ${session.id}, trying session endpoint`);
            }
            
            // If no transcription data, try getting session details
            if (!transcriptionData) {
              try {
                const sessionResponse = await apiRequest("GET", `/api/sessions/${session.id}`);
                const sessionDetails = await sessionResponse.json();
                transcriptionData = sessionDetails;
              } catch (error) {
                console.log(`Failed to fetch session details for ${session.id}`);
              }
            }
            
            return {
              ...session,
              content: transcriptionData?.content || session.content || transcriptionData?.enhancedTranscript,
              rawTranscript: transcriptionData?.rawTranscript || session.rawTranscript || transcriptionData?.transcript
            };
          } catch (error) {
            console.error(`Failed to fetch transcription for session ${session.id}:`, error);
            return session;
          }
        })
      );
      
      console.log('Sessions with content:', sessionsWithContent.map(s => ({
        id: s.id,
        procedure: s.procedure,
        hasContent: !!s.content,
        hasRawTranscript: !!s.rawTranscript,
        contentLength: s.content?.length || 0
      })));
      
      return sessionsWithContent;
    }
  });

  const { data: patients = [] } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/patients");
      return response.json();
    }
  });

  // Fetch clinic settings for RFA generation
  const { data: clinicSettings } = useQuery({
    queryKey: ["/api/clinic-settings"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/clinic-settings");
      return response.json();
    }
  });

  // Auto-fill physician info from clinic settings
  useEffect(() => {
    if (clinicSettings) {
      if (!wsPhysician) setWsPhysician(clinicSettings.providerName || '');
      if (!wsClinicName) setWsClinicName(clinicSettings.clinicName || '');
      if (!wsClinicPhone) setWsClinicPhone(clinicSettings.phone || '');
      if (!wsClinicFax) setWsClinicFax(clinicSettings.fax || '');
      if (!wsNpi) setWsNpi(clinicSettings.providerNPI || '');
      if (!wsClinicAddress) {
        const addr = [clinicSettings.address, clinicSettings.city, clinicSettings.state, clinicSettings.zipCode].filter(Boolean).join(', ');
        setWsClinicAddress(addr);
      }
    }
  }, [clinicSettings]);

  const { data: patientSoapNotes = [] } = useQuery<any[]>({
    queryKey: ["/api/patients", wsSelectedPatient, "soap-notes"],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/patients/${wsSelectedPatient}/soap-notes`);
      return response.json();
    },
    enabled: !!wsSelectedPatient,
  });

  const { data: patientBills = [] } = useQuery<any[]>({
    queryKey: ["/api/billing/bills", wsSelectedPatient],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/billing/bills?patientId=${wsSelectedPatient}`);
      return response.json();
    },
    enabled: !!wsSelectedPatient,
  });

  const { data: patientWorkStatusForms = [] } = useQuery<any[]>({
    queryKey: ["/api/patients", wsSelectedPatient, "work-status-forms"],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/patients/${wsSelectedPatient}/work-status-forms`);
      return response.json();
    },
    enabled: !!wsSelectedPatient,
  });

  useEffect(() => {
    if (!wsSelectedPatient) return;
    const patient = patients.find(p => String(p.id) === wsSelectedPatient);
    if (!patient) return;

    const sources: string[] = [];

    const sortedNotes = [...patientSoapNotes].sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const latestNote = sortedNotes[0];

    const sortedForms = [...patientWorkStatusForms].sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const latestForm = sortedForms[0];

    const sortedBills = [...patientBills].sort((a, b) =>
      new Date(b.dateOfService || b.createdAt || 0).getTime() - new Date(a.dateOfService || a.createdAt || 0).getTime()
    );
    const latestBill = sortedBills[0];

    if (latestNote) {
      const diagParts = [latestNote.primaryDiagnosis, latestNote.assessment].filter(Boolean);
      const diagText = diagParts.join(' - ');
      if (!wsDiagnosis && diagText) {
        setWsDiagnosis(diagText);
        sources.push("Auto-filled from SOAP Note");
      }

      const noteIcds = Array.isArray(latestNote.icdCodes) ? latestNote.icdCodes : [];
      if (!wsIcdCodes && noteIcds.length > 0) {
        setWsIcdCodes(noteIcds.join(', '));
        sources.push("ICD codes from SOAP Note");
      } else if (!wsIcdCodes && latestBill) {
        const billIcds = Array.isArray(latestBill.icdCodes) ? latestBill.icdCodes : [];
        if (billIcds.length > 0) {
          setWsIcdCodes(billIcds.join(', '));
          sources.push("ICD codes from Billing Record");
        }
      }

      if (!wsTreatmentPlan && latestNote.plan) {
        setWsTreatmentPlan(latestNote.plan);
        sources.push("Treatment plan from SOAP Note");
      }
    } else {
      if (!wsDiagnosis && (patient as any).bodyPartsOnClaim) {
        setWsDiagnosis(`Body parts on claim: ${(patient as any).bodyPartsOnClaim}`);
        sources.push("Auto-filled from Patient Record");
      }
    }

    if (latestForm) {
      if (!wsRestrictions && latestForm.restrictions) setWsRestrictions(latestForm.restrictions);
      if (wsStatus === 'modified_duty' && latestForm.workStatus) setWsStatus(latestForm.workStatus);
      if (!wsDuration && latestForm.duration) setWsDuration(latestForm.duration);
      sources.push("Auto-filled from previous Work Status Form");

      if (latestForm.notes) {
        const notes = latestForm.notes;
        const liftMatch = notes.match(/lifting[:\s]*(\d+\s*lbs?[^,;\n]*)/i);
        const standMatch = notes.match(/standing[:\s]*(\d+[^,;\n]*)/i);
        const sitMatch = notes.match(/sitting[:\s]*(\d+[^,;\n]*)/i);
        const walkMatch = notes.match(/walking[:\s]*(\d+[^,;\n]*)/i);
        if (!wsLiftingLimit && liftMatch) setWsLiftingLimit(liftMatch[1].trim());
        if (!wsStandingLimit && standMatch) setWsStandingLimit(standMatch[1].trim());
        if (!wsSittingLimit && sitMatch) setWsSittingLimit(sitMatch[1].trim());
        if (!wsWalkingLimit && walkMatch) setWsWalkingLimit(walkMatch[1].trim());
      }
    }

    setWsAutoFillSources(Array.from(new Set(sources)));
  }, [wsSelectedPatient, patients, patientSoapNotes, patientBills, patientWorkStatusForms]);

  const selectedWsPatientData = patients.find(p => String(p.id) === wsSelectedPatient);

  const generateWorkStatusPDF = () => {
    if (!selectedWsPatientData) {
      toast({ title: "No Patient Selected", description: "Please select a patient first.", variant: "destructive" });
      return;
    }

    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const margin = 20;
    const maxLineWidth = pageWidth - (margin * 2);
    let y = margin;

    const addLine = (text: string, fontSize = 10, style: 'normal' | 'bold' | 'italic' = 'normal', align: 'left' | 'center' = 'left') => {
      pdf.setFontSize(fontSize);
      pdf.setFont("helvetica", style);
      if (align === 'center') {
        pdf.text(text, pageWidth / 2, y, { align: 'center' });
      } else {
        pdf.text(text, margin, y);
      }
      y += fontSize * 0.5 + 2;
    };

    const addField = (label: string, value: string, x?: number) => {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text(`${label}: `, x || margin, y);
      const labelWidth = pdf.getTextWidth(`${label}: `);
      pdf.setFont("helvetica", "normal");
      pdf.text(value || 'N/A', (x || margin) + labelWidth, y);
    };

    const drawLine = () => {
      pdf.setDrawColor(100, 100, 100);
      pdf.line(margin, y, pageWidth - margin, y);
      y += 5;
    };

    const checkPageBreak = (needed = 40) => {
      if (y > pdf.internal.pageSize.height - needed) {
        pdf.addPage();
        y = margin;
      }
    };

    // Clinic Letterhead
    if (wsClinicName) {
      pdf.setFontSize(16);
      pdf.setFont("helvetica", "bold");
      pdf.text(wsClinicName.toUpperCase(), pageWidth / 2, y, { align: 'center' });
      y += 7;
      if (wsClinicAddress) {
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
        pdf.text(wsClinicAddress, pageWidth / 2, y, { align: 'center' });
        y += 5;
      }
      const contactLine = [wsClinicPhone ? `Phone: ${wsClinicPhone}` : '', wsClinicFax ? `Fax: ${wsClinicFax}` : ''].filter(Boolean).join('  |  ');
      if (contactLine) {
        pdf.setFontSize(9);
        pdf.text(contactLine, pageWidth / 2, y, { align: 'center' });
        y += 5;
      }
      y += 3;
    }

    drawLine();

    // Title
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");
    pdf.text("WORK STATUS REPORT / RETURN TO WORK FORM", pageWidth / 2, y, { align: 'center' });
    y += 8;
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");
    pdf.text("(California Workers' Compensation)", pageWidth / 2, y, { align: 'center' });
    y += 10;

    drawLine();

    // Section 1: Patient Information
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 1: PATIENT / EMPLOYEE INFORMATION", margin, y);
    y += 10;

    addField("Patient Name", selectedWsPatientData.name || '');
    y += 7;

    addField("Date of Birth", selectedWsPatientData.dateOfBirth || '');
    addField("MRN", selectedWsPatientData.mrn || '', pageWidth / 2);
    y += 7;

    addField("Date of Injury", (selectedWsPatientData as any).dateOfInjury || '');
    addField("Claim Number", (selectedWsPatientData as any).claimNumber || '', pageWidth / 2);
    y += 7;

    addField("Employer", (selectedWsPatientData as any).employer || '');
    addField("Occupation", (selectedWsPatientData as any).occupation || '', pageWidth / 2);
    y += 10;

    drawLine();

    // Section 2: Work Status
    checkPageBreak();
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 2: WORK STATUS DETERMINATION", margin, y);
    y += 10;

    addField("Date of Evaluation", wsFormDate ? format(new Date(wsFormDate), 'MM/dd/yyyy') : format(new Date(), 'MM/dd/yyyy'));
    y += 8;

    const statusLabels: Record<string, string> = {
      'full_duty': 'FULL DUTY - No Restrictions',
      'modified_duty': 'MODIFIED DUTY - With Restrictions',
      'off_work': 'OFF WORK - Temporary Total Disability (TTD)',
      'permanent_restrictions': 'PERMANENT RESTRICTIONS - Permanent & Stationary',
    };

    pdf.setFontSize(11);
    pdf.setFont("helvetica", "bold");
    pdf.text("Work Status:", margin, y);
    y += 7;

    Object.entries(statusLabels).forEach(([key, label]) => {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const isSelected = wsStatus === key;
      const checkbox = isSelected ? '[X]' : '[ ]';
      pdf.text(`  ${checkbox}  ${label}`, margin + 5, y);
      y += 6;
    });

    y += 5;

    if (wsDuration) {
      addField("Duration of Current Status", wsDuration);
      y += 7;
    }

    if (wsReturnDate) {
      addField("Anticipated Return to Work Date", format(new Date(wsReturnDate), 'MM/dd/yyyy'));
      y += 7;
    }

    y += 3;
    drawLine();

    // Section 3: Work Restrictions
    checkPageBreak();
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 3: WORK RESTRICTIONS / FUNCTIONAL LIMITATIONS", margin, y);
    y += 10;

    if (wsRestrictions) {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text("General Restrictions:", margin, y);
      y += 7;
      pdf.setFont("helvetica", "normal");
      const restrictionLines = pdf.splitTextToSize(wsRestrictions, maxLineWidth - 10);
      restrictionLines.forEach((line: string) => {
        checkPageBreak(15);
        pdf.text(line, margin + 5, y);
        y += 5;
      });
      y += 5;
    }

    // Specific Limitations Table
    const limits = [
      { label: "Lifting", value: wsLiftingLimit },
      { label: "Standing", value: wsStandingLimit },
      { label: "Sitting", value: wsSittingLimit },
      { label: "Walking", value: wsWalkingLimit },
    ].filter(l => l.value);

    if (limits.length > 0) {
      checkPageBreak(30);
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text("Specific Functional Limitations:", margin, y);
      y += 8;

      // Table header
      pdf.setFillColor(240, 240, 240);
      pdf.rect(margin, y - 4, maxLineWidth, 8, 'F');
      pdf.setFont("helvetica", "bold");
      pdf.text("Activity", margin + 5, y);
      pdf.text("Limitation / Restriction", margin + 60, y);
      y += 8;

      pdf.setFont("helvetica", "normal");
      limits.forEach(limit => {
        checkPageBreak(12);
        pdf.text(limit.label, margin + 5, y);
        pdf.text(limit.value, margin + 60, y);
        y += 7;
      });
      y += 3;
    }

    drawLine();

    // Section 4: Diagnosis & Treatment
    checkPageBreak(50);
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 4: DIAGNOSIS & TREATMENT PLAN", margin, y);
    y += 10;

    if (wsDiagnosis) {
      addField("Primary Diagnosis", '');
      y += 6;
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const diagLines = pdf.splitTextToSize(wsDiagnosis, maxLineWidth - 10);
      diagLines.forEach((line: string) => {
        checkPageBreak(15);
        pdf.text(line, margin + 5, y);
        y += 5;
      });
      y += 3;
    }

    if (wsIcdCodes) {
      addField("ICD-10 Codes", wsIcdCodes);
      y += 7;
    }

    if (wsTreatmentPlan) {
      addField("Treatment Plan", '');
      y += 6;
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const treatLines = pdf.splitTextToSize(wsTreatmentPlan, maxLineWidth - 10);
      treatLines.forEach((line: string) => {
        checkPageBreak(15);
        pdf.text(line, margin + 5, y);
        y += 5;
      });
      y += 3;
    }

    if (wsNextAppt) {
      y += 3;
      addField("Next Appointment", format(new Date(wsNextAppt), 'MM/dd/yyyy'));
      y += 7;
    }

    if (wsAdditionalNotes) {
      y += 3;
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text("Additional Notes:", margin, y);
      y += 6;
      pdf.setFont("helvetica", "normal");
      const noteLines = pdf.splitTextToSize(wsAdditionalNotes, maxLineWidth - 10);
      noteLines.forEach((line: string) => {
        checkPageBreak(15);
        pdf.text(line, margin + 5, y);
        y += 5;
      });
    }

    y += 5;
    drawLine();

    // Section 5: Physician Signature
    checkPageBreak(60);
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 5: PHYSICIAN CERTIFICATION", margin, y);
    y += 10;

    pdf.setFontSize(9);
    pdf.setFont("helvetica", "italic");
    const certText = "I certify that I have personally examined the above-named patient and that the work status, restrictions, and treatment plan documented above are medically necessary and appropriate based on my clinical evaluation.";
    const certLines = pdf.splitTextToSize(certText, maxLineWidth);
    certLines.forEach((line: string) => {
      pdf.text(line, margin, y);
      y += 4;
    });
    y += 8;

    // Signature lines
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.line(margin, y, margin + 80, y);
    pdf.text("Physician Signature", margin, y + 5);
    pdf.line(pageWidth - margin - 40, y, pageWidth - margin, y);
    pdf.text("Date", pageWidth - margin - 40, y + 5);
    y += 15;

    addField("Physician Name", wsPhysician);
    y += 7;
    if (wsNpi) {
      addField("NPI Number", wsNpi);
      addField("License No.", wsLicenseNo || '', pageWidth / 2);
      y += 7;
    }

    y += 10;

    // Footer
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "italic");
    pdf.setTextColor(128, 128, 128);
    pdf.text(`Generated by OrthoPal AI Pro  |  ${format(new Date(), 'MM/dd/yyyy h:mm a')}`, pageWidth / 2, pdf.internal.pageSize.height - 10, { align: 'center' });
    pdf.setTextColor(0, 0, 0);

    // Download
    const patientName = selectedWsPatientData.name?.replace(/\s+/g, '_') || 'Patient';
    pdf.save(`Work_Status_${patientName}_${wsFormDate || format(new Date(), 'yyyy-MM-dd')}.pdf`);

    toast({
      title: "Work Status PDF Generated",
      description: `Downloaded Work Status Report for ${selectedWsPatientData.name}`,
    });
  };

  const filteredSessions = sessions.filter(session => {
    const sessionDate = new Date(session.createdAt);
    const inDateRange = sessionDate >= dateRange.from && sessionDate <= dateRange.to;
    const patientMatch = selectedPatients.length === 0 || 
      (session.patientId && selectedPatients.includes(Number(session.patientId)));
    return inDateRange && patientMatch;
  });

  const handleQuickDateRange = (days: number) => {
    setDateRange({
      from: subDays(new Date(), days),
      to: new Date()
    });
  };

  const handleExport = async () => {
    if (filteredSessions.length === 0) {
      toast({
        title: "No Data to Export",
        description: "No sessions match your selected criteria.",
        variant: "destructive"
      });
      return;
    }

    try {
      if (exportFormat === "pdf") {
        await generatePDF();
      } else {
        let content = "";
        
        if (exportFormat === "txt") {
          content = generateTextContent();
        } else if (exportFormat === "csv") {
          content = generateCSVContent();
        } else if (exportFormat === "json") {
          content = JSON.stringify(filteredSessions, null, 2);
        }

        const blob = new Blob([content], {
          type: exportFormat === "csv" ? "text/csv" : 
               exportFormat === "json" ? "application/json" : "text/plain"
        });
        
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `orthomate_ai_export_${format(new Date(), 'yyyy-MM-dd')}.${exportFormat}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      toast({
        title: "Export Complete",
        description: `Successfully exported ${filteredSessions.length} sessions as ${exportFormat.toUpperCase()}.`
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export Failed",
        description: "Unable to export data. Please try again.",
        variant: "destructive"
      });
    }
  };

  const generateTextContent = () => {
    let content = `OrthoScribe Medical Transcription Export\n`;
    content += `Generated: ${format(new Date(), 'PPP')}\n`;
    content += `Date Range: ${format(dateRange.from, 'PPP')} - ${format(dateRange.to, 'PPP')}\n`;
    content += `Total Sessions: ${filteredSessions.length}\n\n`;
    content += "=".repeat(80) + "\n\n";

    if (groupByPatient) {
      const patientGroups = filteredSessions.reduce((groups, session) => {
        const patientId = Number(session.patientId) || 0;
        if (!groups[patientId]) groups[patientId] = [];
        groups[patientId].push(session);
        return groups;
      }, {} as Record<number, SessionWithPatient[]>);

      Object.entries(patientGroups).forEach(([patientIdStr, sessions]) => {
        const patientId = Number(patientIdStr);
        const patient = patients.find(p => Number(p.id) === patientId);
        content += `PATIENT: ${patient?.name || 'Unknown'}\n`;
        content += `MRN: ${patient?.mrn || 'N/A'}\n`;
        content += `Date of Birth: ${patient?.dateOfBirth || 'N/A'}\n\n`;

        sessions.forEach(session => {
          content += formatSessionContent(session);
        });
        content += "\n" + "=".repeat(80) + "\n\n";
      });
    } else {
      filteredSessions.forEach(session => {
        content += formatSessionContent(session);
      });
    }

    return content;
  };

  const formatSessionContent = (session: SessionWithPatient) => {
    let content = `SESSION: ${session.procedure}\n`;
    content += `Date: ${format(new Date(session.createdAt), 'PPP p')}\n`;
    content += `Duration: ${Math.floor((session.duration || 0) / 60)}:${((session.duration || 0) % 60).toString().padStart(2, '0')}\n`;
    content += `Status: ${session.status}\n`;
    content += `Confidence: ${session.confidence || 0}%\n`;
    content += `Word Count: ${session.wordCount || 0}\n\n`;
    
    if (includeRawTranscript && session.rawTranscript) {
      content += `RAW TRANSCRIPT:\n`;
      content += `${session.rawTranscript}\n\n`;
    }
    
    if (includeEnhanced && session.content) {
      content += `ENHANCED TRANSCRIPTION:\n`;
      content += `${session.content}\n\n`;
    }
    
    content += "-".repeat(40) + "\n\n";
    return content;
  };

  const generateRFAPDF = async () => {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const pageHeight = pdf.internal.pageSize.height;
    const margin = 20;
    const maxLineWidth = pageWidth - (margin * 2);
    let yPosition = margin + 15;

    // RFA Header
    pdf.setFontSize(16);
    pdf.setFont("helvetica", "bold");
    pdf.text("REQUEST FOR AUTHORIZATION (RFA)", pageWidth / 2, yPosition, { align: 'center' });
    pdf.text("MEDICAL TREATMENT AUTHORIZATION", pageWidth / 2, yPosition + 8, { align: 'center' });
    
    yPosition += 25;
    
    // Clinic letterhead section
    if (clinicSettings?.clinicName) {
      pdf.setFontSize(14);
      pdf.setFont("helvetica", "bold");
      pdf.text(clinicSettings.clinicName.toUpperCase(), pageWidth / 2, yPosition - 5, { align: 'center' });
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const clinicAddress = `${clinicSettings.address}, ${clinicSettings.city}, ${clinicSettings.state} ${clinicSettings.zipCode}`;
      pdf.text(clinicAddress, pageWidth / 2, yPosition + 8, { align: 'center' });
      pdf.text(`Phone: ${clinicSettings.phone}${clinicSettings.fax ? ` | Fax: ${clinicSettings.fax}` : ''}`, pageWidth / 2, yPosition + 16, { align: 'center' });
      yPosition += 35;
    }
    
    // Form header information
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");
    pdf.text(`Date of Request: ${format(new Date(), 'MM/dd/yyyy')}`, margin, yPosition);
    pdf.text(`Generated by: OrthoPal AI Pro`, pageWidth - margin - 50, yPosition);
    
    yPosition += 20;
    
    // Process each session as a separate RFA
    for (const session of filteredSessions) {
      const patient = patients.find(p => Number(p.id) === Number(session.patientId));
      
      if (yPosition > pageHeight - 100) {
        pdf.addPage();
        yPosition = margin + 20;
      }

      // Section 1: Patient Information
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("1. PATIENT INFORMATION", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Patient Name: ${patient?.name || '[PATIENT NAME]'}`, margin, yPosition);
      pdf.text(`Date of Birth: ${patient?.dateOfBirth || '[DOB]'}`, margin + 100, yPosition);
      yPosition += 8;
      pdf.text(`Medical Record #: ${patient?.mrn || '[MRN]'}`, margin, yPosition);
      pdf.text(`Case #: ${(patient as any)?.claimNumber || '[CASE NUMBER]'}`, margin + 100, yPosition);
      yPosition += 8;
      pdf.text(`Claim #: ${(patient as any)?.claimNumber || '[CLAIM NUMBER]'}`, margin, yPosition);
      pdf.text(`Date of Injury: ${(patient as any)?.dateOfInjury || '[DOI]'}`, margin + 100, yPosition);
      yPosition += 15;

      // Section 2: Provider Information
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("2. TREATING PHYSICIAN INFORMATION", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Provider Name: ${clinicSettings?.providerName || '[PROVIDER NAME]'}`, margin, yPosition);
      pdf.text(`NPI #: ${clinicSettings?.providerNPI || '[NPI NUMBER]'}`, margin + 100, yPosition);
      yPosition += 8;
      const clinicAddress = clinicSettings ? `${clinicSettings.address}, ${clinicSettings.city}, ${clinicSettings.state} ${clinicSettings.zipCode}` : '[PROVIDER ADDRESS]';
      pdf.text(`Address: ${clinicAddress}`, margin, yPosition);
      yPosition += 8;
      pdf.text(`Phone: ${clinicSettings?.phone || '[PHONE]'}`, margin, yPosition);
      pdf.text(`Fax: ${clinicSettings?.fax || '[FAX]'}`, margin + 100, yPosition);
      yPosition += 15;

      // Section 3: Treatment Requested
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("3. TREATMENT/SERVICE REQUESTED", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Procedure: ${session.procedure}`, margin, yPosition);
      yPosition += 8;
      pdf.text(`Date of Service: ${format(new Date(session.createdAt), 'MM/dd/yyyy')}`, margin, yPosition);
      yPosition += 8;
      const sessionSoapNotes = patientSoapNotes.filter((n: any) => n.patientId === session.patientId);
      const sessionBills = patientBills.filter((b: any) => b.patientId === session.patientId);
      const latestSessionNote = sessionSoapNotes.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
      const latestSessionBill = sessionBills.sort((a: any, b: any) => new Date(b.dateOfService || b.createdAt || 0).getTime() - new Date(a.dateOfService || a.createdAt || 0).getTime())[0];
      const rfaCptCodes = latestSessionNote?.cptCodes?.join(', ') || latestSessionBill?.cptCodes?.map((c: any) => typeof c === 'string' ? c : c.code).join(', ') || '[CPT CODES]';
      const rfaIcdCodes = latestSessionNote?.icdCodes?.join(', ') || latestSessionBill?.icdCodes?.join(', ') || '[DIAGNOSIS CODES]';
      pdf.text(`CPT Code(s): ${rfaCptCodes}`, margin, yPosition);
      pdf.text(`ICD-10 Code(s): ${rfaIcdCodes}`, margin + 100, yPosition);
      yPosition += 8;
      pdf.text("Frequency: [AS NEEDED]", margin, yPosition);
      pdf.text("Duration: [TREATMENT DURATION]", margin + 100, yPosition);
      yPosition += 15;

      // Section 4: Medical Necessity & Clinical Information
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("4. MEDICAL NECESSITY JUSTIFICATION", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text("Chief Complaint:", margin, yPosition);
      yPosition += 8;
      pdf.setFont("helvetica", "normal");
      const transcriptionContent = session.content || session.rawTranscript;
      if (transcriptionContent) {
        // Extract chief complaint from transcript if available
        const ccMatch = transcriptionContent.match(/chief complaint[:\s]+(.*?)(?:\n|history|physical|exam)/i);
        const chiefComplaint = ccMatch ? ccMatch[1].trim() : "See clinical documentation below";
        const ccLines = pdf.splitTextToSize(chiefComplaint, maxLineWidth);
        for (const line of ccLines) {
          if (yPosition > pageHeight - margin - 20) {
            pdf.addPage();
            yPosition = margin + 20;
          }
          pdf.text(line, margin, yPosition);
          yPosition += 5;
        }
      } else {
        pdf.text("See attached clinical documentation", margin, yPosition);
        yPosition += 5;
      }
      yPosition += 10;

      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text("History of Present Illness:", margin, yPosition);
      yPosition += 8;
      pdf.setFont("helvetica", "normal");
      if (transcriptionContent) {
        // Limit HPI to first 500 characters for space
        const hpiText = transcriptionContent.substring(0, 500) + (transcriptionContent.length > 500 ? "..." : "");
        const hpiLines = pdf.splitTextToSize(hpiText, maxLineWidth);
        for (let i = 0; i < Math.min(hpiLines.length, 8); i++) {
          if (yPosition > pageHeight - margin - 20) {
            pdf.addPage();
            yPosition = margin + 20;
          }
          pdf.text(hpiLines[i], margin, yPosition);
          yPosition += 5;
        }
      } else {
        pdf.text("See attached clinical documentation", margin, yPosition);
        yPosition += 5;
      }
      yPosition += 10;

      // Section 5: Conservative Treatment History
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("5. CONSERVATIVE TREATMENT HISTORY", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text("□ Physical Therapy    □ Medications    □ Injections    □ Bracing", margin, yPosition);
      yPosition += 8;
      pdf.text("□ Activity Modification    □ Other: ________________", margin, yPosition);
      yPosition += 8;
      pdf.text("Conservative treatment outcome: [SPECIFY RESULTS]", margin, yPosition);
      yPosition += 15;

      // Section 6: Clinical Findings
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("6. OBJECTIVE CLINICAL FINDINGS", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text("Physical Examination Findings:", margin, yPosition);
      yPosition += 8;
      if (transcriptionContent) {
        // Extract examination findings
        const examMatch = transcriptionContent.match(/(?:examination|physical|exam)[:\s]+(.*?)(?:\n|assessment|plan|impression)/i);
        const examFindings = examMatch ? examMatch[1].trim().substring(0, 300) : "See detailed examination in attached documentation";
        const examLines = pdf.splitTextToSize(examFindings, maxLineWidth);
        for (let i = 0; i < Math.min(examLines.length, 6); i++) {
          if (yPosition > pageHeight - margin - 20) {
            pdf.addPage();
            yPosition = margin + 20;
          }
          pdf.text(examLines[i], margin + 10, yPosition);
          yPosition += 5;
        }
      } else {
        pdf.text("See attached clinical documentation", margin + 10, yPosition);
        yPosition += 5;
      }
      yPosition += 10;

      pdf.text("Diagnostic Studies:", margin, yPosition);
      yPosition += 8;
      pdf.text("□ X-rays    □ MRI    □ CT Scan    □ EMG/NCV    □ Other: ___________", margin + 10, yPosition);
      yPosition += 8;
      pdf.text("Results: [IMAGING/STUDY RESULTS]", margin + 10, yPosition);
      yPosition += 15;

      // Section 7: Medical Necessity Statement
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("7. MEDICAL NECESSITY STATEMENT", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const necessityStatement = `The requested treatment is medically necessary for the patient's ${session.procedure} based on clinical findings, failed conservative treatment, and evidence-based medical guidelines. The treatment is expected to improve functional outcomes and reduce disability.`;
      const necessityLines = pdf.splitTextToSize(necessityStatement, maxLineWidth);
      for (const line of necessityLines) {
        if (yPosition > pageHeight - margin - 20) {
          pdf.addPage();
          yPosition = margin + 20;
        }
        pdf.text(line, margin, yPosition);
        yPosition += 5;
      }
      yPosition += 15;

      // Section 8: Expected Outcomes
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("8. EXPECTED TREATMENT OUTCOMES", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text("□ Pain reduction    □ Improved function    □ Return to work", margin, yPosition);
      yPosition += 8;
      pdf.text("□ Prevent further deterioration    □ Other: _______________", margin, yPosition);
      yPosition += 8;
      pdf.text("Expected timeline: [DURATION]", margin, yPosition);
      yPosition += 15;

      // Section 9: Physician Signature
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("9. TREATING PHYSICIAN CERTIFICATION", margin, yPosition);
      yPosition += 15;
      
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text("I certify that the requested treatment is medically necessary", margin, yPosition);
      yPosition += 8;
      pdf.text("and appropriate for this patient's condition.", margin, yPosition);
      yPosition += 15;
      
      pdf.text("Physician Signature: ________________________    Date: __________", margin, yPosition);
      yPosition += 8;
      pdf.text(`Print Name: ${clinicSettings?.providerName || '[PHYSICIAN NAME]'}`, margin, yPosition);
      pdf.text(`License #: ${clinicSettings?.providerLicense || '[LICENSE]'}`, margin + 100, yPosition);
      yPosition += 8;
      if (clinicSettings?.providerDEA) {
        pdf.text(`DEA #: ${clinicSettings.providerDEA}`, margin, yPosition);
      }
      if (clinicSettings?.providerTitle || clinicSettings?.providerSpecialty) {
        pdf.text(`${clinicSettings?.providerTitle || ''} ${clinicSettings?.providerSpecialty || ''}`.trim(), margin + 100, yPosition);
      }
      yPosition += 20;

      // Add page break for next session if needed
      if (filteredSessions.indexOf(session) < filteredSessions.length - 1) {
        pdf.addPage();
        yPosition = margin + 20;
      }
    }

    // Save the PDF
    pdf.save(`RFA_Medical_Authorization_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  const generatePDF = async () => {
    if (exportFormat === "pdf" && filteredSessions.some(s => s.procedure)) {
      // Generate RFA format for medical procedures
      await generateRFAPDF();
      return;
    }

    // Standard PDF generation for other cases
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const pageHeight = pdf.internal.pageSize.height;
    const margin = 20;
    const maxLineWidth = pageWidth - (margin * 2);
    let yPosition = margin + 20;

    // Header
    pdf.setFontSize(18);
    pdf.setFont("helvetica", "bold");
    pdf.text("OrthoPal AI Pro - Medical Export", pageWidth / 2, yPosition, { align: 'center' });
    
    yPosition += 15;
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "normal");
    pdf.text(`Generated: ${format(new Date(), 'PPP p')}`, pageWidth / 2, yPosition, { align: 'center' });
    pdf.text(`Date Range: ${format(dateRange.from, 'PPP')} - ${format(dateRange.to, 'PPP')}`, pageWidth / 2, yPosition + 8, { align: 'center' });
    pdf.text(`Total Sessions: ${filteredSessions.length}`, pageWidth / 2, yPosition + 16, { align: 'center' });
    
    yPosition += 35;

    // Add sessions data
    if (groupByPatient) {
      const patientGroups = filteredSessions.reduce((groups, session) => {
        const patientId = Number(session.patientId) || 0;
        if (!groups[patientId]) groups[patientId] = [];
        groups[patientId].push(session);
        return groups;
      }, {} as Record<number, SessionWithPatient[]>);

      for (const [patientIdStr, sessions] of Object.entries(patientGroups)) {
        const patientId = Number(patientIdStr);
        const patient = patients.find(p => Number(p.id) === patientId);
        
        // Check if new page needed
        if (yPosition > pageHeight - 60) {
          pdf.addPage();
          yPosition = margin + 20;
        }

        // Patient header
        pdf.setFontSize(14);
        pdf.setFont("helvetica", "bold");
        pdf.text(`Patient: ${patient?.name || 'Unknown'}`, margin, yPosition);
        yPosition += 8;
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        pdf.text(`MRN: ${patient?.mrn || 'N/A'}`, margin, yPosition);
        yPosition += 15;

        // Sessions for this patient
        for (const session of sessions) {
          if (yPosition > pageHeight - 40) {
            pdf.addPage();
            yPosition = margin + 20;
          }

          pdf.setFontSize(12);
          pdf.setFont("helvetica", "bold");
          pdf.text(`${session.procedure}`, margin, yPosition);
          yPosition += 8;
          
          pdf.setFontSize(10);
          pdf.setFont("helvetica", "normal");
          pdf.text(`Date: ${format(new Date(session.createdAt), 'PPP p')}`, margin, yPosition);
          pdf.text(`Duration: ${Math.floor((session.duration || 0) / 60)}:${((session.duration || 0) % 60).toString().padStart(2, '0')}`, margin + 100, yPosition);
          yPosition += 6;
          pdf.text(`Status: ${session.status}`, margin, yPosition);
          pdf.text(`Words: ${session.wordCount || 0}`, margin + 100, yPosition);
          yPosition += 10;

          // Add transcription content - debug logging
          console.log(`Session ${session.id} data:`, {
            hasContent: !!session.content,
            hasRawTranscript: !!session.rawTranscript,
            contentLength: session.content?.length || 0,
            rawTranscriptLength: session.rawTranscript?.length || 0
          });
          
          const transcriptionContent = session.content || session.rawTranscript || 'No transcription available';
          if (includeEnhanced && transcriptionContent !== 'No transcription available') {
            pdf.setFontSize(10);
            pdf.setFont("helvetica", "bold");
            pdf.text('TRANSCRIPTION:', margin, yPosition);
            yPosition += 8;
            
            pdf.setFont("helvetica", "normal");
            // Split long text into lines that fit the page width
            const lines = pdf.splitTextToSize(transcriptionContent, maxLineWidth);
            for (let i = 0; i < lines.length; i++) {
              if (yPosition > pageHeight - margin - 20) {
                pdf.addPage();
                yPosition = margin + 20;
              }
              pdf.text(lines[i], margin, yPosition);
              yPosition += 4;
            }
            yPosition += 10;
          } else {
            // If no enhanced content, show a placeholder
            pdf.setFontSize(10);
            pdf.setFont("helvetica", "italic");
            pdf.text('No transcription content available for this session.', margin, yPosition);
            yPosition += 15;
          }
          
          if (includeRawTranscript && session.rawTranscript) {
            pdf.setFontSize(10);
            pdf.setFont("helvetica", "bold");
            pdf.text('RAW TRANSCRIPT:', margin, yPosition);
            yPosition += 8;
            
            pdf.setFont("helvetica", "normal");
            const lines = pdf.splitTextToSize(session.rawTranscript, maxLineWidth);
            for (const line of lines) {
              if (yPosition > pageHeight - margin - 20) {
                pdf.addPage();
                yPosition = margin + 20;
              }
              pdf.text(line, margin, yPosition);
              yPosition += 4;
            }
            yPosition += 10;
          }
          yPosition += 10;
        }
      }
    } else {
      // List all sessions chronologically
      for (const session of filteredSessions) {
        const patient = patients.find(p => Number(p.id) === Number(session.patientId));
        
        if (yPosition > pageHeight - 40) {
          pdf.addPage();
          yPosition = margin + 20;
        }

        pdf.setFontSize(12);
        pdf.setFont("helvetica", "bold");
        pdf.text(`${session.procedure} - ${patient?.name || 'Unknown'}`, margin, yPosition);
        yPosition += 8;
        
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        pdf.text(`Date: ${format(new Date(session.createdAt), 'PPP p')}`, margin, yPosition);
        pdf.text(`Duration: ${Math.floor((session.duration || 0) / 60)}:${((session.duration || 0) % 60).toString().padStart(2, '0')}`, margin + 100, yPosition);
        yPosition += 6;
        pdf.text(`MRN: ${patient?.mrn || 'N/A'}`, margin, yPosition);
        pdf.text(`Words: ${session.wordCount || 0}`, margin + 100, yPosition);
        yPosition += 15;

        // Add transcription content
        const transcriptionContent = session.content || session.rawTranscript || 'No transcription available';
        if (includeEnhanced && transcriptionContent !== 'No transcription available') {
          pdf.setFontSize(10);
          pdf.setFont("helvetica", "bold");
          pdf.text('TRANSCRIPTION:', margin, yPosition);
          yPosition += 8;
          
          pdf.setFont("helvetica", "normal");
          // Split long text into lines that fit the page width
          const lines = pdf.splitTextToSize(transcriptionContent, maxLineWidth);
          for (let i = 0; i < lines.length; i++) {
            if (yPosition > pageHeight - margin - 20) {
              pdf.addPage();
              yPosition = margin + 20;
            }
            pdf.text(lines[i], margin, yPosition);
            yPosition += 4;
          }
          yPosition += 10;
        } else {
          // If no enhanced content, show a placeholder
          pdf.setFontSize(10);
          pdf.setFont("helvetica", "italic");
          pdf.text('No transcription content available for this session.', margin, yPosition);
          yPosition += 15;
        }
        
        if (includeRawTranscript && session.rawTranscript) {
          pdf.setFontSize(10);
          pdf.setFont("helvetica", "bold");
          pdf.text('RAW TRANSCRIPT:', margin, yPosition);
          yPosition += 8;
          
          pdf.setFont("helvetica", "normal");
          const lines = pdf.splitTextToSize(session.rawTranscript, maxLineWidth);
          for (const line of lines) {
            if (yPosition > pageHeight - margin - 20) {
              pdf.addPage();
              yPosition = margin + 20;
            }
            pdf.text(line, margin, yPosition);
            yPosition += 4;
          }
          yPosition += 10;
        }
        yPosition += 10;
      }
    }

    // Save the PDF
    pdf.save(`orthomate_ai_export_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  const generateCSVContent = () => {
    let csv = "Date,Patient Name,MRN,Procedure,Duration,Status,Confidence,Word Count\n";
    
    filteredSessions.forEach(session => {
      const patient = patients.find(p => p.id === session.patientId);
      csv += `"${format(new Date(session.createdAt), 'yyyy-MM-dd HH:mm')}",`;
      csv += `"${patient?.name || 'Unknown'}",`;
      csv += `"${patient?.mrn || 'N/A'}",`;
      csv += `"${session.procedure}",`;
      csv += `"${Math.floor(session.duration / 60)}:${(session.duration % 60).toString().padStart(2, '0')}",`;
      csv += `"${session.status}",`;
      csv += `"${session.confidence}%",`;
      csv += `"${session.wordCount}"\n`;
    });
    
    return csv;
  };

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="backdrop-blur-xl bg-white/70 dark:bg-slate-900/80 shadow-sm border-b border-slate-200/50 dark:border-slate-700/50 px-6 py-4">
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
                <h2 className="text-2xl font-bold text-slate-900">Export Data</h2>
                <p className="text-slate-600">Export transcription sessions and reports</p>
              </div>
            </div>
            <Button onClick={handleExport} disabled={filteredSessions.length === 0}>
              <i className="fas fa-download mr-2"></i>
              Export ({filteredSessions.length} sessions)
            </Button>
          </div>
        </header>

        <div className="flex-1 p-6 overflow-auto">
          <Tabs defaultValue="export" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="export">Data Export</TabsTrigger>
              <TabsTrigger value="work-status">Work Status Form</TabsTrigger>
              <TabsTrigger value="rfa">RFA Generation</TabsTrigger>
            </TabsList>

            <TabsContent value="export" className="space-y-0">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Export Configuration */}
                <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Date Range</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickDateRange(7)}
                    >
                      Last 7 days
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickDateRange(30)}
                    >
                      Last 30 days
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleQuickDateRange(90)}
                    >
                      Last 90 days
                    </Button>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium">From Date</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start">
                            <i className="fas fa-calendar mr-2"></i>
                            {format(dateRange.from, 'PPP')}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={dateRange.from}
                            onSelect={(date) => date && setDateRange({...dateRange, from: date})}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div>
                      <label className="text-sm font-medium">To Date</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start">
                            <i className="fas fa-calendar mr-2"></i>
                            {format(dateRange.to, 'PPP')}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={dateRange.to}
                            onSelect={(date) => date && setDateRange({...dateRange, to: date})}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Patient Selection</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="all-patients"
                        checked={selectedPatients.length === 0}
                        onCheckedChange={(checked) => {
                          if (checked) setSelectedPatients([]);
                        }}
                      />
                      <label htmlFor="all-patients" className="font-medium">
                        All Patients
                      </label>
                    </div>
                    {patients.map(patient => (
                      <div key={patient.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`patient-${patient.id}`}
                          checked={selectedPatients.includes(Number(patient.id))}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedPatients([...selectedPatients, Number(patient.id)]);
                            } else {
                              setSelectedPatients(selectedPatients.filter(id => id !== Number(patient.id)));
                            }
                          }}
                        />
                        <label htmlFor={`patient-${patient.id}`} className="text-sm">
                          {patient.name} ({patient.mrn})
                        </label>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Export Options</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-2 block">Export Format</label>
                    <Select value={exportFormat} onValueChange={setExportFormat}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pdf">PDF Report</SelectItem>
                        <SelectItem value="txt">Text File</SelectItem>
                        <SelectItem value="csv">CSV Spreadsheet</SelectItem>
                        <SelectItem value="json">JSON Data</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="include-raw"
                        checked={includeRawTranscript}
                        onCheckedChange={(checked) => setIncludeRawTranscript(checked === true)}
                      />
                      <label htmlFor="include-raw" className="text-sm">
                        Include raw transcripts
                      </label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="include-enhanced"
                        checked={includeEnhanced}
                        onCheckedChange={(checked) => setIncludeEnhanced(checked === true)}
                      />
                      <label htmlFor="include-enhanced" className="text-sm">
                        Include enhanced transcriptions
                      </label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="group-by-patient"
                        checked={groupByPatient}
                        onCheckedChange={(checked) => setGroupByPatient(checked === true)}
                      />
                      <label htmlFor="group-by-patient" className="text-sm">
                        Group by patient
                      </label>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Preview */}
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Export Preview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Sessions:</span>
                      <span className="font-medium">{filteredSessions.length}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Date Range:</span>
                      <span className="font-medium text-right">
                        {format(dateRange.from, 'MMM d')} - {format(dateRange.to, 'MMM d')}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Format:</span>
                      <span className="font-medium uppercase">{exportFormat}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Patients:</span>
                      <span className="font-medium">
                        {selectedPatients.length === 0 ? 'All' : selectedPatients.length}
                      </span>
                    </div>
                  </div>

                  {filteredSessions.length > 0 && (
                    <div className="mt-4 pt-4 border-t">
                      <p className="text-sm font-medium text-slate-700 mb-2">Recent Sessions:</p>
                      <div className="space-y-2">
                        {filteredSessions.slice(0, 3).map(session => (
                          <div key={session.id} className="text-xs p-2 bg-slate-50 rounded">
                            <div className="font-medium">{session.procedure}</div>
                            <div className="text-slate-500">
                              {session.patient?.name} • {format(new Date(session.createdAt), 'MMM d')}
                            </div>
                          </div>
                        ))}
                        {filteredSessions.length > 3 && (
                          <div className="text-xs text-slate-500 text-center">
                            +{filteredSessions.length - 3} more sessions
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => {
                      setExportFormat("pdf");
                      setIncludeEnhanced(true);
                      setIncludeRawTranscript(false);
                      setGroupByPatient(true);
                    }}
                  >
                    <i className="fas fa-file-pdf mr-2"></i>
                    RFA Medical Report (PDF)
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => {
                      setExportFormat("csv");
                      setIncludeEnhanced(false);
                      setIncludeRawTranscript(false);
                      setGroupByPatient(false);
                    }}
                  >
                    <i className="fas fa-table mr-2"></i>
                    Data Analysis (CSV)
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => {
                      setExportFormat("json");
                      setIncludeEnhanced(true);
                      setIncludeRawTranscript(true);
                      setGroupByPatient(false);
                    }}
                  >
                    <i className="fas fa-code mr-2"></i>
                    Full Data (JSON)
                  </Button>
                </CardContent>
              </Card>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="work-status" className="space-y-0">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            <ClipboardList className="h-5 w-5 text-green-600" />
                            Work Status Report / Return to Work Form
                          </CardTitle>
                          <CardDescription className="mt-1">
                            California Workers' Compensation - Generate filled PDF work status document
                          </CardDescription>
                        </div>
                        <Button onClick={generateWorkStatusPDF} className="bg-green-600 hover:bg-green-700">
                          <Download className="h-4 w-4 mr-2" />
                          Generate PDF
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Patient Selection */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold border-b pb-2">Patient / Employee Information</h3>
                        <div>
                          <Label>Select Patient</Label>
                          <Select value={wsSelectedPatient} onValueChange={setWsSelectedPatient}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select a patient..." />
                            </SelectTrigger>
                            <SelectContent>
                              {patients.map(patient => (
                                <SelectItem key={patient.id} value={String(patient.id)}>
                                  {patient.name} ({patient.mrn})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {selectedWsPatientData && (
                          <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border space-y-2">
                            <div className="grid grid-cols-2 gap-3 text-sm">
                              <div><strong>Name:</strong> {selectedWsPatientData.name}</div>
                              <div><strong>DOB:</strong> {selectedWsPatientData.dateOfBirth || 'N/A'}</div>
                              <div><strong>MRN:</strong> {selectedWsPatientData.mrn || 'N/A'}</div>
                              <div><strong>Claim #:</strong> {(selectedWsPatientData as any).claimNumber || 'N/A'}</div>
                              <div><strong>Employer:</strong> {(selectedWsPatientData as any).employer || 'N/A'}</div>
                              <div><strong>Occupation:</strong> {(selectedWsPatientData as any).occupation || 'N/A'}</div>
                              <div><strong>Date of Injury:</strong> {(selectedWsPatientData as any).dateOfInjury || 'N/A'}</div>
                            </div>
                            {wsAutoFillSources.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-2 border-t mt-2">
                                {wsAutoFillSources.map((source, idx) => (
                                  <Badge key={idx} variant="secondary" className="text-xs">
                                    {source}
                                  </Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Work Status Section */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold border-b pb-2">Work Status Determination</h3>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label>Date of Evaluation</Label>
                            <Input type="date" value={wsFormDate} onChange={(e) => setWsFormDate(e.target.value)} />
                          </div>
                          <div>
                            <Label>Work Status</Label>
                            <Select value={wsStatus} onValueChange={setWsStatus}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="full_duty">Full Duty - No Restrictions</SelectItem>
                                <SelectItem value="modified_duty">Modified Duty - With Restrictions</SelectItem>
                                <SelectItem value="off_work">Off Work - Temporary Total Disability</SelectItem>
                                <SelectItem value="permanent_restrictions">Permanent Restrictions - P&S</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label>Duration of Status</Label>
                            <Input value={wsDuration} onChange={(e) => setWsDuration(e.target.value)} placeholder="e.g., 4 weeks, 30 days" />
                          </div>
                          <div>
                            <Label>Return to Work Date</Label>
                            <Input type="date" value={wsReturnDate} onChange={(e) => setWsReturnDate(e.target.value)} />
                          </div>
                        </div>
                      </div>

                      {/* Work Restrictions */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold border-b pb-2">Work Restrictions / Functional Limitations</h3>
                        <div>
                          <Label>General Restrictions</Label>
                          <Textarea
                            value={wsRestrictions}
                            onChange={(e) => setWsRestrictions(e.target.value)}
                            placeholder="e.g., No lifting over 10 lbs, no repetitive bending, sit-stand option required, no overhead reaching..."
                            rows={3}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <Label>Lifting Limit</Label>
                            <Input value={wsLiftingLimit} onChange={(e) => setWsLiftingLimit(e.target.value)} placeholder="e.g., Max 10 lbs" />
                          </div>
                          <div>
                            <Label>Standing Limit</Label>
                            <Input value={wsStandingLimit} onChange={(e) => setWsStandingLimit(e.target.value)} placeholder="e.g., Max 30 min at a time" />
                          </div>
                          <div>
                            <Label>Sitting Limit</Label>
                            <Input value={wsSittingLimit} onChange={(e) => setWsSittingLimit(e.target.value)} placeholder="e.g., Max 2 hours total" />
                          </div>
                          <div>
                            <Label>Walking Limit</Label>
                            <Input value={wsWalkingLimit} onChange={(e) => setWsWalkingLimit(e.target.value)} placeholder="e.g., Max 15 min at a time" />
                          </div>
                        </div>
                      </div>

                      {/* Diagnosis & Treatment */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold border-b pb-2">Diagnosis & Treatment Plan</h3>
                        <div className="grid grid-cols-1 gap-4">
                          <div>
                            <Label>Primary Diagnosis</Label>
                            <Textarea
                              value={wsDiagnosis}
                              onChange={(e) => setWsDiagnosis(e.target.value)}
                              placeholder="e.g., Right shoulder rotator cuff tear, Lumbar disc herniation L4-L5..."
                              rows={2}
                            />
                          </div>
                          <div>
                            <Label>ICD-10 Codes</Label>
                            <Input value={wsIcdCodes} onChange={(e) => setWsIcdCodes(e.target.value)} placeholder="e.g., M75.121, M51.16" />
                          </div>
                          <div>
                            <Label>Treatment Plan</Label>
                            <Textarea
                              value={wsTreatmentPlan}
                              onChange={(e) => setWsTreatmentPlan(e.target.value)}
                              placeholder="e.g., Physical therapy 3x/week for 6 weeks, anti-inflammatory medication, follow-up MRI in 4 weeks..."
                              rows={3}
                            />
                          </div>
                          <div>
                            <Label>Next Appointment</Label>
                            <Input type="date" value={wsNextAppt} onChange={(e) => setWsNextAppt(e.target.value)} />
                          </div>
                        </div>
                      </div>

                      {/* Additional Notes */}
                      <div className="space-y-4">
                        <h3 className="text-lg font-semibold border-b pb-2">Additional Notes</h3>
                        <Textarea
                          value={wsAdditionalNotes}
                          onChange={(e) => setWsAdditionalNotes(e.target.value)}
                          placeholder="Any additional clinical notes, recommendations, or instructions..."
                          rows={3}
                        />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Sidebar - Physician Info & Preview */}
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Physician Information</CardTitle>
                      <CardDescription>Auto-filled from clinic settings</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <Label className="text-xs">Physician Name</Label>
                        <Input value={wsPhysician} onChange={(e) => setWsPhysician(e.target.value)} placeholder="Dr. Name" />
                      </div>
                      <div>
                        <Label className="text-xs">Clinic Name</Label>
                        <Input value={wsClinicName} onChange={(e) => setWsClinicName(e.target.value)} placeholder="Clinic name" />
                      </div>
                      <div>
                        <Label className="text-xs">Address</Label>
                        <Input value={wsClinicAddress} onChange={(e) => setWsClinicAddress(e.target.value)} placeholder="Full address" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs">Phone</Label>
                          <Input value={wsClinicPhone} onChange={(e) => setWsClinicPhone(e.target.value)} placeholder="Phone" />
                        </div>
                        <div>
                          <Label className="text-xs">Fax</Label>
                          <Input value={wsClinicFax} onChange={(e) => setWsClinicFax(e.target.value)} placeholder="Fax" />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs">NPI Number</Label>
                          <Input value={wsNpi} onChange={(e) => setWsNpi(e.target.value)} placeholder="NPI" />
                        </div>
                        <div>
                          <Label className="text-xs">License No.</Label>
                          <Input value={wsLicenseNo} onChange={(e) => setWsLicenseNo(e.target.value)} placeholder="License #" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Form Preview</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Patient:</span>
                          <span className="font-medium">{selectedWsPatientData?.name || 'Not selected'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Status:</span>
                          <Badge variant="outline" className={
                            wsStatus === 'full_duty' ? 'bg-green-100 text-green-700 border-green-300' :
                            wsStatus === 'modified_duty' ? 'bg-yellow-100 text-yellow-700 border-yellow-300' :
                            wsStatus === 'off_work' ? 'bg-red-100 text-red-700 border-red-300' :
                            'bg-slate-100 text-slate-700 border-slate-300'
                          }>
                            {wsStatus.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Date:</span>
                          <span className="font-medium">{wsFormDate || 'Today'}</span>
                        </div>
                        {wsDuration && (
                          <div className="flex justify-between">
                            <span className="text-slate-500">Duration:</span>
                            <span className="font-medium">{wsDuration}</span>
                          </div>
                        )}
                        {wsReturnDate && (
                          <div className="flex justify-between">
                            <span className="text-slate-500">Return Date:</span>
                            <span className="font-medium">{wsReturnDate}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-slate-500">Physician:</span>
                          <span className="font-medium">{wsPhysician || 'Not set'}</span>
                        </div>
                      </div>
                      <Button onClick={generateWorkStatusPDF} className="w-full mt-4 bg-green-600 hover:bg-green-700" disabled={!wsSelectedPatient}>
                        <Printer className="h-4 w-4 mr-2" />
                        Generate & Download PDF
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="rfa" className="space-y-0">
              <RFAForm 
                patientData={selectedWsPatientData || (selectedPatients.length === 1 ? patients.find(p => selectedPatients.includes(Number(p.id))) : undefined)}
                sessionData={filteredSessions.length === 1 ? filteredSessions[0] : undefined}
                soapNotes={filteredSessions.length === 1 ? filteredSessions[0].content : undefined}
                onFormSubmit={(formData: any) => {
                  console.log('RFA Form submitted:', formData);
                }}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}