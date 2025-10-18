import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import jsPDF from 'jspdf';

interface ExportOptions {
  format: 'txt' | 'pdf' | 'docx' | 'hl7' | 'fhir';
  includeSections: {
    soap: boolean;
    rfa: boolean;
    summary: boolean;
    rawTranscript: boolean;
  };
  emrFormat: 'epic' | 'cerner' | 'allscripts' | 'athenahealth' | 'generic';
}

interface EnhancedExportProps {
  content: string;
  rfaData: any;
  patientName?: string;
  sessionId?: number;
}

export default function EnhancedExport({ content, rfaData, patientName, sessionId }: EnhancedExportProps) {
  const [exportOptions, setExportOptions] = useState<ExportOptions>({
    format: 'txt',
    includeSections: {
      soap: true,
      rfa: true,
      summary: true,
      rawTranscript: false
    },
    emrFormat: 'generic'
  });
  const [isExporting, setIsExporting] = useState(false);
  const { toast } = useToast();

  const formatOptions = [
    { value: 'txt', label: 'Plain Text (.txt)', icon: 'fas fa-file-alt' },
    { value: 'pdf', label: 'PDF Document (.pdf)', icon: 'fas fa-file-pdf' },
    { value: 'docx', label: 'Word Document (.docx)', icon: 'fas fa-file-word' },
    { value: 'hl7', label: 'HL7 FHIR Format', icon: 'fas fa-code' },
    { value: 'fhir', label: 'FHIR JSON', icon: 'fas fa-file-code' }
  ];

  const emrFormats = [
    { value: 'epic', label: 'Epic Systems' },
    { value: 'cerner', label: 'Cerner PowerChart' },
    { value: 'allscripts', label: 'Allscripts' },
    { value: 'athenahealth', label: 'athenaCollector' },
    { value: 'generic', label: 'Generic EMR' }
  ];

  const generateExportContent = () => {
    let exportContent = '';
    const timestamp = new Date().toLocaleString();
    
    // Header
    exportContent += `MEDICAL TRANSCRIPTION EXPORT\n`;
    exportContent += `Generated: ${timestamp}\n`;
    if (patientName) exportContent += `Patient: ${patientName}\n`;
    if (sessionId) exportContent += `Session ID: ${sessionId}\n`;
    exportContent += `\n${'='.repeat(50)}\n\n`;

    // SOAP Note
    if (exportOptions.includeSections.soap && content) {
      exportContent += `STRUCTURED MEDICAL NOTE:\n\n${content}\n\n`;
    }

    // RFA Section
    if (exportOptions.includeSections.rfa && rfaData?.detectedProcedures?.length) {
      exportContent += `REQUEST FOR AUTHORIZATION:\n\n`;
      rfaData.detectedProcedures.forEach((proc: any, index: number) => {
        exportContent += `${index + 1}. PROCEDURE: ${proc.procedure}\n`;
        exportContent += `   CPT CODE: ${proc.cptCode}\n`;
        exportContent += `   DIAGNOSIS: ${proc.condition}\n`;
        exportContent += `   JUSTIFICATION: ${proc.justification}\n\n`;
      });
    }

    // Summary
    if (exportOptions.includeSections.summary) {
      exportContent += `CLINICAL SUMMARY:\n`;
      exportContent += `This note documents a comprehensive orthopedic evaluation with structured `;
      exportContent += `documentation including examination findings, diagnostic impressions, and treatment plans. `;
      if (rfaData?.detectedProcedures?.length) {
        exportContent += `Authorization requests have been generated for ${rfaData.detectedProcedures.length} procedure(s).`;
      }
      exportContent += `\n\n`;
    }

    // EMR-specific formatting
    if (exportOptions.emrFormat !== 'generic') {
      exportContent += `EMR INTEGRATION NOTES (${exportOptions.emrFormat.toUpperCase()}):\n`;
      exportContent += `- Import this note into the appropriate encounter\n`;
      exportContent += `- Verify patient demographics match\n`;
      exportContent += `- Review and sign the documentation\n`;
      if (rfaData?.detectedProcedures?.length) {
        exportContent += `- Submit RFA sections to insurance portal\n`;
      }
      exportContent += `\n`;
    }

    return exportContent;
  };

  const generatePDF = (content: string, fileName: string) => {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const pageHeight = pdf.internal.pageSize.height;
    const margin = 20;
    const maxLineWidth = pageWidth - (margin * 2);
    
    // Header section
    pdf.setFontSize(18);
    pdf.setFont("helvetica", "bold");
    pdf.text("MEDICAL TRANSCRIPTION", pageWidth / 2, margin + 15, { align: 'center' });
    
    // Patient and session info box
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");
    let yPosition = margin + 35;
    
    // Draw info box
    pdf.rect(margin, yPosition - 5, pageWidth - (margin * 2), 25);
    
    const timestamp = new Date().toLocaleString();
    pdf.text(`Generated: ${timestamp}`, margin + 5, yPosition + 5);
    
    if (patientName) {
      pdf.text(`Patient: ${patientName}`, margin + 5, yPosition + 12);
    }
    
    if (sessionId) {
      pdf.text(`Session ID: ${sessionId}`, margin + 5, yPosition + 19);
    }
    
    yPosition += 35;
    
    // Process content sections
    const sections = content.split('\n\n');
    
    sections.forEach((section) => {
      if (!section.trim()) return;
      
      // Check if new page needed
      if (yPosition > pageHeight - 40) {
        pdf.addPage();
        yPosition = margin + 20;
      }
      
      const lines = section.split('\n');
      const firstLine = lines[0];
      
      // Handle section headers (all caps or ending with colon)
      if (firstLine.includes(':') || firstLine === firstLine.toUpperCase()) {
        pdf.setFontSize(12);
        pdf.setFont("helvetica", "bold");
        
        // Add background for section headers
        if (firstLine.includes('REQUEST FOR AUTHORIZATION') || firstLine.includes('RFA')) {
          pdf.setFillColor(255, 240, 220); // Light orange background for RFA
          pdf.rect(margin, yPosition - 2, pageWidth - (margin * 2), 8, 'F');
        } else {
          pdf.setFillColor(240, 240, 240); // Light gray background
          pdf.rect(margin, yPosition - 2, pageWidth - (margin * 2), 8, 'F');
        }
        
        pdf.text(firstLine, margin + 3, yPosition + 3);
        yPosition += 12;
        
        // Reset for content
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        
        // Add remaining lines of the section
        lines.slice(1).forEach((line) => {
          if (yPosition > pageHeight - margin) {
            pdf.addPage();
            yPosition = margin + 20;
          }
          
          // Handle CPT codes and important info
          if (line.includes('CPT') || line.includes('DIAGNOSIS') || line.includes('JUSTIFICATION')) {
            pdf.setFont("helvetica", "bold");
            const splitLines = pdf.splitTextToSize(line, maxLineWidth);
            splitLines.forEach((splitLine: string) => {
              pdf.text(splitLine, margin + 10, yPosition);
              yPosition += 6;
            });
            pdf.setFont("helvetica", "normal");
          } else {
            const splitLines = pdf.splitTextToSize(line, maxLineWidth - 10);
            splitLines.forEach((splitLine: string) => {
              pdf.text(splitLine, margin + 10, yPosition);
              yPosition += 5;
            });
          }
        });
        
        yPosition += 5; // Extra space after section
      } else {
        // Regular content
        const splitLines = pdf.splitTextToSize(section, maxLineWidth);
        splitLines.forEach((line: string) => {
          if (yPosition > pageHeight - margin) {
            pdf.addPage();
            yPosition = margin + 20;
          }
          pdf.text(line, margin, yPosition);
          yPosition += 5;
        });
        yPosition += 3;
      }
    });
    
    // Add footer with timestamp and page numbers
    const pageCount = (pdf as any).internal.pages.length - 1;
    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setFont("helvetica", "normal");
      
      // Footer line
      pdf.line(margin, pageHeight - 20, pageWidth - margin, pageHeight - 20);
      
      // Page number and generation info
      pdf.text(`Page ${i} of ${pageCount}`, pageWidth - margin - 30, pageHeight - 12);
      pdf.text(`Generated by OrthoPal AI - ${new Date().toLocaleDateString()}`, margin, pageHeight - 12);
    }
    
    pdf.save(`${fileName}.pdf`);
  };

  const handleExport = async () => {
    setIsExporting(true);
    
    try {
      const exportContent = generateExportContent();
      const fileName = `medical-note-${sessionId || 'draft'}-${Date.now()}`;
      
      if (exportOptions.format === 'txt') {
        // Plain text export
        const blob = new Blob([exportContent], { type: 'text/plain' });
        downloadFile(blob, `${fileName}.txt`);
      } else if (exportOptions.format === 'pdf') {
        // Generate proper PDF
        generatePDF(exportContent, fileName);
      } else if (exportOptions.format === 'docx') {
        // For now, export as rich text format
        const blob = new Blob([exportContent], { type: 'application/rtf' });
        downloadFile(blob, `${fileName}.rtf`);
      } else if (exportOptions.format === 'hl7' || exportOptions.format === 'fhir') {
        // FHIR format
        const fhirDocument = generateFHIRDocument(exportContent);
        const blob = new Blob([JSON.stringify(fhirDocument, null, 2)], { type: 'application/json' });
        downloadFile(blob, `${fileName}.json`);
      }

      toast({
        title: "Export Complete",
        description: `Medical note exported as ${exportOptions.format.toUpperCase()} format`
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Unable to export the medical note. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsExporting(false);
    }
  };

  const downloadFile = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const generateFHIRDocument = (content: string) => {
    return {
      resourceType: "DocumentReference",
      id: sessionId?.toString() || "draft",
      status: "current",
      type: {
        coding: [{
          system: "http://loinc.org",
          code: "11506-3",
          display: "Progress note"
        }]
      },
      subject: {
        display: patientName || "Patient"
      },
      date: new Date().toISOString(),
      content: [{
        attachment: {
          contentType: "text/plain",
          data: btoa(content)
        }
      }]
    };
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center">
          <i className="fas fa-download mr-2"></i>
          Enhanced Export
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm font-medium text-gray-700">Export Format</label>
          <Select value={exportOptions.format} onValueChange={(value: any) => 
            setExportOptions(prev => ({ ...prev, format: value }))
          }>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {formatOptions.map(option => (
                <SelectItem key={option.value} value={option.value}>
                  <div className="flex items-center">
                    <i className={`${option.icon} mr-2`}></i>
                    {option.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700">EMR Compatibility</label>
          <Select value={exportOptions.emrFormat} onValueChange={(value: any) => 
            setExportOptions(prev => ({ ...prev, emrFormat: value }))
          }>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {emrFormats.map(emr => (
                <SelectItem key={emr.value} value={emr.value}>
                  {emr.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 mb-2 block">Include Sections</label>
          <div className="space-y-2">
            {Object.entries(exportOptions.includeSections).map(([key, value]) => (
              <div key={key} className="flex items-center space-x-2">
                <Checkbox
                  id={key}
                  checked={value}
                  onCheckedChange={(checked) => 
                    setExportOptions(prev => ({
                      ...prev,
                      includeSections: { ...prev.includeSections, [key]: checked as boolean }
                    }))
                  }
                />
                <label htmlFor={key} className="text-sm capitalize">
                  {key === 'soap' ? 'SOAP Note' : 
                   key === 'rfa' ? 'RFA Section' : 
                   key === 'rawTranscript' ? 'Raw Transcript' : 
                   'Summary'}
                </label>
              </div>
            ))}
          </div>
        </div>

        {rfaData?.detectedProcedures?.length > 0 && (
          <div className="p-2 bg-orange-50 border border-orange-200 rounded">
            <Badge variant="secondary" className="mb-1">
              {rfaData.detectedProcedures.length} RFA(s) Ready
            </Badge>
            <p className="text-xs text-orange-700">
              Authorization requests will be formatted for easy EMR import
            </p>
          </div>
        )}

        <Button 
          onClick={handleExport}
          disabled={isExporting || !content}
          className="w-full"
        >
          {isExporting ? (
            <>
              <i className="fas fa-spinner fa-spin mr-2"></i>
              Exporting...
            </>
          ) : (
            <>
              <i className="fas fa-download mr-2"></i>
              Export Medical Note
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}