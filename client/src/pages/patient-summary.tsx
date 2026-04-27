import { useEffect, useState } from "react";
import { RealtimeScribePanel } from "@/components/realtime-scribe-panel";
import { OpNoteGenerator } from "@/components/op-note-generator";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { usePatient } from "@/contexts/PatientContext";
import { Mic, Calendar, FileText, Activity, Image, TestTube, Upload, ArrowRight, ClipboardList, User, Shield, Briefcase, AlertTriangle, CalendarCheck, Stethoscope, Mail, Pill, Filter, FileSpreadsheet, CheckCircle, XCircle, Building2, MessageSquare, Send, Trash2, FileCheck, Sparkles, FileX, Clock, ImageIcon, FolderOpen, Plus, Edit2, X, Download, Loader2, FileArchive, Phone, AlertCircle } from "lucide-react";
import Sidebar from "@/components/sidebar";
import { format } from "date-fns";
import LabResultsDisplay from "@/components/lab-results-display";
import MTUSTemplateSelector from "@/components/mtus-template-selector";
import { ImpairmentRatingCalculator } from "@/components/impairment-rating-calculator";
import { PatientHistoryViewer } from "@/components/patient-history-viewer";
import DicomViewer from "@/components/dicom-viewer";
import DicomUploader from "@/components/dicom-uploader";
import jsPDF from 'jspdf';

// Document type categories for medical records
const DOCUMENT_TYPE_SECTIONS = [
  { value: "rfa", label: "RFAs (Request for Authorization)", icon: FileSpreadsheet, color: "from-blue-500 to-blue-600", bgColor: "bg-blue-50", borderColor: "border-blue-200" },
  { value: "work_status", label: "Work Status Reports", icon: Briefcase, color: "from-amber-500 to-amber-600", bgColor: "bg-amber-50", borderColor: "border-amber-200" },
  { value: "imaging", label: "Imaging Reports", icon: ImageIcon, color: "from-purple-500 to-purple-600", bgColor: "bg-purple-50", borderColor: "border-purple-200" },
  { value: "clinic_note", label: "Previous Clinic Notes", icon: FileText, color: "from-green-500 to-green-600", bgColor: "bg-green-50", borderColor: "border-green-200" },
  { value: "denial", label: "Denials", icon: FileX, color: "from-red-500 to-red-600", bgColor: "bg-red-50", borderColor: "border-red-200" },
  { value: "other", label: "Other Records", icon: FolderOpen, color: "from-slate-500 to-slate-600", bgColor: "bg-slate-50", borderColor: "border-slate-200" },
] as const;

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
  { value: "trauma", label: "Trauma", icon: "fas fa-user-injured" }
];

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
  const [location, setLocation] = useLocation();
  const { selectedPatient, setSelectedPatient } = usePatient();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("summary");
  const [visitTypeFilter, setVisitTypeFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [showNoteDialog, setShowNoteDialog] = useState(false);
  const [noteIdFromUrl, setNoteIdFromUrl] = useState<string | null>(null);
  
  // Read noteId from URL on mount and auto-open that note
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const noteId = urlParams.get('noteId');
    if (noteId) {
      setNoteIdFromUrl(noteId);
      setSelectedVisitId(noteId);
      setShowNoteDialog(true);
      setActiveTab("notes");
      // Clear the URL param after reading
      window.history.replaceState({}, '', '/patient-summary');
    }
  }, []);
  const [newComment, setNewComment] = useState("");
  const [medicalRecordText, setMedicalRecordText] = useState("");
  const [providerName, setProviderName] = useState("");
  const [recordDate, setRecordDate] = useState("");
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [selectedDocumentType, setSelectedDocumentType] = useState<string>("clinic_note");
  
  // Appointment scheduling state
  const [showAppointmentDialog, setShowAppointmentDialog] = useState(false);
  const [appointmentType, setAppointmentType] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [appointmentDuration, setAppointmentDuration] = useState("30");
  const [appointmentChiefComplaint, setAppointmentChiefComplaint] = useState("");
  const [appointmentNotes, setAppointmentNotes] = useState("");
  
  // Alerts state
  const [showAlertDialog, setShowAlertDialog] = useState(false);
  const [alertType, setAlertType] = useState("allergy");
  const [alertSeverity, setAlertSeverity] = useState("moderate");
  const [alertTitle, setAlertTitle] = useState("");
  const [alertDescription, setAlertDescription] = useState("");
  const [alertAllergen, setAlertAllergen] = useState("");
  const [alertReaction, setAlertReaction] = useState("");
  
  // Vitals state
  const [showVitalsDialog, setShowVitalsDialog] = useState(false);
  const [vitalsBP, setVitalsBP] = useState({ systolic: "", diastolic: "" });
  const [vitalsHR, setVitalsHR] = useState("");
  const [vitalsTemp, setVitalsTemp] = useState("");
  const [vitalsWeight, setVitalsWeight] = useState("");
  const [vitalsHeight, setVitalsHeight] = useState("");
  const [vitalsPainLevel, setVitalsPainLevel] = useState("");
  const [vitalsO2, setVitalsO2] = useState("");
  const [vitalsRecordedBy, setVitalsRecordedBy] = useState("");
  
  // Referrals state
  const [showReferralDialog, setShowReferralDialog] = useState(false);
  const [referralSpecialist, setReferralSpecialist] = useState("");
  const [referralSpecialty, setReferralSpecialty] = useState("");
  const [referralReason, setReferralReason] = useState("");
  const [referralUrgency, setReferralUrgency] = useState("routine");
  const [referralPhysician, setReferralPhysician] = useState("");
  
  // Prescription state
  const [showPrescriptionDialog, setShowPrescriptionDialog] = useState(false);
  const [rxMedication, setRxMedication] = useState("");
  const [rxDosage, setRxDosage] = useState("");
  const [rxFrequency, setRxFrequency] = useState("");
  const [rxDuration, setRxDuration] = useState("");
  const [rxQuantity, setRxQuantity] = useState("");
  const [rxRefills, setRxRefills] = useState("0");
  const [rxPhysician, setRxPhysician] = useState("");
  
  // Work Status state
  const [showWorkStatusDialog, setShowWorkStatusDialog] = useState(false);
  const [wsStatus, setWsStatus] = useState("modified_duty");
  const [wsRestrictions, setWsRestrictions] = useState("");
  const [wsReturnDate, setWsReturnDate] = useState("");
  const [wsDuration, setWsDuration] = useState("");
  const [wsPhysician, setWsPhysician] = useState("");

  // DICOM Imaging state
  const [showDicomUploader, setShowDicomUploader] = useState(false);
  const [selectedDicomStudy, setSelectedDicomStudy] = useState<string | null>(null);
  const [showDicomViewer, setShowDicomViewer] = useState(false);

  // Patient History Edit state
  const [showAllergyEditDialog, setShowAllergyEditDialog] = useState(false);
  const [showMedicationEditDialog, setShowMedicationEditDialog] = useState(false);
  const [showPmhEditDialog, setShowPmhEditDialog] = useState(false);
  const [showReferralEditDialog, setShowReferralEditDialog] = useState(false);
  const [editAllergies, setEditAllergies] = useState("");
  const [editMedications, setEditMedications] = useState("");
  const [editPmh, setEditPmh] = useState("");
  const [editReferralSpecialist, setEditReferralSpecialist] = useState("");
  const [editReferralSpecialty, setEditReferralSpecialty] = useState("");
  const [editReferralReason, setEditReferralReason] = useState("");

  // Case Info Edit state
  const [showPatientIdentityDialog, setShowPatientIdentityDialog] = useState(false);
  const [showAdjusterInfoDialog, setShowAdjusterInfoDialog] = useState(false);
  const [showCaseStatusDialog, setShowCaseStatusDialog] = useState(false);
  const [showBodyPartsDialog, setShowBodyPartsDialog] = useState(false);
  const [showChiefComplaintDialog, setShowChiefComplaintDialog] = useState(false);
  const [showSurgeryStatusDialog, setShowSurgeryStatusDialog] = useState(false);
  const [editPatientName, setEditPatientName] = useState("");
  const [editClaimNumber, setEditClaimNumber] = useState("");
  const [editDateOfInjury, setEditDateOfInjury] = useState("");
  const [editAdjusterNumber, setEditAdjusterNumber] = useState("");
  const [editAdjusterContact, setEditAdjusterContact] = useState("");
  const [editUrNumber, setEditUrNumber] = useState("");
  const [editMpnName, setEditMpnName] = useState("");
  const [editCaseType, setEditCaseType] = useState("");
  const [editCaseStatus, setEditCaseStatus] = useState("");
  const [editBodyParts, setEditBodyParts] = useState("");
  const [editChiefComplaint, setEditChiefComplaint] = useState("");
  const [editSurgeryNeeded, setEditSurgeryNeeded] = useState("");
  const [editSurgeryStatus, setEditSurgeryStatus] = useState("");
  const [editSurgeryDenialReason, setEditSurgeryDenialReason] = useState("");
  const [editSurgeryApprovalDate, setEditSurgeryApprovalDate] = useState("");

  // Pre-visit Summary edit state
  const [showPrevisitEditDialog, setShowPrevisitEditDialog] = useState(false);
  const [previsitSocial, setPrevisitSocial] = useState("");
  const [previsitSurgical, setPrevisitSurgical] = useState("");
  const [previsitPast, setPrevisitPast] = useState("");
  const [previsitHabits, setPrevisitHabits] = useState("");
  const [previsitCareParticipation, setPrevisitCareParticipation] = useState("");
  const [previsitSupports, setPrevisitSupports] = useState("");

  // Insurance edit state
  const [showInsuranceEditDialog, setShowInsuranceEditDialog] = useState(false);
  const [editInsuranceProvider, setEditInsuranceProvider] = useState("");
  const [editInsurancePolicyNumber, setEditInsurancePolicyNumber] = useState("");
  const [editInsuranceGroupNumber, setEditInsuranceGroupNumber] = useState("");

  // Header display state
  const [showHeader, setShowHeader] = useState(true);

  useEffect(() => {
    if (!selectedPatient) {
      setLocation("/");
    }
  }, [selectedPatient, setLocation]);

  // AI Intake queries and mutations
  const { data: pendingIntakes = [] } = useQuery<any[]>({
    queryKey: [`/api/patients/${selectedPatient?.id}/pending-intakes`],
    enabled: !!selectedPatient?.id,
  });

  const triggerHistoryCallMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/patients/${selectedPatient?.id}/trigger-history-call`);
    },
    onSuccess: () => {
      toast({
        title: "Call Initiated",
        description: "The AI agent is now calling the patient for their history intake.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to initiate call",
        description: error.message || "An error occurred.",
        variant: "destructive",
      });
    }
  });

  const convertIntakeToNoteMutation = useMutation({
    mutationFn: async (intakeId: string) => {
      await apiRequest("POST", `/api/patients/${selectedPatient?.id}/convert-intake-to-note`, { intakeId });
    },
    onSuccess: () => {
      toast({
        title: "Intake Converted",
        description: "The AI intake history was successfully imported into a new clinic note.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/patients/${selectedPatient?.id}/pending-intakes`] });
      queryClient.invalidateQueries({ queryKey: [`/api/patients/${selectedPatient?.id}/soap-notes`] });
      setActiveTab("clinical");
    },
    onError: (error: any) => {
      toast({
        title: "Failed to convert intake",
        description: error.message || "An error occurred.",
        variant: "destructive",
      });
    }
  });

  // Fetch patient's visit history
  const { data: rawSessions = [], isLoading: sessionsLoading } = useQuery<VisitSummary[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "sessions"],
    enabled: !!selectedPatient,
  });

  // Fetch patient's SOAP notes for diagnoses and imaging
  const { data: soapNotes = [], isLoading: soapLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "soap-notes"],
    enabled: !!selectedPatient,
  });

  const { data: directSoapNote, isLoading: directSoapNoteLoading } = useQuery<any>({
    queryKey: ["/api/soap-notes", noteIdFromUrl],
    enabled: !!noteIdFromUrl && selectedVisitId === noteIdFromUrl,
  });

  const effectiveSessionId = (noteIdFromUrl && selectedVisitId === noteIdFromUrl && directSoapNote?.sessionId)
    ? directSoapNote.sessionId
    : selectedVisitId;

  const { data: selectedTranscription, isLoading: transcriptionLoading } = useQuery<any>({
    queryKey: [`/api/transcriptions/${effectiveSessionId}`],
    enabled: !!effectiveSessionId && effectiveSessionId !== noteIdFromUrl,
  });

  const directNoteContent = directSoapNote
    ? (directSoapNote.structuredNote || directSoapNote.content || [
        directSoapNote.chiefComplaint && `Chief Complaint:\n${directSoapNote.chiefComplaint}`,
        directSoapNote.subjective && `Subjective:\n${directSoapNote.subjective}`,
        directSoapNote.objective && `Objective:\n${directSoapNote.objective}`,
        directSoapNote.assessment && `Assessment:\n${directSoapNote.assessment}`,
        directSoapNote.plan && `Plan:\n${directSoapNote.plan}`,
      ].filter(Boolean).join('\n\n'))
    : null;

  const displayedTranscription = (noteIdFromUrl && selectedVisitId === noteIdFromUrl && directNoteContent)
    ? { content: directNoteContent, sessionId: directSoapNote?.sessionId }
    : selectedTranscription;

  const isNoteLoading = (noteIdFromUrl && selectedVisitId === noteIdFromUrl)
    ? directSoapNoteLoading
    : transcriptionLoading;

  const { data: sessionSoapNote } = useQuery<any>({
    queryKey: ["/api/soap-notes/session", displayedTranscription?.sessionId],
    enabled: !!displayedTranscription?.sessionId,
  });

  // Fetch treatment recommendation for the selected visit (Workers' Comp only)
  const { data: treatmentRecommendation, isLoading: recommendationLoading } = useQuery<any>({
    queryKey: ["/api/treatment-recommendations/soap-note", sessionSoapNote?.id],
    enabled: !!sessionSoapNote?.id && selectedPatient?.caseType === "workers_comp",
  });

  // Fetch clinic settings for header display
  const { data: clinicSettings } = useQuery<any>({
    queryKey: ["/api/clinic-settings"],
  });

  // Fetch patient comments
  const { data: patientComments = [], isLoading: commentsLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "admin-comments"],
    enabled: !!selectedPatient,
  });

  // Create comment mutation
  const createCommentMutation = useMutation({
    mutationFn: async (comment: string) => {
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/admin-comments`, {
        comment,
        commentType: "general"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "admin-comments"] });
      setNewComment("");
    }
  });

  // Delete comment mutation
  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: string) => {
      return await apiRequest("DELETE", `/api/admin-comments/${commentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "admin-comments"] });
    }
  });

  // Fetch patient alerts
  const { data: patientAlerts = [], isLoading: alertsLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "alerts"],
    enabled: !!selectedPatient,
  });

  // Fetch DICOM imaging studies for patient
  const { data: dicomStudies = [], isLoading: dicomLoading, refetch: refetchDicomStudies } = useQuery<any[]>({
    queryKey: [`/api/patients/${selectedPatient?.id}/dicom-studies`],
    enabled: !!selectedPatient?.id,
  });

  // Fetch selected DICOM study with images
  const { data: selectedDicomData, isLoading: dicomImagesLoading } = useQuery<any>({
    queryKey: [`/api/dicom-studies/${selectedDicomStudy}`],
    enabled: !!selectedDicomStudy,
  });

  // Fetch patient vitals
  const { data: patientVitals = [], isLoading: vitalsLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "vitals"],
    enabled: !!selectedPatient,
  });

  // Fetch patient referrals
  const { data: patientReferrals = [], isLoading: referralsLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "referrals"],
    enabled: !!selectedPatient,
  });

  // Create alert mutation
  const createAlertMutation = useMutation({
    mutationFn: async (data: any) => {
      console.log("[Alert] Creating:", data);
      const result = await apiRequest("POST", `/api/patients/${selectedPatient?.id}/alerts`, data);
      console.log("[Alert] Result:", result);
      return result;
    },
    onSuccess: () => {
      toast({ title: "Alert added successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "alerts"] });
      setShowAlertDialog(false);
      setAlertTitle("");
      setAlertDescription("");
      setAlertAllergen("");
      setAlertReaction("");
    },
    onError: (error: any) => {
      console.error("[Alert] Error:", error);
      toast({ title: "Failed to add alert", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Delete alert mutation
  const deleteAlertMutation = useMutation({
    mutationFn: async (alertId: string) => {
      return await apiRequest("DELETE", `/api/alerts/${alertId}`);
    },
    onSuccess: () => {
      toast({ title: "Alert deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "alerts"] });
    },
    onError: (error: any) => {
      toast({ title: "Failed to delete alert", variant: "destructive" });
    }
  });

  // Add allergy mutation (for quick add from patient history)
  const addAllergyMutation = useMutation({
    mutationFn: async (allergyName: string) => {
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/alerts`, {
        alertType: 'allergy',
        title: allergyName,
        description: `Allergy: ${allergyName}`,
        severity: 'medium',
        allergen: allergyName,
        reaction: 'Unknown'
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "alerts"] });
      setShowAllergyEditDialog(false);
      setEditAllergies("");
    }
  });

  // Update patient past medical history mutation
  const updatePmhMutation = useMutation({
    mutationFn: async (pmh: string) => {
      await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, {
        pastMedicalSummary: pmh
      });
      return pmh;
    },
    onSuccess: (pmh) => {
      toast({ title: "Past medical history updated" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, pastMedicalSummary: pmh });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setShowPmhEditDialog(false);
      setEditPmh("");
    }
  });

  // Delete allergy mutation
  const deleteAllergyMutation = useMutation({
    mutationFn: async (alertId: string) => {
      await apiRequest("DELETE", `/api/alerts/${alertId}`);
      return alertId;
    },
    onSuccess: () => {
      toast({ title: "Allergy removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "alerts"] });
    }
  });

  // Delete medication mutation
  const deleteMedicationMutation = useMutation({
    mutationFn: async (prescriptionId: string) => {
      await apiRequest("DELETE", `/api/prescriptions/${prescriptionId}`);
      return prescriptionId;
    },
    onSuccess: () => {
      toast({ title: "Medication removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "prescriptions"] });
    }
  });

  // Delete referral mutation
  const deleteReferralMutation = useMutation({
    mutationFn: async (referralId: string) => {
      await apiRequest("DELETE", `/api/referrals/${referralId}`);
      return referralId;
    },
    onSuccess: () => {
      toast({ title: "Referral removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "referrals"] });
    }
  });

  // Add medication mutation (for quick add from patient history)
  const addMedicationMutation = useMutation({
    mutationFn: async (data: { medication: string; dosage: string }) => {
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/prescriptions`, {
        medicationName: data.medication,
        dosage: data.dosage,
        frequency: 'As directed',
        status: 'active',
        prescribingPhysician: 'Current Provider',
        prescribedDate: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "prescriptions"] });
      setShowMedicationEditDialog(false);
      setEditMedications("");
    }
  });

  // Add referral mutation (for quick add from patient history)
  const addReferralMutation = useMutation({
    mutationFn: async (data: { specialist: string; specialty: string; reason: string }) => {
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/referrals`, {
        specialistName: data.specialist,
        specialty: data.specialty,
        reason: data.reason,
        status: 'pending',
        referralDate: new Date().toISOString()
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "referrals"] });
      setShowReferralEditDialog(false);
      setEditReferralSpecialist("");
      setEditReferralSpecialty("");
      setEditReferralReason("");
    }
  });

  // Update patient identity mutation
  const updatePatientIdentityMutation = useMutation({
    mutationFn: async (data: { name?: string; claimNumber?: string; dateOfInjury?: string }) => {
      console.log("[PatientIdentity] Saving:", data);
      const result = await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, data);
      console.log("[PatientIdentity] Result:", result);
      return data;
    },
    onSuccess: (data) => {
      toast({ title: "Patient info updated successfully" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, ...data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setShowPatientIdentityDialog(false);
    },
    onError: (error: any) => {
      console.error("[PatientIdentity] Error:", error);
      toast({ title: "Failed to update patient info", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Update adjuster info mutation
  const updateAdjusterInfoMutation = useMutation({
    mutationFn: async (data: { adjusterNumber?: string; claimsAdjusterContact?: string; urNumber?: string; mpnName?: string }) => {
      console.log("[AdjusterInfo] Saving:", data);
      const result = await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, data);
      console.log("[AdjusterInfo] Result:", result);
      return data;
    },
    onSuccess: (data) => {
      toast({ title: "Adjuster info updated successfully" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, ...data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setShowAdjusterInfoDialog(false);
    },
    onError: (error: any) => {
      console.error("[AdjusterInfo] Error:", error);
      toast({ title: "Failed to update adjuster info", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Update case status mutation
  const updateCaseStatusMutation = useMutation({
    mutationFn: async (data: { caseType?: string; caseStatus?: string }) => {
      console.log("[CaseStatus] Saving:", data);
      const result = await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, data);
      console.log("[CaseStatus] Result:", result);
      return data;
    },
    onSuccess: (data) => {
      toast({ title: "Case status updated successfully" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, ...data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setShowCaseStatusDialog(false);
    },
    onError: (error: any) => {
      console.error("[CaseStatus] Error:", error);
      toast({ title: "Failed to update case status", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Update body parts mutation
  const updateBodyPartsMutation = useMutation({
    mutationFn: async (data: { bodyPartsOnClaim: string }) => {
      console.log("[BodyParts] Saving:", data);
      const result = await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, data);
      console.log("[BodyParts] Result:", result);
      return data;
    },
    onSuccess: (data) => {
      toast({ title: "Body parts updated successfully" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, ...data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setShowBodyPartsDialog(false);
    },
    onError: (error: any) => {
      console.error("[BodyParts] Error:", error);
      toast({ title: "Failed to update body parts", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Update chief complaint mutation
  const updateChiefComplaintMutation = useMutation({
    mutationFn: async (data: { lastChiefComplaint: string }) => {
      console.log("[ChiefComplaint] Saving:", data);
      const result = await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, data);
      console.log("[ChiefComplaint] Result:", result);
      return data;
    },
    onSuccess: (data) => {
      toast({ title: "Chief complaint updated successfully" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, ...data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setShowChiefComplaintDialog(false);
    },
    onError: (error: any) => {
      console.error("[ChiefComplaint] Error:", error);
      toast({ title: "Failed to update chief complaint", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Update surgery status mutation
  const updateSurgeryStatusMutation = useMutation({
    mutationFn: async (data: { surgeryNeeded?: string; surgeryStatus?: string; surgeryDenialReason?: string; surgeryApprovalDate?: string }) => {
      console.log("[SurgeryStatus] Saving:", data);
      const result = await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, data);
      console.log("[SurgeryStatus] Result:", result);
      return data;
    },
    onSuccess: (data) => {
      toast({ title: "Surgery status updated successfully" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, ...data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setShowSurgeryStatusDialog(false);
    },
    onError: (error: any) => {
      console.error("[SurgeryStatus] Error:", error);
      toast({ title: "Failed to update surgery status", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Create vitals mutation
  const createVitalsMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/vitals`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "vitals"] });
      setShowVitalsDialog(false);
      setVitalsBP({ systolic: "", diastolic: "" });
      setVitalsHR("");
      setVitalsTemp("");
      setVitalsWeight("");
      setVitalsHeight("");
      setVitalsPainLevel("");
      setVitalsO2("");
    }
  });

  // Delete vitals mutation
  const deleteVitalsMutation = useMutation({
    mutationFn: async (vitalId: string) => {
      return await apiRequest("DELETE", `/api/vitals/${vitalId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "vitals"] });
    }
  });

  // Create referral mutation
  const createReferralMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/referrals`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "referrals"] });
      setShowReferralDialog(false);
      setReferralSpecialist("");
      setReferralSpecialty("");
      setReferralReason("");
      setReferralUrgency("routine");
    }
  });

  // Update referral mutation
  const updateReferralMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      return await apiRequest("PATCH", `/api/referrals/${id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "referrals"] });
    }
  });

  // Update pre-visit summary mutation
  const updatePrevisitSummaryMutation = useMutation({
    mutationFn: async (data: {
      socialSummary?: string;
      surgicalSummary?: string;
      pastMedicalSummary?: string;
      habitsSummary?: string;
      careParticipationSummary?: string;
      supportsToCareSummary?: string;
    }) => {
      console.log("[PrevisitSummary] Saving:", data);
      await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, data);
      return data;
    },
    onSuccess: (data) => {
      toast({ title: "Pre-visit summary updated successfully" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, ...data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id] });
      setShowPrevisitEditDialog(false);
    },
    onError: (error: any) => {
      console.error("[PrevisitSummary] Error:", error);
      toast({ title: "Failed to update pre-visit summary", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Update insurance mutation
  const updateInsuranceMutation = useMutation({
    mutationFn: async (data: {
      insuranceProvider?: string;
      insurancePolicyNumber?: string;
      insuranceGroupNumber?: string;
      claimNumber?: string;
      caseStatus?: string;
    }) => {
      await apiRequest("PATCH", `/api/patients/${selectedPatient?.id}`, data);
      return data;
    },
    onSuccess: (data) => {
      toast({ title: "Insurance information updated successfully" });
      if (selectedPatient) {
        setSelectedPatient({ ...selectedPatient, ...data });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id] });
      setShowInsuranceEditDialog(false);
    },
    onError: (error: any) => {
      toast({ title: "Failed to update insurance", description: error?.message || "Unknown error", variant: "destructive" });
    }
  });

  // Fetch prescriptions
  const { data: prescriptions = [], isLoading: prescriptionsLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "prescriptions"],
    enabled: !!selectedPatient,
  });

  // Create prescription mutation
  const createPrescriptionMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/prescriptions`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "prescriptions"] });
      setShowPrescriptionDialog(false);
      setRxMedication("");
      setRxDosage("");
      setRxFrequency("");
      setRxDuration("");
      setRxQuantity("");
      setRxRefills("0");
    }
  });

  // Delete prescription mutation
  const deletePrescriptionMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/prescriptions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "prescriptions"] });
    }
  });

  // Fetch work status forms
  const { data: workStatusForms = [], isLoading: workStatusLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "work-status-forms"],
    enabled: !!selectedPatient,
  });

  // Create work status form mutation
  const createWorkStatusMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/work-status-forms`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "work-status-forms"] });
      setShowWorkStatusDialog(false);
      setWsStatus("modified_duty");
      setWsRestrictions("");
      setWsReturnDate("");
      setWsDuration("");
    }
  });

  // Delete work status form mutation
  const deleteWorkStatusMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/work-status-forms/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "work-status-forms"] });
    }
  });

  const downloadWorkStatusPDF = (form: any) => {
    const pdf = new jsPDF();
    const pageWidth = pdf.internal.pageSize.width;
    const pageHeight = pdf.internal.pageSize.height;
    const margin = 20;
    const maxLineWidth = pageWidth - (margin * 2);
    let y = margin;

    const checkPageBreak = (needed = 40) => {
      if (y > pageHeight - needed) {
        pdf.addPage();
        y = margin;
      }
    };

    const addField = (label: string, value: string, x?: number) => {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text(`${label}: `, x || margin, y);
      const labelWidth = pdf.getTextWidth(`${label}: `);
      pdf.setFont("helvetica", "normal");
      pdf.text(value || 'N/A', (x || margin) + labelWidth, y);
    };

    const statusLabels: Record<string, string> = {
      'full_duty': 'FULL DUTY - No Restrictions',
      'modified_duty': 'MODIFIED DUTY - With Restrictions',
      'off_work': 'OFF WORK - Temporary Total Disability (TTD)',
      'permanent_restrictions': 'PERMANENT RESTRICTIONS - Permanent & Stationary',
    };

    const linkedSoapNote = form.soapNoteId ? soapNotes.find((n: any) => n.id === form.soapNoteId) : null;
    const latestSoapNote = linkedSoapNote || (soapNotes.length > 0 ? soapNotes[0] : null);

    const diagnosis = latestSoapNote?.primaryDiagnosis || latestSoapNote?.assessment || (selectedPatient as any)?.bodyPartsOnClaim || '';
    const icdCodes = latestSoapNote?.icdCodes ? (Array.isArray(latestSoapNote.icdCodes) ? latestSoapNote.icdCodes.join(', ') : latestSoapNote.icdCodes) : '';
    const treatmentPlan = latestSoapNote?.plan || '';

    // Clinic Letterhead
    if (clinicSettings?.clinicName) {
      pdf.setFontSize(16);
      pdf.setFont("helvetica", "bold");
      pdf.text(clinicSettings.clinicName.toUpperCase(), pageWidth / 2, y, { align: 'center' });
      y += 7;
      const addr = [clinicSettings.address, clinicSettings.city, clinicSettings.state, clinicSettings.zipCode].filter(Boolean).join(', ');
      if (addr) {
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
        pdf.text(addr, pageWidth / 2, y, { align: 'center' });
        y += 5;
      }
      const contactLine = [clinicSettings.phone ? `Phone: ${clinicSettings.phone}` : '', clinicSettings.fax ? `Fax: ${clinicSettings.fax}` : ''].filter(Boolean).join('  |  ');
      if (contactLine) {
        pdf.setFontSize(9);
        pdf.text(contactLine, pageWidth / 2, y, { align: 'center' });
        y += 5;
      }
      y += 3;
    }

    pdf.setDrawColor(100, 100, 100);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 5;

    // Title
    pdf.setFontSize(14);
    pdf.setFont("helvetica", "bold");
    pdf.text("WORK STATUS REPORT / RETURN TO WORK FORM", pageWidth / 2, y, { align: 'center' });
    y += 8;
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "normal");
    pdf.text("(California Workers' Compensation)", pageWidth / 2, y, { align: 'center' });
    y += 10;

    pdf.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Patient Info
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 1: PATIENT / EMPLOYEE INFORMATION", margin, y);
    y += 10;

    addField("Patient Name", selectedPatient?.name || '');
    y += 7;

    addField("Date of Birth", selectedPatient?.dateOfBirth || '');
    addField("MRN", selectedPatient?.mrn || '', pageWidth / 2);
    y += 7;

    addField("Date of Injury", (selectedPatient as any)?.dateOfInjury || '');
    addField("Claim #", (selectedPatient as any)?.claimNumber || '', pageWidth / 2);
    y += 7;

    addField("Employer", (selectedPatient as any)?.employer || '');
    addField("Insurance", (selectedPatient as any)?.insuranceProvider || '', pageWidth / 2);
    y += 7;

    if ((selectedPatient as any)?.bodyPartsOnClaim) {
      addField("Body Parts on Claim", (selectedPatient as any).bodyPartsOnClaim);
      y += 7;
    }

    y += 3;
    pdf.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Work Status
    checkPageBreak();
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 2: WORK STATUS DETERMINATION", margin, y);
    y += 10;

    addField("Date of Evaluation", form.formDate ? format(new Date(form.formDate), 'MM/dd/yyyy') : 'N/A');
    y += 8;

    pdf.setFontSize(11);
    pdf.setFont("helvetica", "bold");
    pdf.text("Work Status:", margin, y);
    y += 7;

    Object.entries(statusLabels).forEach(([key, label]) => {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const checkbox = form.workStatus === key ? '[X]' : '[ ]';
      pdf.text(`  ${checkbox}  ${label}`, margin + 5, y);
      y += 6;
    });
    y += 5;

    if (form.duration) {
      addField("Duration of Current Status", form.duration);
      y += 7;
    }

    if (form.returnToWorkDate) {
      addField("Anticipated Return to Work Date", format(new Date(form.returnToWorkDate), 'MM/dd/yyyy'));
      y += 7;
    }

    y += 3;
    pdf.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Restrictions
    checkPageBreak();
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 3: WORK RESTRICTIONS / FUNCTIONAL LIMITATIONS", margin, y);
    y += 10;

    if (form.restrictions) {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text("General Restrictions:", margin, y);
      y += 7;
      pdf.setFont("helvetica", "normal");
      const restrictionLines = pdf.splitTextToSize(form.restrictions, maxLineWidth - 10);
      restrictionLines.forEach((line: string) => {
        checkPageBreak(15);
        pdf.text(line, margin + 5, y);
        y += 5;
      });
      y += 5;
    } else {
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text("No specific restrictions documented.", margin + 5, y);
      y += 7;
    }

    pdf.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Diagnosis & Treatment Plan (auto-populated from SOAP notes)
    checkPageBreak(50);
    pdf.setFontSize(12);
    pdf.setFont("helvetica", "bold");
    pdf.text("SECTION 4: DIAGNOSIS & TREATMENT PLAN", margin, y);
    y += 10;

    if (diagnosis) {
      addField("Primary Diagnosis", '');
      y += 6;
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const diagLines = pdf.splitTextToSize(diagnosis, maxLineWidth - 10);
      diagLines.forEach((line: string) => {
        checkPageBreak(15);
        pdf.text(line, margin + 5, y);
        y += 5;
      });
      y += 3;
    }

    if (icdCodes) {
      addField("ICD-10 Codes", icdCodes);
      y += 7;
    }

    if (treatmentPlan) {
      addField("Treatment Plan", '');
      y += 6;
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      const planLines = pdf.splitTextToSize(treatmentPlan, maxLineWidth - 10);
      planLines.forEach((line: string) => {
        checkPageBreak(15);
        pdf.text(line, margin + 5, y);
        y += 5;
      });
      y += 3;
    }

    if (form.notes) {
      y += 3;
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "bold");
      pdf.text("Additional Notes:", margin, y);
      y += 6;
      pdf.setFont("helvetica", "normal");
      const noteLines = pdf.splitTextToSize(form.notes, maxLineWidth - 10);
      noteLines.forEach((line: string) => {
        checkPageBreak(15);
        pdf.text(line, margin + 5, y);
        y += 5;
      });
    }

    y += 5;
    pdf.line(margin, y, pageWidth - margin, y);
    y += 8;

    // Physician Certification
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

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.line(margin, y, margin + 80, y);
    pdf.text("Physician Signature", margin, y + 5);
    pdf.line(pageWidth - margin - 40, y, pageWidth - margin, y);
    pdf.text("Date", pageWidth - margin - 40, y + 5);
    y += 15;

    addField("Physician Name", form.physicianName || clinicSettings?.providerName || '');
    y += 7;
    if (clinicSettings?.providerNPI) {
      addField("NPI Number", clinicSettings.providerNPI);
      if (clinicSettings?.providerLicense) {
        addField("License No.", clinicSettings.providerLicense, pageWidth / 2);
      }
      y += 7;
    }

    // Footer
    pdf.setFontSize(8);
    pdf.setFont("helvetica", "italic");
    pdf.setTextColor(128, 128, 128);
    pdf.text(`Generated by OrthoPal AI Pro  |  ${format(new Date(), 'MM/dd/yyyy h:mm a')}`, pageWidth / 2, pageHeight - 10, { align: 'center' });

    const patientName = selectedPatient?.name?.replace(/\s+/g, '_') || 'Patient';
    pdf.save(`Work_Status_${patientName}_${form.formDate || format(new Date(), 'yyyy-MM-dd')}.pdf`);
  };

  // Fetch RFA forms
  const { data: rfaForms = [], isLoading: rfaFormsLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "rfa-forms"],
    enabled: !!selectedPatient,
  });

  const handleAddComment = () => {
    if (newComment.trim()) {
      createCommentMutation.mutate(newComment);
    }
  };

  const handleDeleteComment = (commentId: string) => {
    if (confirm("Are you sure you want to delete this comment?")) {
      deleteCommentMutation.mutate(commentId);
    }
  };

  // Fetch patient medical records
  const { data: medicalRecords = [], isLoading: recordsLoading } = useQuery<any[]>({
    queryKey: ["/api/patients", selectedPatient?.id, "medical-records"],
    enabled: !!selectedPatient,
  });

  // Upload medical record mutation
  const uploadRecordMutation = useMutation({
    mutationFn: async (docType: string) => {
      const docTypeLabel = DOCUMENT_TYPE_SECTIONS.find(d => d.value === docType)?.label || docType;
      return await apiRequest("POST", `/api/patients/${selectedPatient?.id}/medical-records/process`, {
        documentText: medicalRecordText,
        fileName: `${docTypeLabel} - ${providerName || 'Provider'} - ${recordDate || new Date().toISOString().split('T')[0]}`,
        category: "medical_records",
        documentType: docType,
        providerName,
        recordDate
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "medical-records"] });
      setMedicalRecordText("");
      setProviderName("");
      setRecordDate("");
      setShowUploadDialog(false);
    }
  });

  // Delete medical record mutation
  const deleteRecordMutation = useMutation({
    mutationFn: async (recordId: string) => {
      return await apiRequest("DELETE", `/api/medical-records/${recordId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", selectedPatient?.id, "medical-records"] });
    }
  });

  const handleUploadRecord = () => {
    if (medicalRecordText.trim()) {
      uploadRecordMutation.mutate(selectedDocumentType);
    }
  };
  
  // Open upload dialog for a specific document type
  const openUploadDialogForType = (docType: string) => {
    setSelectedDocumentType(docType);
    setShowUploadDialog(true);
  };
  
  // Filter records by document type (legacy records without documentType go to "other")
  const getRecordsByType = (docType: string) => {
    if (docType === "other") {
      return medicalRecords.filter((record: any) => 
        !record.documentType || record.documentType === "other"
      );
    }
    return medicalRecords.filter((record: any) => record.documentType === docType);
  };

  const handleDeleteRecord = (recordId: string) => {
    if (confirm("Are you sure you want to delete this medical record?")) {
      deleteRecordMutation.mutate(recordId);
    }
  };

  // Create appointment mutation
  const createAppointmentMutation = useMutation({
    mutationFn: async () => {
      const dateTimeString = `${appointmentDate}T${appointmentTime}:00`;
      return await apiRequest("POST", "/api/appointments", {
        patientId: selectedPatient?.id,
        patientName: selectedPatient?.name || "",
        patientPhone: "",
        patientEmail: "",
        dateOfBirth: selectedPatient?.dateOfBirth || "",
        appointmentType,
        appointmentDate: dateTimeString,
        duration: parseInt(appointmentDuration),
        chiefComplaint: appointmentChiefComplaint,
        notes: appointmentNotes,
        insuranceProvider: selectedPatient?.insuranceProvider || "",
        scheduledBy: "manual",
        status: "scheduled"
      });
    },
    onSuccess: () => {
      setShowAppointmentDialog(false);
      setAppointmentType("");
      setAppointmentDate("");
      setAppointmentTime("");
      setAppointmentDuration("30");
      setAppointmentChiefComplaint("");
      setAppointmentNotes("");
    }
  });

  const handleCreateAppointment = () => {
    if (appointmentType && appointmentDate && appointmentTime) {
      createAppointmentMutation.mutate();
    }
  };

  if (!selectedPatient) {
    return null;
  }

  // Sort sessions by visit date (most recent first) to ensure accurate "Last Visit" metric
  const sessions = [...rawSessions].sort((a, b) => {
    const dateA = a.visitDate ? new Date(a.visitDate).getTime() : 0;
    const dateB = b.visitDate ? new Date(b.visitDate).getTime() : 0;
    return dateB - dateA;
  });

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
  const imagingInfo: ImagingInfo[] = soapNotes
    .filter(note => note.imaging)
    .map(note => ({
      id: note.id,
      date: note.createdAt,
      findings: note.imaging,
      sessionId: note.sessionId,
    }));

  // Create visits array from SOAP notes for Summary tab with proper structure
  const visits = [...soapNotes]
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((note: any) => ({
      ...note,
      visitDate: note.createdAt,
      hpi: note.subjective || note.historyOfPresentIllness || '',
      assessmentText: note.assessment || note.primaryDiagnosis || '',
      planText: note.plan || '',
    }));

  // Filter sessions by visit type and category
  const filteredSessions = sessions.filter(session => {
    const matchesVisitType = visitTypeFilter === "all" || session.visitType === visitTypeFilter;
    const matchesCategory = categoryFilter === "all" || session.visitCategory === categoryFilter;
    return matchesVisitType && matchesCategory;
  });

  const [isCompilingRecords, setIsCompilingRecords] = useState(false);

  const compileMedialRecordsPackage = async () => {
    if (!selectedPatient) return;
    setIsCompilingRecords(true);
    try {
      const response = await fetch(`/api/patients/${selectedPatient.id}/compile-records`, {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to compile records');
      const data = await response.json();

      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.width;
      const pageHeight = pdf.internal.pageSize.height;
      const margin = 20;
      const maxWidth = pageWidth - margin * 2;
      let y = margin;
      let pageNum = 1;

      const checkPage = (needed = 30) => {
        if (y > pageHeight - needed) {
          pdf.setFontSize(8);
          pdf.setTextColor(150);
          pdf.text(`Page ${pageNum}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
          pdf.addPage();
          pageNum++;
          y = margin;
        }
      };

      const addSectionTitle = (title: string) => {
        checkPage(40);
        y += 5;
        pdf.setDrawColor(79, 70, 229);
        pdf.setFillColor(79, 70, 229);
        pdf.rect(margin, y - 5, maxWidth, 10, 'F');
        pdf.setFontSize(13);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(255);
        pdf.text(title.toUpperCase(), margin + 4, y + 2);
        pdf.setTextColor(0);
        y += 12;
      };

      const addField = (label: string, value: string) => {
        checkPage(12);
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "bold");
        pdf.text(`${label}: `, margin, y);
        const labelW = pdf.getTextWidth(`${label}: `);
        pdf.setFont("helvetica", "normal");
        const lines = pdf.splitTextToSize(value || 'N/A', maxWidth - labelW);
        pdf.text(lines, margin + labelW, y);
        y += lines.length * 4.5;
      };

      const addTextBlock = (text: string) => {
        checkPage(15);
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
        const lines = pdf.splitTextToSize(text || '', maxWidth - 4);
        for (const line of lines) {
          checkPage(6);
          pdf.text(line, margin + 2, y);
          y += 4.5;
        }
      };

      const addSubHeader = (title: string) => {
        checkPage(20);
        y += 3;
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(79, 70, 229);
        pdf.text(title, margin, y);
        pdf.setTextColor(0);
        pdf.setDrawColor(200);
        pdf.line(margin, y + 2, margin + maxWidth, y + 2);
        y += 7;
      };

      const p = data.patient;
      const cs = data.clinicSettings;

      if (cs?.clinicName) {
        pdf.setFontSize(16);
        pdf.setFont("helvetica", "bold");
        pdf.text(cs.clinicName.toUpperCase(), pageWidth / 2, y, { align: 'center' });
        y += 6;
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
        const addr = [cs.address, cs.city, cs.state, cs.zipCode].filter(Boolean).join(', ');
        if (addr) { pdf.text(addr, pageWidth / 2, y, { align: 'center' }); y += 4; }
        const contact = [cs.phone, cs.fax ? `Fax: ${cs.fax}` : ''].filter(Boolean).join(' | ');
        if (contact) { pdf.text(contact, pageWidth / 2, y, { align: 'center' }); y += 4; }
        if (cs.providerName) { 
          pdf.setFont("helvetica", "bold");
          pdf.text(`${cs.providerName}${cs.providerTitle ? ', ' + cs.providerTitle : ''}`, pageWidth / 2, y, { align: 'center' }); 
          y += 4; 
        }
        y += 2;
      }

      pdf.setDrawColor(79, 70, 229);
      pdf.setLineWidth(1.5);
      pdf.line(margin, y, margin + maxWidth, y);
      y += 6;

      pdf.setFontSize(18);
      pdf.setFont("helvetica", "bold");
      pdf.setTextColor(79, 70, 229);
      pdf.text('COMPILED MEDICAL RECORDS', pageWidth / 2, y, { align: 'center' });
      pdf.setTextColor(0);
      y += 6;
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Prepared for Attorney/Subpoena Request  |  ${format(new Date(), 'MMMM d, yyyy')}`, pageWidth / 2, y, { align: 'center' });
      y += 10;

      addSectionTitle('Patient Information');
      addField('Patient Name', p.name || '');
      addField('Date of Birth', p.dateOfBirth || '');
      addField('Gender', p.gender || '');
      addField('Phone', p.phone || '');
      addField('Address', [p.address, p.city, p.state, p.zipCode].filter(Boolean).join(', ') || '');
      addField('Case Type', (p.caseType || '').replace(/_/g, ' ').toUpperCase());
      if (p.claimNumber) addField('Claim Number', p.claimNumber);
      if (p.dateOfInjury) addField('Date of Injury', p.dateOfInjury);
      if (p.bodyPartsOnClaim) addField('Body Parts on Claim', p.bodyPartsOnClaim);
      if (p.employer) addField('Employer', p.employer);
      if (p.attorneyName) addField('Attorney', `${p.attorneyName}${p.attorneyPhone ? ' - ' + p.attorneyPhone : ''}`);
      if (p.adjusterName || p.adjusterNumber) addField('Adjuster', `${p.adjusterName || ''}${p.adjusterNumber ? ' - ' + p.adjusterNumber : ''}`);
      y += 5;

      addSectionTitle('Insurance Information');
      addField('Insurance Provider', p.insuranceProvider || 'N/A');
      addField('Insurance ID', p.insuranceId || 'N/A');
      addField('Insurance Group', p.insuranceGroup || 'N/A');
      if (p.secondaryInsurance) addField('Secondary Insurance', p.secondaryInsurance);
      y += 5;

      if (data.referrals?.length > 0) {
        addSectionTitle('Referral Documents');
        data.referrals.forEach((ref: any, idx: number) => {
          addSubHeader(`Referral #${idx + 1} - ${ref.referralDate || 'N/A'}`);
          addField('Referring Physician', ref.referringPhysician || '');
          addField('Specialist', `${ref.specialistName || ''} (${ref.specialistSpecialty || ''})`);
          addField('Reason', ref.reasonForReferral || '');
          addField('Status', (ref.status || '').toUpperCase());
          if (ref.authorizationNumber) addField('Auth #', ref.authorizationNumber);
          if (ref.consultNotes) { addField('Notes', ''); addTextBlock(ref.consultNotes); }
          y += 3;
        });
      }

      const { categorizedRecords: cat } = data;

      if (cat.referralDocuments?.length > 0) {
        addSectionTitle('Uploaded Referral Documents');
        cat.referralDocuments.forEach((rec: any, idx: number) => {
          addSubHeader(`${rec.fileName || `Referral Document #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
          if (rec.providerName) addField('Provider', rec.providerName);
          if (rec.aiSummary) addTextBlock(rec.aiSummary);
          if (rec.keyFindings?.length > 0) {
            addField('Key Findings', rec.keyFindings.join('; '));
          }
          y += 3;
        });
      }

      if (cat.adjudicationLetters?.length > 0) {
        addSectionTitle('Adjudication Letters');
        cat.adjudicationLetters.forEach((rec: any, idx: number) => {
          addSubHeader(`${rec.fileName || `Document #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
          if (rec.aiSummary) addTextBlock(rec.aiSummary);
          if (rec.keyFindings?.length > 0) {
            addField('Key Findings', rec.keyFindings.join('; '));
          }
          y += 3;
        });
      }

      if (cat.form4600?.length > 0) {
        addSectionTitle('4600 Letters / PR-2 Reports');
        cat.form4600.forEach((rec: any, idx: number) => {
          addSubHeader(`${rec.fileName || `Document #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
          if (rec.aiSummary) addTextBlock(rec.aiSummary);
          if (rec.keyFindings?.length > 0) {
            addField('Key Findings', rec.keyFindings.join('; '));
          }
          y += 3;
        });
      }

      if (cat.rfaDocuments?.length > 0) {
        addSectionTitle('Requests for Authorization (RFA)');
        cat.rfaDocuments.forEach((rec: any, idx: number) => {
          addSubHeader(`${rec.fileName || `RFA #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
          if (rec.providerName) addField('Provider', rec.providerName);
          if (rec.aiSummary) addTextBlock(rec.aiSummary);
          if (rec.keyFindings?.length > 0) {
            addField('Key Findings', rec.keyFindings.join('; '));
          }
          y += 3;
        });
      }

      if (data.soapNotes?.length > 0) {
        addSectionTitle(`Clinic Notes (${data.soapNotes.length} Notes from this EMR)`);
        const sortedNotes = [...data.soapNotes].sort((a: any, b: any) => 
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        sortedNotes.forEach((note: any, idx: number) => {
          const noteDate = note.createdAt ? format(new Date(note.createdAt), 'MM/dd/yyyy') : 'N/A';
          const visitType = (note.visitType || 'follow_up').replace(/_/g, ' ');
          addSubHeader(`Visit ${idx + 1}: ${noteDate} - ${visitType}`);
          
          if (note.chiefComplaint) addField('Chief Complaint', note.chiefComplaint);
          if (note.primaryDiagnosis) addField('Primary Diagnosis', note.primaryDiagnosis);
          if (note.icdCodes?.length > 0) addField('ICD-10 Codes', note.icdCodes.join(', '));
          
          if (note.subjective) { addField('Subjective', ''); addTextBlock(note.subjective); }
          if (note.objective) { addField('Objective', ''); addTextBlock(note.objective); }
          if (note.physicalExam) { addField('Physical Exam', ''); addTextBlock(note.physicalExam); }
          if (note.assessment) { addField('Assessment', ''); addTextBlock(note.assessment); }
          if (note.plan) { addField('Plan', ''); addTextBlock(note.plan); }
          if (note.imaging) { addField('Imaging', ''); addTextBlock(note.imaging); }
          if (note.cptCodes?.length > 0) addField('CPT Codes', note.cptCodes.join(', '));
          
          y += 5;
        });
      }

      if (cat.clinicNotes?.length > 0) {
        addSectionTitle('Previous Clinic Notes (Uploaded Records)');
        cat.clinicNotes.forEach((rec: any, idx: number) => {
          addSubHeader(`${rec.fileName || `Record #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
          if (rec.providerName) addField('Provider', rec.providerName);
          if (rec.aiSummary) addTextBlock(rec.aiSummary);
          if (rec.keyFindings?.length > 0) {
            addField('Key Findings', rec.keyFindings.join('; '));
          }
          y += 3;
        });
      }

      if (cat.imagingReports?.length > 0 || data.dicomStudies?.length > 0) {
        addSectionTitle('Imaging Records');
        
        if (cat.imagingReports?.length > 0) {
          cat.imagingReports.forEach((rec: any, idx: number) => {
            addSubHeader(`${rec.fileName || `Imaging Report #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
            if (rec.providerName) addField('Facility', rec.providerName);
            if (rec.aiSummary) addTextBlock(rec.aiSummary);
            if (rec.keyFindings?.length > 0) {
              addField('Key Findings', rec.keyFindings.join('; '));
            }
            y += 3;
          });
        }

        if (data.dicomStudies?.length > 0) {
          addSubHeader('DICOM Imaging Studies');
          data.dicomStudies.forEach((study: any, idx: number) => {
            checkPage(25);
            addField(`Study ${idx + 1}`, `${study.modality || 'Unknown'} - ${study.bodyPart || 'N/A'}${study.laterality ? ' (' + study.laterality + ')' : ''}`);
            if (study.studyDate) addField('  Date', study.studyDate);
            if (study.studyDescription) addField('  Description', study.studyDescription);
            if (study.institutionName) addField('  Facility', study.institutionName);
            addField('  Images', `${study.numberOfSeries || 0} series, ${study.numberOfImages || 0} images`);
            if (study.notes) addField('  Notes', study.notes);
            y += 3;
          });
        }
      }

      if (cat.denials?.length > 0) {
        addSectionTitle('Denial Letters');
        cat.denials.forEach((rec: any, idx: number) => {
          addSubHeader(`${rec.fileName || `Denial #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
          if (rec.aiSummary) addTextBlock(rec.aiSummary);
          if (rec.keyFindings?.length > 0) {
            addField('Key Findings', rec.keyFindings.join('; '));
          }
          y += 3;
        });
      }

      if (cat.workStatusReports?.length > 0) {
        addSectionTitle('Work Status Reports');
        cat.workStatusReports.forEach((rec: any, idx: number) => {
          addSubHeader(`${rec.fileName || `Report #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
          if (rec.aiSummary) addTextBlock(rec.aiSummary);
          if (rec.keyFindings?.length > 0) {
            addField('Key Findings', rec.keyFindings.join('; '));
          }
          y += 3;
        });
      }

      if (cat.otherRecords?.length > 0) {
        addSectionTitle('Other Medical Records');
        cat.otherRecords.forEach((rec: any, idx: number) => {
          addSubHeader(`${rec.fileName || `Record #${idx + 1}`} - ${rec.recordDate || 'N/A'}`);
          if (rec.providerName) addField('Provider', rec.providerName);
          if (rec.aiSummary) addTextBlock(rec.aiSummary);
          if (rec.keyFindings?.length > 0) {
            addField('Key Findings', rec.keyFindings.join('; '));
          }
          y += 3;
        });
      }

      checkPage(40);
      y += 5;
      pdf.setDrawColor(79, 70, 229);
      pdf.setLineWidth(1);
      pdf.line(margin, y, margin + maxWidth, y);
      y += 8;
      pdf.setFontSize(8);
      pdf.setFont("helvetica", "italic");
      pdf.setTextColor(100);
      pdf.text('This document is a compilation of medical records and is intended for legal/attorney review purposes.', pageWidth / 2, y, { align: 'center' });
      y += 4;
      pdf.text(`Generated by OrthoPal AI Pro  |  ${format(new Date(), 'MM/dd/yyyy h:mm a')}`, pageWidth / 2, y, { align: 'center' });
      y += 4;
      const totalSections = [
        data.referrals?.length && 'Referrals',
        cat.adjudicationLetters?.length && 'Adjudication Letters',
        cat.form4600?.length && '4600 Letters',
        data.soapNotes?.length && `${data.soapNotes.length} Clinic Notes`,
        cat.clinicNotes?.length && `${cat.clinicNotes.length} Uploaded Records`,
        (cat.imagingReports?.length || data.dicomStudies?.length) && 'Imaging',
      ].filter(Boolean).join(' | ');
      pdf.text(`Contents: ${totalSections}`, pageWidth / 2, y, { align: 'center' });

      pdf.setFontSize(8);
      pdf.setTextColor(150);
      pdf.text(`Page ${pageNum}`, pageWidth / 2, pageHeight - 8, { align: 'center' });

      const safeName = (p.name || 'Patient').replace(/[^a-zA-Z0-9]/g, '_');
      pdf.save(`Medical_Records_Package_${safeName}_${format(new Date(), 'yyyy-MM-dd')}.pdf`);

      toast({ title: "Medical records package compiled successfully", description: `${pageNum} pages generated with all available records.` });
    } catch (error) {
      console.error("Error compiling records:", error);
      toast({ title: "Failed to compile records", description: "Please try again.", variant: "destructive" });
    } finally {
      setIsCompilingRecords(false);
    }
  };

  const quickActions = [
    { label: "New Clinic Note", path: "/dashboard", icon: Activity, color: "from-teal-500 to-teal-600" },
    { label: "Patient Notes", path: "/patient-summary", icon: FileText, color: "from-blue-500 to-blue-600" },
    { label: "Billing Dashboard", path: "/billing", icon: ClipboardList, color: "from-purple-500 to-purple-600" },
    { label: "Export", path: "/export", icon: Upload, color: "from-green-500 to-green-600" },
  ];

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden md:ml-0">
        {/* Provider/Clinic Header - Shown when header toggle is on */}
        {showHeader && (
          clinicSettings ? (
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-4 md:px-8 py-4 print:block">
              <div className="max-w-7xl mx-auto">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h2 className="text-xl md:text-2xl font-bold">{clinicSettings.providerName || 'Provider Name Not Set'}</h2>
                    {clinicSettings.providerTitle && (
                      <p className="text-indigo-100">{clinicSettings.providerTitle}{clinicSettings.providerSpecialty ? ` - ${clinicSettings.providerSpecialty}` : ''}</p>
                    )}
                  </div>
                  <div className="text-right text-sm">
                    <p className="font-semibold">{clinicSettings.clinicName || 'Clinic Name Not Set'}</p>
                    <p className="text-indigo-100">{clinicSettings.address}</p>
                    <p className="text-indigo-100">{clinicSettings.city}, {clinicSettings.state} {clinicSettings.zipCode}</p>
                    <p className="text-indigo-100">{clinicSettings.phone}{clinicSettings.fax ? ` | Fax: ${clinicSettings.fax}` : ''}</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 border-b border-amber-200 px-4 md:px-8 py-3">
              <div className="max-w-7xl mx-auto flex items-center justify-between">
                <p className="text-amber-800 text-sm">
                  <strong>Header not configured.</strong> Set up your clinic settings to display provider name and practice location.
                </p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setLocation("/clinic-settings")}
                  className="border-amber-300 text-amber-700 hover:bg-amber-100"
                >
                  Configure Settings
                </Button>
              </div>
            </div>
          )
        )}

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
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowHeader(!showHeader)}
                    className={showHeader ? "border-indigo-300 text-indigo-600" : ""}
                    data-testid="button-toggle-header"
                  >
                    <FileText className="h-4 w-4 mr-1" />
                    {showHeader ? "Hide Header" : "Show Header"}
                  </Button>
                  <Button
                    onClick={() => setShowAppointmentDialog(true)}
                    className="bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white shadow-lg"
                    data-testid="button-add-appointment"
                  >
                    <CalendarCheck className="h-4 w-4 mr-2" />
                    Add Appointment
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 overflow-auto bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
            
            {/* Quick Actions */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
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
              <Button
                onClick={compileMedialRecordsPackage}
                disabled={isCompilingRecords}
                className="h-24 flex flex-col items-center justify-center space-y-2 bg-gradient-to-br from-indigo-600 to-violet-600 hover:opacity-90 transition-all shadow-lg hover:shadow-xl"
                data-testid="action-compile-records"
              >
                {isCompilingRecords ? (
                  <>
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="text-sm font-medium">Compiling...</span>
                  </>
                ) : (
                  <>
                    <FileArchive className="h-6 w-6" />
                    <span className="text-sm font-medium text-center leading-tight">Compile Medical Records</span>
                  </>
                )}
              </Button>
            </div>

            {/* AI Intake Actions */}
            <div className="flex flex-col gap-2 bg-indigo-50/50 p-4 rounded-lg border border-indigo-100">
              <h4 className="text-sm font-semibold text-indigo-900 mb-1">AI History Agent</h4>
              <Button 
                variant="outline"
                className="w-full flex items-center justify-start gap-3 bg-white hover:bg-indigo-50 border-indigo-200 text-indigo-700"
                onClick={() => triggerHistoryCallMutation.mutate()}
                disabled={triggerHistoryCallMutation.isPending}
              >
                {triggerHistoryCallMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span className="text-sm font-medium">Initiating Call...</span>
                  </>
                ) : (
                  <>
                    <Phone className="h-5 w-5" />
                    <span className="text-sm font-medium">Trigger History Intake Call</span>
                  </>
                )}
              </Button>

              {pendingIntakes.length > 0 && (
                <div className="mt-2 space-y-2">
                  <div className="text-xs font-medium text-amber-600 bg-amber-50 p-2 rounded flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    Pending Intake Available
                  </div>
                  {pendingIntakes.map((intake: any) => (
                    <Button
                      key={intake.id}
                      variant="default"
                      className="w-full flex items-center justify-start gap-3 bg-indigo-600 hover:bg-indigo-700 text-white"
                      onClick={() => convertIntakeToNoteMutation.mutate(intake.id)}
                      disabled={convertIntakeToNoteMutation.isPending}
                    >
                      {convertIntakeToNoteMutation.isPending ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <FileText className="h-5 w-5" />
                      )}
                      <span className="text-sm font-medium">Import to Clinic Note</span>
                    </Button>
                  ))}
                </div>
              )}
            </div>

            {/* Tabbed Navigation */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <div className="overflow-x-auto pb-2 mb-4">
                <TabsList className="inline-flex h-auto p-1 gap-1 min-w-max bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <TabsTrigger value="realtime-scribe" className="text-xs px-3 py-2 whitespace-nowrap text-indigo-700 bg-indigo-50 border border-indigo-200">
                    <Mic className="h-4 w-4 mr-1 text-indigo-600 animate-pulse" />
                    Live Scribe
                  </TabsTrigger>
                  <TabsTrigger value="op-note" className="text-xs px-3 py-2 whitespace-nowrap text-emerald-700 bg-emerald-50 border border-emerald-200">
                    <FileText className="h-4 w-4 mr-1 text-emerald-600" />
                    Op Note
                  </TabsTrigger>
                  <TabsTrigger value="summary" className="text-xs px-3 py-2 whitespace-nowrap">
                    <ClipboardList className="h-4 w-4 mr-1" />
                    Summary
                  </TabsTrigger>
                  <TabsTrigger value="case-info" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Briefcase className="h-4 w-4 mr-1" />
                    Case Info
                  </TabsTrigger>
                  <TabsTrigger value="clinical-summary" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Activity className="h-4 w-4 mr-1" />
                    Clinical
                  </TabsTrigger>
                  <TabsTrigger value="general" className="text-xs px-3 py-2 whitespace-nowrap">
                    <User className="h-4 w-4 mr-1" />
                    General
                  </TabsTrigger>
                  <TabsTrigger value="insurance" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Shield className="h-4 w-4 mr-1" />
                    Insurance
                  </TabsTrigger>
                  <TabsTrigger value="alerts" className="text-xs px-3 py-2 whitespace-nowrap">
                    <AlertTriangle className="h-4 w-4 mr-1" />
                    Alerts
                  </TabsTrigger>
                  <TabsTrigger value="forms" className="text-xs px-3 py-2 whitespace-nowrap">
                    <FileSpreadsheet className="h-4 w-4 mr-1" />
                    Forms
                  </TabsTrigger>
                  <TabsTrigger value="mtus-auth" className="text-xs px-3 py-2 whitespace-nowrap">
                    <ClipboardList className="h-4 w-4 mr-1" />
                    MTUS Auth
                  </TabsTrigger>
                  <TabsTrigger value="impairment" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Activity className="h-4 w-4 mr-1" />
                    Impairment
                  </TabsTrigger>
                  <TabsTrigger value="patient-history" className="text-xs px-3 py-2 whitespace-nowrap">
                    <ClipboardList className="h-4 w-4 mr-1" />
                    History
                  </TabsTrigger>
                  <TabsTrigger value="visits" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Calendar className="h-4 w-4 mr-1" />
                    Visits
                  </TabsTrigger>
                  <TabsTrigger value="appointments" className="text-xs px-3 py-2 whitespace-nowrap">
                    <CalendarCheck className="h-4 w-4 mr-1" />
                    Appointments
                  </TabsTrigger>
                  <TabsTrigger value="diagnoses" className="text-xs px-3 py-2 whitespace-nowrap">
                    <FileText className="h-4 w-4 mr-1" />
                    Diagnoses
                  </TabsTrigger>
                  <TabsTrigger value="vitals" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Stethoscope className="h-4 w-4 mr-1" />
                    Vitals
                  </TabsTrigger>
                  <TabsTrigger value="referrals" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Mail className="h-4 w-4 mr-1" />
                    Referrals
                  </TabsTrigger>
                  <TabsTrigger value="eprescribe" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Pill className="h-4 w-4 mr-1" />
                    E-Prescribe
                  </TabsTrigger>
                  <TabsTrigger value="imaging" className="text-xs px-3 py-2 whitespace-nowrap">
                    <Image className="h-4 w-4 mr-1" />
                    Imaging
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Real-time Scribe Tab Content */}
              <TabsContent value="realtime-scribe" className="mt-0 space-y-4">
                <RealtimeScribePanel onSave={(state) => {
                  toast({
                    title: "Live Scribe Data Saved",
                    description: "The structured note has been committed to the patient's record.",
                  });
                  queryClient.invalidateQueries({ queryKey: [`/api/patients/${selectedPatient?.id}/soap-notes`] });
                }} />
              </TabsContent>

              {/* Op Note Tab Content */}
              <TabsContent value="op-note" className="mt-0 space-y-4">
                <OpNoteGenerator 
                  patientId={selectedPatient?.id || ""} 
                  onSave={() => {
                    queryClient.invalidateQueries({ queryKey: [`/api/patients/${selectedPatient?.id}/operative-notes`] });
                  }} 
                />
              </TabsContent>

              {/* Summary Tab Content */}
              <TabsContent value="summary">
                <div className="space-y-6">
                  {/* Last Visit Summary */}
                  <Card className="border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-white dark:from-violet-900/20 dark:to-slate-800">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-violet-500 to-purple-600 rounded-lg">
                            <Calendar className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">Last-visit Summary</CardTitle>
                            <CardDescription>Previous visit: {visits && visits.length > 0 ? format(new Date(visits[0].visitDate || visits[0].createdAt), 'MMMM d, yyyy') : 'No previous visits'}</CardDescription>
                          </div>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {visits && visits.length > 0 ? (
                        <div className="space-y-4">
                          <div>
                            <h4 className="text-sm font-semibold text-violet-700 dark:text-violet-300 mb-2 flex items-center">
                              <FileText className="h-4 w-4 mr-2" />
                              HPI:
                            </h4>
                            <p className="text-sm text-slate-700 dark:text-slate-300 bg-violet-50 dark:bg-violet-900/20 p-3 rounded-lg">
                              {visits[0].subjective || visits[0].historyOfPresentIllness || 'No HPI recorded'}
                            </p>
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-violet-700 dark:text-violet-300 mb-2 flex items-center">
                              <Activity className="h-4 w-4 mr-2" />
                              Assessment:
                            </h4>
                            <p className="text-sm text-slate-700 dark:text-slate-300 bg-violet-50 dark:bg-violet-900/20 p-3 rounded-lg">
                              {visits[0].assessment || visits[0].primaryDiagnosis || 'No assessment recorded'}
                            </p>
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-violet-700 dark:text-violet-300 mb-2 flex items-center">
                              <ClipboardList className="h-4 w-4 mr-2" />
                              Plan:
                            </h4>
                            <p className="text-sm text-slate-700 dark:text-slate-300 bg-violet-50 dark:bg-violet-900/20 p-3 rounded-lg">
                              {visits[0].plan || 'No plan recorded'}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-8 text-slate-500">
                          <Calendar className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                          <p>No previous visits recorded</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Pre-visit Summary */}
                  <Card className="border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-900/20 dark:to-slate-800">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-lg">
                            <User className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle className="text-lg">Pre-visit Summary</CardTitle>
                            <CardDescription>Patient background information</CardDescription>
                          </div>
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setPrevisitSocial(selectedPatient?.socialSummary || '');
                            setPrevisitSurgical(selectedPatient?.surgicalSummary || '');
                            setPrevisitPast(selectedPatient?.pastMedicalSummary || '');
                            setPrevisitHabits(selectedPatient?.habitsSummary || '');
                            setPrevisitCareParticipation(selectedPatient?.careParticipationSummary || '');
                            setPrevisitSupports(selectedPatient?.supportsToCareSummary || '');
                            setShowPrevisitEditDialog(true);
                          }}
                          className="border-indigo-300 text-indigo-600 hover:bg-indigo-50"
                        >
                          Edit
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                          <h4 className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-2">Social:</h4>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {selectedPatient?.socialSummary || 'No social history recorded'}
                          </p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                          <h4 className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-2">Surgical:</h4>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {selectedPatient?.surgicalSummary || 'No surgical history provided'}
                          </p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                          <h4 className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-2">Past:</h4>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {selectedPatient?.pastMedicalSummary || 'No past medical history recorded'}
                          </p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                          <h4 className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-2">Habits:</h4>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {selectedPatient?.habitsSummary || 'No habit information recorded'}
                          </p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                          <h4 className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-2">Care Participation:</h4>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {selectedPatient?.careParticipationSummary || 'No care participation recorded'}
                          </p>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-lg border border-slate-200 dark:border-slate-700">
                          <h4 className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-2">Supports to Care:</h4>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {selectedPatient?.supportsToCareSummary || 'No supports to care recorded'}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Patient History Section */}
                  <Card className="border-2 border-green-200 bg-gradient-to-br from-green-50 to-white dark:from-green-900/20 dark:to-slate-800">
                    <CardHeader className="pb-3">
                      <div className="flex items-center space-x-3">
                        <div className="p-2 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg">
                          <FileText className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="text-lg">Patient-History</CardTitle>
                          <CardDescription>Medical history and current status</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg border border-red-200 dark:border-red-800">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="text-sm font-semibold text-red-700 dark:text-red-300 flex items-center">
                              <AlertTriangle className="h-4 w-4 mr-2" />
                              Allergies:
                            </h4>
                            <Button 
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditAllergies(patientAlerts?.filter((a: any) => a.alertType === 'allergy').map((a: any) => a.title).join(', ') || '');
                                setShowAllergyEditDialog(true);
                              }}
                              className="h-6 w-6 p-0 text-red-600 hover:bg-red-100"
                            >
                              <Edit2 className="h-3 w-3" />
                            </Button>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {patientAlerts?.filter((a: any) => a.alertType === 'allergy').map((a: any) => a.title).join(', ') || 'None'}
                          </p>
                        </div>
                        <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="text-sm font-semibold text-blue-700 dark:text-blue-300 flex items-center">
                              <Pill className="h-4 w-4 mr-2" />
                              Medications:
                            </h4>
                            <Button 
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditMedications(prescriptions?.map((p: any) => `${p.medicationName || p.medication} ${p.dosage}`).join(', ') || '');
                                setShowMedicationEditDialog(true);
                              }}
                              className="h-6 w-6 p-0 text-blue-600 hover:bg-blue-100"
                            >
                              <Edit2 className="h-3 w-3" />
                            </Button>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {prescriptions?.map((p: any) => `${p.medicationName || p.medication} ${p.dosage}`).join(', ') || 'None currently'}
                          </p>
                        </div>
                        <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="text-sm font-semibold text-amber-700 dark:text-amber-300 flex items-center">
                              <Activity className="h-4 w-4 mr-2" />
                              Past Medical History:
                            </h4>
                            <Button 
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditPmh(selectedPatient?.pastMedicalSummary || 
                                  soapNotes.find((n: any) => n.pastMedicalHistory)?.pastMedicalHistory ||
                                  diagnoses?.map((d: any) => d.primaryDiagnosis).join(', ') || '');
                                setShowPmhEditDialog(true);
                              }}
                              className="h-6 w-6 p-0 text-amber-600 hover:bg-amber-100"
                            >
                              <Edit2 className="h-3 w-3" />
                            </Button>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {selectedPatient?.pastMedicalSummary || 
                             soapNotes.find((n: any) => n.pastMedicalHistory)?.pastMedicalHistory ||
                             diagnoses?.map((d: any) => d.primaryDiagnosis).join(', ') || 
                             'No past medical history'}
                          </p>
                        </div>
                        <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="text-sm font-semibold text-purple-700 dark:text-purple-300 flex items-center">
                              <ImageIcon className="h-4 w-4 mr-2" />
                              Imaging:
                            </h4>
                            <Button 
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setActiveTab('imaging');
                                setShowDicomUploader(true);
                              }}
                              className="h-7 text-xs border-purple-300 text-purple-700 hover:bg-purple-100"
                            >
                              <Upload className="h-3 w-3 mr-1" />
                              Upload
                            </Button>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {imagingInfo.length > 0 ? imagingInfo.map((i: any) => i.findings?.substring(0, 100)).join('; ') : 'No imaging on file'}
                          </p>
                        </div>
                        <div className="bg-teal-50 dark:bg-teal-900/20 p-4 rounded-lg border border-teal-200 dark:border-teal-800 md:col-span-2">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="text-sm font-semibold text-teal-700 dark:text-teal-300 flex items-center">
                              <Mail className="h-4 w-4 mr-2" />
                              Referrals:
                            </h4>
                            <Button 
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setEditReferralSpecialist('');
                                setEditReferralSpecialty('');
                                setEditReferralReason('');
                                setShowReferralEditDialog(true);
                              }}
                              className="h-6 w-6 p-0 text-teal-600 hover:bg-teal-100"
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {patientReferrals?.map((r: any) => `${r.specialistName} (${r.specialty})`).join(', ') || 'None'}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Previous Visits Section */}
                  <Card className="border-2 border-slate-200 bg-white dark:bg-slate-800">
                    <CardHeader className="pb-3">
                      <div className="flex items-center space-x-3">
                        <div className="p-2 bg-gradient-to-br from-slate-500 to-slate-600 rounded-lg">
                          <Calendar className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle className="text-lg">Previous Visits</CardTitle>
                          <CardDescription>Complete visit history</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <ScrollArea className="h-[400px] pr-4">
                        {visits && visits.length > 0 ? (
                          <div className="space-y-4">
                            {visits.slice(0, 10).map((visit: any, index: number) => (
                              <div 
                                key={visit.id} 
                                className="border border-slate-200 dark:border-slate-700 rounded-lg p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 hover:border-violet-300 transition-colors cursor-pointer"
                                onClick={() => {
                                  setNoteIdFromUrl(null);
                                  setSelectedVisitId(visit.id);
                                  setShowNoteDialog(true);
                                }}
                              >
                                <div className="flex items-center justify-between mb-3">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
                                      {format(new Date(visit.visitDate || visit.createdAt), 'MMMM d, yyyy')}
                                    </Badge>
                                    {visit.status === 'finalized' && (
                                      <Badge variant="default" className="bg-green-500">Finalized</Badge>
                                    )}
                                  </div>
                                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-violet-500" />
                                </div>
                                <div className="space-y-2">
                                  <div>
                                    <span className="text-xs font-semibold text-violet-600 dark:text-violet-400">HPI:</span>
                                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                                      {visit.subjective || visit.historyOfPresentIllness || 'No HPI recorded'}
                                    </p>
                                  </div>
                                  <div>
                                    <span className="text-xs font-semibold text-violet-600 dark:text-violet-400">Assessment:</span>
                                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-1">
                                      {visit.assessment || visit.primaryDiagnosis || 'No assessment'}
                                    </p>
                                  </div>
                                  <div>
                                    <span className="text-xs font-semibold text-violet-600 dark:text-violet-400">Plan:</span>
                                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-1">
                                      {visit.plan || 'No plan'}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-12 text-slate-500">
                            <Calendar className="h-16 w-16 mx-auto mb-4 text-slate-300" />
                            <p className="text-lg font-medium">No previous visits</p>
                            <p className="text-sm">Start a new transcription to create visit records</p>
                          </div>
                        )}
                      </ScrollArea>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Case Information Tab */}
              <TabsContent value="case-info">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Patient Identity Card */}
                  <Card className="border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-900/20 dark:to-slate-800">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-lg">
                            <User className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Patient Identity</CardTitle>
                            <CardDescription>Basic identification information</CardDescription>
                          </div>
                        </div>
                        <Button 
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditPatientName(selectedPatient.name || '');
                            setEditClaimNumber(selectedPatient.claimNumber || '');
                            setEditDateOfInjury(selectedPatient.dateOfInjury || '');
                            setShowPatientIdentityDialog(true);
                          }}
                          className="h-8 w-8 p-0 text-indigo-600 hover:bg-indigo-100"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Full Name</p>
                          <p className="font-semibold text-lg">{selectedPatient.name}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">MRN / Case Number</p>
                          <p className="font-semibold text-lg">{selectedPatient.mrn}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Claim Number</p>
                          <p className="font-semibold">{selectedPatient.claimNumber || 'Not assigned'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Date of Injury</p>
                          <p className="font-semibold">{selectedPatient.dateOfInjury || 'Not documented'}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Adjuster Information Card */}
                  <Card className="border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-white dark:from-blue-900/20 dark:to-slate-800">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg">
                            <Building2 className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Adjuster Information</CardTitle>
                            <CardDescription>Claims adjuster contact details</CardDescription>
                          </div>
                        </div>
                        <Button 
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditAdjusterNumber(selectedPatient.adjusterNumber || '');
                            setEditAdjusterContact(selectedPatient.claimsAdjusterContact || '');
                            setEditUrNumber(selectedPatient.urNumber || '');
                            setEditMpnName(selectedPatient.mpnName || '');
                            setShowAdjusterInfoDialog(true);
                          }}
                          className="h-8 w-8 p-0 text-blue-600 hover:bg-blue-100"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Adjuster Number</p>
                          <p className="font-semibold">{selectedPatient.adjusterNumber || 'Not provided'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Adjuster Contact</p>
                          <p className="font-semibold">{selectedPatient.claimsAdjusterContact || 'Not provided'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">UR Number</p>
                          <p className="font-semibold">{selectedPatient.urNumber || 'Not assigned'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">MPN Name</p>
                          <p className="font-semibold">{selectedPatient.mpnName || 'Not in MPN'}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Case Status Card */}
                  <Card className="border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-white dark:from-purple-900/20 dark:to-slate-800">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg">
                            <Briefcase className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Case Status</CardTitle>
                            <CardDescription>Current status and settlement information</CardDescription>
                          </div>
                        </div>
                        <Button 
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditCaseType(selectedPatient.caseType || 'private_insurance');
                            setEditCaseStatus(selectedPatient.caseStatus || 'pending');
                            setShowCaseStatusDialog(true);
                          }}
                          className="h-8 w-8 p-0 text-purple-600 hover:bg-purple-100"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Case Type</p>
                          <Badge className={`mt-1 ${
                            selectedPatient.caseType === 'workers_comp' ? 'bg-amber-100 text-amber-800 border-amber-300' :
                            selectedPatient.caseType === 'personal_injury' ? 'bg-red-100 text-red-800 border-red-300' :
                            'bg-blue-100 text-blue-800 border-blue-300'
                          }`}>
                            {selectedPatient.caseType === 'workers_comp' ? "Workers' Comp" :
                             selectedPatient.caseType === 'personal_injury' ? 'Personal Injury' :
                             selectedPatient.caseType || 'Private Insurance'}
                          </Badge>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Case Status</p>
                          <Badge className={`mt-1 ${
                            selectedPatient.caseStatus === 'accepted' ? 'bg-green-100 text-green-800 border-green-300' :
                            selectedPatient.caseStatus === 'denied' ? 'bg-red-100 text-red-800 border-red-300' :
                            selectedPatient.caseStatus === 'settled' ? 'bg-blue-100 text-blue-800 border-blue-300' :
                            'bg-yellow-100 text-yellow-800 border-yellow-300'
                          }`}>
                            {selectedPatient.caseStatus === 'accepted' ? 'Accepted' :
                             selectedPatient.caseStatus === 'denied' ? 'Denied' :
                             selectedPatient.caseStatus === 'settled' ? 'Settled' :
                             'Pending'}
                          </Badge>
                        </div>
                        {selectedPatient.caseStatus === 'settled' && (
                          <>
                            <div>
                              <p className="text-sm text-slate-500 dark:text-slate-400">Settlement Amount</p>
                              <p className="font-semibold text-green-600">{selectedPatient.settlementAmount ? `$${selectedPatient.settlementAmount}` : 'Not disclosed'}</p>
                            </div>
                            <div>
                              <p className="text-sm text-slate-500 dark:text-slate-400">Settlement Date</p>
                              <p className="font-semibold">{selectedPatient.settlementDate || 'Not recorded'}</p>
                            </div>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Body Parts Card */}
                  <Card className="border-2 border-rose-200 bg-gradient-to-br from-rose-50 to-white dark:from-rose-900/20 dark:to-slate-800">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-rose-500 to-rose-600 rounded-lg">
                            <Activity className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Body Parts on Claim</CardTitle>
                            <CardDescription>Anatomical regions covered by this case</CardDescription>
                          </div>
                        </div>
                        <Button 
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditBodyParts(selectedPatient.bodyPartsOnClaim || '');
                            setShowBodyPartsDialog(true);
                          }}
                          className="h-8 w-8 p-0 text-rose-600 hover:bg-rose-100"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {selectedPatient.bodyPartsOnClaim ? (
                        <div className="flex flex-wrap gap-2">
                          {selectedPatient.bodyPartsOnClaim.split(',').map((part: string, idx: number) => (
                            <Badge key={idx} variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300">
                              {part.trim()}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <p className="text-slate-500 dark:text-slate-400">No body parts documented on claim</p>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Clinical Summary Tab */}
              <TabsContent value="clinical-summary">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Chief Complaint Card */}
                  <Card className="border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-white dark:from-violet-900/20 dark:to-slate-800">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-violet-500 to-violet-600 rounded-lg">
                            <AlertTriangle className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Chief Complaint</CardTitle>
                            <CardDescription>Primary reason for visits</CardDescription>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-violet-600 hover:bg-violet-100"
                          onClick={() => {
                            setEditChiefComplaint(selectedPatient.lastChiefComplaint || '');
                            setShowChiefComplaintDialog(true);
                          }}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="font-medium text-slate-800 dark:text-slate-200">
                        {selectedPatient.lastChiefComplaint || selectedPatient.commonChiefComplaints || 'No chief complaint documented'}
                      </p>
                      {selectedPatient.primaryAnatomicalCategory && (
                        <Badge className="mt-3 bg-violet-100 text-violet-800 border-violet-300 dark:bg-violet-900/50 dark:text-violet-300">
                          {selectedPatient.primaryAnatomicalCategory}
                        </Badge>
                      )}
                    </CardContent>
                  </Card>

                  {/* Surgery Status Card */}
                  <Card className="border-2 border-orange-200 bg-gradient-to-br from-orange-50 to-white dark:from-orange-900/20 dark:to-slate-800">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg">
                            <Stethoscope className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Surgery Status</CardTitle>
                            <CardDescription>Surgical recommendation and authorization</CardDescription>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-orange-600 hover:bg-orange-100"
                          onClick={() => {
                            setEditSurgeryNeeded(selectedPatient.surgeryNeeded || 'unknown');
                            setEditSurgeryStatus(selectedPatient.surgeryStatus || '');
                            setEditSurgeryDenialReason(selectedPatient.surgeryDenialReason || '');
                            setEditSurgeryApprovalDate(selectedPatient.surgeryApprovalDate || '');
                            setShowSurgeryStatusDialog(true);
                          }}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-500 dark:text-slate-400">Surgery Needed?</span>
                        <Badge className={`${
                          selectedPatient.surgeryNeeded === 'yes' ? 'bg-red-100 text-red-800 border-red-300' :
                          selectedPatient.surgeryNeeded === 'no' ? 'bg-green-100 text-green-800 border-green-300' :
                          'bg-gray-100 text-gray-800 border-gray-300'
                        }`}>
                          {selectedPatient.surgeryNeeded === 'yes' ? 'Yes' :
                           selectedPatient.surgeryNeeded === 'no' ? 'No' :
                           'Unknown'}
                        </Badge>
                      </div>
                      {selectedPatient.surgeryNeeded === 'yes' && (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-slate-500 dark:text-slate-400">Authorization Status</span>
                            <Badge className={`${
                              selectedPatient.surgeryStatus === 'approved' ? 'bg-green-100 text-green-800 border-green-300' :
                              selectedPatient.surgeryStatus === 'denied' ? 'bg-red-100 text-red-800 border-red-300' :
                              selectedPatient.surgeryStatus === 'pending' ? 'bg-yellow-100 text-yellow-800 border-yellow-300' :
                              'bg-gray-100 text-gray-800 border-gray-300'
                            }`}>
                              {selectedPatient.surgeryStatus === 'approved' ? 'Approved' :
                               selectedPatient.surgeryStatus === 'denied' ? 'Denied' :
                               selectedPatient.surgeryStatus === 'pending' ? 'Pending' :
                               'Not Requested'}
                            </Badge>
                          </div>
                          {selectedPatient.surgeryStatus === 'denied' && selectedPatient.surgeryDenialReason && (
                            <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200">
                              <p className="text-sm text-red-700 dark:text-red-300">
                                <strong>Denial Reason:</strong> {selectedPatient.surgeryDenialReason}
                              </p>
                            </div>
                          )}
                          {selectedPatient.surgeryStatus === 'approved' && selectedPatient.surgeryApprovalDate && (
                            <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200">
                              <p className="text-sm text-green-700 dark:text-green-300">
                                <strong>Approved on:</strong> {selectedPatient.surgeryApprovalDate}
                              </p>
                            </div>
                          )}
                        </>
                      )}
                    </CardContent>
                  </Card>

                  {/* Previous Visits Summary Card */}
                  <Card className="border-2 border-teal-200 bg-gradient-to-br from-teal-50 to-white dark:from-teal-900/20 dark:to-slate-800 lg:col-span-2">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-teal-500 to-teal-600 rounded-lg">
                            <Calendar className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Previous Visits Summary</CardTitle>
                            <CardDescription>Recent visit history at a glance</CardDescription>
                          </div>
                        </div>
                        <Badge variant="outline">{sessions.length} total visits</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {sessionsLoading ? (
                        <div className="text-center py-8 text-slate-500">Loading visits...</div>
                      ) : sessions.length === 0 ? (
                        <div className="text-center py-8 text-slate-500">No previous visits recorded</div>
                      ) : (
                        <div className="space-y-3">
                          {sessions.slice(0, 5).map((session) => (
                            <div 
                              key={session.id} 
                              className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 rounded-lg border border-teal-100 dark:border-teal-800 hover:border-teal-300 hover:shadow-md transition-all cursor-pointer"
                              onClick={() => {
                                setSelectedVisitId(session.id);
                                setShowNoteDialog(true);
                              }}
                            >
                              <div className="flex items-center space-x-3">
                                <div className="p-2 bg-teal-100 dark:bg-teal-900/50 rounded-lg">
                                  <Calendar className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                                </div>
                                <div>
                                  <p className="font-medium text-slate-800 dark:text-slate-200">
                                    {session.visitDate ? format(new Date(session.visitDate), 'MMM d, yyyy') : 'Unknown date'}
                                  </p>
                                  <p className="text-sm text-slate-500 dark:text-slate-400">
                                    {session.chiefComplaint?.substring(0, 60) || 'No complaint documented'}{session.chiefComplaint?.length > 60 ? '...' : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {VISIT_TYPES.find(t => t.value === session.visitType)?.label || session.visitType || 'General'}
                                </Badge>
                                <ArrowRight className="h-4 w-4 text-teal-400" />
                              </div>
                            </div>
                          ))}
                          {sessions.length > 5 && (
                            <Button
                              variant="outline"
                              className="w-full mt-2"
                              onClick={() => setActiveTab('visits')}
                            >
                              View all {sessions.length} visits
                              <ArrowRight className="h-4 w-4 ml-2" />
                            </Button>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Imaging Summary Card */}
                  <Card className="border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-white dark:from-purple-900/20 dark:to-slate-800 lg:col-span-2">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg">
                            <Image className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Imaging Summary</CardTitle>
                            <CardDescription>Recent imaging studies and findings</CardDescription>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{imagingInfo.length} imaging records</Badge>
                          <Button 
                            size="sm"
                            onClick={() => {
                              setActiveTab('imaging');
                              setShowDicomUploader(true);
                            }}
                            className="bg-purple-600 hover:bg-purple-700"
                          >
                            <Upload className="h-4 w-4 mr-1" />
                            Upload DICOM
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {soapLoading ? (
                        <div className="text-center py-8 text-slate-500">Loading imaging records...</div>
                      ) : imagingInfo.length === 0 ? (
                        <div className="text-center py-8 text-slate-500">
                          <Image className="h-12 w-12 mx-auto mb-2 opacity-50" />
                          No imaging studies documented
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {imagingInfo.slice(0, 4).map((img) => (
                            <div key={img.id} className="p-3 bg-white dark:bg-slate-800 rounded-lg border border-purple-100 dark:border-purple-800">
                              <div className="flex items-start justify-between">
                                <div className="flex items-start space-x-3">
                                  <div className="p-2 bg-purple-100 dark:bg-purple-900/50 rounded-lg mt-0.5">
                                    <Image className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                                  </div>
                                  <div>
                                    <p className="text-sm text-slate-500 dark:text-slate-400">
                                      {img.date ? format(new Date(img.date), 'MMM d, yyyy') : 'Date unknown'}
                                    </p>
                                    <p className="font-medium text-slate-800 dark:text-slate-200 mt-1">
                                      {img.findings?.substring(0, 150) || 'No findings documented'}{img.findings?.length > 150 ? '...' : ''}
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                          {imagingInfo.length > 4 && (
                            <Button
                              variant="outline"
                              className="w-full mt-2"
                              onClick={() => setActiveTab('forms')}
                            >
                              View all {imagingInfo.length} imaging records
                              <ArrowRight className="h-4 w-4 ml-2" />
                            </Button>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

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
                          <p className="text-sm text-slate-500 dark:text-slate-400">Case Type</p>
                          <p className="font-semibold">{selectedPatient.caseType === 'workers_comp' ? "Workers' Comp" : selectedPatient.caseType === 'personal_injury' ? 'Personal Injury' : 'Private'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Insurance</p>
                          <p className="font-semibold">{selectedPatient.insuranceProvider || 'Not provided'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Claims Adjuster</p>
                          <p className="font-semibold text-xs">{selectedPatient.claimsAdjusterContact || 'Not provided'}</p>
                        </div>
                      </div>
                      {selectedPatient.claimNumber && (
                        <div>
                          <p className="text-sm text-slate-500 dark:text-slate-400">Claim Number</p>
                          <p className="font-mono font-semibold">{selectedPatient.claimNumber}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Administrative Comments */}
                  <Card className="border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-white">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-2 bg-gradient-to-br from-amber-500 to-amber-600 rounded-lg">
                            <MessageSquare className="h-5 w-5 text-white" />
                          </div>
                          <div>
                            <CardTitle>Administrative Notes</CardTitle>
                            <CardDescription>Internal staff comments and reminders</CardDescription>
                          </div>
                        </div>
                        <Badge variant="outline" className="text-xs">
                          {patientComments.length} {patientComments.length === 1 ? 'note' : 'notes'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {/* Add Comment Input */}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            placeholder="Add a note (e.g., 'Called patient - left voicemail')"
                            className="flex-1 px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleAddComment();
                              }
                            }}
                            data-testid="input-admin-comment"
                          />
                          <Button
                            onClick={handleAddComment}
                            disabled={!newComment.trim() || createCommentMutation.isPending}
                            size="sm"
                            className="bg-amber-500 hover:bg-amber-600 text-white"
                            data-testid="button-add-comment"
                          >
                            <Send className="h-4 w-4" />
                          </Button>
                        </div>

                        {/* Comments List */}
                        <ScrollArea className="h-[250px]">
                          <div className="space-y-3 pr-4">
                            {commentsLoading ? (
                              <div className="text-center py-8 text-slate-500 text-sm">
                                Loading comments...
                              </div>
                            ) : patientComments.length === 0 ? (
                              <div className="text-center py-8 text-slate-500 text-sm">
                                <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                <p>No administrative notes yet</p>
                                <p className="text-xs text-slate-400 mt-1">Add notes to track patient communications</p>
                              </div>
                            ) : (
                              patientComments.map((comment: any) => (
                                <div
                                  key={comment.id}
                                  className="p-3 bg-white rounded-lg border border-slate-200 shadow-sm hover:shadow-md transition-shadow"
                                  data-testid={`comment-${comment.id}`}
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1">
                                      <p className="text-sm text-slate-900">{comment.comment}</p>
                                      <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
                                        <span className="font-medium">{comment.authorName}</span>
                                        <span>•</span>
                                        <span>{comment.createdAt ? format(new Date(comment.createdAt), 'MMM d, yyyy h:mm a') : 'Unknown'}</span>
                                      </div>
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleDeleteComment(comment.id)}
                                      className="h-8 w-8 p-0 text-slate-400 hover:text-red-600"
                                      data-testid={`button-delete-comment-${comment.id}`}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </ScrollArea>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Previous Medical Records - 5 Sections */}
                  <Card className="border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white lg:col-span-2">
                    <CardHeader>
                      <div className="flex items-center space-x-3">
                        <div className="p-2 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-lg">
                          <FileCheck className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle>Previous Medical Records</CardTitle>
                          <CardDescription>Organized by document type with upload functionality</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {recordsLoading ? (
                        <div className="text-center py-12 text-slate-500">
                          <FileCheck className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p className="text-sm">Loading medical records...</p>
                        </div>
                      ) : (
                        <Accordion type="multiple" className="space-y-3">
                          {DOCUMENT_TYPE_SECTIONS.map((section) => {
                            const SectionIcon = section.icon;
                            const sectionRecords = getRecordsByType(section.value);
                            return (
                              <AccordionItem 
                                key={section.value} 
                                value={section.value}
                                className={`border-2 ${section.borderColor} rounded-lg overflow-hidden`}
                              >
                                <AccordionTrigger className={`px-4 py-3 ${section.bgColor} hover:no-underline`}>
                                  <div className="flex items-center justify-between w-full pr-4">
                                    <div className="flex items-center gap-3">
                                      <div className={`p-2 bg-gradient-to-br ${section.color} rounded-lg`}>
                                        <SectionIcon className="h-4 w-4 text-white" />
                                      </div>
                                      <span className="font-semibold text-slate-900">{section.label}</span>
                                      <Badge variant="secondary" className="ml-2">
                                        {sectionRecords.length}
                                      </Badge>
                                    </div>
                                    <Button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openUploadDialogForType(section.value);
                                      }}
                                      size="sm"
                                      className={`bg-gradient-to-r ${section.color} text-white hover:opacity-90`}
                                      data-testid={`button-upload-${section.value}`}
                                    >
                                      <Upload className="h-3 w-3 mr-1" />
                                      Upload
                                    </Button>
                                  </div>
                                </AccordionTrigger>
                                <AccordionContent className="px-4 py-3 bg-white">
                                  {sectionRecords.length === 0 ? (
                                    <div className="text-center py-6 text-slate-500">
                                      <SectionIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                                      <p className="text-sm">No {section.label.toLowerCase()} uploaded</p>
                                      <p className="text-xs text-slate-400 mt-1">
                                        Click upload to add documents
                                      </p>
                                    </div>
                                  ) : (
                                    <div className="space-y-3">
                                      {sectionRecords.map((record: any) => (
                                        <div
                                          key={record.id}
                                          className={`p-3 rounded-lg border ${section.borderColor} ${section.bgColor} hover:shadow-md transition-shadow`}
                                          data-testid={`record-${record.id}`}
                                        >
                                          <div className="flex items-start justify-between mb-2">
                                            <div className="flex-1">
                                              <div className="flex items-center gap-2 mb-1">
                                                <SectionIcon className="h-4 w-4 text-slate-600" />
                                                <h4 className="font-medium text-slate-900 text-sm">{record.fileName}</h4>
                                              </div>
                                              <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                                                {record.providerName && (
                                                  <span><strong>Provider:</strong> {record.providerName}</span>
                                                )}
                                                {record.recordDate && (
                                                  <span><strong>Date:</strong> {record.recordDate}</span>
                                                )}
                                                {record.uploadedAt && (
                                                  <span className="text-slate-400">
                                                    Uploaded {record.uploadedAt ? format(new Date(record.uploadedAt), 'MMM d, yyyy') : 'Unknown'}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              onClick={() => handleDeleteRecord(record.id)}
                                              className="h-7 w-7 p-0 text-slate-400 hover:text-red-600"
                                              data-testid={`button-delete-record-${record.id}`}
                                            >
                                              <Trash2 className="h-3 w-3" />
                                            </Button>
                                          </div>

                                          {record.keyFindings && record.keyFindings.length > 0 && (
                                            <div className="mt-2 p-2 bg-white rounded border border-amber-200">
                                              <h5 className="text-xs font-semibold text-amber-900 mb-1 flex items-center gap-1">
                                                <Sparkles className="h-3 w-3" />
                                                Key Findings
                                              </h5>
                                              <ul className="space-y-0.5">
                                                {record.keyFindings.slice(0, 3).map((finding: string, index: number) => (
                                                  <li key={index} className="text-xs text-amber-800 flex items-start gap-1">
                                                    <CheckCircle className="h-3 w-3 mt-0.5 flex-shrink-0" />
                                                    <span>{finding}</span>
                                                  </li>
                                                ))}
                                                {record.keyFindings.length > 3 && (
                                                  <li className="text-xs text-amber-600">
                                                    +{record.keyFindings.length - 3} more findings
                                                  </li>
                                                )}
                                              </ul>
                                            </div>
                                          )}

                                          {record.aiSummary && (
                                            <div className="mt-2 p-2 bg-white rounded border border-blue-200">
                                              <h5 className="text-xs font-semibold text-blue-900 mb-1 flex items-center gap-1">
                                                <Sparkles className="h-3 w-3" />
                                                AI Summary
                                              </h5>
                                              <p className="text-xs text-blue-800 line-clamp-3">{record.aiSummary}</p>
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </AccordionContent>
                              </AccordionItem>
                            );
                          })}
                        </Accordion>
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

              {/* Upload Medical Record Dialog */}
              <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Upload Medical Record</DialogTitle>
                    <DialogDescription>
                      Paste or type medical record text for AI-powered summarization and review
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 mt-4">
                    <div>
                      <label className="text-sm font-medium text-slate-700 mb-1 block">Document Type</label>
                      <Select value={selectedDocumentType} onValueChange={setSelectedDocumentType}>
                        <SelectTrigger className="w-full" data-testid="select-document-type">
                          <SelectValue placeholder="Select document type" />
                        </SelectTrigger>
                        <SelectContent>
                          {DOCUMENT_TYPE_SECTIONS.map((section) => (
                            <SelectItem key={section.value} value={section.value}>
                              {section.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-slate-700 mb-1 block">Provider Name</label>
                        <input
                          type="text"
                          value={providerName}
                          onChange={(e) => setProviderName(e.target.value)}
                          placeholder="e.g., Dr. Smith's Clinic"
                          className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          data-testid="input-provider-name"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium text-slate-700 mb-1 block">Record Date</label>
                        <input
                          type="date"
                          value={recordDate}
                          onChange={(e) => setRecordDate(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          data-testid="input-record-date"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-slate-700 mb-1 block">Medical Record Text</label>
                      <textarea
                        value={medicalRecordText}
                        onChange={(e) => setMedicalRecordText(e.target.value)}
                        placeholder="Paste or type the medical record text here... The AI will automatically summarize and extract key findings."
                        rows={15}
                        className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        data-testid="textarea-record-text"
                      />
                    </div>
                    <div className="flex items-start gap-2 p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <Sparkles className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                      <div className="text-sm text-blue-800">
                        <p className="font-semibold mb-1">AI-Powered Analysis</p>
                        <p>Our AI will automatically generate a clinical summary and extract key findings, diagnoses, medications, and procedures.</p>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button
                        variant="outline"
                        onClick={() => setShowUploadDialog(false)}
                        data-testid="button-cancel-upload"
                      >
                        Cancel
                      </Button>
                      <Button
                        onClick={handleUploadRecord}
                        disabled={!medicalRecordText.trim() || uploadRecordMutation.isPending}
                        className="bg-indigo-500 hover:bg-indigo-600 text-white"
                        data-testid="button-submit-record"
                      >
                        {uploadRecordMutation.isPending ? (
                          <>Processing...</>
                        ) : (
                          <>
                            <Sparkles className="h-4 w-4 mr-2" />
                            Process & Upload
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Insurance Tab */}
              <TabsContent value="insurance">
                <div className="space-y-6">
                  {/* Insurance Acceptance Status */}
                  <Card className="border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="p-3 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-lg">
                            <Shield className="h-6 w-6 text-white" />
                          </div>
                          <div>
                            <CardTitle className="text-xl">Insurance Acceptance Status</CardTitle>
                            <CardDescription>Provider network participation</CardDescription>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditInsuranceProvider(selectedPatient.insuranceProvider || "");
                              setEditInsurancePolicyNumber(selectedPatient.insurancePolicyNumber || "");
                              setEditInsuranceGroupNumber(selectedPatient.insuranceGroupNumber || "");
                              setEditClaimNumber(selectedPatient.claimNumber || "");
                              setEditCaseStatus(selectedPatient.caseStatus || "");
                              setShowInsuranceEditDialog(true);
                            }}
                          >
                            Edit
                          </Button>
                          {selectedPatient.insuranceProvider ? (
                            <Badge className="bg-green-500 hover:bg-green-600 text-white text-sm px-4 py-2">
                              <CheckCircle className="h-4 w-4 mr-2" />
                              Accepted
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-sm px-4 py-2">
                              Not Specified
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {selectedPatient.insuranceProvider ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="p-4 bg-white rounded-lg border border-slate-200">
                              <p className="text-xs text-slate-500 mb-1">Insurance Provider</p>
                              <p className="font-semibold text-lg text-slate-900">{selectedPatient.insuranceProvider}</p>
                            </div>
                            {selectedPatient.insurancePolicyNumber && (
                              <div className="p-4 bg-white rounded-lg border border-slate-200">
                                <p className="text-xs text-slate-500 mb-1">Policy Number</p>
                                <p className="font-semibold text-slate-900">{selectedPatient.insurancePolicyNumber}</p>
                              </div>
                            )}
                            {selectedPatient.insuranceGroupNumber && (
                              <div className="p-4 bg-white rounded-lg border border-slate-200">
                                <p className="text-xs text-slate-500 mb-1">Group Number</p>
                                <p className="font-semibold text-slate-900">{selectedPatient.insuranceGroupNumber}</p>
                              </div>
                            )}
                          </div>
                          <div className="flex items-start space-x-3 p-4 bg-green-50 rounded-lg border border-green-200">
                            <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                            <div>
                              <p className="font-semibold text-green-900">Provider Accepts This Insurance</p>
                              <p className="text-sm text-green-700 mt-1">This healthcare provider is in-network and accepts {selectedPatient.insuranceProvider} coverage.</p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start space-x-3 p-4 bg-slate-50 rounded-lg border border-slate-200">
                          <Shield className="h-5 w-5 text-slate-400 mt-0.5" />
                          <div>
                            <p className="font-semibold text-slate-700">No Insurance Information</p>
                            <p className="text-sm text-slate-500 mt-1">Add insurance details to verify provider network participation.</p>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* MPN Status (for Workers' Comp cases) */}
                  {selectedPatient.caseType === 'workers_comp' && (
                    <Card className="border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-white">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="p-3 bg-gradient-to-br from-violet-500 to-violet-600 rounded-lg">
                              <Building2 className="h-6 w-6 text-white" />
                            </div>
                            <div>
                              <CardTitle className="text-xl">MPN Status</CardTitle>
                              <CardDescription>Medical Provider Network participation</CardDescription>
                            </div>
                          </div>
                          {selectedPatient.mpnName ? (
                            <Badge className="bg-green-500 hover:bg-green-600 text-white text-sm px-4 py-2">
                              <CheckCircle className="h-4 w-4 mr-2" />
                              On MPN
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-sm px-4 py-2">
                              Not Specified
                            </Badge>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent>
                        {selectedPatient.mpnName ? (
                          <div className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="p-4 bg-white rounded-lg border border-slate-200">
                                <p className="text-xs text-slate-500 mb-1">MPN Name</p>
                                <p className="font-semibold text-lg text-slate-900">{selectedPatient.mpnName}</p>
                              </div>
                              {selectedPatient.mpnContactInfo && (
                                <div className="p-4 bg-white rounded-lg border border-slate-200">
                                  <p className="text-xs text-slate-500 mb-1">MPN Contact</p>
                                  <p className="font-semibold text-slate-900">{selectedPatient.mpnContactInfo}</p>
                                </div>
                              )}
                            </div>
                            <div className="flex items-start space-x-3 p-4 bg-green-50 rounded-lg border border-green-200">
                              <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                              <div>
                                <p className="font-semibold text-green-900">Provider on MPN</p>
                                <p className="text-sm text-green-700 mt-1">This healthcare provider is on the {selectedPatient.mpnName} Medical Provider Network for this Workers' Compensation case.</p>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-start space-x-3 p-4 bg-amber-50 rounded-lg border border-amber-200">
                            <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                            <div>
                              <p className="font-semibold text-amber-900">MPN Not Specified</p>
                              <p className="text-sm text-amber-700 mt-1">For Workers' Compensation cases, verify that this provider is on the patient's Medical Provider Network (MPN).</p>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}

                  {/* Additional Insurance Details */}
                  <Card className="border-2">
                    <CardHeader>
                      <CardTitle>Coverage Details</CardTitle>
                      <CardDescription>Primary, secondary, and tertiary insurance information</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {selectedPatient?.insuranceProvider || selectedPatient?.caseType ? (
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="p-3 bg-slate-50 rounded-lg">
                              <p className="text-xs text-slate-500 uppercase tracking-wide">Insurance Type</p>
                              <p className="font-medium">{selectedPatient.caseType === 'workers_comp' ? "Workers' Compensation" : selectedPatient.caseType === 'personal_injury' ? 'Personal Injury' : 'Private Insurance'}</p>
                            </div>
                            <div className="p-3 bg-slate-50 rounded-lg">
                              <p className="text-xs text-slate-500 uppercase tracking-wide">Claim Status</p>
                              <p className="font-medium text-green-600">{selectedPatient.caseStatus || 'Active'}</p>
                            </div>
                          </div>
                          {selectedPatient.claimNumber && (
                            <div className="p-3 bg-indigo-50 rounded-lg border border-indigo-200">
                              <p className="text-xs text-indigo-600 uppercase tracking-wide">Claim Number</p>
                              <p className="font-mono font-medium text-indigo-900">{selectedPatient.claimNumber}</p>
                            </div>
                          )}
                          {selectedPatient.insuranceProvider && (
                            <div className="p-3 bg-slate-50 rounded-lg">
                              <p className="text-xs text-slate-500 uppercase tracking-wide">Insurance Provider</p>
                              <p className="font-medium">{selectedPatient.insuranceProvider}</p>
                            </div>
                          )}
                          <div className="p-3 bg-slate-50 rounded-lg">
                            <p className="text-xs text-slate-500 uppercase tracking-wide mb-2">Authorization Status</p>
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                              <span className="text-sm">Pre-authorization on file</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-8 text-slate-500">
                          <Shield className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p className="text-sm">No insurance information on file</p>
                          <p className="text-xs text-slate-400 mt-1">Add insurance details in the Insurance tab above</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Cases Tab */}
              <TabsContent value="cases">
                <Card className="border-2">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Active Cases</CardTitle>
                      <CardDescription>Workers' comp and personal injury cases</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {selectedPatient?.caseType === 'workers_comp' || selectedPatient?.caseType === 'personal_injury' ? (
                      <div className="space-y-4">
                        <div className="p-4 border-2 border-indigo-200 rounded-lg bg-indigo-50/50">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <Briefcase className="h-5 w-5 text-indigo-600" />
                              <span className="font-semibold text-indigo-900">
                                {selectedPatient.caseType === 'workers_comp' ? "Workers' Compensation Case" : 'Personal Injury Case'}
                              </span>
                            </div>
                            <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-700 rounded-full">{selectedPatient.caseStatus || 'Active'}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            {selectedPatient.claimNumber && (
                              <div>
                                <p className="text-slate-500">Claim #</p>
                                <p className="font-mono font-medium">{selectedPatient.claimNumber}</p>
                              </div>
                            )}
                            {selectedPatient.dateOfInjury && (
                              <div>
                                <p className="text-slate-500">Date of Injury</p>
                                <p className="font-medium">{new Date(selectedPatient.dateOfInjury).toLocaleDateString()}</p>
                              </div>
                            )}
                            {selectedPatient.claimsAdjusterContact && (
                              <div>
                                <p className="text-slate-500">Claims Adjuster</p>
                                <p className="font-medium">{selectedPatient.claimsAdjusterContact}</p>
                              </div>
                            )}
                            {selectedPatient.insuranceProvider && (
                              <div>
                                <p className="text-slate-500">Insurance</p>
                                <p className="font-medium">{selectedPatient.insuranceProvider}</p>
                              </div>
                            )}
                          </div>
                          {selectedPatient.bodyPartsOnClaim && (
                            <div className="mt-3 pt-3 border-t border-indigo-200">
                              <p className="text-sm text-slate-500 mb-2">Body Parts on Claim</p>
                              <div className="flex flex-wrap gap-2">
                                {selectedPatient.bodyPartsOnClaim.split(',').map((part: string, idx: number) => (
                                  <span key={idx} className="px-2 py-1 text-xs bg-white border border-indigo-200 rounded-full">{part.trim()}</span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-12 text-slate-500">
                        <Briefcase className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <p className="text-lg mb-2">No active cases</p>
                        <p className="text-sm text-slate-400">Add workers' comp or PI insurance to track cases</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Alerts Tab */}
              <TabsContent value="alerts">
                <Card className="border-2">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Patient Alerts</CardTitle>
                      <CardDescription>Allergies, drug interactions, and clinical warnings</CardDescription>
                    </div>
                    <Button onClick={() => setShowAlertDialog(true)} className="bg-indigo-600 hover:bg-indigo-700">
                      <AlertTriangle className="h-4 w-4 mr-2" />
                      Add Alert
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {alertsLoading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : patientAlerts.length === 0 ? (
                      <div className="text-center py-12 text-slate-500">
                        <AlertTriangle className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <p className="text-lg mb-2">No active alerts</p>
                        <p className="text-sm text-slate-400">Click "Add Alert" to add allergies, warnings, or other clinical alerts</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {patientAlerts.map((alert: any) => (
                          <div
                            key={alert.id}
                            className={`p-4 rounded-lg border-2 ${
                              alert.severity === 'critical' ? 'bg-red-50 border-red-300 dark:bg-red-900/20' :
                              alert.severity === 'high' ? 'bg-orange-50 border-orange-300 dark:bg-orange-900/20' :
                              alert.severity === 'moderate' ? 'bg-yellow-50 border-yellow-300 dark:bg-yellow-900/20' :
                              'bg-blue-50 border-blue-300 dark:bg-blue-900/20'
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-start gap-3">
                                <AlertTriangle className={`h-5 w-5 mt-0.5 ${
                                  alert.severity === 'critical' ? 'text-red-600' :
                                  alert.severity === 'high' ? 'text-orange-600' :
                                  alert.severity === 'moderate' ? 'text-yellow-600' :
                                  'text-blue-600'
                                }`} />
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-slate-900 dark:text-slate-100">{alert.title}</span>
                                    <Badge variant="outline" className={
                                      alert.alertType === 'allergy' ? 'bg-red-100 text-red-700 border-red-300' :
                                      alert.alertType === 'drug_interaction' ? 'bg-purple-100 text-purple-700 border-purple-300' :
                                      alert.alertType === 'fall_risk' ? 'bg-orange-100 text-orange-700 border-orange-300' :
                                      'bg-slate-100 text-slate-700 border-slate-300'
                                    }>
                                      {alert.alertType?.replace('_', ' ')}
                                    </Badge>
                                    <Badge variant="outline" className={
                                      alert.severity === 'critical' ? 'bg-red-100 text-red-700' :
                                      alert.severity === 'high' ? 'bg-orange-100 text-orange-700' :
                                      alert.severity === 'moderate' ? 'bg-yellow-100 text-yellow-700' :
                                      'bg-blue-100 text-blue-700'
                                    }>
                                      {alert.severity}
                                    </Badge>
                                  </div>
                                  {alert.description && (
                                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{alert.description}</p>
                                  )}
                                  {alert.allergen && (
                                    <p className="text-sm mt-1"><span className="font-medium">Allergen:</span> {alert.allergen}</p>
                                  )}
                                  {alert.reaction && (
                                    <p className="text-sm mt-1"><span className="font-medium">Reaction:</span> {alert.reaction}</p>
                                  )}
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteAlertMutation.mutate(alert.id)}
                                className="text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Forms Tab */}
              <TabsContent value="forms">
                <div className="space-y-6">
                  {/* RFA Forms */}
                  <Card className="border-2 border-indigo-200">
                    <CardHeader>
                      <div className="flex items-center space-x-3">
                        <div className="p-2 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-lg">
                          <FileText className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle>Request for Authorization (RFA)</CardTitle>
                          <CardDescription>California DWC Form RFA documents</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {rfaFormsLoading ? (
                        <div className="flex justify-center py-6">
                          <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : rfaForms.length === 0 ? (
                        <div className="text-center py-8 text-slate-500">
                          <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p className="text-sm">No RFA forms on file</p>
                          <p className="text-xs text-slate-400 mt-1">Generate RFAs from SOAP notes</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {rfaForms.map((rfa: any) => (
                            <div key={rfa.id} className="p-4 bg-indigo-50 dark:bg-slate-800 rounded-lg border border-indigo-200">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <FileText className="h-4 w-4 text-indigo-600" />
                                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                                      RFA - {rfa.treatmentRequested || "Treatment Request"}
                                    </span>
                                    <Badge variant="outline" className={
                                      rfa.status === 'approved' ? 'bg-green-100 text-green-700 border-green-300' :
                                      rfa.status === 'denied' ? 'bg-red-100 text-red-700 border-red-300' :
                                      rfa.status === 'pending' ? 'bg-yellow-100 text-yellow-700 border-yellow-300' :
                                      'bg-slate-100 text-slate-700 border-slate-300'
                                    }>
                                      {rfa.status || "draft"}
                                    </Badge>
                                  </div>
                                  <p className="text-sm text-slate-600 dark:text-slate-400">
                                    {rfa.diagnosis || "No diagnosis specified"}
                                  </p>
                                  <p className="text-xs text-slate-500 mt-2">
                                    Created: {rfa.createdAt ? format(new Date(rfa.createdAt), "MMM d, yyyy") : 'N/A'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Work Status Forms */}
                  <Card className="border-2 border-green-200">
                    <CardHeader className="flex flex-row items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="p-2 bg-gradient-to-br from-green-500 to-green-600 rounded-lg">
                          <ClipboardList className="h-5 w-5 text-white" />
                        </div>
                        <div>
                          <CardTitle>Work Status Forms</CardTitle>
                          <CardDescription>Return to work and disability status documentation</CardDescription>
                        </div>
                      </div>
                      <Button onClick={() => setShowWorkStatusDialog(true)} size="sm" className="bg-green-600 hover:bg-green-700">
                        <Plus className="h-4 w-4 mr-1" />
                        Add Form
                      </Button>
                    </CardHeader>
                    <CardContent>
                      {workStatusLoading ? (
                        <div className="flex justify-center py-6">
                          <div className="w-6 h-6 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : workStatusForms.length === 0 ? (
                        <div className="text-center py-8 text-slate-500">
                          <ClipboardList className="h-12 w-12 mx-auto mb-3 opacity-50" />
                          <p className="text-sm">No work status forms on file</p>
                          <p className="text-xs text-slate-400 mt-1">Click "Add Form" to create a work status document</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {workStatusForms.map((form: any) => (
                            <div key={form.id} className="p-4 bg-green-50 dark:bg-slate-800 rounded-lg border border-green-200 flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <ClipboardList className="h-4 w-4 text-green-600" />
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                                    Work Status - {form.formDate ? format(new Date(form.formDate), "MMM d, yyyy") : 'N/A'}
                                  </span>
                                  <Badge variant="outline" className={
                                    form.workStatus === 'full_duty' ? 'bg-green-100 text-green-700 border-green-300' :
                                    form.workStatus === 'modified_duty' ? 'bg-yellow-100 text-yellow-700 border-yellow-300' :
                                    form.workStatus === 'off_work' ? 'bg-red-100 text-red-700 border-red-300' :
                                    'bg-slate-100 text-slate-700 border-slate-300'
                                  }>
                                    {form.workStatus?.replace('_', ' ') || "N/A"}
                                  </Badge>
                                </div>
                                {form.restrictions && (
                                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                                    <strong>Restrictions:</strong> {form.restrictions}
                                  </p>
                                )}
                                {form.returnToWorkDate && (
                                  <p className="text-sm text-slate-600 dark:text-slate-400">
                                    <strong>Return Date:</strong> {format(new Date(form.returnToWorkDate), "MMM d, yyyy")}
                                  </p>
                                )}
                                <p className="text-xs text-slate-500 mt-2">
                                  Issued by {form.physicianName || "Physician"}
                                </p>
                              </div>
                              <div className="flex gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => downloadWorkStatusPDF(form)}
                                  className="text-slate-400 hover:text-green-600"
                                  title="Download PDF"
                                >
                                  <FileText className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => deleteWorkStatusMutation.mutate(form.id)}
                                  className="text-slate-400 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* MTUS Authorization Templates Tab */}
              <TabsContent value="mtus-auth">
                <div className="space-y-4">
                  <div className="mb-4">
                    <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                      <ClipboardList className="h-5 w-5 text-indigo-600" />
                      MTUS Authorization Templates
                    </h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                      Pre-written authorization requests with MTUS guideline references. Click on a template to view details or copy the authorization text.
                    </p>
                  </div>
                  <MTUSTemplateSelector 
                    selectedBodyPart={
                      selectedPatient?.lastChiefComplaint?.toLowerCase().includes('cervical') ? 'cervical' :
                      selectedPatient?.lastChiefComplaint?.toLowerCase().includes('lumbar') ? 'lumbar' :
                      selectedPatient?.lastChiefComplaint?.toLowerCase().includes('thoracic') ? 'thoracic' :
                      selectedPatient?.lastChiefComplaint?.toLowerCase().includes('shoulder') ? 'shoulder' :
                      selectedPatient?.lastChiefComplaint?.toLowerCase().includes('knee') ? 'knee' :
                      'cervical'
                    }
                  />
                </div>
              </TabsContent>

              {/* Impairment Rating Tab */}
              <TabsContent value="impairment">
                <div className="space-y-4">
                  <ImpairmentRatingCalculator
                    patientId={parseInt(String(selectedPatient?.id)) || 0}
                    patientName={selectedPatient?.name || ''}
                    dateOfInjury={selectedPatient?.dateOfInjury || ''}
                    bodyPart={selectedPatient?.lastChiefComplaint || ''}
                    soapNotes={visits?.map((v: any) => v.soapNote).filter(Boolean) || []}
                    imagingResults={visits?.map((v: any) => v.imagingFindings).filter(Boolean) || []}
                    physicalExamFindings={visits?.[0]?.physicalExam || ''}
                    diagnosisCodes={[]}
                    proceduresPerformed={visits?.flatMap((v: any) => v.procedures || []).filter(Boolean) || []}
                  />
                </div>
              </TabsContent>

              {/* Patient History Intake Tab */}
              <TabsContent value="patient-history">
                <PatientHistoryViewer
                  patientId={selectedPatient?.id}
                  patientName={selectedPatient?.name || ''}
                  patientGender="male"
                  onHistoryGenerated={(history) => {
                    console.log("Generated history:", history.substring(0, 100));
                  }}
                  onSaveToPatient={(historyData) => {
                    if (!historyData) {
                      toast({ title: "No history data to save", variant: "destructive" });
                      return;
                    }
                    console.log("[PatientHistory] Saving history data to patient:", historyData);
                    updatePrevisitSummaryMutation.mutate({
                      socialSummary: historyData.socialHistory || '',
                      surgicalSummary: historyData.surgicalHistory || '',
                      pastMedicalSummary: historyData.pastMedicalHistory || '',
                      habitsSummary: historyData.habits || '',
                      careParticipationSummary: historyData.careParticipation || '',
                      supportsToCareSummary: historyData.supportsNeeded || '',
                    });
                  }}
                />
              </TabsContent>

              {/* Previous Visits Tab */}
              <TabsContent value="visits">
                <div className="grid grid-cols-1 gap-6">
              {/* Visit Statistics Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white">
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-indigo-500 rounded-lg">
                        <Calendar className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-600">Total Visits</p>
                        <p className="text-2xl font-bold text-indigo-600">{sessions.length}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-white">
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-violet-500 rounded-lg">
                        <CalendarCheck className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-600">Last Visit</p>
                        <p className="text-lg font-bold text-violet-600">
                          {sessions.length > 0 && sessions[0]?.visitDate 
                            ? format(new Date(sessions[0].visitDate), 'MMM d, yyyy') 
                            : 'No visits'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card className="border-2 border-teal-200 bg-gradient-to-br from-teal-50 to-white">
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-teal-500 rounded-lg">
                        <Activity className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <p className="text-sm text-slate-600">Visit Types</p>
                        <p className="text-lg font-bold text-teal-600">
                          {new Set(sessions.map(s => s.visitType)).size} types
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Filters */}
              <Card className="border-2 border-slate-200">
                <CardContent className="p-4">
                  <div className="flex flex-wrap gap-3 items-center">
                    <div className="flex items-center space-x-2">
                      <Filter className="h-4 w-4 text-indigo-600" />
                      <span className="text-sm font-semibold text-slate-700">Filters:</span>
                    </div>
                    <Select value={visitTypeFilter} onValueChange={setVisitTypeFilter}>
                      <SelectTrigger className="w-56 border-indigo-200 focus:border-indigo-500 focus:ring-indigo-500" data-testid="select-visit-type-filter">
                        <SelectValue placeholder="All Visit Types" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Visit Types</SelectItem>
                        {VISIT_TYPES.map(type => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                      <SelectTrigger className="w-56 border-indigo-200 focus:border-indigo-500 focus:ring-indigo-500" data-testid="select-category-filter">
                        <SelectValue placeholder="All Categories" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {VISIT_CATEGORIES.map(category => (
                          <SelectItem key={category.value} value={category.value}>
                            {category.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {(visitTypeFilter !== "all" || categoryFilter !== "all") && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setVisitTypeFilter("all");
                          setCategoryFilter("all");
                        }}
                        className="text-slate-600 hover:text-slate-900"
                        data-testid="button-clear-filters"
                      >
                        Clear Filters
                      </Button>
                    )}
                    <div className="ml-auto text-sm text-slate-600">
                      Showing <span className="font-semibold text-indigo-600">{filteredSessions.length}</span> of {sessions.length} visits
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Previous Office Visits */}
              <Card className="border-2">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="p-2 bg-gradient-to-br from-teal-500 to-teal-600 rounded-lg">
                        <Calendar className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <CardTitle>Previous Office Visits</CardTitle>
                        <CardDescription>{sessions.length} total visits ({filteredSessions.length} shown)</CardDescription>
                      </div>
                    </div>
                    <Button 
                      onClick={() => setLocation('/patients')}
                      variant="outline"
                      size="sm"
                      data-testid="button-view-all-notes"
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      View All Notes
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {sessionsLoading ? (
                    <div className="text-center py-8">
                      <div className="w-8 h-8 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto" />
                    </div>
                  ) : filteredSessions.length === 0 ? (
                    <div className="text-center py-8 text-slate-500">
                      <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>{sessions.length === 0 ? 'No previous visits' : 'No visits match the selected filters'}</p>
                      {sessions.length === 0 ? (
                        <Button 
                          onClick={() => setLocation('/transcription')}
                          className="mt-4 bg-indigo-500 hover:bg-indigo-600"
                          data-testid="button-create-first-visit"
                        >
                          <Calendar className="h-4 w-4 mr-2" />
                          Create First Visit
                        </Button>
                      ) : (
                        <Button 
                          onClick={() => {
                            setVisitTypeFilter("all");
                            setCategoryFilter("all");
                          }}
                          variant="outline"
                          className="mt-4"
                          data-testid="button-clear-filters-empty"
                        >
                          Clear Filters
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                      {filteredSessions.map((visit) => (
                        <div 
                          key={visit.id} 
                          className="p-4 border-2 border-slate-200 rounded-lg hover:border-indigo-400 hover:shadow-md transition-all duration-200 cursor-pointer group"
                          data-testid={`visit-card-${visit.id}`}
                          onClick={() => {
                            setNoteIdFromUrl(null);
                            setSelectedVisitId(visit.id);
                            setShowNoteDialog(true);
                          }}
                        >
                          <div className="flex justify-between items-start mb-3">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-2">
                                <Badge variant="outline" className="text-xs bg-indigo-50 border-indigo-200 text-indigo-700">
                                  {visit.visitType?.replace(/_/g, ' ') || 'Visit'}
                                </Badge>
                                <Badge variant="secondary" className="text-xs bg-violet-50 border-violet-200 text-violet-700">
                                  {visit.visitCategory || 'General'}
                                </Badge>
                                <Badge className="text-xs bg-green-50 border-green-200 text-green-700">
                                  {visit.status || 'Completed'}
                                </Badge>
                              </div>
                              <p className="font-semibold text-lg text-slate-900 dark:text-slate-100">
                                {visit.procedure || 'General Consultation'}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Visit Date</p>
                              <p className="text-sm font-semibold text-indigo-600">
                                {visit.visitDate ? format(new Date(visit.visitDate), 'MMM d, yyyy') : 'Recent'}
                              </p>
                            </div>
                          </div>
                          {visit.chiefComplaint && (
                            <p className="text-sm text-slate-600 dark:text-slate-400 mb-3 bg-slate-50 p-2 rounded">
                              <strong>Chief Complaint:</strong> {visit.chiefComplaint}
                            </p>
                          )}
                          <div className="flex gap-2 pt-2 border-t border-slate-200">
                            <Button
                              onClick={(e) => {
                                e.stopPropagation();
                                setNoteIdFromUrl(null);
                                setSelectedVisitId(visit.id);
                                setShowNoteDialog(true);
                              }}
                              size="sm"
                              className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white"
                              data-testid={`button-view-note-${visit.id}`}
                            >
                              <FileText className="h-4 w-4 mr-2" />
                              View Full Note
                            </Button>
                            <Button
                              onClick={(e) => {
                                e.stopPropagation();
                                setLocation('/transcription');
                              }}
                              size="sm"
                              variant="outline"
                              className="border-violet-300 text-violet-700 hover:bg-violet-50"
                              data-testid={`button-new-visit-${visit.id}`}
                            >
                              <Calendar className="h-4 w-4 mr-2" />
                              New Visit
                            </Button>
                          </div>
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
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Vital Signs</CardTitle>
                      <CardDescription>Blood pressure, heart rate, temperature, and more</CardDescription>
                    </div>
                    <Button onClick={() => setShowVitalsDialog(true)} className="bg-indigo-600 hover:bg-indigo-700">
                      <Activity className="h-4 w-4 mr-2" />
                      Record Vitals
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {vitalsLoading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : patientVitals.length === 0 ? (
                      <div className="text-center py-12 text-slate-500">
                        <Stethoscope className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <p className="text-lg mb-2">No vitals recorded</p>
                        <p className="text-sm text-slate-400">Click "Record Vitals" to add vital signs</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {patientVitals.map((vital: any) => (
                          <div key={vital.id} className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-slate-400" />
                                <span className="text-sm font-medium">
                                  {vital.recordedAt ? format(new Date(vital.recordedAt), "MMM d, yyyy 'at' h:mm a") : 'Unknown'}
                                </span>
                                {vital.recordedBy && (
                                  <span className="text-sm text-slate-500">by {vital.recordedBy}</span>
                                )}
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteVitalsMutation.mutate(vital.id)}
                                className="text-slate-400 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                              {vital.bloodPressureSystolic && vital.bloodPressureDiastolic && (
                                <div className="p-3 bg-white dark:bg-slate-700 rounded-lg">
                                  <p className="text-xs text-slate-500 mb-1">Blood Pressure</p>
                                  <p className="text-lg font-semibold text-red-600">{vital.bloodPressureSystolic}/{vital.bloodPressureDiastolic} mmHg</p>
                                </div>
                              )}
                              {vital.heartRate && (
                                <div className="p-3 bg-white dark:bg-slate-700 rounded-lg">
                                  <p className="text-xs text-slate-500 mb-1">Heart Rate</p>
                                  <p className="text-lg font-semibold text-pink-600">{vital.heartRate} bpm</p>
                                </div>
                              )}
                              {vital.temperature && (
                                <div className="p-3 bg-white dark:bg-slate-700 rounded-lg">
                                  <p className="text-xs text-slate-500 mb-1">Temperature</p>
                                  <p className="text-lg font-semibold text-orange-600">{vital.temperature}° {vital.temperatureUnit || 'F'}</p>
                                </div>
                              )}
                              {vital.oxygenSaturation && (
                                <div className="p-3 bg-white dark:bg-slate-700 rounded-lg">
                                  <p className="text-xs text-slate-500 mb-1">O2 Saturation</p>
                                  <p className="text-lg font-semibold text-blue-600">{vital.oxygenSaturation}%</p>
                                </div>
                              )}
                              {vital.weight && (
                                <div className="p-3 bg-white dark:bg-slate-700 rounded-lg">
                                  <p className="text-xs text-slate-500 mb-1">Weight</p>
                                  <p className="text-lg font-semibold text-green-600">{vital.weight} {vital.weightUnit || 'lbs'}</p>
                                </div>
                              )}
                              {vital.height && (
                                <div className="p-3 bg-white dark:bg-slate-700 rounded-lg">
                                  <p className="text-xs text-slate-500 mb-1">Height</p>
                                  <p className="text-lg font-semibold text-indigo-600">{vital.height} {vital.heightUnit || 'in'}</p>
                                </div>
                              )}
                              {vital.bmi && (
                                <div className="p-3 bg-white dark:bg-slate-700 rounded-lg">
                                  <p className="text-xs text-slate-500 mb-1">BMI</p>
                                  <p className="text-lg font-semibold text-purple-600">{vital.bmi}</p>
                                </div>
                              )}
                              {vital.painLevel !== null && vital.painLevel !== undefined && (
                                <div className="p-3 bg-white dark:bg-slate-700 rounded-lg">
                                  <p className="text-xs text-slate-500 mb-1">Pain Level</p>
                                  <p className={`text-lg font-semibold ${vital.painLevel >= 7 ? 'text-red-600' : vital.painLevel >= 4 ? 'text-yellow-600' : 'text-green-600'}`}>
                                    {vital.painLevel}/10
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Referrals Tab */}
              <TabsContent value="referrals">
                <Card className="border-2">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>Referrals</CardTitle>
                      <CardDescription>Specialist referrals and consultations</CardDescription>
                    </div>
                    <Button onClick={() => setShowReferralDialog(true)} className="bg-indigo-600 hover:bg-indigo-700">
                      <Send className="h-4 w-4 mr-2" />
                      New Referral
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {referralsLoading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : patientReferrals.length === 0 ? (
                      <div className="text-center py-12 text-slate-500">
                        <Mail className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <p className="text-lg mb-2">No active referrals</p>
                        <p className="text-sm text-slate-400">Click "New Referral" to refer to a specialist</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {patientReferrals.map((referral: any) => (
                          <div key={referral.id} className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                                    {referral.specialistName}
                                  </span>
                                  <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">
                                    {referral.specialistSpecialty}
                                  </Badge>
                                  <Badge variant="outline" className={
                                    referral.status === 'completed' ? 'bg-green-100 text-green-700 border-green-300' :
                                    referral.status === 'scheduled' ? 'bg-blue-100 text-blue-700 border-blue-300' :
                                    referral.status === 'cancelled' ? 'bg-red-100 text-red-700 border-red-300' :
                                    'bg-yellow-100 text-yellow-700 border-yellow-300'
                                  }>
                                    {referral.status}
                                  </Badge>
                                  <Badge variant="outline" className={
                                    referral.urgency === 'stat' ? 'bg-red-100 text-red-700' :
                                    referral.urgency === 'urgent' ? 'bg-orange-100 text-orange-700' :
                                    'bg-slate-100 text-slate-700'
                                  }>
                                    {referral.urgency}
                                  </Badge>
                                </div>
                                <p className="text-sm text-slate-600 dark:text-slate-400 mb-2">
                                  <span className="font-medium">Reason:</span> {referral.reasonForReferral}
                                </p>
                                <div className="flex items-center gap-4 text-xs text-slate-500">
                                  <span>Referred: {referral.referralDate ? format(new Date(referral.referralDate), "MMM d, yyyy") : 'Unknown'}</span>
                                  {referral.appointmentDate && (
                                    <span>Appointment: {referral.appointmentDate ? format(new Date(referral.appointmentDate), "MMM d, yyyy") : 'TBD'}</span>
                                  )}
                                  <span>By: {referral.referringPhysician}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Select
                                  value={referral.status}
                                  onValueChange={(value) => updateReferralMutation.mutate({ id: referral.id, updates: { status: value } })}
                                >
                                  <SelectTrigger className="w-32">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="scheduled">Scheduled</SelectItem>
                                    <SelectItem value="completed">Completed</SelectItem>
                                    <SelectItem value="cancelled">Cancelled</SelectItem>
                                  </SelectContent>
                                </Select>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => deleteReferralMutation.mutate(referral.id)}
                                  className="text-slate-400 hover:text-red-600"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* E-Prescribe Tab */}
              <TabsContent value="eprescribe">
                <Card className="border-2">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                      <CardTitle>E-Prescribe</CardTitle>
                      <CardDescription>Electronic prescriptions and medication management</CardDescription>
                    </div>
                    <Button onClick={() => setShowPrescriptionDialog(true)} className="bg-indigo-600 hover:bg-indigo-700">
                      <Pill className="h-4 w-4 mr-2" />
                      New Prescription
                    </Button>
                  </CardHeader>
                  <CardContent>
                    {prescriptionsLoading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : prescriptions.length === 0 ? (
                      <div className="text-center py-12 text-slate-500">
                        <Pill className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <p className="text-lg mb-2">No prescriptions</p>
                        <p className="text-sm text-slate-400">Click "New Prescription" to add a medication</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {prescriptions.map((rx: any) => (
                          <div key={rx.id} className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <Pill className="h-4 w-4 text-violet-600" />
                                <span className="font-semibold text-slate-900 dark:text-slate-100">{rx.medicationName}</span>
                                <Badge variant="outline" className={
                                  rx.status === 'active' ? 'bg-green-100 text-green-700 border-green-300' :
                                  rx.status === 'completed' ? 'bg-slate-100 text-slate-700 border-slate-300' :
                                  'bg-red-100 text-red-700 border-red-300'
                                }>
                                  {rx.status}
                                </Badge>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm text-slate-600 dark:text-slate-400">
                                <span><strong>Dosage:</strong> {rx.dosage}</span>
                                <span><strong>Frequency:</strong> {rx.frequency}</span>
                                {rx.quantity && <span><strong>Qty:</strong> {rx.quantity}</span>}
                                {rx.refills !== undefined && <span><strong>Refills:</strong> {rx.refills}</span>}
                              </div>
                              <div className="mt-2 text-xs text-slate-500">
                                Prescribed: {rx.prescribedDate ? format(new Date(rx.prescribedDate), "MMM d, yyyy") : 'Unknown'} by {rx.prescribingPhysician}
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deletePrescriptionMutation.mutate(rx.id)}
                              className="text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Imaging Tab - DICOM Viewer */}
              <TabsContent value="imaging">
                <Card className="border-2 border-purple-200">
                  <CardHeader className="flex flex-row items-center justify-between bg-gradient-to-r from-purple-50 to-indigo-50">
                    <div>
                      <CardTitle className="flex items-center gap-2 text-purple-700">
                        <Image className="h-5 w-5" />
                        Medical Imaging
                      </CardTitle>
                      <CardDescription>DICOM images, X-rays, MRIs, and CT scans</CardDescription>
                    </div>
                    <Button 
                      onClick={() => setShowDicomUploader(true)} 
                      className="bg-purple-600 hover:bg-purple-700"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Upload from CD
                    </Button>
                  </CardHeader>
                  <CardContent className="pt-4">
                    {showDicomUploader ? (
                      <DicomUploader
                        patientId={selectedPatient.id}
                        patientName={selectedPatient.name}
                        onUploadComplete={() => {
                          setShowDicomUploader(false);
                          refetchDicomStudies();
                        }}
                        onCancel={() => setShowDicomUploader(false)}
                      />
                    ) : showDicomViewer && selectedDicomData ? (
                      <DicomViewer
                        images={selectedDicomData.images || []}
                        studyDescription={selectedDicomData.study?.studyDescription}
                        modality={selectedDicomData.study?.modality}
                        bodyPart={selectedDicomData.study?.bodyPart}
                        onClose={() => {
                          setShowDicomViewer(false);
                          setSelectedDicomStudy(null);
                        }}
                      />
                    ) : dicomLoading ? (
                      <div className="flex justify-center py-8">
                        <div className="w-8 h-8 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : dicomStudies.length === 0 ? (
                      <div className="text-center py-12 text-slate-500">
                        <Image className="h-16 w-16 mx-auto mb-4 opacity-50" />
                        <p className="text-lg mb-2">No imaging studies</p>
                        <p className="text-sm text-slate-400 mb-4">Upload DICOM files from a patient CD to view medical images</p>
                        <Button 
                          variant="outline" 
                          onClick={() => setShowDicomUploader(true)}
                          className="border-purple-300 text-purple-700 hover:bg-purple-50"
                        >
                          <Upload className="h-4 w-4 mr-2" />
                          Upload Images
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {dicomStudies.map((study: any) => (
                          <div 
                            key={study.id} 
                            className="p-4 bg-white dark:bg-slate-800 rounded-lg border-2 border-slate-200 hover:border-purple-300 transition-colors cursor-pointer"
                            onClick={() => {
                              setSelectedDicomStudy(study.id);
                              setShowDicomViewer(true);
                            }}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-start gap-4">
                                <div className="p-3 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-lg">
                                  <Image className="h-6 w-6 text-white" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                                      {study.studyDescription || `${study.modality} Study`}
                                    </span>
                                    <Badge className="bg-purple-100 text-purple-700 border-purple-300">
                                      {study.modality}
                                    </Badge>
                                    {study.bodyPart && (
                                      <Badge variant="outline" className="text-indigo-600 border-indigo-300">
                                        {study.bodyPart}
                                      </Badge>
                                    )}
                                    {study.laterality && study.laterality !== 'N/A' && (
                                      <Badge variant="outline" className="text-slate-600 border-slate-300">
                                        {study.laterality}
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
                                    <p>
                                      <strong>Study Date:</strong> {study.studyDate ? format(new Date(study.studyDate), "MMM d, yyyy") : 'Unknown'}
                                      {study.numberOfImages > 0 && <span className="ml-3"><strong>Images:</strong> {study.numberOfImages}</span>}
                                    </p>
                                    {study.institutionName && (
                                      <p><strong>Institution:</strong> {study.institutionName}</p>
                                    )}
                                    {study.referringPhysician && (
                                      <p><strong>Referring Physician:</strong> {study.referringPhysician}</p>
                                    )}
                                  </div>
                                  {study.notes && (
                                    <p className="mt-2 text-sm text-slate-500 italic">{study.notes}</p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge 
                                  variant="outline" 
                                  className={
                                    study.status === 'reviewed' 
                                      ? 'bg-green-100 text-green-700 border-green-300' 
                                      : 'bg-amber-100 text-amber-700 border-amber-300'
                                  }
                                >
                                  {study.status === 'reviewed' ? 'Reviewed' : 'Pending Review'}
                                </Badge>
                                <Button 
                                  variant="outline" 
                                  size="sm"
                                  className="border-purple-300 text-purple-700 hover:bg-purple-50"
                                >
                                  <Image className="h-4 w-4 mr-1" />
                                  View
                                </Button>
                              </div>
                            </div>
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
      </div>

      {/* Full Note Dialog */}
      <Dialog open={showNoteDialog} onOpenChange={setShowNoteDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Clinical Note</DialogTitle>
            <DialogDescription>
              Full SOAP note and clinical documentation
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="h-[70vh] pr-4">
            {isNoteLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : displayedTranscription?.content ? (
              <div className="space-y-6">
                <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">
                  {displayedTranscription.content}
                </div>

                {/* Treatment Recommendation for Workers' Comp Cases */}
                {selectedPatient?.caseType === "workers_comp" && (
                  <div className="mt-8 pt-6 border-t-2 border-indigo-200 dark:border-indigo-800">
                    {!sessionSoapNote ? (
                      <div className="text-center py-6 text-slate-500">
                        <p className="text-sm">Treatment recommendations are available for finalized SOAP notes.</p>
                        <p className="text-xs text-slate-400 mt-1">Complete and finalize the clinical note to generate treatment recommendations.</p>
                      </div>
                    ) : recommendationLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                        <span className="ml-3 text-sm text-slate-600">Analyzing treatment pathway...</span>
                      </div>
                    ) : treatmentRecommendation ? (
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 mb-4">
                          <div className="p-2 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-lg">
                            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                            </svg>
                          </div>
                          <div>
                            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Workers' Comp Treatment Recommendation</h3>
                            <p className="text-xs text-slate-500">AI-powered analysis using MTUS, ODG, and AECOM guidelines</p>
                          </div>
                        </div>

                        <div className="bg-gradient-to-br from-indigo-50 to-violet-50 dark:from-indigo-950 dark:to-violet-950 rounded-lg p-4 border border-indigo-200 dark:border-indigo-800">
                          <h4 className="font-semibold text-indigo-900 dark:text-indigo-200 mb-2 flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                            </svg>
                            Next Step Recommendation
                          </h4>
                          <p className="text-sm text-slate-700 dark:text-slate-300">{treatmentRecommendation.nextStepRecommendation}</p>
                        </div>

                        <div className="bg-white dark:bg-slate-900 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
                          <h4 className="font-semibold text-slate-900 dark:text-white mb-2">Clinical Reasoning</h4>
                          <p className="text-sm text-slate-600 dark:text-slate-400 whitespace-pre-wrap">{treatmentRecommendation.clinicalReasoning}</p>
                        </div>

                        {/* Guideline References */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {treatmentRecommendation.mtusGuidelines && treatmentRecommendation.mtusGuidelines.length > 0 && (
                            <div className="bg-blue-50 dark:bg-blue-950 rounded-lg p-3 border border-blue-200 dark:border-blue-800">
                              <h5 className="text-xs font-semibold text-blue-900 dark:text-blue-200 mb-2">MTUS Guidelines</h5>
                              <ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1">
                                {treatmentRecommendation.mtusGuidelines.map((guideline: string, idx: number) => (
                                  <li key={idx} className="flex items-start gap-1">
                                    <span className="text-blue-500 mt-0.5">•</span>
                                    <span>{guideline}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {treatmentRecommendation.odgGuidelines && treatmentRecommendation.odgGuidelines.length > 0 && (
                            <div className="bg-green-50 dark:bg-green-950 rounded-lg p-3 border border-green-200 dark:border-green-800">
                              <h5 className="text-xs font-semibold text-green-900 dark:text-green-200 mb-2">ODG Guidelines</h5>
                              <ul className="text-xs text-green-700 dark:text-green-300 space-y-1">
                                {treatmentRecommendation.odgGuidelines.map((guideline: string, idx: number) => (
                                  <li key={idx} className="flex items-start gap-1">
                                    <span className="text-green-500 mt-0.5">•</span>
                                    <span>{guideline}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {treatmentRecommendation.aecomGuidelines && treatmentRecommendation.aecomGuidelines.length > 0 && (
                            <div className="bg-purple-50 dark:bg-purple-950 rounded-lg p-3 border border-purple-200 dark:border-purple-800">
                              <h5 className="text-xs font-semibold text-purple-900 dark:text-purple-200 mb-2">AECOM Guidelines</h5>
                              <ul className="text-xs text-purple-700 dark:text-purple-300 space-y-1">
                                {treatmentRecommendation.aecomGuidelines.map((guideline: string, idx: number) => (
                                  <li key={idx} className="flex items-start gap-1">
                                    <span className="text-purple-500 mt-0.5">•</span>
                                    <span>{guideline}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>

                        {/* Additional Information */}
                        {(treatmentRecommendation.estimatedDuration || (treatmentRecommendation.requiredAuthorizations && treatmentRecommendation.requiredAuthorizations.length > 0)) && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {treatmentRecommendation.estimatedDuration && (
                              <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 border border-slate-200 dark:border-slate-700">
                                <h5 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Estimated Duration</h5>
                                <p className="text-sm text-slate-600 dark:text-slate-400">{treatmentRecommendation.estimatedDuration}</p>
                              </div>
                            )}

                            {treatmentRecommendation.requiredAuthorizations && treatmentRecommendation.requiredAuthorizations.length > 0 && (
                              <div className="bg-amber-50 dark:bg-amber-950 rounded-lg p-3 border border-amber-200 dark:border-amber-800">
                                <h5 className="text-xs font-semibold text-amber-900 dark:text-amber-200 mb-1">Required Authorizations</h5>
                                <ul className="text-xs text-amber-700 dark:text-amber-300 space-y-1">
                                  {treatmentRecommendation.requiredAuthorizations.map((auth: string, idx: number) => (
                                    <li key={idx}>• {auth}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}

                        {treatmentRecommendation.alternativeOptions && treatmentRecommendation.alternativeOptions.length > 0 && (
                          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3 border border-slate-200 dark:border-slate-700">
                            <h5 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">Alternative Treatment Options</h5>
                            <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                              {treatmentRecommendation.alternativeOptions.map((option: string, idx: number) => (
                                <li key={idx} className="flex items-start gap-1">
                                  <span className="text-slate-400 mt-0.5">•</span>
                                  <span>{option}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700">
                          <div className="text-xs text-slate-500">
                            Confidence: {Math.round((treatmentRecommendation.confidence || 0) * 100)}%
                          </div>
                          {!treatmentRecommendation.reviewedByPhysician && (
                            <span className="text-xs px-2 py-1 bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-200 rounded">
                              Pending Physician Review
                            </span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-6 text-slate-500">
                        <p className="text-sm">No treatment recommendation available yet.</p>
                        <p className="text-xs text-slate-400 mt-1">Recommendations are automatically generated when the note is finalized.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-slate-500">
                <FileText className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg mb-2">No note found</p>
                <p className="text-sm text-slate-400">This visit may not have a completed SOAP note.</p>
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Add Appointment Dialog */}
      <Dialog open={showAppointmentDialog} onOpenChange={setShowAppointmentDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Schedule Appointment</DialogTitle>
            <DialogDescription>
              Create a new appointment for {selectedPatient.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Appointment Type</label>
              <Select value={appointmentType} onValueChange={setAppointmentType}>
                <SelectTrigger data-testid="select-appointment-type">
                  <SelectValue placeholder="Select appointment type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Initial Consultation">Initial Consultation</SelectItem>
                  <SelectItem value="Follow-Up">Follow-Up</SelectItem>
                  <SelectItem value="Post-Op">Post-Op</SelectItem>
                  <SelectItem value="Physical Therapy">Physical Therapy</SelectItem>
                  <SelectItem value="Imaging Review">Imaging Review</SelectItem>
                  <SelectItem value="Workers Comp Evaluation">Workers Comp Evaluation</SelectItem>
                  <SelectItem value="Emergency">Emergency</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">Date</label>
                <input
                  type="date"
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  data-testid="input-appointment-date"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1 block">Time</label>
                <input
                  type="time"
                  value={appointmentTime}
                  onChange={(e) => setAppointmentTime(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  data-testid="input-appointment-time"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Duration (minutes)</label>
              <Select value={appointmentDuration} onValueChange={setAppointmentDuration}>
                <SelectTrigger data-testid="select-duration">
                  <SelectValue placeholder="Select duration" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 minutes</SelectItem>
                  <SelectItem value="30">30 minutes</SelectItem>
                  <SelectItem value="45">45 minutes</SelectItem>
                  <SelectItem value="60">60 minutes</SelectItem>
                  <SelectItem value="90">90 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Chief Complaint</label>
              <input
                type="text"
                value={appointmentChiefComplaint}
                onChange={(e) => setAppointmentChiefComplaint(e.target.value)}
                placeholder="e.g., Knee pain, Follow-up for shoulder surgery"
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                data-testid="input-chief-complaint"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700 mb-1 block">Notes (Optional)</label>
              <textarea
                value={appointmentNotes}
                onChange={(e) => setAppointmentNotes(e.target.value)}
                placeholder="Any additional notes or special instructions"
                rows={3}
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                data-testid="textarea-notes"
              />
            </div>

            <div className="flex items-start gap-2 p-3 bg-indigo-50 rounded-lg border border-indigo-200">
              <CalendarCheck className="h-5 w-5 text-indigo-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-indigo-800">
                <p className="font-semibold mb-1">Patient Information</p>
                <p><strong>Name:</strong> {selectedPatient.name}</p>
                <p><strong>Claim #:</strong> {selectedPatient.claimNumber || 'Not provided'}</p>
                {selectedPatient.insuranceProvider && <p><strong>Insurance:</strong> {selectedPatient.insuranceProvider}</p>}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button
                variant="outline"
                onClick={() => setShowAppointmentDialog(false)}
                data-testid="button-cancel-appointment"
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateAppointment}
                disabled={!appointmentType || !appointmentDate || !appointmentTime || createAppointmentMutation.isPending}
                className="bg-gradient-to-r from-indigo-500 to-violet-500 hover:from-indigo-600 hover:to-violet-600 text-white"
                data-testid="button-confirm-appointment"
              >
                {createAppointmentMutation.isPending ? (
                  <>Scheduling...</>
                ) : (
                  <>
                    <CalendarCheck className="h-4 w-4 mr-2" />
                    Schedule Appointment
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Alert Dialog */}
      <Dialog open={showAlertDialog} onOpenChange={setShowAlertDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Patient Alert</DialogTitle>
            <DialogDescription>Add an allergy, drug interaction, or clinical warning</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Alert Type</Label>
                <Select value={alertType} onValueChange={setAlertType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="allergy">Allergy</SelectItem>
                    <SelectItem value="drug_interaction">Drug Interaction</SelectItem>
                    <SelectItem value="clinical_warning">Clinical Warning</SelectItem>
                    <SelectItem value="fall_risk">Fall Risk</SelectItem>
                    <SelectItem value="immunocompromised">Immunocompromised</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Severity</Label>
                <Select value={alertSeverity} onValueChange={setAlertSeverity}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="moderate">Moderate</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Alert Title</Label>
              <Input
                value={alertTitle}
                onChange={(e) => setAlertTitle(e.target.value)}
                placeholder="e.g., Penicillin Allergy"
              />
            </div>
            {alertType === 'allergy' && (
              <>
                <div>
                  <Label>Allergen</Label>
                  <Input
                    value={alertAllergen}
                    onChange={(e) => setAlertAllergen(e.target.value)}
                    placeholder="e.g., Penicillin"
                  />
                </div>
                <div>
                  <Label>Reaction</Label>
                  <Input
                    value={alertReaction}
                    onChange={(e) => setAlertReaction(e.target.value)}
                    placeholder="e.g., Hives, anaphylaxis"
                  />
                </div>
              </>
            )}
            <div>
              <Label>Description</Label>
              <Textarea
                value={alertDescription}
                onChange={(e) => setAlertDescription(e.target.value)}
                placeholder="Additional details..."
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowAlertDialog(false)}>Cancel</Button>
              <Button
                onClick={() => createAlertMutation.mutate({
                  alertType,
                  severity: alertSeverity,
                  title: alertTitle,
                  description: alertDescription,
                  allergen: alertAllergen,
                  reaction: alertReaction,
                })}
                disabled={!alertTitle || createAlertMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {createAlertMutation.isPending ? "Adding..." : "Add Alert"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Record Vitals Dialog */}
      <Dialog open={showVitalsDialog} onOpenChange={setShowVitalsDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record Vital Signs</DialogTitle>
            <DialogDescription>Enter patient vital measurements</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Blood Pressure (Systolic)</Label>
                <Input
                  type="number"
                  value={vitalsBP.systolic}
                  onChange={(e) => setVitalsBP({ ...vitalsBP, systolic: e.target.value })}
                  placeholder="120"
                />
              </div>
              <div>
                <Label>Blood Pressure (Diastolic)</Label>
                <Input
                  type="number"
                  value={vitalsBP.diastolic}
                  onChange={(e) => setVitalsBP({ ...vitalsBP, diastolic: e.target.value })}
                  placeholder="80"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Heart Rate (bpm)</Label>
                <Input
                  type="number"
                  value={vitalsHR}
                  onChange={(e) => setVitalsHR(e.target.value)}
                  placeholder="72"
                />
              </div>
              <div>
                <Label>Temperature (°F)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={vitalsTemp}
                  onChange={(e) => setVitalsTemp(e.target.value)}
                  placeholder="98.6"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>O2 Saturation (%)</Label>
                <Input
                  type="number"
                  value={vitalsO2}
                  onChange={(e) => setVitalsO2(e.target.value)}
                  placeholder="98"
                />
              </div>
              <div>
                <Label>Pain Level (0-10)</Label>
                <Input
                  type="number"
                  min="0"
                  max="10"
                  value={vitalsPainLevel}
                  onChange={(e) => setVitalsPainLevel(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Weight (lbs)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={vitalsWeight}
                  onChange={(e) => setVitalsWeight(e.target.value)}
                  placeholder="150"
                />
              </div>
              <div>
                <Label>Height (inches)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={vitalsHeight}
                  onChange={(e) => setVitalsHeight(e.target.value)}
                  placeholder="68"
                />
              </div>
            </div>
            <div>
              <Label>Recorded By</Label>
              <Input
                value={vitalsRecordedBy}
                onChange={(e) => setVitalsRecordedBy(e.target.value)}
                placeholder="Staff name"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowVitalsDialog(false)}>Cancel</Button>
              <Button
                onClick={() => createVitalsMutation.mutate({
                  bloodPressureSystolic: vitalsBP.systolic ? parseInt(vitalsBP.systolic) : undefined,
                  bloodPressureDiastolic: vitalsBP.diastolic ? parseInt(vitalsBP.diastolic) : undefined,
                  heartRate: vitalsHR ? parseInt(vitalsHR) : undefined,
                  temperature: vitalsTemp ? parseFloat(vitalsTemp) : undefined,
                  oxygenSaturation: vitalsO2 ? parseInt(vitalsO2) : undefined,
                  painLevel: vitalsPainLevel ? parseInt(vitalsPainLevel) : undefined,
                  weight: vitalsWeight ? parseFloat(vitalsWeight) : undefined,
                  height: vitalsHeight ? parseFloat(vitalsHeight) : undefined,
                  recordedBy: vitalsRecordedBy,
                })}
                disabled={createVitalsMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {createVitalsMutation.isPending ? "Recording..." : "Record Vitals"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Referral Dialog */}
      <Dialog open={showReferralDialog} onOpenChange={setShowReferralDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Referral</DialogTitle>
            <DialogDescription>Refer patient to a specialist</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Specialist Name</Label>
              <Input
                value={referralSpecialist}
                onChange={(e) => setReferralSpecialist(e.target.value)}
                placeholder="Dr. John Smith"
              />
            </div>
            <div>
              <Label>Specialty</Label>
              <Select value={referralSpecialty} onValueChange={setReferralSpecialty}>
                <SelectTrigger>
                  <SelectValue placeholder="Select specialty..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Orthopedic Surgery">Orthopedic Surgery</SelectItem>
                  <SelectItem value="Spine Surgery">Spine Surgery</SelectItem>
                  <SelectItem value="Pain Management">Pain Management</SelectItem>
                  <SelectItem value="Physical Therapy">Physical Therapy</SelectItem>
                  <SelectItem value="Neurology">Neurology</SelectItem>
                  <SelectItem value="Neurosurgery">Neurosurgery</SelectItem>
                  <SelectItem value="Rheumatology">Rheumatology</SelectItem>
                  <SelectItem value="Sports Medicine">Sports Medicine</SelectItem>
                  <SelectItem value="Radiology">Radiology</SelectItem>
                  <SelectItem value="Internal Medicine">Internal Medicine</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Urgency</Label>
              <Select value={referralUrgency} onValueChange={setReferralUrgency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="routine">Routine</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="stat">STAT</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Reason for Referral</Label>
              <Textarea
                value={referralReason}
                onChange={(e) => setReferralReason(e.target.value)}
                placeholder="Describe the reason for this referral..."
                rows={3}
              />
            </div>
            <div>
              <Label>Referring Physician</Label>
              <Input
                value={referralPhysician}
                onChange={(e) => setReferralPhysician(e.target.value)}
                placeholder="Your name"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowReferralDialog(false)}>Cancel</Button>
              <Button
                onClick={() => createReferralMutation.mutate({
                  specialistName: referralSpecialist,
                  specialistSpecialty: referralSpecialty,
                  urgency: referralUrgency,
                  reasonForReferral: referralReason,
                  referringPhysician: referralPhysician,
                  referralDate: new Date().toISOString().split('T')[0],
                })}
                disabled={!referralSpecialist || !referralSpecialty || !referralReason || createReferralMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {createReferralMutation.isPending ? "Creating..." : "Create Referral"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Prescription Dialog */}
      <Dialog open={showPrescriptionDialog} onOpenChange={setShowPrescriptionDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Prescription</DialogTitle>
            <DialogDescription>Create an electronic prescription for this patient</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Medication Name</Label>
              <Input
                value={rxMedication}
                onChange={(e) => setRxMedication(e.target.value)}
                placeholder="e.g., Ibuprofen 800mg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Dosage</Label>
                <Input
                  value={rxDosage}
                  onChange={(e) => setRxDosage(e.target.value)}
                  placeholder="e.g., 800mg"
                />
              </div>
              <div>
                <Label>Frequency</Label>
                <Select value={rxFrequency} onValueChange={setRxFrequency}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Once daily">Once daily</SelectItem>
                    <SelectItem value="Twice daily">Twice daily</SelectItem>
                    <SelectItem value="Three times daily">Three times daily</SelectItem>
                    <SelectItem value="Four times daily">Four times daily</SelectItem>
                    <SelectItem value="Every 4 hours">Every 4 hours</SelectItem>
                    <SelectItem value="Every 6 hours">Every 6 hours</SelectItem>
                    <SelectItem value="Every 8 hours">Every 8 hours</SelectItem>
                    <SelectItem value="As needed">As needed (PRN)</SelectItem>
                    <SelectItem value="At bedtime">At bedtime</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>Duration</Label>
                <Input
                  value={rxDuration}
                  onChange={(e) => setRxDuration(e.target.value)}
                  placeholder="e.g., 14 days"
                />
              </div>
              <div>
                <Label>Quantity</Label>
                <Input
                  value={rxQuantity}
                  onChange={(e) => setRxQuantity(e.target.value)}
                  placeholder="e.g., 30"
                />
              </div>
              <div>
                <Label>Refills</Label>
                <Select value={rxRefills} onValueChange={setRxRefills}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0</SelectItem>
                    <SelectItem value="1">1</SelectItem>
                    <SelectItem value="2">2</SelectItem>
                    <SelectItem value="3">3</SelectItem>
                    <SelectItem value="5">5</SelectItem>
                    <SelectItem value="11">11</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Prescribing Physician</Label>
              <Input
                value={rxPhysician}
                onChange={(e) => setRxPhysician(e.target.value)}
                placeholder="Your name"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowPrescriptionDialog(false)}>Cancel</Button>
              <Button
                onClick={() => createPrescriptionMutation.mutate({
                  medicationName: rxMedication,
                  dosage: rxDosage,
                  frequency: rxFrequency,
                  duration: rxDuration,
                  quantity: rxQuantity ? parseInt(rxQuantity) : null,
                  refills: parseInt(rxRefills),
                  prescribingPhysician: rxPhysician,
                  status: 'active',
                })}
                disabled={!rxMedication || !rxDosage || !rxFrequency || !rxPhysician || createPrescriptionMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {createPrescriptionMutation.isPending ? "Creating..." : "Create Prescription"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Work Status Form Dialog */}
      <Dialog open={showWorkStatusDialog} onOpenChange={setShowWorkStatusDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Work Status Form</DialogTitle>
            <DialogDescription>Create a work status/return to work document</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Work Status</Label>
              <Select value={wsStatus} onValueChange={setWsStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="full_duty">Full Duty - No Restrictions</SelectItem>
                  <SelectItem value="modified_duty">Modified Duty</SelectItem>
                  <SelectItem value="off_work">Off Work - Temporary Total Disability</SelectItem>
                  <SelectItem value="permanent_restrictions">Permanent Restrictions</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Work Restrictions (if applicable)</Label>
              <Textarea
                value={wsRestrictions}
                onChange={(e) => setWsRestrictions(e.target.value)}
                placeholder="e.g., No lifting over 10 lbs, no repetitive bending, sit-stand option required..."
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Return to Work Date</Label>
                <Input
                  type="date"
                  value={wsReturnDate}
                  onChange={(e) => setWsReturnDate(e.target.value)}
                />
              </div>
              <div>
                <Label>Duration</Label>
                <Input
                  value={wsDuration}
                  onChange={(e) => setWsDuration(e.target.value)}
                  placeholder="e.g., 2 weeks"
                />
              </div>
            </div>
            <div>
              <Label>Physician Name</Label>
              <Input
                value={wsPhysician}
                onChange={(e) => setWsPhysician(e.target.value)}
                placeholder="Your name"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowWorkStatusDialog(false)}>Cancel</Button>
              <Button
                onClick={() => createWorkStatusMutation.mutate({
                  workStatus: wsStatus,
                  restrictions: wsRestrictions,
                  returnToWorkDate: wsReturnDate || null,
                  duration: wsDuration,
                  physicianName: wsPhysician,
                })}
                disabled={!wsStatus || !wsPhysician || createWorkStatusMutation.isPending}
                className="bg-green-600 hover:bg-green-700"
              >
                {createWorkStatusMutation.isPending ? "Creating..." : "Create Form"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Pre-visit Summary Edit Dialog */}
      <Dialog open={showPrevisitEditDialog} onOpenChange={(open) => {
        setShowPrevisitEditDialog(open);
        if (open && selectedPatient) {
          setPrevisitSocial(selectedPatient.socialSummary || "");
          setPrevisitSurgical(selectedPatient.surgicalSummary || "");
          setPrevisitPast(selectedPatient.pastMedicalSummary || "");
          setPrevisitHabits(selectedPatient.habitsSummary || "");
          setPrevisitCareParticipation(selectedPatient.careParticipationSummary || "");
          setPrevisitSupports(selectedPatient.supportsToCareSummary || "");
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-indigo-600" />
              Edit Pre-visit Summary
            </DialogTitle>
            <DialogDescription>
              Update the patient's background information for visit preparation
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="previsit-social" className="text-sm font-medium">Social</Label>
              <Textarea
                id="previsit-social"
                placeholder="Employment status, therapy participation, concerns..."
                value={previsitSocial}
                onChange={(e) => setPrevisitSocial(e.target.value)}
                rows={2}
                className="resize-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="previsit-surgical" className="text-sm font-medium">Surgical History</Label>
              <Textarea
                id="previsit-surgical"
                placeholder="Previous surgeries, procedures..."
                value={previsitSurgical}
                onChange={(e) => setPrevisitSurgical(e.target.value)}
                rows={2}
                className="resize-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="previsit-past" className="text-sm font-medium">Past Medical History</Label>
              <Textarea
                id="previsit-past"
                placeholder="Previous conditions, injuries, diagnoses..."
                value={previsitPast}
                onChange={(e) => setPrevisitPast(e.target.value)}
                rows={2}
                className="resize-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="previsit-habits" className="text-sm font-medium">Habits</Label>
              <Textarea
                id="previsit-habits"
                placeholder="Current medications, pain management approaches..."
                value={previsitHabits}
                onChange={(e) => setPrevisitHabits(e.target.value)}
                rows={2}
                className="resize-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="previsit-care" className="text-sm font-medium">Care Participation</Label>
              <Textarea
                id="previsit-care"
                placeholder="Physical therapy, acupuncture, home exercises..."
                value={previsitCareParticipation}
                onChange={(e) => setPrevisitCareParticipation(e.target.value)}
                rows={2}
                className="resize-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="previsit-supports" className="text-sm font-medium">Supports to Care</Label>
              <Textarea
                id="previsit-supports"
                placeholder="Pending authorizations, equipment needed..."
                value={previsitSupports}
                onChange={(e) => setPrevisitSupports(e.target.value)}
                rows={2}
                className="resize-none"
              />
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setShowPrevisitEditDialog(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => updatePrevisitSummaryMutation.mutate({
                  socialSummary: previsitSocial,
                  surgicalSummary: previsitSurgical,
                  pastMedicalSummary: previsitPast,
                  habitsSummary: previsitHabits,
                  careParticipationSummary: previsitCareParticipation,
                  supportsToCareSummary: previsitSupports,
                })}
                disabled={updatePrevisitSummaryMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {updatePrevisitSummaryMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Insurance Edit Dialog */}
      <Dialog open={showInsuranceEditDialog} onOpenChange={setShowInsuranceEditDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-indigo-600" />
              Edit Insurance Information
            </DialogTitle>
            <DialogDescription>
              Update the patient's insurance and coverage details
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="ins-provider">Insurance Provider</Label>
              <Input
                id="ins-provider"
                placeholder="e.g., Blue Cross, Aetna, Workers' Comp..."
                value={editInsuranceProvider}
                onChange={(e) => setEditInsuranceProvider(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ins-policy">Policy Number</Label>
                <Input
                  id="ins-policy"
                  placeholder="Policy #"
                  value={editInsurancePolicyNumber}
                  onChange={(e) => setEditInsurancePolicyNumber(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ins-group">Group Number</Label>
                <Input
                  id="ins-group"
                  placeholder="Group #"
                  value={editInsuranceGroupNumber}
                  onChange={(e) => setEditInsuranceGroupNumber(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ins-claim">Claim Number</Label>
                <Input
                  id="ins-claim"
                  placeholder="Claim #"
                  value={editClaimNumber}
                  onChange={(e) => setEditClaimNumber(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ins-status">Claim Status</Label>
                <Input
                  id="ins-status"
                  placeholder="e.g., Active, Pending, Approved..."
                  value={editCaseStatus}
                  onChange={(e) => setEditCaseStatus(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button
                variant="outline"
                onClick={() => setShowInsuranceEditDialog(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => updateInsuranceMutation.mutate({
                  insuranceProvider: editInsuranceProvider,
                  insurancePolicyNumber: editInsurancePolicyNumber,
                  insuranceGroupNumber: editInsuranceGroupNumber,
                  claimNumber: editClaimNumber,
                  caseStatus: editCaseStatus,
                })}
                disabled={updateInsuranceMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {updateInsuranceMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manage Allergies Dialog */}
      <Dialog open={showAllergyEditDialog} onOpenChange={setShowAllergyEditDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Manage Allergies</DialogTitle>
            <DialogDescription>Add or remove patient allergies</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {/* Existing allergies */}
            {patientAlerts?.filter((a: any) => a.alertType === 'allergy').length > 0 && (
              <div>
                <Label className="text-sm text-slate-500 mb-2 block">Current Allergies</Label>
                <div className="space-y-2">
                  {patientAlerts?.filter((a: any) => a.alertType === 'allergy').map((allergy: any) => (
                    <div key={allergy.id} className="flex items-center justify-between p-2 bg-red-50 border border-red-200 rounded-lg">
                      <span className="text-sm font-medium text-red-800">{allergy.title}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-red-600 hover:bg-red-100"
                        onClick={() => deleteAllergyMutation.mutate(allergy.id)}
                        disabled={deleteAllergyMutation.isPending}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {/* Add new allergy */}
            <div>
              <Label>Add New Allergy</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  value={editAllergies}
                  onChange={(e) => setEditAllergies(e.target.value)}
                  placeholder="e.g., Penicillin, Sulfa, Latex..."
                  className="flex-1"
                />
                <Button
                  onClick={() => addAllergyMutation.mutate(editAllergies)}
                  disabled={!editAllergies.trim() || addAllergyMutation.isPending}
                  className="bg-red-600 hover:bg-red-700"
                >
                  {addAllergyMutation.isPending ? "..." : "Add"}
                </Button>
              </div>
            </div>
            <div className="flex justify-end pt-4">
              <Button variant="outline" onClick={() => setShowAllergyEditDialog(false)}>Done</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manage Medications Dialog */}
      <Dialog open={showMedicationEditDialog} onOpenChange={setShowMedicationEditDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Manage Medications</DialogTitle>
            <DialogDescription>Add or remove patient medications</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {/* Existing medications */}
            {prescriptions?.length > 0 && (
              <div>
                <Label className="text-sm text-slate-500 mb-2 block">Current Medications</Label>
                <div className="space-y-2">
                  {prescriptions?.map((med: any) => (
                    <div key={med.id} className="flex items-center justify-between p-2 bg-blue-50 border border-blue-200 rounded-lg">
                      <span className="text-sm font-medium text-blue-800">
                        {med.medicationName || med.medication} {med.dosage}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-100"
                        onClick={() => deleteMedicationMutation.mutate(med.id)}
                        disabled={deleteMedicationMutation.isPending}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {/* Add new medication */}
            <div>
              <Label>Add New Medication</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  value={editMedications}
                  onChange={(e) => setEditMedications(e.target.value)}
                  placeholder="e.g., Ibuprofen 800mg"
                  className="flex-1"
                />
                <Button
                  onClick={() => {
                    const parts = editMedications.split(' ');
                    const medication = parts.slice(0, -1).join(' ') || editMedications;
                    const dosage = parts.length > 1 ? parts[parts.length - 1] : 'As directed';
                    addMedicationMutation.mutate({ medication, dosage });
                  }}
                  disabled={!editMedications.trim() || addMedicationMutation.isPending}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  {addMedicationMutation.isPending ? "..." : "Add"}
                </Button>
              </div>
            </div>
            <div className="flex justify-end pt-4">
              <Button variant="outline" onClick={() => setShowMedicationEditDialog(false)}>Done</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Past Medical History Dialog */}
      <Dialog open={showPmhEditDialog} onOpenChange={setShowPmhEditDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Past Medical History</DialogTitle>
            <DialogDescription>Update the patient's past medical history summary</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Past Medical History</Label>
              <Textarea
                value={editPmh}
                onChange={(e) => setEditPmh(e.target.value)}
                placeholder="Enter past medical history, surgeries, conditions..."
                rows={5}
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowPmhEditDialog(false)}>Cancel</Button>
              <Button
                onClick={() => updatePmhMutation.mutate(editPmh)}
                disabled={updatePmhMutation.isPending}
                className="bg-amber-600 hover:bg-amber-700"
              >
                {updatePmhMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Referral Dialog */}
      <Dialog open={showReferralEditDialog} onOpenChange={setShowReferralEditDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Referral</DialogTitle>
            <DialogDescription>Add a new specialist referral</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Specialist Name</Label>
              <Input
                value={editReferralSpecialist}
                onChange={(e) => setEditReferralSpecialist(e.target.value)}
                placeholder="e.g., Dr. John Smith"
              />
            </div>
            <div>
              <Label>Specialty</Label>
              <Select value={editReferralSpecialty} onValueChange={setEditReferralSpecialty}>
                <SelectTrigger>
                  <SelectValue placeholder="Select specialty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Orthopedic Surgery">Orthopedic Surgery</SelectItem>
                  <SelectItem value="Physical Therapy">Physical Therapy</SelectItem>
                  <SelectItem value="Pain Management">Pain Management</SelectItem>
                  <SelectItem value="Neurology">Neurology</SelectItem>
                  <SelectItem value="Rheumatology">Rheumatology</SelectItem>
                  <SelectItem value="Sports Medicine">Sports Medicine</SelectItem>
                  <SelectItem value="Radiology">Radiology</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Reason for Referral</Label>
              <Textarea
                value={editReferralReason}
                onChange={(e) => setEditReferralReason(e.target.value)}
                placeholder="Enter reason for referral..."
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowReferralEditDialog(false)}>Cancel</Button>
              <Button
                onClick={() => addReferralMutation.mutate({
                  specialist: editReferralSpecialist,
                  specialty: editReferralSpecialty,
                  reason: editReferralReason
                })}
                disabled={!editReferralSpecialist || !editReferralSpecialty || addReferralMutation.isPending}
                className="bg-teal-600 hover:bg-teal-700"
              >
                {addReferralMutation.isPending ? "Adding..." : "Add Referral"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Patient Identity Dialog */}
      <Dialog open={showPatientIdentityDialog} onOpenChange={setShowPatientIdentityDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Patient Identity</DialogTitle>
            <DialogDescription>Update patient identification information</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Full Name</Label>
              <Input
                value={editPatientName}
                onChange={(e) => setEditPatientName(e.target.value)}
                placeholder="Patient name"
              />
            </div>
            <div>
              <Label>Claim Number</Label>
              <Input
                value={editClaimNumber}
                onChange={(e) => setEditClaimNumber(e.target.value)}
                placeholder="e.g., WC-2024-123456"
              />
            </div>
            <div>
              <Label>Date of Injury</Label>
              <Input
                type="date"
                value={editDateOfInjury}
                onChange={(e) => setEditDateOfInjury(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowPatientIdentityDialog(false)}>Cancel</Button>
              <Button
                onClick={() => updatePatientIdentityMutation.mutate({
                  name: editPatientName,
                  claimNumber: editClaimNumber,
                  dateOfInjury: editDateOfInjury
                })}
                disabled={updatePatientIdentityMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                {updatePatientIdentityMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Adjuster Information Dialog */}
      <Dialog open={showAdjusterInfoDialog} onOpenChange={setShowAdjusterInfoDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Adjuster Information</DialogTitle>
            <DialogDescription>Update claims adjuster contact details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Adjuster Number</Label>
              <Input
                value={editAdjusterNumber}
                onChange={(e) => setEditAdjusterNumber(e.target.value)}
                placeholder="Adjuster ID or number"
              />
            </div>
            <div>
              <Label>Adjuster Contact</Label>
              <Input
                value={editAdjusterContact}
                onChange={(e) => setEditAdjusterContact(e.target.value)}
                placeholder="Name, phone, or email"
              />
            </div>
            <div>
              <Label>UR Number</Label>
              <Input
                value={editUrNumber}
                onChange={(e) => setEditUrNumber(e.target.value)}
                placeholder="Utilization Review number"
              />
            </div>
            <div>
              <Label>MPN Name</Label>
              <Input
                value={editMpnName}
                onChange={(e) => setEditMpnName(e.target.value)}
                placeholder="Medical Provider Network name"
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowAdjusterInfoDialog(false)}>Cancel</Button>
              <Button
                onClick={() => updateAdjusterInfoMutation.mutate({
                  adjusterNumber: editAdjusterNumber,
                  claimsAdjusterContact: editAdjusterContact,
                  urNumber: editUrNumber,
                  mpnName: editMpnName
                })}
                disabled={updateAdjusterInfoMutation.isPending}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {updateAdjusterInfoMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Case Status Dialog */}
      <Dialog open={showCaseStatusDialog} onOpenChange={setShowCaseStatusDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Case Status</DialogTitle>
            <DialogDescription>Update case type and status</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Case Type</Label>
              <Select value={editCaseType} onValueChange={setEditCaseType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select case type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="workers_comp">Workers' Compensation</SelectItem>
                  <SelectItem value="personal_injury">Personal Injury</SelectItem>
                  <SelectItem value="private_insurance">Private Insurance</SelectItem>
                  <SelectItem value="medicare">Medicare</SelectItem>
                  <SelectItem value="medicaid">Medicaid</SelectItem>
                  <SelectItem value="self_pay">Self Pay</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Case Status</Label>
              <Select value={editCaseStatus} onValueChange={setEditCaseStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="accepted">Accepted</SelectItem>
                  <SelectItem value="denied">Denied</SelectItem>
                  <SelectItem value="settled">Settled</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowCaseStatusDialog(false)}>Cancel</Button>
              <Button
                onClick={() => updateCaseStatusMutation.mutate({
                  caseType: editCaseType,
                  caseStatus: editCaseStatus
                })}
                disabled={updateCaseStatusMutation.isPending}
                className="bg-purple-600 hover:bg-purple-700"
              >
                {updateCaseStatusMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Body Parts Dialog */}
      <Dialog open={showBodyPartsDialog} onOpenChange={setShowBodyPartsDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Body Parts on Claim</DialogTitle>
            <DialogDescription>Update anatomical regions covered by this case</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Body Parts (comma-separated)</Label>
              <Textarea
                value={editBodyParts}
                onChange={(e) => setEditBodyParts(e.target.value)}
                placeholder="e.g., Right Knee, Left Shoulder, Lumbar Spine"
                rows={3}
              />
              <p className="text-xs text-slate-500 mt-1">
                Common body parts: Cervical Spine, Thoracic Spine, Lumbar Spine, Right/Left Shoulder, Right/Left Knee, Right/Left Hip, Right/Left Ankle, Right/Left Wrist, Right/Left Elbow
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pb-2">
              {['Cervical Spine', 'Lumbar Spine', 'Right Shoulder', 'Left Shoulder', 'Right Knee', 'Left Knee', 'Right Hip', 'Left Hip'].map((part) => (
                <Badge 
                  key={part}
                  variant="outline" 
                  className="cursor-pointer hover:bg-rose-100 border-rose-300 text-rose-700"
                  onClick={() => {
                    const current = editBodyParts ? editBodyParts.split(',').map(p => p.trim()) : [];
                    if (!current.includes(part)) {
                      setEditBodyParts(current.length > 0 ? `${editBodyParts}, ${part}` : part);
                    }
                  }}
                >
                  + {part}
                </Badge>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowBodyPartsDialog(false)}>Cancel</Button>
              <Button
                onClick={() => updateBodyPartsMutation.mutate({
                  bodyPartsOnClaim: editBodyParts
                })}
                disabled={updateBodyPartsMutation.isPending}
                className="bg-rose-600 hover:bg-rose-700"
              >
                {updateBodyPartsMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Chief Complaint Dialog */}
      <Dialog open={showChiefComplaintDialog} onOpenChange={setShowChiefComplaintDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Chief Complaint</DialogTitle>
            <DialogDescription>Update the primary reason for patient visits</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Chief Complaint</Label>
              <Textarea
                value={editChiefComplaint}
                onChange={(e) => setEditChiefComplaint(e.target.value)}
                placeholder="e.g., Low back pain, Right knee pain, Neck pain radiating to arm"
                rows={3}
              />
            </div>
            <div className="flex flex-wrap gap-2 pb-2">
              {['Low Back Pain', 'Neck Pain', 'Right Knee Pain', 'Left Knee Pain', 'Right Shoulder Pain', 'Left Shoulder Pain', 'Right Hip Pain', 'Left Hip Pain'].map((complaint) => (
                <Badge 
                  key={complaint}
                  variant="outline" 
                  className="cursor-pointer hover:bg-violet-100 border-violet-300 text-violet-700"
                  onClick={() => setEditChiefComplaint(complaint)}
                >
                  {complaint}
                </Badge>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowChiefComplaintDialog(false)}>Cancel</Button>
              <Button
                onClick={() => updateChiefComplaintMutation.mutate({
                  lastChiefComplaint: editChiefComplaint
                })}
                disabled={updateChiefComplaintMutation.isPending}
                className="bg-violet-600 hover:bg-violet-700"
              >
                {updateChiefComplaintMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Surgery Status Dialog */}
      <Dialog open={showSurgeryStatusDialog} onOpenChange={setShowSurgeryStatusDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Surgery Status</DialogTitle>
            <DialogDescription>Update surgical recommendation and authorization status</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label>Surgery Needed?</Label>
              <Select value={editSurgeryNeeded} onValueChange={setEditSurgeryNeeded}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unknown">Unknown</SelectItem>
                  <SelectItem value="no">No</SelectItem>
                  <SelectItem value="yes">Yes</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {editSurgeryNeeded === 'yes' && (
              <>
                <div>
                  <Label>Authorization Status</Label>
                  <Select value={editSurgeryStatus} onValueChange={setEditSurgeryStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="not_requested">Not Requested</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="approved">Approved</SelectItem>
                      <SelectItem value="denied">Denied</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {editSurgeryStatus === 'denied' && (
                  <div>
                    <Label>Denial Reason</Label>
                    <Textarea
                      value={editSurgeryDenialReason}
                      onChange={(e) => setEditSurgeryDenialReason(e.target.value)}
                      placeholder="Reason for denial"
                      rows={2}
                    />
                  </div>
                )}
                {editSurgeryStatus === 'approved' && (
                  <div>
                    <Label>Approval Date</Label>
                    <Input
                      type="date"
                      value={editSurgeryApprovalDate}
                      onChange={(e) => setEditSurgeryApprovalDate(e.target.value)}
                    />
                  </div>
                )}
              </>
            )}
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setShowSurgeryStatusDialog(false)}>Cancel</Button>
              <Button
                onClick={() => updateSurgeryStatusMutation.mutate({
                  surgeryNeeded: editSurgeryNeeded,
                  surgeryStatus: editSurgeryStatus,
                  surgeryDenialReason: editSurgeryDenialReason,
                  surgeryApprovalDate: editSurgeryApprovalDate
                })}
                disabled={updateSurgeryStatusMutation.isPending}
                className="bg-orange-600 hover:bg-orange-700"
              >
                {updateSurgeryStatusMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
