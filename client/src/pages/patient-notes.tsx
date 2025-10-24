import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { usePatient } from "@/contexts/PatientContext";
import { type Patient, type TranscriptionSession, type Transcription, type SoapNote } from "@shared/schema";
import { formatDistanceToNow } from "date-fns";
import Sidebar from "@/components/sidebar";
import { PhysicalExamDisplay } from "@/components/physical-exam-display";
import RFAForm from "../components/rfa-form";
import PatientHistorySummary from "@/components/patient-history-summary";
import SoapNoteEditor from "@/components/soap-note-editor";
import SOAPProofreader from "@/components/soap-proofreader";
import RFAApprovalAnalyzer from "@/components/rfa-approval-analyzer";
import { OutcomePrediction } from "@/components/outcome-prediction";
import { OutcomeLogger } from "@/components/outcome-logger";
import jsPDF from "jspdf";

interface SessionWithPatient extends TranscriptionSession {
  patient?: Patient;
  transcription?: Transcription;
  soapNote?: SoapNote;
}

// Visit type and category definitions
const VISIT_TYPES = [
  { value: "initial_consultation", label: "Initial Consultation", icon: "fas fa-plus-circle" },
  { value: "follow_up", label: "Follow-Up Visit", icon: "fas fa-calendar-check" },
  { value: "re_evaluation", label: "Re-evaluation", icon: "fas fa-search-plus" },
  { value: "post_surgical", label: "Post-Surgical", icon: "fas fa-user-md" },
  { value: "workers_comp", label: "Workers' Compensation", icon: "fas fa-hard-hat" },
  { value: "personal_injury", label: "Personal Injury", icon: "fas fa-ambulance" },
  { value: "second_opinion", label: "Second Opinion", icon: "fas fa-stethoscope" },
  { value: "emergency", label: "Emergency", icon: "fas fa-exclamation-triangle" }
];

const VISIT_CATEGORIES = [
  { value: "general", label: "General Orthopedic", icon: "fas fa-bone" },
  { value: "cervical", label: "Cervical Spine", icon: "fas fa-head-side-virus" },
  { value: "lumbar", label: "Lumbar Spine", icon: "fas fa-spine" },
  { value: "shoulder", label: "Shoulder", icon: "fas fa-arm" },
  { value: "knee", label: "Knee", icon: "fas fa-walking" },
  { value: "hip", label: "Hip", icon: "fas fa-pelvis" },
  { value: "ankle", label: "Ankle/Foot", icon: "fas fa-shoe-prints" },
  { value: "hand", label: "Hand/Wrist", icon: "fas fa-hand" },
  { value: "elbow", label: "Elbow", icon: "fas fa-hand-point-right" },
  { value: "spine", label: "General Spine", icon: "fas fa-vertebrae" },
  { value: "extremity", label: "Extremity", icon: "fas fa-arms" }
];

export default function PatientNotes() {
  const { selectedPatient } = usePatient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSession, setSelectedSession] = useState<SessionWithPatient | null>(null);
  const [editingNote, setEditingNote] = useState("");
  const [generatedSOAPNote, setGeneratedSOAPNote] = useState("");
  const [clinicalAnalysis, setClinicalAnalysis] = useState<any>(null);
  const [physicalExamAnalysis, setPhysicalExamAnalysis] = useState<any[]>([]);
  const [standardizedExamDocumentation, setStandardizedExamDocumentation] = useState<string>("");
  const [showRFAModal, setShowRFAModal] = useState(false);
  const [billingEvaluation, setBillingEvaluation] = useState<any>(null);
  const [isRefreshingBilling, setIsRefreshingBilling] = useState(false);
  const [isEnhancingSOAP, setIsEnhancingSOAP] = useState(false);
  const [visitTypeFilter, setVisitTypeFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [selectedExportFormat, setSelectedExportFormat] = useState<'docx' | 'pdf'>('docx');
  const [selectedHeaders, setSelectedHeaders] = useState<string[]>([
    'chiefComplaint',
    'historyOfPresentIllness',
    'pastMedicalHistory',
    'subjective',
    'objective',
    'physicalExamination',
    'imaging',
    'pertinentNegatives',
    'assessment',
    'primaryDiagnosis',
    'secondaryDiagnoses',
    'plan',
    'medications',
    'procedures',
    'cptCodes',
    'emLevel'
  ]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch only sessions for the selected patient
  const { data: sessions = [], isLoading } = useQuery<SessionWithPatient[]>({
    queryKey: ["/api/sessions/recent", selectedPatient?.id],
    queryFn: async () => {
      if (!selectedPatient?.id) return [];
      const response = await apiRequest("GET", "/api/sessions/recent?limit=50");
      const allSessions = await response.json();
      
      // Filter to only show sessions for the selected patient
      const patientSessions = allSessions.filter(
        (session: SessionWithPatient) => session.patientId === selectedPatient.id
      );
      
      console.log(`Patient Notes: Showing ${patientSessions.length} sessions for patient ${selectedPatient.name}`);
      
      return patientSessions;
    },
    enabled: !!selectedPatient?.id
  });

  // Filter sessions by search term, visit type and category (for current patient only)
  const filteredSessions = sessions.filter(session => {
    const matchesSearch = !searchTerm || 
      session.procedure.toLowerCase().includes(searchTerm.toLowerCase()) ||
      session.chiefComplaint?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesVisitType = visitTypeFilter === "all" || session.visitType === visitTypeFilter;
    const matchesCategory = categoryFilter === "all" || session.visitCategory === categoryFilter;
    
    return matchesSearch && matchesVisitType && matchesCategory;
  });

  // Get patient visit history for selected patient
  const { data: patientHistory = [] } = useQuery({
    queryKey: ["/api/patients", selectedPatient?.id, "history"],
    queryFn: async () => {
      if (!selectedPatient?.id) return [];
      const response = await apiRequest("GET", `/api/patients/${selectedPatient.id}/history`);
      return response.json();
    },
    enabled: !!selectedPatient?.id
  });

  // Mutation to update transcription content
  const updateNoteMutation = useMutation({
    mutationFn: async ({ sessionId, content }: { sessionId: string; content: string }) => {
      console.log('Updating transcription for session:', sessionId);
      console.log('New content length:', content.length);
      
      return apiRequest("PATCH", `/api/sessions/${sessionId}`, {
        transcription: {
          rawTranscript: content,
          content: content,
          medicallyEnhanced: content
        }
      });
    },
    onSuccess: () => {
      console.log('Transcription updated successfully');
      toast({
        title: "Transcription Saved",
        description: "Your manual edits have been saved successfully.",
        variant: "default"
      });
      // Refresh the sessions list to show updated content
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sessions", selectedSession?.id] });
    },
    onError: (error) => {
      console.error('Failed to update transcription:', error);
      toast({
        title: "Save Failed", 
        description: "Unable to save your transcription edits. Please try again.",
        variant: "destructive"
      });
    }
  });

  const generateAdvancedSOAPNote = useMutation({
    mutationFn: async ({ sessionId, rawTranscript }: { sessionId: string; rawTranscript: string }) => {
      if (!rawTranscript || rawTranscript.trim().length < 20) {
        throw new Error("Please provide more content before generating a SOAP note");
      }

      const response = await apiRequest("POST", "/api/transcriptions/advanced", {
        rawTranscript,
        sessionId,
        patientId: selectedSession?.patientId || selectedSession?.patient?.id || "unknown",
        procedureType: selectedSession?.procedure || "General Orthopedic",
        isAmbientMode: false
      });
      return response.json();
    },
    onSuccess: (data) => {
      console.log('Advanced AI SOAP note generated:', data);
      console.log('Full response data:', JSON.stringify(data, null, 2));
      
      // Update the dedicated SOAP note state with any available SOAP content
      const soapContent = data.soapNote || data.structuredNote || data.medicalNote || data.content;
      
      if (soapContent) {
        console.log('Setting generated SOAP note with content:', soapContent.substring(0, 200) + '...');
        setGeneratedSOAPNote(soapContent);
        
        // Store clinical analysis data
        setClinicalAnalysis({
          clinicalAnalysis: data.clinicalAnalysis,
          pertinentNegatives: data.pertinentNegatives || [],
          icdCodes: data.icdCodes || [],
          cptCodes: data.cptCodes || [],
          redFlags: data.redFlags || [],
          aiSuggestions: data.aiSuggestions || [],
          qualityMetrics: data.qualityMetrics || {}
        });
        
        // Store physical exam analysis data
        setPhysicalExamAnalysis(data.physicalExamAnalysis || []);
        setStandardizedExamDocumentation(data.standardizedExamDocumentation || "");
        
        // Force update the session to show the new SOAP note immediately
        if (selectedSession) {
          const updatedSession: SessionWithPatient = {
            ...selectedSession,
            transcription: {
              id: selectedSession.transcription?.id || crypto.randomUUID(),
              sessionId: selectedSession.id,
              rawTranscript: selectedSession.transcription?.rawTranscript || "",
              content: soapContent,
              medicallyEnhanced: soapContent,
              isFinalized: true,
              createdAt: selectedSession.transcription?.createdAt || new Date(),
              updatedAt: new Date()
            }
          };
          setSelectedSession(updatedSession);
          console.log('Updated selected session with SOAP note');
        }
        
        // Immediately refresh the sessions list and current session to show updated data
        queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
        queryClient.invalidateQueries({ queryKey: ["/api/sessions", selectedSession?.id] });
        
        toast({
          title: "✅ SOAP NOTE GENERATED SUCCESSFULLY!",
          description: `Generated ${soapContent.length} characters of SOAP content. Check the green card above.`,
          variant: "default"
        });
        
        // Force re-render by updating a dummy state
        setEditingNote(prev => prev + "");
      } else {
        console.error('NO SOAP NOTE CONTENT FOUND IN RESPONSE:', data);
        toast({
          title: "SOAP Note Generation Issue",
          description: "AI processed the request but no SOAP content was returned. Check console logs.",
          variant: "destructive"
        });
      }

      // Save the generated SOAP note to the session
      if (selectedSession?.id && data.soapNote) {
        // Update the session with the SOAP note content
        apiRequest("PATCH", `/api/sessions/${selectedSession.id}`, {
          transcription: {
            content: data.soapNote,
            rawTranscript: selectedSession.transcription?.rawTranscript || "",
          },
          status: "completed"
        }).then(() => {
          console.log('SOAP note saved to session');
          queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
        }).catch(console.error);

        // Also save as a separate SOAP note record
        apiRequest("POST", "/api/soap-notes", {
          sessionId: selectedSession.id,
          patientId: selectedSession.patientId || null,
          userId: 'default-user',
          structuredNote: data.soapNote,
          originalTranscript: selectedSession.transcription?.rawTranscript || "",
          subjective: data.subjective || "",
          objective: data.objective || "", 
          assessment: data.assessment || "",
          plan: data.plan || "",
          chiefComplaint: data.chiefComplaint || "",
          confidence: 85,
          isFinalized: true
        }).catch((error) => {
          console.error('Failed to save SOAP note:', error);
          // Don't throw error as the main functionality still works
        });
      }

      // Clear billing evaluation so stale analysis isn't shown
      setBillingEvaluation(null);

      toast({
        title: "AI SOAP Note Generated Successfully",
        description: "Advanced medical note with clinical intelligence created and saved to session."
      });
    },
    onError: (error) => {
      console.error('SOAP note generation error:', error);
      const errorMessage = error instanceof Error ? error.message : "Unable to generate SOAP note. Please try again.";
      toast({
        title: "SOAP Note Generation Failed",
        description: errorMessage,
        variant: "destructive"
      });
    }
  });

  // Alias for backward compatibility
  const generateSoapNoteMutation = generateAdvancedSOAPNote;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-600';
      case 'recording': return 'bg-red-100 text-red-600';
      case 'paused': return 'bg-yellow-100 text-yellow-600';
      case 'draft': return 'bg-blue-100 text-blue-600';
      default: return 'bg-gray-100 text-black';
    }
  };

  // Robust date parsing function to handle different date formats
  const parseSessionDate = (dateValue: any) => {
    if (!dateValue) return null;
    
    try {
      // Handle Firebase Timestamp (has seconds property)
      if (typeof dateValue === 'object' && dateValue.seconds) {
        return new Date(dateValue.seconds * 1000);
      }
      
      // Handle ISO string or number timestamp
      const date = new Date(dateValue);
      if (!isNaN(date.getTime())) {
        return date;
      }
      
      return null;
    } catch (error) {
      console.warn('Failed to parse date:', dateValue, error);
      return null;
    }
  };

  // Format date for display
  const formatSessionDate = (dateValue: any) => {
    const date = parseSessionDate(dateValue);
    return date ? date.toLocaleDateString() : 'Date not available';
  };

  const handleViewNote = async (session: SessionWithPatient) => {
    try {
      const response = await apiRequest("GET", `/api/sessions/${session.id}`);
      const fullSession = await response.json();
      setSelectedSession(fullSession);
      
      // Clear previous patient's clinical analysis data to prevent stale data from showing
      setPhysicalExamAnalysis([]);
      setStandardizedExamDocumentation("");
      setClinicalAnalysis(null);
      setBillingEvaluation(null);
      
      // Set raw transcription content (separate from SOAP note)
      const rawContent = fullSession.transcription?.rawTranscript || fullSession.transcription?.content || "No transcription content available.";
      setEditingNote(rawContent);
      
      // Check for SOAP note content in the proper order of priority
      let soapContent = "";
      
      // First check if there's a dedicated SOAP note
      if (fullSession.soapNote) {
        // Use the structured note from the dedicated SOAP note
        soapContent = fullSession.soapNote.structuredNote || 
                     fullSession.soapNote.chiefComplaint || 
                     `SUBJECTIVE:\n${fullSession.soapNote.subjective || ""}\n\nOBJECTIVE:\n${fullSession.soapNote.objective || ""}\n\nASSESSMENT:\n${fullSession.soapNote.assessment || ""}\n\nPLAN:\n${fullSession.soapNote.plan || ""}`;
        console.log('Found dedicated SOAP note:', !!fullSession.soapNote);
      } 
      // Then check if transcription has SOAP structure
      else if (hasSOAPStructure(fullSession.transcription?.content || "")) {
        soapContent = fullSession.transcription?.content || "";
        console.log('Found SOAP structure in transcription');
      }
      
      // Also try the session data we already have (from the list view)
      if (!soapContent && session.soapNote) {
        soapContent = session.soapNote.structuredNote || 
                     session.soapNote.chiefComplaint || 
                     `SUBJECTIVE:\n${session.soapNote.subjective || ""}\n\nOBJECTIVE:\n${session.soapNote.objective || ""}\n\nASSESSMENT:\n${session.soapNote.assessment || ""}\n\nPLAN:\n${session.soapNote.plan || ""}`;
        console.log('Using SOAP note from session list data');
      }
      
      // Also check transcription from session list data
      if (!soapContent && hasSOAPStructure(session.transcription?.content || "")) {
        soapContent = session.transcription?.content || "";
        console.log('Using SOAP structure from session list transcription');
      }
      
      setGeneratedSOAPNote(soapContent);
      
      console.log('Final SOAP detection:', {
        hasFullSessionSoapNote: !!fullSession.soapNote,
        hasSessionSoapNote: !!session.soapNote,
        hasSOAPStructure: hasSOAPStructure(fullSession.transcription?.content || ""),
        finalSOAPContent: soapContent.length,
        soapPreview: soapContent.substring(0, 200) + '...'
      });
      
    } catch (error) {
      console.error('Error in handleViewNote:', error);
      toast({
        title: "Error",
        description: "Failed to load note details.",
        variant: "destructive"
      });
    }
  };

  // Check if content has SOAP structure
  const hasSOAPStructure = (content: string) => {
    if (!content) return false;
    const soapKeywords = ['Chief Complaint', 'History of Present Illness', 'Physical Examination', 'Assessment', 'Plan'];
    return soapKeywords.some(keyword => content.includes(keyword));
  };

  // Extract AI suggestions from SOAP note
  const extractAISuggestions = (content: string) => {
    const lines = content.split('\n');
    const suggestions: string[] = [];
    let inAISection = false;
    let inRecommendations = false;
    
    for (const line of lines) {
      if (line.includes('AI Clinical Suggestions and Analysis')) {
        inAISection = true;
        continue;
      }
      
      if (inAISection && line.startsWith('######')) {
        break; // End of AI section
      }
      
      if (inAISection) {
        if (line.includes('AI-Generated Recommendations')) {
          inRecommendations = true;
          continue;
        }
        
        if (line.includes('Comprehensive MTUS Compliance Analysis')) {
          inRecommendations = false;
          continue;
        }
        
        if (inRecommendations && line.startsWith('- ')) {
          suggestions.push(line.substring(2).trim());
        }
      }
    }
    
    return suggestions;
  };

  // Track added suggestions to prevent duplicates and remove buttons
  const [addedSuggestions, setAddedSuggestions] = useState<Set<string>>(new Set());
  
  // SOAP note regeneration state
  const [regenerationRequest, setRegenerationRequest] = useState("");
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [recognition, setRecognition] = useState<SpeechRecognition | null>(null);
  const [isEditingAINote, setIsEditingAINote] = useState(false);
  const [editedSOAPNote, setEditedSOAPNote] = useState("");

  // Save manually edited SOAP note
  const saveEditedSOAPNote = async () => {
    if (!selectedSession || !editedSOAPNote) return;

    try {
      // 1. Update session transcription
      await apiRequest("PATCH", `/api/sessions/${selectedSession.id}`, {
        transcription: {
          ...selectedSession.transcription,
          content: editedSOAPNote,
          medicallyEnhanced: editedSOAPNote
        }
      });

      // 2. Update or create SOAP note record
      try {
        const soapNoteResponse = await apiRequest("GET", `/api/soap-notes/session/${selectedSession.id}`);
        if (soapNoteResponse.ok) {
          // Update existing SOAP note
          const soapNote = await soapNoteResponse.json();
          await apiRequest("PATCH", `/api/soap-notes/${soapNote.id}`, {
            structuredNote: editedSOAPNote
          });
        } else {
          // Create new SOAP note record
          await apiRequest("POST", "/api/soap-notes", {
            sessionId: selectedSession.id,
            patientId: selectedSession.patientId || selectedSession.patient?.id || null,
            structuredNote: editedSOAPNote,
            originalTranscript: selectedSession.transcription?.rawTranscript || "",
            subjective: "",
            objective: "",
            assessment: "",
            plan: "",
            chiefComplaint: "",
            confidence: 85,
            isFinalized: true
          });
        }
      } catch (soapError) {
        console.error('Error managing SOAP note record:', soapError);
      }

      // Update local state
      setGeneratedSOAPNote(editedSOAPNote);
      setIsEditingAINote(false);

      toast({
        title: "SOAP Note Saved",
        description: "Your changes have been saved permanently.",
      });

      // Refresh all related queries
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
    } catch (error) {
      toast({
        title: "Save Failed",
        description: "Could not save your changes. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Export SOAP note as DOCX or PDF
  const handleExportSOAPNote = async (format: 'docx' | 'pdf') => {
    if (!selectedSession) return;

    try {
      // Get SOAP note ID from the session
      const soapNoteResponse = await apiRequest("GET", `/api/soap-notes/session/${selectedSession.id}`);
      
      if (!soapNoteResponse.ok) {
        toast({
          title: "Export Failed",
          description: "No SOAP note found for this session.",
          variant: "destructive"
        });
        return;
      }

      const soapNote = await soapNoteResponse.json();

      // Call the export API with selected headers
      const response = await fetch(`/api/soap-notes/${soapNote.id}/export/${format}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ headers: selectedHeaders }),
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      // Download the file
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `soap-note-${soapNote.id}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Export Successful",
        description: `SOAP note exported as ${format.toUpperCase()}`,
      });

      setIsExportDialogOpen(false);
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Could not export SOAP note. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Add AI suggestion to main SOAP note as regular text
  const addSuggestionToSOAP = async (suggestion: string) => {
    if (!selectedSession) return;
    
    // Find the Assessment and Plan section and add the suggestion
    const lines = generatedSOAPNote.split('\n');
    const assessmentIndex = lines.findIndex(line => line.includes('Assessment and Plan'));
    
    if (assessmentIndex !== -1) {
      // Insert the suggestion after the clinical reasoning paragraph, before the plan
      let insertIndex = assessmentIndex + 1;
      
      // Skip to after the clinical reasoning paragraph
      while (insertIndex < lines.length && !lines[insertIndex].startsWith('- Plan:')) {
        insertIndex++;
      }
      
      // Add as regular text, not a plan item
      const newLine = `\n**Doctor's Additional Consideration:** ${suggestion}`;
      lines.splice(insertIndex, 0, newLine);
      
      const updatedSOAP = lines.join('\n');
      setGeneratedSOAPNote(updatedSOAP);
      
      // Mark this suggestion as added
      setAddedSuggestions(prev => new Set([...prev, suggestion]));
      
      // Update both the session transcription AND the SOAP note record
      try {
        // 1. Update session transcription
        await apiRequest("PATCH", `/api/sessions/${selectedSession.id}`, {
          transcription: {
            ...selectedSession.transcription,
            content: updatedSOAP,
            medicallyEnhanced: updatedSOAP
          }
        });

        // 2. Update or create SOAP note record
        try {
          const soapNoteResponse = await apiRequest("GET", `/api/soap-notes/session/${selectedSession.id}`);
          if (soapNoteResponse.ok) {
            const soapNote = await soapNoteResponse.json();
            
            // Update the assessment section with the new suggestion (null-guard existing assessment)
            const currentAssessment = soapNote.assessment || "";
            const assessmentText = currentAssessment + `\n\n**Doctor's Additional Consideration:** ${suggestion}`;
            
            await apiRequest("PATCH", `/api/soap-notes/${soapNote.id}`, {
              assessment: assessmentText,
              structuredNote: updatedSOAP
            });
          } else {
            // Create new SOAP note record
            await apiRequest("POST", "/api/soap-notes", {
              sessionId: selectedSession.id,
              patientId: selectedSession.patientId || selectedSession.patient?.id || null,
              structuredNote: updatedSOAP,
              originalTranscript: selectedSession.transcription?.rawTranscript || "",
              subjective: "",
              objective: "",
              assessment: `**Doctor's Additional Consideration:** ${suggestion}`,
              plan: "",
              chiefComplaint: "",
              confidence: 85,
              isFinalized: true
            });
          }
        } catch (soapError) {
          console.error('Error managing SOAP note record:', soapError);
        }
        
        toast({
          title: "Suggestion Added",
          description: "AI recommendation has been incorporated and saved permanently.",
        });
        
        // Refresh all related queries
        queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
        queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to save the updated SOAP note.",
          variant: "destructive"
        });
      }
    }
  };

  // Render SOAP note with interactive buttons for AI suggestions
  const renderSOAPNoteWithButtons = (content: string) => {
    const suggestions = extractAISuggestions(content);
    
    return content.split('\n').map((line, index) => {
      // Handle headers
      if (line.startsWith('######')) {
        const headerText = line.replace('######', '').trim();
        return (
          <h6 key={index} className="font-bold text-slate-900 text-lg mb-3 mt-5 border-b-2 border-slate-300 pb-2">
            {headerText}
          </h6>
        );
      }
      
      // Handle bold text
      if (line.startsWith('**') && line.endsWith('**')) {
        return (
          <strong key={index} className="font-bold text-slate-900 block mt-3 mb-2 text-base">
            {line.replace(/\*\*/g, '')}
          </strong>
        );
      }
      
      // Handle italic text with colons
      if (line.startsWith('*') && line.endsWith(':*')) {
        return (
          <em key={index} className="font-semibold text-slate-800 block mt-2 mb-1">
            {line.replace(/\*/g, '')}
          </em>
        );
      }
      
      // Handle AI suggestions with buttons (only show button if not already added)
      if (line.startsWith('- ') && suggestions.some(s => line.includes(s.substring(0, 30)))) {
        const suggestion = line.substring(2);
        const isAlreadyAdded = addedSuggestions.has(suggestion);
        
        return (
          <div key={index} className="ml-4 mb-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex justify-between items-start gap-3">
              <div className="text-slate-900 flex-1 text-base leading-relaxed font-medium">
                • {suggestion}
              </div>
              {!isAlreadyAdded && (
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0 text-xs px-2 py-1 h-auto border-green-300 text-green-700 hover:bg-green-50"
                  onClick={() => addSuggestionToSOAP(suggestion)}
                >
                  Add to Note
                </Button>
              )}
              {isAlreadyAdded && (
                <div className="shrink-0 text-xs px-2 py-1 text-green-600 font-medium">
                  ✓ Added
                </div>
              )}
            </div>
          </div>
        );
      }
      
      // Handle regular bullet points
      if (line.startsWith('- ')) {
        return (
          <div key={index} className="ml-4 mb-2 text-slate-900 font-medium text-base">
            • {line.substring(2)}
          </div>
        );
      }
      
      // Handle regular text with better readability
      if (line.trim()) {
        return (
          <p key={index} className="mb-2 text-slate-900 leading-relaxed text-base font-medium">
            {line}
          </p>
        );
      }
      
      // Handle empty lines
      return <br key={index} />;
    });
  };

  // Enhanced billing evaluation with detailed clinical analysis
  const renderEnhancedBillingEvaluation = (evaluation: any) => {
    if (!evaluation) {
      return (
        <div className="text-sm text-purple-700">
          Click "Reassess" to get enhanced billing evaluation
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {/* Current Billing Level */}
        <div className="p-3 bg-white border border-purple-200 rounded-lg">
          <div className="flex justify-between items-center">
            <span className="text-sm font-semibold text-black">Current Level:</span>
            <span className="font-bold text-black">{evaluation.currentLevel || "Level 3"}</span>
          </div>
          {evaluation.suggestedLevel && evaluation.suggestedLevel !== evaluation.currentLevel && (
            <div className="flex justify-between items-center mt-1">
              <span className="text-sm font-semibold text-black">Suggested Level:</span>
              <span className="font-bold text-black">{evaluation.suggestedLevel}</span>
            </div>
          )}
          <p className="text-xs text-black font-medium mt-1">{evaluation.justification}</p>
        </div>

        {/* Primary Condition */}
        {evaluation.primaryCondition && (
          <div className="p-3 bg-white border border-purple-200 rounded-lg">
            <h4 className="text-sm font-semibold text-black mb-2">Primary Condition:</h4>
            <p className="text-sm text-black font-medium">{evaluation.primaryCondition}</p>
          </div>
        )}

        {/* Common Missed Symptoms */}
        {evaluation.commonMissedSymptoms && evaluation.commonMissedSymptoms.length > 0 && (
          <div className="p-3 bg-white border border-red-200 rounded-lg">
            <h4 className="text-sm font-semibold text-black mb-2">Symptoms You May Have Missed:</h4>
            <ul className="text-sm text-black font-medium space-y-1">
              {evaluation.commonMissedSymptoms.map((symptom: string, index: number) => (
                <li key={index}>• {symptom}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Detailed Physical Exam Findings */}
        {evaluation.detailedPhysicalExamFindings && evaluation.detailedPhysicalExamFindings.length > 0 && (
          <div className="p-3 bg-white border border-blue-200 rounded-lg">
            <h4 className="text-sm font-semibold text-black mb-2">Physical Exam Details:</h4>
            <ul className="text-sm text-black font-medium space-y-1">
              {evaluation.detailedPhysicalExamFindings.map((finding: string, index: number) => (
                <li key={index}>• {finding}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Associated Conditions */}
        {evaluation.associatedConditions && evaluation.associatedConditions.length > 0 && (
          <div className="p-3 bg-white border border-yellow-200 rounded-lg">
            <h4 className="text-sm font-semibold text-black mb-2">Associated Conditions:</h4>
            <ul className="text-sm text-black font-medium space-y-1">
              {evaluation.associatedConditions.map((condition: string, index: number) => (
                <li key={index}>• {condition}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Functional Assessments */}
        {evaluation.functionalAssessments && evaluation.functionalAssessments.length > 0 && (
          <div className="p-3 bg-white border border-green-200 rounded-lg">
            <h4 className="text-sm font-semibold text-black mb-2">Functional Assessments:</h4>
            <ul className="text-sm text-black font-medium space-y-1">
              {evaluation.functionalAssessments.map((assessment: string, index: number) => (
                <li key={index}>• {assessment}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Clinical Pearls */}
        {evaluation.clinicalPearls && evaluation.clinicalPearls.length > 0 && (
          <div className="p-3 bg-white border border-indigo-200 rounded-lg">
            <h4 className="text-sm font-semibold text-black mb-2">Clinical Pearls:</h4>
            <ul className="text-sm text-black font-medium space-y-1">
              {evaluation.clinicalPearls.map((pearl: string, index: number) => (
                <li key={index}>💡 {pearl}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Revenue Impact */}
        {evaluation.revenueImpact && (
          <div className="p-3 bg-gradient-to-r from-green-100 to-emerald-100 border border-green-200 rounded-lg">
            <div className="flex justify-between items-center">
              <span className="text-sm font-semibold text-black">Revenue Impact:</span>
              <span className="font-bold text-black">{evaluation.revenueImpact}</span>
            </div>
          </div>
        )}

        {/* Billing Optimization Recommendations */}
        {evaluation.commonSymptomsYouMayHaveMissed && evaluation.commonSymptomsYouMayHaveMissed.length > 0 && (
          <div className="p-3 bg-gradient-to-r from-orange-100 to-amber-100 border border-orange-200 rounded-lg">
            <h4 className="text-sm font-semibold text-black mb-3 flex items-center">
              <i className="fas fa-lightbulb mr-2"></i>
              Billing Optimization Recommendations
            </h4>
            <div className="space-y-2">
              {evaluation.commonSymptomsYouMayHaveMissed.map((recommendation: string, index: number) => (
                <div key={index} className="flex items-start space-x-2 p-2 bg-white rounded border border-orange-200">
                  <div className="flex-1 text-sm text-black font-medium">
                    💡 {recommendation}
                  </div>
                  <Button
                    onClick={async () => {
                      if (!selectedSession || !generatedSOAPNote) {
                        toast({
                          title: "Cannot Add Recommendation",
                          description: "Please generate a SOAP note first",
                          variant: "destructive"
                        });
                        return;
                      }

                      try {
                        setIsEnhancingSOAP(true);
                        toast({
                          title: "Enhancing SOAP Note",
                          description: "AI is adding this recommendation to your SOAP note...",
                        });

                        const response = await apiRequest("POST", "/api/soap/enhance-with-recommendation", {
                          sessionId: selectedSession.id,
                          currentSOAPNote: generatedSOAPNote,
                          recommendation: recommendation
                        });

                        const data = await response.json();
                        
                        if (data.enhancedSOAPNote) {
                          setGeneratedSOAPNote(data.enhancedSOAPNote);

                          // Save enhanced SOAP note to database (both session and SOAP note record)
                          try {
                            // 1. Update session transcription
                            await apiRequest("PATCH", `/api/sessions/${selectedSession.id}`, {
                              transcription: {
                                ...selectedSession.transcription,
                                content: data.enhancedSOAPNote,
                                medicallyEnhanced: data.enhancedSOAPNote
                              }
                            });

                            // 2. Update or create SOAP note record
                            try {
                              const soapNoteResponse = await apiRequest("GET", `/api/soap-notes/session/${selectedSession.id}`);
                              if (soapNoteResponse.ok) {
                                const soapNote = await soapNoteResponse.json();
                                const currentObjective = soapNote.objective || "";
                                await apiRequest("PATCH", `/api/soap-notes/${soapNote.id}`, {
                                  structuredNote: data.enhancedSOAPNote,
                                  objective: currentObjective + `\n\n**Billing Optimization:** ${recommendation}`
                                });
                              } else {
                                // Create new SOAP note record
                                await apiRequest("POST", "/api/soap-notes", {
                                  sessionId: selectedSession.id,
                                  patientId: selectedSession.patientId || selectedSession.patient?.id || null,
                                  structuredNote: data.enhancedSOAPNote,
                                  originalTranscript: selectedSession.transcription?.rawTranscript || "",
                                  subjective: "",
                                  objective: `**Billing Optimization:** ${recommendation}`,
                                  assessment: "",
                                  plan: "",
                                  chiefComplaint: "",
                                  confidence: 85,
                                  isFinalized: true
                                });
                              }
                            } catch (soapError) {
                              console.error('Error managing SOAP note record:', soapError);
                            }

                            // Invalidate queries to refresh data
                            queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
                            queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
                          } catch (saveError) {
                            console.error('Failed to save enhanced SOAP note:', saveError);
                          }

                          toast({
                            title: "SOAP Note Enhanced!",
                            description: "The recommendation has been permanently saved and will increase billing potential.",
                          });

                          // Refresh billing evaluation after enhancement
                          setTimeout(async () => {
                            try {
                              const billingResponse = await apiRequest("POST", "/api/transcriptions/billing-evaluation", {
                                soapNote: data.enhancedSOAPNote,
                                sessionId: selectedSession.id
                              });
                              const billingData = await billingResponse.json();
                              if (billingData.billingAnalysis) {
                                setBillingEvaluation(billingData.billingAnalysis);
                              }
                            } catch (error) {
                              console.error("Failed to refresh billing evaluation:", error);
                            }
                          }, 1000);
                        }
                      } catch (error) {
                        console.error("Failed to enhance SOAP note:", error);
                        toast({
                          title: "Enhancement Failed",
                          description: "Could not add recommendation to SOAP note. Please try again.",
                          variant: "destructive"
                        });
                      } finally {
                        setIsEnhancingSOAP(false);
                      }
                    }}
                    disabled={isEnhancingSOAP}
                    size="sm"
                    variant="outline"
                    className="shrink-0 bg-green-500 hover:bg-green-600 text-white border-green-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    data-testid={`button-add-recommendation-${index}`}
                  >
                    {isEnhancingSOAP ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-1"></i>
                        Adding...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-plus mr-1"></i>
                        Add
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Documentation Gaps */}
        {evaluation.diagnosticConsiderations && evaluation.diagnosticConsiderations.length > 0 && (
          <div className="p-3 bg-gradient-to-r from-red-100 to-rose-100 border border-red-200 rounded-lg">
            <h4 className="text-sm font-medium text-red-800 mb-3 flex items-center">
              <i className="fas fa-exclamation-triangle mr-2"></i>
              Documentation Gaps to Address
            </h4>
            <div className="space-y-2">
              {evaluation.diagnosticConsiderations.map((gap: string, index: number) => (
                <div key={index} className="flex items-start space-x-2 p-2 bg-white rounded border border-red-200">
                  <div className="flex-1 text-xs text-black">
                    ⚠️ {gap}
                  </div>
                  <Button
                    onClick={async () => {
                      if (!selectedSession || !generatedSOAPNote) {
                        toast({
                          title: "Cannot Add Gap",
                          description: "Please generate a SOAP note first",
                          variant: "destructive"
                        });
                        return;
                      }

                      try {
                        setIsEnhancingSOAP(true);
                        toast({
                          title: "Enhancing SOAP Note",
                          description: "AI is addressing this documentation gap...",
                        });

                        const response = await apiRequest("POST", "/api/soap/enhance-with-recommendation", {
                          sessionId: selectedSession.id,
                          currentSOAPNote: generatedSOAPNote,
                          recommendation: `Address this gap: ${gap}`
                        });

                        const data = await response.json();
                        
                        if (data.enhancedSOAPNote) {
                          setGeneratedSOAPNote(data.enhancedSOAPNote);
                          toast({
                            title: "SOAP Note Enhanced!",
                            description: "The documentation gap has been addressed.",
                          });

                          // Refresh billing evaluation after enhancement
                          setTimeout(async () => {
                            try {
                              const billingResponse = await apiRequest("POST", "/api/transcriptions/billing-evaluation", {
                                soapNote: data.enhancedSOAPNote,
                                sessionId: selectedSession.id
                              });
                              const billingData = await billingResponse.json();
                              if (billingData.billingAnalysis) {
                                setBillingEvaluation(billingData.billingAnalysis);
                              }
                            } catch (error) {
                              console.error("Failed to refresh billing evaluation:", error);
                            }
                          }, 1000);
                        }
                      } catch (error) {
                        console.error("Failed to enhance SOAP note:", error);
                        toast({
                          title: "Enhancement Failed",
                          description: "Could not address documentation gap. Please try again.",
                          variant: "destructive"
                        });
                      } finally {
                        setIsEnhancingSOAP(false);
                      }
                    }}
                    disabled={isEnhancingSOAP}
                    size="sm"
                    variant="outline"
                    className="shrink-0 bg-blue-500 hover:bg-blue-600 text-white border-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    data-testid={`button-add-gap-${index}`}
                  >
                    {isEnhancingSOAP ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-1"></i>
                        Adding...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-plus mr-1"></i>
                        Add
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Evaluate SOAP note for billing level optimization
  const renderBillingEvaluation = (content: string) => {
    if (!content) {
      return (
        <div className="text-sm text-purple-700">
          Generate a SOAP note to see billing evaluation
        </div>
      );
    }

    const evaluationCriteria = [
      {
        name: "History of Present Illness",
        required: ["location", "quality", "severity", "duration", "timing", "context", "modifying factors", "associated signs"],
        found: [],
        level: "Extended HPI (4+ elements) required for Level 4-5"
      },
      {
        name: "Review of Systems",
        required: ["constitutional", "cardiovascular", "respiratory", "gastrointestinal", "genitourinary", "musculoskeletal", "skin", "neurological", "psychiatric", "endocrine", "hematologic", "allergic"],
        found: [],
        level: "Complete ROS (10+ systems) required for Level 5"
      },
      {
        name: "Physical Examination",
        required: ["constitutional", "cardiovascular", "respiratory", "gastrointestinal", "genitourinary", "musculoskeletal", "skin", "neurological", "psychiatric", "extremities"],
        found: [],
        level: "Comprehensive exam (8+ systems) required for Level 5"
      },
      {
        name: "Medical Decision Making",
        required: ["number of diagnoses", "amount of data", "risk of complications"],
        found: [],
        level: "High complexity required for Level 5"
      }
    ];

    // Simple evaluation logic
    const lines = content.toLowerCase().split('\n');
    
    evaluationCriteria.forEach(criteria => {
      criteria.required.forEach(element => {
        if (lines.some(line => line.includes(element))) {
          criteria.found.push(element);
        }
      });
    });

    const overallScore = evaluationCriteria.reduce((sum, criteria) => {
      return sum + (criteria.found.length / criteria.required.length);
    }, 0) / evaluationCriteria.length;

    const getBillingLevel = (score: number) => {
      if (score >= 0.8) return { level: "Level 5", color: "text-green-600", description: "Comprehensive visit" };
      if (score >= 0.6) return { level: "Level 4", color: "text-blue-600", description: "Detailed visit" };
      if (score >= 0.4) return { level: "Level 3", color: "text-yellow-600", description: "Expanded visit" };
      if (score >= 0.2) return { level: "Level 2", color: "text-orange-600", description: "Straightforward visit" };
      return { level: "Level 1", color: "text-red-600", description: "Problem focused" };
    };

    const billingInfo = getBillingLevel(overallScore);

    return (
      <div className="space-y-3">
        {/* Current Billing Level */}
        <div className="p-3 bg-white border border-purple-200 rounded-lg">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-purple-800">Estimated Billing Level:</span>
            <span className={`font-bold ${billingInfo.color}`}>{billingInfo.level}</span>
          </div>
          <p className="text-xs text-purple-600 mt-1">{billingInfo.description}</p>
        </div>

        {/* Completeness Score */}
        <div className="p-3 bg-white border border-purple-200 rounded-lg">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-purple-800">Documentation Completeness:</span>
            <span className="font-bold text-purple-700">{Math.round(overallScore * 100)}%</span>
          </div>
          <div className="w-full bg-purple-200 rounded-full h-2">
            <div 
              className="bg-purple-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${overallScore * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Missing Elements */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-purple-800">Missing for Higher Billing Level:</h4>
          {evaluationCriteria.map((criteria, index) => {
            const missingCount = criteria.required.length - criteria.found.length;
            if (missingCount > 0) {
              return (
                <div key={index} className="p-2 bg-white border border-purple-200 rounded text-xs">
                  <div className="font-medium text-purple-700 mb-1">{criteria.name}</div>
                  <div className="text-purple-600">
                    Missing {missingCount} of {criteria.required.length} elements
                  </div>
                  <div className="text-purple-500 text-xs mt-1">{criteria.level}</div>
                </div>
              );
            }
            return null;
          })}
        </div>

        {/* Quick Recommendations */}
        <div className="p-3 bg-white border border-purple-200 rounded-lg">
          <h4 className="text-sm font-medium text-purple-800 mb-2">Quick Billing Tips:</h4>
          <ul className="text-xs text-purple-600 space-y-1">
            {overallScore < 0.6 && (
              <>
                <li>• Document HPI with location, quality, severity, duration</li>
                <li>• Include review of systems (10+ for Level 5)</li>
                <li>• Comprehensive physical exam documentation</li>
              </>
            )}
            {overallScore >= 0.6 && overallScore < 0.8 && (
              <>
                <li>• Add more ROS systems for comprehensive documentation</li>
                <li>• Include risk assessment and complexity reasoning</li>
                <li>• Document medical decision making rationale</li>
              </>
            )}
            {overallScore >= 0.8 && (
              <li>• Excellent documentation supporting Level 5 billing</li>
            )}
          </ul>
        </div>
      </div>
    );
  };

  // Regenerate SOAP note with specific changes
  const regenerateSOAPWithChanges = async () => {
    if (!selectedSession || !regenerationRequest.trim()) return;
    
    setIsRegenerating(true);
    
    try {
      const response = await apiRequest("POST", "/api/transcriptions/regenerate-soap", {
        sessionId: selectedSession.id,
        originalTranscript: selectedSession.transcription?.rawTranscript || "",
        currentSOAPNote: generatedSOAPNote,
        changeRequest: regenerationRequest.trim()
      });
      
      const data = await response.json();
      
      if (data.soapNote) {
        // Update the SOAP note content
        setGeneratedSOAPNote(data.soapNote);
        
        // Update the session with new SOAP note
        await apiRequest("PATCH", `/api/sessions/${selectedSession.id}`, {
          transcription: {
            ...selectedSession.transcription,
            content: data.soapNote
          }
        });
        
        // Clear the regeneration request
        setRegenerationRequest("");
        
        // Refresh billing evaluation with the new SOAP note
        try {
          const billingResponse = await apiRequest("POST", "/api/transcriptions/billing-evaluation", {
            soapNote: data.soapNote,
            sessionId: selectedSession.id
          });
          
          if (billingResponse.billingAnalysis) {
            setBillingEvaluation(billingResponse.billingAnalysis);
            console.log("Billing evaluation refreshed after SOAP regeneration");
          }
        } catch (billingError) {
          console.error("Failed to refresh billing evaluation:", billingError);
          // Don't show error to user - billing evaluation is supplementary
        }
        
        toast({
          title: "SOAP Note Regenerated",
          description: "Your requested changes have been applied and billing evaluation updated.",
        });
        
        // Refresh the session data
        queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
      }
    } catch (error) {
      console.error('SOAP regeneration error:', error);
      toast({
        title: "Regeneration Failed",
        description: "Unable to regenerate SOAP note with requested changes. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  // Initialize speech recognition for dictation
  useEffect(() => {
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognitionInstance = new SpeechRecognition();
      
      recognitionInstance.continuous = true;
      recognitionInstance.interimResults = true;
      recognitionInstance.lang = 'en-US';
      
      recognitionInstance.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';
        
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript + ' ';
          } else {
            interimTranscript += transcript;
          }
        }
        
        if (finalTranscript) {
          setRegenerationRequest(prev => prev + finalTranscript);
        }
      };
      
      recognitionInstance.onend = () => {
        setIsDictating(false);
      };
      
      recognitionInstance.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsDictating(false);
        toast({
          title: "Dictation Error",
          description: "Unable to access microphone or speech recognition failed.",
          variant: "destructive"
        });
      };
      
      setRecognition(recognitionInstance);
    }
  }, []);

  // Load saved billing evaluation when session changes
  useEffect(() => {
    if (!selectedSession) {
      setBillingEvaluation(null);
      return;
    }

    // Check if session has billing evaluation stored
    const storedBillingEval = (selectedSession.transcription as any)?.billingAnalysis;
    if (storedBillingEval) {
      setBillingEvaluation(storedBillingEval);
      console.log("Loaded billing evaluation from session storage");
    } else {
      setBillingEvaluation(null);
    }
  }, [selectedSession]);

  // Analyze billing evaluation
  const analyzeBilling = async () => {
    if (!generatedSOAPNote || !selectedSession) return;
    
    setIsRefreshingBilling(true);
    try {
      const response = await apiRequest("POST", "/api/transcriptions/billing-evaluation", {
        soapNote: generatedSOAPNote,
        sessionId: selectedSession.id
      });
      
      const responseData = await response.json();
      if (responseData.billingAnalysis) {
        setBillingEvaluation(responseData.billingAnalysis);
        
        const sessionId = selectedSession.id;
        
        // Persist billing evaluation to database with null-guarding
        await apiRequest("PATCH", `/api/sessions/${sessionId}`, {
          transcription: {
            ...(selectedSession.transcription ?? {}),
            billingAnalysis: responseData.billingAnalysis
          }
        });
        
        // Update local selectedSession only if it's still the same session
        setSelectedSession(prev => {
          if (!prev || prev.id !== sessionId) return prev;
          return {
            ...prev,
            transcription: {
              ...(prev.transcription ?? {}),
              billingAnalysis: responseData.billingAnalysis
            } as any
          };
        });
        
        console.log("Billing evaluation analyzed and saved");
      }
    } catch (error) {
      console.error("Failed to analyze billing evaluation:", error);
    } finally {
      setIsRefreshingBilling(false);
    }
  };

  // Start/stop dictation
  const toggleDictation = () => {
    if (!recognition) {
      toast({
        title: "Speech Recognition Unavailable",
        description: "Your browser doesn't support speech recognition.",
        variant: "destructive"
      });
      return;
    }

    if (isDictating) {
      recognition.stop();
      setIsDictating(false);
    } else {
      recognition.start();
      setIsDictating(true);
    }
  };

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden patient-notes">
        {/* Clean, Modern Header */}
        <div className="backdrop-blur-xl dark:bg-slate-900/80 border-b border-slate-200/50 dark:border-slate-700/50 px-8 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-semibold text-black">
                {selectedPatient ? (
                  <>
                    Notes for {selectedPatient.name}
                    <Badge className="ml-3 bg-blue-500 text-white">MRN: {selectedPatient.mrn}</Badge>
                  </>
                ) : (
                  "Patient Notes"
                )}
              </h1>
              <p className="text-black mt-1">
                {selectedPatient 
                  ? `All clinic notes and documentation for this patient`
                  : 'Select a patient to view their notes'}
              </p>
            </div>
          </div>
          
          {/* Optimized Filters - Only show when patient is selected */}
          {selectedPatient && (
            <div className="flex flex-wrap gap-4 items-center">
              <div className="relative flex-1 min-w-80 max-w-md">
                <i className="fas fa-search absolute left-4 top-1/2 transform -translate-y-1/2 text-black"></i>
                <Input
                  placeholder="Search procedures or notes..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-12 h-11 border-black focus:border-blue-500 focus:ring-blue-500 bg-white placeholder:text-black text-black"
                />
              </div>
            
            <Select value={visitTypeFilter} onValueChange={setVisitTypeFilter}>
              <SelectTrigger className="w-44 h-11 border-black bg-white text-black [&>span]:text-black">
                <SelectValue placeholder="Visit Type" className="text-black placeholder:text-black" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Visit Types</SelectItem>
                {VISIT_TYPES.map(type => (
                  <SelectItem key={type.value} value={type.value}>
                    <i className={`${type.icon} mr-2`}></i>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-44 h-11 border-black bg-white text-black [&>span]:text-black">
                <SelectValue placeholder="Category" className="text-black placeholder:text-black" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {VISIT_CATEGORIES.map(category => (
                  <SelectItem key={category.value} value={category.value}>
                    <i className={`${category.icon} mr-2`}></i>
                    {category.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            </div>
          )}
        </div>

        <div className="flex-1 p-8 overflow-auto bg-slate-50 [&_*]:text-black">
          {!selectedPatient ? (
            <div className="text-center py-16">
              <i className="fas fa-user-circle text-6xl text-black mb-4"></i>
              <h3 className="text-xl font-semibold text-black mb-2">No Patient Selected</h3>
              <p className="text-black mb-6">
                Please select a patient from the Patient Selection page to view their notes.
              </p>
              <Button onClick={() => window.location.href = '/'} className="bg-blue-500 hover:bg-blue-600">
                <i className="fas fa-arrow-left mr-2"></i>
                Go to Patient Selection
              </Button>
            </div>
          ) : isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="bg-white rounded-xl border border-slate-200 p-6">
                  <div className="animate-pulse space-y-3">
                    <div className="h-5 bg-slate-200 rounded w-1/3"></div>
                    <div className="h-4 bg-slate-200 rounded w-1/2"></div>
                    <div className="h-4 bg-slate-200 rounded w-1/4"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="text-center py-16">
              <i className="fas fa-file-medical text-6xl text-black mb-4"></i>
              <h3 className="text-xl font-semibold text-black mb-2">No Notes Found</h3>
              <p className="text-black mb-6">
                {searchTerm ? 'No notes match your search criteria.' : `No clinic notes found for ${selectedPatient.name}.`}
              </p>
              <Button onClick={() => window.location.href = '/transcription'} className="bg-blue-500 hover:bg-blue-600">
                <i className="fas fa-plus mr-2"></i>
                Create New Note
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSessions.map((session) => (
                <div key={session.id} className="bg-white rounded-xl border border-slate-200 hover:shadow-lg transition-all duration-200">
                  <div className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-4">
                            <div className="bg-blue-100 p-2 rounded-lg">
                              <i className="fas fa-user-md text-blue-600"></i>
                            </div>
                            <div>
                              <h3 className="text-xl font-semibold text-black">
                                {session.patient?.name || 'Unknown Patient'}
                              </h3>
                              <p className="text-sm text-black">
                                MRN: {session.patient?.mrn} • {session.procedure}
                              </p>
                            </div>
                          </div>
                          {session.patient && (
                            <PatientHistorySummary 
                              patient={session.patient}
                              trigger={
                                <Button variant="outline" size="sm" className="flex items-center gap-2 bg-white hover:bg-blue-50">
                                  <i className="fas fa-history text-blue-600"></i>
                                  Patient History
                                </Button>
                              }
                            />
                          )}
                        </div>
                        
                        <div className="flex items-center space-x-6 text-sm text-black">
                          <span><i className="fas fa-calendar mr-2"></i>{parseSessionDate(session.createdAt) ? formatDistanceToNow(parseSessionDate(session.createdAt), { addSuffix: true }) : 'Date not available'}</span>
                          <span><i className="fas fa-clock mr-2"></i>Duration: {session.duration}s</span>
                          {session.confidence > 0 && (
                            <span>
                              <i className="fas fa-chart-line mr-2"></i>
                              Confidence: <span className="font-semibold text-green-600">{session.confidence}%</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center space-x-3">
                          <Badge className={`text-xs ${getStatusColor(session.status)}`}>
                            {session.status.charAt(0).toUpperCase() + session.status.slice(1)}
                          </Badge>
                          {(session.soapNote || hasSOAPStructure(session.transcription?.content || '')) && (
                            <Badge className="bg-green-100 text-green-700 text-xs">
                              <i className="fas fa-file-medical mr-1"></i>SOAP Note
                            </Badge>
                          )}
                          {session.wordCount > 0 && (
                            <Badge variant="outline" className="text-xs">
                              {session.wordCount} words
                            </Badge>
                          )}
                        </div>
                        
                        {session.soapNote && (
                          <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg border border-green-200 p-4">
                            <div className="flex items-center space-x-2 mb-2">
                              <i className="fas fa-file-medical text-green-600"></i>
                              <span className="text-sm font-semibold text-green-700">SOAP Note Available</span>
                            </div>
                            <div className="text-xs text-green-600 space-y-1">
                              {session.soapNote.chiefComplaint && (
                                <div><strong>Chief Complaint:</strong> {session.soapNote.chiefComplaint.substring(0, 100)}...</div>
                              )}
                              {session.soapNote.assessment && (
                                <div><strong>Assessment:</strong> {session.soapNote.assessment.substring(0, 100)}...</div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                      
                      <div className="flex flex-col items-end space-y-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleViewNote(session)}
                          className="bg-white hover:bg-blue-50 hover:border-blue-300"
                        >
                          <i className="fas fa-eye mr-2"></i>
                          View Note
                        </Button>
                        <div className="flex space-x-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              const content = `Patient: ${session.patient?.name}\nMRN: ${session.patient?.mrn}\nProcedure: ${session.procedure}\nDate: ${formatSessionDate(session.createdAt)}\n\n[Transcription content would be here]`;
                              const blob = new Blob([content], { type: 'text/plain' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `${session.patient?.name?.replace(/\s+/g, '_')}_${session.procedure.replace(/\s+/g, '_')}_${parseSessionDate(session.createdAt)?.toISOString().split('T')[0] || 'no-date'}.txt`;
                              document.body.appendChild(a);
                              a.click();
                              document.body.removeChild(a);
                              URL.revokeObjectURL(url);
                            }}
                            className="text-black hover:text-blue-600"
                          >
                            <i className="fas fa-download"></i>
                          </Button>
                          {session.transcription?.content && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedSession(session);
                                setEditingNote(session.transcription?.content || "");
                                setGeneratedSOAPNote(session.transcription?.content || "");
                                setShowRFAModal(true);
                              }}
                              className="text-purple-600 hover:text-purple-700"
                              title="Generate RFA from notes"
                            >
                              <i className="fas fa-file-medical"></i>
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Enhanced SOAP Note Viewing Modal */}
      {selectedSession && (
        <Dialog open={!!selectedSession} onOpenChange={() => setSelectedSession(null)}>
          <DialogContent className="max-w-6xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2">
                <i className="fas fa-file-medical text-blue-600"></i>
                <span className="text-black">Medical Documentation - {selectedSession.patient?.name}</span>
                {generatedSOAPNote && (
                  <Badge className="bg-green-100 text-green-700">SOAP Note Generated</Badge>
                )}
              </DialogTitle>
            </DialogHeader>
            
            <div className="space-y-6">
              {/* Patient Information Header */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg border border-blue-200">
                <div>
                  <p className="text-sm text-blue-600 font-medium">Patient</p>
                  <p className="font-semibold text-black">{selectedSession.patient?.name}</p>
                </div>
                <div>
                  <p className="text-sm text-blue-600 font-medium">MRN</p>
                  <p className="font-mono font-semibold text-black">{selectedSession.patient?.mrn}</p>
                </div>
                <div>
                  <p className="text-sm text-blue-600 font-medium">Procedure</p>
                  <p className="font-semibold text-black">{selectedSession.procedure}</p>
                </div>
                <div>
                  <p className="text-sm text-blue-600 font-medium">Date</p>
                  <p className="font-semibold text-black">{formatSessionDate(selectedSession.createdAt)}</p>
                </div>
              </div>

              {/* AI Generated SOAP Note Card */}
              {generatedSOAPNote ? (
                <div className="space-y-6">
                  {/* Top Section: AI Visit Summary (Left) + SOAP Note (Right) */}
                  <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    {/* AI Visit Summary - Left Side */}
                    <div className="lg:col-span-1">
                      <Card className="border-2 border-blue-200 bg-blue-50 h-full">
                        <CardHeader className="bg-gradient-to-r from-blue-100 to-indigo-100 border-b border-blue-200">
                          <CardTitle className="flex items-center text-blue-800 text-sm">
                            <i className="fas fa-clipboard-list text-blue-600 mr-2"></i>
                            AI Visit Summary
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 space-y-4">
                          {selectedSession ? (
                            <div className="space-y-3">
                              <div className="text-xs">
                                <div className="font-semibold text-blue-900 mb-1">Visit Type</div>
                                <div className="text-black bg-white p-2 rounded border border-blue-200">
                                  {VISIT_TYPES.find(t => t.value === selectedSession?.visitType)?.label || selectedSession?.visitType || "General Visit"}
                                </div>
                              </div>
                              
                              <div className="text-xs">
                                <div className="font-semibold text-blue-900 mb-1">Category</div>
                                <div className="text-black bg-white p-2 rounded border border-blue-200">
                                  {VISIT_CATEGORIES.find(c => c.value === selectedSession?.visitCategory)?.label || selectedSession?.visitCategory || "General"}
                                </div>
                              </div>
                              
                              <div className="text-xs">
                                <div className="font-semibold text-blue-900 mb-1">Procedure</div>
                                <div className="text-black bg-white p-2 rounded border border-blue-200">
                                  {selectedSession?.procedure || "N/A"}
                                </div>
                              </div>
                              
                              <div className="text-xs">
                                <div className="font-semibold text-blue-900 mb-1">Chief Complaint</div>
                                <div className="text-black bg-white p-2 rounded border border-blue-200">
                                  {selectedSession?.soapNote?.chiefComplaint || 
                                   (generatedSOAPNote.match(/Chief Complaint[:\s]+([^\n]+)/i)?.[1]) || 
                                   "See SOAP note for details"}
                                </div>
                              </div>
                              
                              <div className="text-xs">
                                <div className="font-semibold text-blue-900 mb-1">Visit Date</div>
                                <div className="text-black bg-white p-2 rounded border border-blue-200">
                                  {selectedSession?.createdAt ? formatSessionDate(selectedSession.createdAt) : "N/A"}
                                </div>
                              </div>
                              
                              <div className="text-xs">
                                <div className="font-semibold text-blue-900 mb-1">Status</div>
                                <div className="text-black bg-white p-2 rounded border border-blue-200">
                                  <Badge className={getStatusColor(selectedSession?.status || "draft")}>
                                    {selectedSession?.status || "draft"}
                                  </Badge>
                                </div>
                              </div>
                              
                              {selectedSession?.soapNote?.assessment && (
                                <div className="text-xs">
                                  <div className="font-semibold text-blue-900 mb-1">Quick Assessment</div>
                                  <div className="text-black bg-white p-2 rounded border border-blue-200 max-h-32 overflow-y-auto text-xs">
                                    {selectedSession.soapNote.assessment.substring(0, 200)}...
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-sm text-blue-700 text-center py-4">
                              Loading visit information...
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </div>
                    
                    {/* Main SOAP Note - Right Side */}
                    <div className="lg:col-span-3">
                      <Card className="border-2 border-slate-200 bg-white">
                      <CardHeader className="bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200">
                        <CardTitle className="flex items-center text-slate-900">
                          <i className="fas fa-file-medical-alt text-indigo-600 mr-3"></i>
                          Comprehensive AI-Generated SOAP Note
                          <Badge className="ml-3 bg-green-100 text-green-800">✓ Doctor-Grade</Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-6 space-y-4 bg-slate-50">
                        {/* SOAP Note Regeneration Section */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          <h4 className="font-medium text-blue-800 mb-3 flex items-center">
                            <i className="fas fa-magic mr-2"></i>
                            Regenerate SOAP Note with Changes
                          </h4>
                          <div className="space-y-3">
                            <div className="relative">
                              <textarea
                                value={regenerationRequest}
                                onChange={(e) => setRegenerationRequest(e.target.value)}
                                placeholder="Describe what changes or additions you want in the SOAP note... (e.g., 'Add more detail to the physical exam', 'Include family history', 'Expand the assessment section')"
                                className="w-full p-3 pr-12 border border-blue-300 rounded-lg text-sm resize-none h-20 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              />
                              <Button
                                type="button"
                                onClick={toggleDictation}
                                className={`absolute right-2 top-2 h-8 w-8 p-0 ${
                                  isDictating 
                                    ? 'bg-red-500 hover:bg-red-600 text-white' 
                                    : 'bg-gray-200 hover:bg-gray-300 text-black'
                                }`}
                                title={isDictating ? "Stop dictation" : "Start dictation"}
                              >
                                <i className={isDictating ? "fas fa-stop" : "fas fa-microphone"}></i>
                              </Button>
                            </div>
                            <div className="flex gap-2">
                              {regenerationRequest && (
                                <Button
                                  type="button"
                                  onClick={() => setRegenerationRequest("")}
                                  variant="outline"
                                  size="sm"
                                  className="text-black"
                                >
                                  <i className="fas fa-trash mr-1"></i>
                                  Clear
                                </Button>
                              )}
                            <Button
                              onClick={() => regenerateSOAPWithChanges()}
                              disabled={!regenerationRequest.trim() || isRegenerating}
                              className="bg-blue-600 hover:bg-blue-700 text-white"
                              size="sm"
                            >
                              {isRegenerating ? (
                                <>
                                  <i className="fas fa-spinner fa-spin mr-2"></i>
                                  Regenerating...
                                </>
                              ) : (
                                <>
                                  <i className="fas fa-sync mr-2"></i>
                                  Regenerate with Changes
                                </>
                              )}
                            </Button>
                            </div>
                          </div>
                        </div>

                        {/* SOAP Note Display - Professional vs AI Generated */}
                        <Tabs defaultValue="ai-generated" className="w-full">
                          <TabsList className="grid w-full grid-cols-4">
                            <TabsTrigger value="ai-generated" data-testid="tab-ai-generated">
                              AI Generated
                            </TabsTrigger>
                            <TabsTrigger value="professional" data-testid="tab-professional">
                              Professional Editor
                            </TabsTrigger>
                            <TabsTrigger value="rfa-approval" data-testid="tab-rfa-approval" className="text-purple-600">
                              <i className="fas fa-shield-check mr-2"></i>
                              RFA Approval
                            </TabsTrigger>
                            <TabsTrigger value="outcome-tracking" data-testid="tab-outcome-tracking" className="text-indigo-600">
                              <i className="fas fa-chart-line mr-2"></i>
                              Outcomes
                            </TabsTrigger>
                          </TabsList>
                          
                          <TabsContent value="ai-generated" className="mt-4">
                            {/* Edit/Save buttons for AI Generated SOAP Note */}
                            <div className="flex justify-end gap-2 mb-3">
                              {!isEditingAINote ? (
                                <>
                                  <Button
                                    onClick={async () => {
                                      try {
                                        // Save current SOAP note to database
                                        await apiRequest("PATCH", `/api/sessions/${selectedSession.id}`, {
                                          transcription: {
                                            ...selectedSession.transcription,
                                            content: generatedSOAPNote,
                                            medicallyEnhanced: generatedSOAPNote
                                          }
                                        });

                                        // Also update or create SOAP note record
                                        try {
                                          const soapNoteResponse = await apiRequest("GET", `/api/soap-notes/session/${selectedSession.id}`);
                                          if (soapNoteResponse.ok) {
                                            const soapNote = await soapNoteResponse.json();
                                            await apiRequest("PATCH", `/api/soap-notes/${soapNote.id}`, {
                                              structuredNote: generatedSOAPNote
                                            });
                                          } else {
                                            await apiRequest("POST", "/api/soap-notes", {
                                              sessionId: selectedSession.id,
                                              patientId: selectedSession.patientId || selectedSession.patient?.id || null,
                                              structuredNote: generatedSOAPNote,
                                              originalTranscript: selectedSession.transcription?.rawTranscript || "",
                                              subjective: "",
                                              objective: "",
                                              assessment: "",
                                              plan: "",
                                              chiefComplaint: "",
                                              confidence: 85,
                                              isFinalized: true
                                            });
                                          }
                                        } catch (soapError) {
                                          console.error('Error managing SOAP note record:', soapError);
                                        }

                                        toast({
                                          title: "SOAP Note Saved",
                                          description: "Your SOAP note has been saved to the patient's permanent record.",
                                        });

                                        queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
                                        queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
                                      } catch (error) {
                                        toast({
                                          title: "Save Failed",
                                          description: "Could not save SOAP note. Please try again.",
                                          variant: "destructive"
                                        });
                                      }
                                    }}
                                    variant="default"
                                    size="sm"
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                    data-testid="button-save-soap-note"
                                  >
                                    <i className="fas fa-save mr-2"></i>
                                    Save SOAP Note
                                  </Button>
                                  <Button
                                    onClick={() => {
                                      setIsEditingAINote(true);
                                      setEditedSOAPNote(generatedSOAPNote);
                                    }}
                                    variant="outline"
                                    size="sm"
                                    className="bg-blue-50 hover:bg-blue-100 border-blue-300 text-blue-700"
                                    data-testid="button-edit-ai-note"
                                  >
                                    <i className="fas fa-edit mr-2"></i>
                                    Edit SOAP Note
                                  </Button>
                                  <Button
                                    onClick={() => setIsExportDialogOpen(true)}
                                    variant="outline"
                                    size="sm"
                                    className="bg-indigo-50 hover:bg-indigo-100 border-indigo-300 text-indigo-700"
                                    data-testid="button-export-soap-note"
                                  >
                                    <i className="fas fa-download mr-2"></i>
                                    Export
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button
                                    onClick={() => {
                                      setIsEditingAINote(false);
                                      setEditedSOAPNote("");
                                    }}
                                    variant="outline"
                                    size="sm"
                                    className="border-gray-300 text-gray-700"
                                    data-testid="button-cancel-edit"
                                  >
                                    <i className="fas fa-times mr-2"></i>
                                    Cancel
                                  </Button>
                                  <Button
                                    onClick={saveEditedSOAPNote}
                                    size="sm"
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                    data-testid="button-save-ai-note"
                                  >
                                    <i className="fas fa-save mr-2"></i>
                                    Save Changes
                                  </Button>
                                </>
                              )}
                            </div>

                            {/* Original AI Generated SOAP Note Display or Editor */}
                            {isEditingAINote ? (
                              <div className="bg-white border border-slate-300 rounded-lg p-4">
                                <textarea
                                  value={editedSOAPNote}
                                  onChange={(e) => setEditedSOAPNote(e.target.value)}
                                  className="w-full h-[600px] p-4 border border-slate-300 rounded-lg font-mono text-sm text-slate-900 resize-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
                                  data-testid="textarea-edit-soap-note"
                                />
                              </div>
                            ) : (
                              <div className="prose prose-sm max-w-none">
                                <div className="text-base bg-white border border-slate-300 p-8 rounded-lg shadow-sm leading-relaxed">
                                  {renderSOAPNoteWithButtons(generatedSOAPNote)}
                                </div>
                              </div>
                            )}
                          </TabsContent>
                          
                          <TabsContent value="professional" className="mt-4">
                            {/* Professional SOAP Note Editor */}
                            {selectedSession && (
                              <SoapNoteEditor
                                patientId={selectedSession.patient?.id?.toString() || ""}
                                sessionId={selectedSession.id?.toString() || ""}
                                className="border-none shadow-none bg-transparent"
                                onNoteChange={(noteId) => {
                                  console.log('SOAP note updated:', noteId);
                                  // Refresh the session data to show updated note
                                  queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
                                }}
                                data-testid="professional-soap-editor"
                              />
                            )}
                          </TabsContent>

                          <TabsContent value="rfa-approval" className="mt-4">
                            {/* RFA Approval Analyzer */}
                            {selectedSession && generatedSOAPNote && (
                              <RFAApprovalAnalyzer
                                soapNote={generatedSOAPNote}
                                procedure={selectedSession.procedure || "Unknown procedure"}
                                icdCodes={selectedSession.soapNote?.secondaryDiagnoses || []}
                                cptCodes={selectedSession.soapNote?.cptCodes || []}
                                patientAge={selectedSession.patient?.dateOfBirth ? new Date().getFullYear() - new Date(selectedSession.patient.dateOfBirth).getFullYear() : 0}
                                sessionId={selectedSession.id?.toString()}
                              />
                            )}
                            {!generatedSOAPNote && (
                              <div className="text-center py-12">
                                <i className="fas fa-exclamation-triangle text-6xl text-gray-400 mb-4"></i>
                                <p className="text-lg text-black font-semibold mb-2">No SOAP Note Available</p>
                                <p className="text-black">Generate a SOAP note first to analyze RFA approval likelihood.</p>
                              </div>
                            )}
                          </TabsContent>

                          <TabsContent value="outcome-tracking" className="mt-4">
                            {/* Outcome Tracking and Prediction */}
                            <div className="space-y-6">
                              {/* Outcome Logger */}
                              <div className="flex justify-between items-center">
                                <div>
                                  <h3 className="text-lg font-semibold text-black">Treatment Outcome Tracking</h3>
                                  <p className="text-sm text-gray-600">Log outcomes to build AI-powered insights</p>
                                </div>
                                {selectedSession && (
                                  <OutcomeLogger
                                    patientId={selectedSession.patientId || selectedSession.patient?.id || ""}
                                    sessionId={selectedSession.id?.toString()}
                                    defaultValues={{
                                      treatmentType: selectedSession.procedure || "",
                                      diagnosis: selectedSession.soapNote?.primaryDiagnosis || selectedSession.chiefComplaint || "",
                                      diagnosisICD: selectedSession.soapNote?.secondaryDiagnoses?.[0] || "",
                                      procedure: selectedSession.procedure || "",
                                      procedureCPT: selectedSession.soapNote?.cptCodes?.[0] || "",
                                    }}
                                  />
                                )}
                              </div>

                              {/* Outcome Prediction */}
                              {selectedSession && (
                                <OutcomePrediction
                                  treatmentType={selectedSession.procedure || ""}
                                  diagnosis={selectedSession.soapNote?.primaryDiagnosis || selectedSession.chiefComplaint || ""}
                                  patientAge={selectedSession.patient?.dateOfBirth ? new Date().getFullYear() - new Date(selectedSession.patient.dateOfBirth).getFullYear() : undefined}
                                  patientGender={selectedSession.patient?.gender}
                                />
                              )}

                              {!selectedSession && (
                                <div className="text-center py-12">
                                  <i className="fas fa-chart-line text-6xl text-gray-400 mb-4"></i>
                                  <p className="text-lg text-black font-semibold mb-2">No Session Selected</p>
                                  <p className="text-black">Select a session to view outcome predictions and log treatment outcomes.</p>
                                </div>
                              )}
                            </div>
                          </TabsContent>
                        </Tabs>
                      </CardContent>
                    </Card>
                    </div>
                  </div>

                  {/* Bottom Section: Billing Card (Left) + AI Clinical Analysis (Right) */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Billing Card - Left Side */}
                    <Card className="border-2 border-purple-200 bg-purple-50">
                      <CardHeader className="bg-gradient-to-r from-purple-100 to-indigo-100 border-b border-purple-200">
                        <CardTitle className="flex items-center justify-between text-purple-800 text-sm">
                          <div className="flex items-center">
                            <i className="fas fa-chart-line text-purple-600 mr-2"></i>
                            Billing Level Evaluation
                          </div>
                          <Button
                            onClick={analyzeBilling}
                            disabled={!generatedSOAPNote || isRefreshingBilling}
                            variant="outline"
                            size="sm"
                            className="bg-white hover:bg-purple-50 border-purple-300 text-purple-700 text-xs px-2 py-1"
                          >
                            {isRefreshingBilling ? (
                              <>
                                <i className="fas fa-spinner fa-spin mr-1"></i>
                                Assessing...
                              </>
                            ) : (
                              <>
                                <i className="fas fa-sync mr-1"></i>
                                Reassess
                              </>
                            )}
                          </Button>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-4 space-y-3">
                        {billingEvaluation ? (
                          renderEnhancedBillingEvaluation(billingEvaluation)
                        ) : generatedSOAPNote ? (
                          <div className="flex items-center justify-center py-8">
                            <Button
                              onClick={analyzeBilling}
                              disabled={isRefreshingBilling}
                              variant="default"
                              size="lg"
                              className="bg-purple-600 hover:bg-purple-700 text-white"
                              data-testid="button-analyze-billing"
                            >
                              {isRefreshingBilling ? (
                                <>
                                  <i className="fas fa-spinner fa-spin mr-2"></i>
                                  Analyzing...
                                </>
                              ) : (
                                <>
                                  <i className="fas fa-chart-line mr-2"></i>
                                  Analyze Billing
                                </>
                              )}
                            </Button>
                          </div>
                        ) : (
                          <div className="text-sm text-purple-700 text-center py-4">
                            Generate a SOAP note to analyze billing
                          </div>
                        )}
                        
                        {/* Navigation to Full Billing Dashboard */}
                        {billingEvaluation && (
                          <div className="pt-3 border-t border-purple-200">
                            <Link 
                              href={selectedPatient?.id ? `/billing?patientId=${selectedPatient.id}` : "/billing"}
                              data-testid="link-billing-dashboard"
                            >
                              <Button
                                variant="outline"
                                size="sm"
                                className="w-full bg-gradient-to-r from-purple-50 to-indigo-50 hover:from-purple-100 hover:to-indigo-100 border-purple-300 text-purple-700 hover:text-purple-800"
                              >
                                <i className="fas fa-chart-bar mr-2"></i>
                                View Full Billing Dashboard
                              </Button>
                            </Link>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                    
                    {/* AI Clinical Analysis - Right Side */}
                    <Card className="border-2 border-blue-200 bg-blue-50">
                      <CardHeader className="bg-gradient-to-r from-blue-100 to-indigo-100 border-b border-blue-200">
                        <CardTitle className="flex items-center text-blue-800 text-sm">
                          <i className="fas fa-brain text-blue-600 mr-2"></i>
                          AI Clinical Analysis
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-4 space-y-4">
                        <div className="text-sm text-black bg-white p-3 rounded border">
                          <strong className="font-semibold">Clinical Reasoning:</strong>
                          <p className="mt-1 text-black text-sm font-medium">
                            {clinicalAnalysis?.clinicalAnalysis || "Generate a SOAP note to see AI clinical analysis"}
                          </p>
                        </div>
                        
                        <div className="text-sm">
                          <strong className="text-black font-semibold">Pertinent Negatives:</strong>
                          <ul className="mt-1 space-y-1 text-black text-sm font-medium">
                            {(clinicalAnalysis?.pertinentNegatives || []).length > 0 ? (
                              clinicalAnalysis.pertinentNegatives.map((negative: string, index: number) => (
                                <li key={index}>• {negative}</li>
                              ))
                            ) : (
                              <li>• Generate SOAP note to see pertinent negatives</li>
                            )}
                          </ul>
                        </div>

                        <div className="text-sm">
                          <strong className="text-black font-semibold">ICD/CPT Codes:</strong>
                          <div className="mt-1 text-black text-sm font-medium">
                            {clinicalAnalysis?.icdCodes?.length > 0 && (
                              <div>ICD: {clinicalAnalysis.icdCodes.join(', ')}</div>
                            )}
                            {clinicalAnalysis?.cptCodes?.length > 0 && (
                              <div>CPT: {clinicalAnalysis.cptCodes.join(', ')}</div>
                            )}
                            {(!clinicalAnalysis?.icdCodes?.length && !clinicalAnalysis?.cptCodes?.length) && (
                              <div>Generate SOAP note to see billing codes</div>
                            )}
                          </div>
                        </div>

                        {clinicalAnalysis?.redFlags?.length > 0 && (
                          <div className="text-sm">
                            <strong className="text-black font-semibold">Red Flags:</strong>
                            <ul className="mt-1 space-y-1 text-black text-sm font-medium">
                              {clinicalAnalysis.redFlags.map((flag: string, index: number) => (
                                <li key={index}>⚠️ {flag}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {clinicalAnalysis?.aiSuggestions?.length > 0 && (
                          <div className="text-sm">
                            <strong className="text-black font-semibold">AI Suggestions:</strong>
                            <div className="mt-1 text-black text-sm font-medium bg-purple-50 p-2 rounded border border-purple-200">
                              <em>Not part of doctor's plan - AI recommendations with MTUS justification</em>
                              <ul className="mt-1 space-y-1">
                                {clinicalAnalysis.aiSuggestions.map((suggestion: string, index: number) => (
                                  <li key={index}>• {suggestion}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}

                        <div className="text-sm">
                          <strong className="text-black font-semibold">Quality Score:</strong>
                          <div className="mt-1 text-black text-sm font-medium">
                            {clinicalAnalysis?.qualityMetrics?.completeness && (
                              <div>Completeness: {clinicalAnalysis.qualityMetrics.completeness}/10</div>
                            )}
                            {clinicalAnalysis?.qualityMetrics?.clinicalAccuracy && (
                              <div>Accuracy: {clinicalAnalysis.qualityMetrics.clinicalAccuracy}/10</div>
                            )}
                            {!clinicalAnalysis?.qualityMetrics?.completeness && (
                              <div>Generate SOAP note for quality assessment</div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Raw Transcription - Full Width at Bottom */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg text-black flex items-center">
                        <i className="fas fa-microphone mr-2"></i>
                        Raw Transcription
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Textarea
                        value={editingNote}
                        onChange={(e) => setEditingNote(e.target.value)}
                        className="min-h-[300px] font-mono text-sm"
                        placeholder="Raw transcription content will appear here..."
                        data-testid="textarea-raw-transcription"
                      />
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <Card className="border-2 border-dashed border-slate-300">
                  <CardContent className="p-8 text-center">
                    <i className="fas fa-file-medical text-6xl text-black mb-4"></i>
                    <h3 className="text-xl font-semibold text-black mb-2">No SOAP Note Generated</h3>
                    <p className="text-black mb-6">Generate an AI-powered SOAP note from the raw transcription below.</p>
                    <Button 
                      onClick={() => {
                        const rawTranscript = editingNote;
                        generateAdvancedSOAPNote.mutate({
                          sessionId: selectedSession.id,
                          rawTranscript
                        });
                      }}
                      disabled={generateAdvancedSOAPNote.isPending || !editingNote.trim() || editingNote.trim().length < 20}
                      className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                    >
                      {generateAdvancedSOAPNote.isPending ? (
                        <>
                          <i className="fas fa-spinner fa-spin mr-2"></i>
                          Generating AI SOAP Note...
                        </>
                      ) : (
                        <>
                          <i className="fas fa-brain mr-2"></i>
                          Generate AI SOAP Note
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              )}

              {/* Physical Exam Analysis Display */}
              {physicalExamAnalysis.length > 0 && (
                <PhysicalExamDisplay 
                  examAnalyses={physicalExamAnalysis}
                  standardizedDocumentation={standardizedExamDocumentation}
                />
              )}
              
              <div className="flex justify-between items-center pt-6 border-t border-slate-200">
                <div className="flex space-x-3">
                  {!generatedSOAPNote && editingNote.trim() && editingNote.trim().length >= 20 && (
                    <Button
                      onClick={() => {
                        generateAdvancedSOAPNote.mutate({
                          sessionId: selectedSession.id,
                          rawTranscript: editingNote
                        });
                      }}
                      disabled={generateAdvancedSOAPNote.isPending}
                      className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                    >
                      {generateAdvancedSOAPNote.isPending ? (
                        <>
                          <i className="fas fa-spinner fa-spin mr-2"></i>
                          Generating...
                        </>
                      ) : (
                        <>
                          <i className="fas fa-brain mr-2"></i>
                          Generate SOAP Note
                        </>
                      )}
                    </Button>
                  )}
                  
                  {generatedSOAPNote && (
                    <>
                      <Button
                        variant="outline"
                        onClick={() => {
                          try {
                            const doc = new jsPDF();
                            const pageWidth = doc.internal.pageSize.getWidth();
                            const pageHeight = doc.internal.pageSize.getHeight();
                            const margin = 20;
                            const maxWidth = pageWidth - 2 * margin;
                            let yPosition = margin;
                            
                            // Header
                            doc.setFontSize(16);
                            doc.setFont("helvetica", "bold");
                            doc.text("SOAP NOTE", pageWidth / 2, yPosition, { align: "center" });
                            yPosition += 10;
                            
                            // Patient Information
                            doc.setFontSize(10);
                            doc.setFont("helvetica", "normal");
                            doc.text(`Patient: ${selectedSession.patient?.name || 'Unknown'}`, margin, yPosition);
                            yPosition += 6;
                            doc.text(`MRN: ${selectedSession.patient?.mrn || 'N/A'}`, margin, yPosition);
                            yPosition += 6;
                            doc.text(`Date: ${formatSessionDate(selectedSession.createdAt)}`, margin, yPosition);
                            yPosition += 10;
                            
                            // Separator line
                            doc.setLineWidth(0.5);
                            doc.line(margin, yPosition, pageWidth - margin, yPosition);
                            yPosition += 10;
                            
                            // SOAP Note Content
                            doc.setFontSize(10);
                            doc.setFont("helvetica", "normal");
                            
                            const lines = doc.splitTextToSize(generatedSOAPNote, maxWidth);
                            
                            for (let i = 0; i < lines.length; i++) {
                              if (yPosition > pageHeight - margin) {
                                doc.addPage();
                                yPosition = margin;
                              }
                              doc.text(lines[i], margin, yPosition);
                              yPosition += 6;
                            }
                            
                            // Save the PDF
                            const fileName = `SOAP_Note_${selectedSession.patient?.name?.replace(/\s+/g, '_')}_${parseSessionDate(selectedSession.createdAt)?.toISOString().split('T')[0] || 'no-date'}.pdf`;
                            doc.save(fileName);
                            
                            toast({
                              title: "SOAP Note Downloaded",
                              description: "PDF downloaded successfully",
                            });
                          } catch (error) {
                            console.error('PDF generation error:', error);
                            toast({
                              title: "Download Failed",
                              description: "Failed to generate PDF. Please try again.",
                              variant: "destructive"
                            });
                          }
                        }}
                      >
                        <i className="fas fa-download mr-2"></i>
                        Download SOAP Note
                      </Button>
                      {selectedSession.soapNote?.id && (
                        <SOAPProofreader 
                          soapNoteId={selectedSession.soapNote.id} 
                          onIssuesResolved={() => {
                            // User can now edit the note to address issues
                          }}
                        />
                      )}
                      <Button
                        onClick={() => setShowRFAModal(true)}
                        className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700"
                      >
                        <i className="fas fa-file-medical mr-2"></i>
                        Generate RFA Form
                      </Button>
                    </>
                  )}
                </div>
                
                <div className="flex space-x-2">
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setSelectedSession(null);
                      setGeneratedSOAPNote("");
                    }}
                  >
                    Close
                  </Button>
                  <Button
                    onClick={() => updateNoteMutation.mutate({
                      sessionId: selectedSession.id,
                      content: editingNote
                    })}
                    disabled={updateNoteMutation.isPending}
                  >
                    {updateNoteMutation.isPending ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        Saving...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-save mr-2"></i>
                        Save Transcription
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* RFA Form Modal */}
      {showRFAModal && selectedSession && (
        <Dialog open={showRFAModal} onOpenChange={setShowRFAModal}>
          <DialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center space-x-2">
                <i className="fas fa-file-medical text-purple-600"></i>
                <span>Generate RFA Form - {selectedSession.patient?.name}</span>
              </DialogTitle>
            </DialogHeader>
            
            <RFAForm 
              selectedPatient={selectedSession.patient}
              soapNotes={generatedSOAPNote}
              onClose={() => setShowRFAModal(false)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Export SOAP Note Dialog */}
      <Dialog open={isExportDialogOpen} onOpenChange={setIsExportDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <i className="fas fa-download text-indigo-600"></i>
              <span>Export SOAP Note</span>
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-black">Export Format</label>
              <Select value={selectedExportFormat} onValueChange={(value: 'docx' | 'pdf') => setSelectedExportFormat(value)}>
                <SelectTrigger className="w-full" data-testid="select-export-format">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="docx">
                    <div className="flex items-center">
                      <i className="fas fa-file-word mr-2 text-blue-600"></i>
                      Microsoft Word (.docx)
                    </div>
                  </SelectItem>
                  <SelectItem value="pdf">
                    <div className="flex items-center">
                      <i className="fas fa-file-pdf mr-2 text-red-600"></i>
                      PDF Document (.pdf)
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-semibold text-black">Select Sections to Include</label>
              <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-lg border border-slate-200">
                {[
                  { field: 'chiefComplaint', label: 'Chief Complaint' },
                  { field: 'historyOfPresentIllness', label: 'History of Present Illness' },
                  { field: 'pastMedicalHistory', label: 'Past Medical History' },
                  { field: 'subjective', label: 'Subjective' },
                  { field: 'objective', label: 'Objective' },
                  { field: 'physicalExamination', label: 'Physical Examination' },
                  { field: 'imaging', label: 'Imaging' },
                  { field: 'pertinentNegatives', label: 'Pertinent Negatives' },
                  { field: 'assessment', label: 'Assessment' },
                  { field: 'primaryDiagnosis', label: 'Primary Diagnosis' },
                  { field: 'secondaryDiagnoses', label: 'Secondary Diagnoses' },
                  { field: 'plan', label: 'Plan' },
                  { field: 'medications', label: 'Medications' },
                  { field: 'procedures', label: 'Procedures' },
                  { field: 'cptCodes', label: 'CPT Codes' },
                  { field: 'emLevel', label: 'E&M Level' },
                ].map(({ field, label }) => (
                  <div key={field} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`header-${field}`}
                      checked={selectedHeaders.includes(field)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedHeaders([...selectedHeaders, field]);
                        } else {
                          setSelectedHeaders(selectedHeaders.filter(h => h !== field));
                        }
                      }}
                      className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                      data-testid={`checkbox-header-${field}`}
                    />
                    <label htmlFor={`header-${field}`} className="text-sm text-black cursor-pointer">
                      {label}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <Button
                onClick={() => {
                  const allHeaders = [
                    'chiefComplaint',
                    'historyOfPresentIllness',
                    'pastMedicalHistory',
                    'subjective',
                    'objective',
                    'physicalExamination',
                    'imaging',
                    'pertinentNegatives',
                    'assessment',
                    'primaryDiagnosis',
                    'secondaryDiagnoses',
                    'plan',
                    'medications',
                    'procedures',
                    'cptCodes',
                    'emLevel'
                  ];
                  setSelectedHeaders(selectedHeaders.length === allHeaders.length ? [] : allHeaders);
                }}
                variant="outline"
                size="sm"
                data-testid="button-select-all-headers"
              >
                {selectedHeaders.length === 16 ? 'Deselect All' : 'Select All'}
              </Button>
              <div className="flex gap-2">
                <Button
                  onClick={() => setIsExportDialogOpen(false)}
                  variant="outline"
                  data-testid="button-cancel-export"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => handleExportSOAPNote(selectedExportFormat)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white"
                  disabled={selectedHeaders.length === 0}
                  data-testid="button-confirm-export"
                >
                  <i className="fas fa-download mr-2"></i>
                  Export {selectedExportFormat.toUpperCase()}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}