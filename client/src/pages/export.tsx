import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { type Patient, type TranscriptionSession } from "@shared/schema";
import { format, subDays, subWeeks, subMonths } from "date-fns";
import { ArrowLeft } from "lucide-react";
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
      pdf.text(`Case #: [CASE NUMBER]`, margin + 100, yPosition);
      yPosition += 8;
      pdf.text(`Claim #: [CLAIM NUMBER]`, margin, yPosition);
      pdf.text(`Date of Injury: [DOI]`, margin + 100, yPosition);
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
      pdf.text("CPT Code(s): [CPT CODES]", margin, yPosition);
      pdf.text("ICD-10 Code(s): [DIAGNOSIS CODES]", margin + 100, yPosition);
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
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="export">Data Export</TabsTrigger>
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

            <TabsContent value="rfa" className="space-y-0">
              <RFAForm 
                patientData={selectedPatients.length === 1 ? patients.find(p => selectedPatients.includes(Number(p.id))) : undefined}
                sessionData={filteredSessions.length === 1 ? filteredSessions[0] : undefined}
                soapNotes={filteredSessions.length === 1 ? filteredSessions[0].content : undefined}
                onFormSubmit={(formData: any) => {
                  // Handle RFA form submission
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