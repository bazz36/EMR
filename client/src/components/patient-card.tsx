import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { insertPatientSchema, type Patient, type TranscriptionSession } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

// Visit type and category definitions
const VISIT_TYPES = [
  { value: "initial_consultation", label: "Initial Consultation", icon: "fas fa-plus-circle", color: "bg-blue-100 text-blue-700" },
  { value: "follow_up", label: "Follow-Up Visit", icon: "fas fa-calendar-check", color: "bg-green-100 text-green-700" },
  { value: "re_evaluation", label: "Re-evaluation", icon: "fas fa-search-plus", color: "bg-purple-100 text-purple-700" },
  { value: "post_surgical", label: "Post-Surgical", icon: "fas fa-user-md", color: "bg-indigo-100 text-indigo-700" },
  { value: "workers_comp", label: "Workers' Compensation", icon: "fas fa-hard-hat", color: "bg-orange-100 text-orange-700" },
  { value: "personal_injury", label: "Personal Injury", icon: "fas fa-ambulance", color: "bg-red-100 text-red-700" },
  { value: "second_opinion", label: "Second Opinion", icon: "fas fa-stethoscope", color: "bg-teal-100 text-teal-700" },
  { value: "emergency", label: "Emergency", icon: "fas fa-exclamation-triangle", color: "bg-red-100 text-red-800" }
];

const VISIT_CATEGORIES = [
  { value: "general", label: "General Orthopedic", icon: "fas fa-bone" },
  { value: "cervical", label: "Cervical Spine", icon: "fas fa-head-side-virus" },
  { value: "lumbar", label: "Lumbar Spine", icon: "fas fa-spine" },
  { value: "shoulder", label: "Shoulder", icon: "fas fa-user-injured" },
  { value: "knee", label: "Knee", icon: "fas fa-walking" },
  { value: "hip", label: "Hip", icon: "fas fa-male" },
  { value: "ankle", label: "Ankle/Foot", icon: "fas fa-shoe-prints" },
  { value: "hand", label: "Hand/Wrist", icon: "fas fa-hand" },
  { value: "elbow", label: "Elbow", icon: "fas fa-hand-point-right" },
  { value: "spine", label: "General Spine", icon: "fas fa-vertebrae" },
  { value: "extremity", label: "Extremity", icon: "fas fa-male" }
];

interface PatientCardProps {
  patient: Patient | null;
  session: TranscriptionSession | null;
  onPatientChange: (patient: Patient | null) => void;
  currentTranscription?: string;
}

const patientFormSchema = z.object({
  name: z.string().min(1, "Patient name is required"),
  mrn: z.string().min(1, "MRN is required"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  procedure: z.string().min(1, "Procedure is required"),
  visitTypes: z.array(z.string()).optional(),
  visitCategory: z.string().optional(),
  chiefComplaint: z.string().optional(),
  referralSource: z.string().optional(),
  userId: z.string().optional(),
  profileId: z.string().optional(),
  emrSystemId: z.string().optional(),
  fhirId: z.string().optional(),
  lastSyncAt: z.date().optional(),
  defaultProcedure: z.string().optional(),
  preferredVisitTypes: z.string().optional(),
  primaryAnatomicalCategory: z.string().optional(),
  commonChiefComplaints: z.string().optional(),
  lastVisitType: z.string().optional(),
  lastVisitCategory: z.string().optional(),
  lastChiefComplaint: z.string().optional()
});

export default function PatientCard({ patient, session, onPatientChange, currentTranscription }: PatientCardProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedVisitTypes, setSelectedVisitTypes] = useState<string[]>([]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof patientFormSchema>>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: {
      name: "",
      mrn: "",
      dateOfBirth: "",
      procedure: "Knee Arthroscopy",
      visitTypes: [],
      visitCategory: "general",
      chiefComplaint: "",
      referralSource: "",
      userId: undefined, // Will be set by mutation
      profileId: undefined,
      emrSystemId: undefined,
      fhirId: undefined,
      lastSyncAt: undefined
    }
  });

  // Auto-fill from transcription when dialog opens
  const handleDialogOpen = (open: boolean) => {
    if (open && currentTranscription && currentTranscription.trim().length > 20) {
      // Try to extract patient info from transcription
      const transcript = currentTranscription.toLowerCase();
      
      // Try to extract name patterns like "patient's name is..." or "this is..."
      const namePatterns = [
        /(?:patient(?:'s)?\s+name\s+is\s+)([a-zA-Z\s]+)/i,
        /(?:this\s+is\s+)([a-zA-Z\s]+)/i,
        /(?:i'm\s+seeing\s+)([a-zA-Z\s]+)/i,
        /(?:evaluating\s+)([a-zA-Z\s]+)/i
      ];
      
      let extractedName = "";
      for (const pattern of namePatterns) {
        const match = transcript.match(pattern);
        if (match && match[1]) {
          extractedName = match[1].trim().split(' ').slice(0, 2).join(' '); // First and last name only
          break;
        }
      }
      
      // Try to extract procedure/complaint
      let extractedProcedure = "General Consultation";
      if (transcript.includes('knee')) extractedProcedure = "Knee Evaluation";
      else if (transcript.includes('shoulder')) extractedProcedure = "Shoulder Evaluation";
      else if (transcript.includes('back') || transcript.includes('spine')) extractedProcedure = "Spine Evaluation";
      else if (transcript.includes('hip')) extractedProcedure = "Hip Evaluation";
      else if (transcript.includes('ankle')) extractedProcedure = "Ankle Evaluation";
      else if (transcript.includes('wrist') || transcript.includes('hand')) extractedProcedure = "Hand/Wrist Evaluation";
      
      // Update form with extracted values
      if (extractedName) {
        form.setValue('name', extractedName);
      }
      form.setValue('procedure', extractedProcedure);

      // Auto-detect visit types based on transcription content
      const autoDetectedVisitTypes: string[] = [];
      if (transcript.includes('first time') || transcript.includes('new patient') || transcript.includes('initial')) {
        autoDetectedVisitTypes.push('initial_consultation');
      }
      if (transcript.includes('follow up') || transcript.includes('follow-up') || transcript.includes('return visit')) {
        autoDetectedVisitTypes.push('follow_up');
      }
      if (transcript.includes('worker') || transcript.includes('compensation') || transcript.includes('work injury')) {
        autoDetectedVisitTypes.push('workers_comp');
      }
      if (transcript.includes('accident') || transcript.includes('injury') || transcript.includes('motor vehicle')) {
        autoDetectedVisitTypes.push('personal_injury');
      }
      if (transcript.includes('surgery') || transcript.includes('post-op') || transcript.includes('post surgical')) {
        autoDetectedVisitTypes.push('post_surgical');
      }
      
      setSelectedVisitTypes(autoDetectedVisitTypes);
      form.setValue('visitTypes', autoDetectedVisitTypes);

      // Auto-detect visit category based on anatomical references
      let detectedCategory = 'general';
      if (transcript.includes('knee')) detectedCategory = 'knee';
      else if (transcript.includes('shoulder')) detectedCategory = 'shoulder';
      else if (transcript.includes('back') || transcript.includes('lumbar')) detectedCategory = 'lumbar';
      else if (transcript.includes('neck') || transcript.includes('cervical')) detectedCategory = 'cervical';
      else if (transcript.includes('hip')) detectedCategory = 'hip';
      else if (transcript.includes('ankle') || transcript.includes('foot')) detectedCategory = 'ankle';
      else if (transcript.includes('wrist') || transcript.includes('hand')) detectedCategory = 'hand';
      else if (transcript.includes('elbow')) detectedCategory = 'elbow';
      else if (transcript.includes('spine')) detectedCategory = 'spine';
      
      form.setValue('visitCategory', detectedCategory);
    }
    setIsDialogOpen(open);
  };

  // Handle visit type checkbox changes
  const handleVisitTypeChange = (visitTypeValue: string, checked: boolean) => {
    const updatedTypes = checked 
      ? [...selectedVisitTypes, visitTypeValue]
      : selectedVisitTypes.filter(type => type !== visitTypeValue);
    
    setSelectedVisitTypes(updatedTypes);
    form.setValue('visitTypes', updatedTypes);
  };

  const createPatientMutation = useMutation({
    mutationFn: async (data: z.infer<typeof patientFormSchema>) => {
      console.log('Mutation started with data:', data);
      const { procedure, visitTypes, visitCategory, chiefComplaint, ...patientData } = data;
      
      // Include visit metadata in patient creation
      const patientWithVisitData = {
        ...patientData,
        defaultProcedure: procedure,
        preferredVisitTypes: JSON.stringify(visitTypes || []),
        primaryAnatomicalCategory: visitCategory || 'general',
        commonChiefComplaints: chiefComplaint ? JSON.stringify([chiefComplaint]) : null,
        lastVisitType: visitTypes && visitTypes.length > 0 ? visitTypes[0] : 'initial_consultation',
        lastVisitCategory: visitCategory || 'general',
        lastChiefComplaint: chiefComplaint || null
      };
      
      console.log('Sending to API with visit data:', patientWithVisitData);
      const response = await apiRequest("POST", "/api/patients", patientWithVisitData);
      const newPatient = await response.json();
      
      // If there's an active session, update it with visit metadata
      if (session && !session.patientId) {
        try {
          await apiRequest("PATCH", `/api/sessions/${session.id}`, {
            patientId: newPatient.id,
            procedure,
            visitType: visitTypes && visitTypes.length > 0 ? visitTypes[0] : 'initial_consultation', // Use first selected type
            visitCategory: visitCategory || 'general',
            chiefComplaint: chiefComplaint || '',
            visitTypes: JSON.stringify(visitTypes || []) // Store all selected types as JSON
          });
        } catch (error) {
          console.error("Failed to update session with visit metadata:", error);
        }
      }
      
      return newPatient;
    },
    onSuccess: async (newPatient) => {
      onPatientChange(newPatient);
      
      setIsDialogOpen(false);
      form.reset();
      setSelectedVisitTypes([]); // Reset visit types selection
      
      const visitTypeLabels = selectedVisitTypes.map(typeValue => {
        const type = VISIT_TYPES.find(t => t.value === typeValue);
        return type ? type.label : typeValue;
      }).join(', ');
      
      toast({
        title: "Patient Created & Visit Categorized",
        description: `${newPatient.name} has been created and categorized under: ${visitTypeLabels || 'General Visit'}. Patient automatically added to organized folders.`
      });
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sessions/recent"] });
    },
    onError: (error) => {
      console.error('Patient creation error:', error);
      toast({
        title: "Error",
        description: "Failed to create patient. Please try again.",
        variant: "destructive"
      });
    }
  });

  const onSubmit = (data: z.infer<typeof patientFormSchema>) => {
    console.log('Form submitted with data:', data);
    console.log('Form errors:', form.formState.errors);
    createPatientMutation.mutate(data);
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900">Current Patient</h3>
          <Dialog open={isDialogOpen} onOpenChange={handleDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size="sm">
                <i className="fas fa-edit"></i>
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Patient Information</DialogTitle>
                <DialogDescription>
                  Enter patient details to create a new medical record.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  {/* Debug form state */}
                  {Object.keys(form.formState.errors).length > 0 && (
                    <div className="text-red-500 text-sm">
                      Form errors: {JSON.stringify(form.formState.errors)}
                    </div>
                  )}
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Patient Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter patient name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="mrn"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Medical Record Number</FormLabel>
                        <FormControl>
                          <Input placeholder="MRN-123456" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="dateOfBirth"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Date of Birth</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="procedure"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Procedure</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter procedure" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Visit Types Selection */}
                  <div className="space-y-3">
                    <Label className="text-sm font-medium">Visit Types (Select Multiple)</Label>
                    <div className="grid grid-cols-2 gap-2 p-3 border border-slate-200 rounded-lg bg-slate-50">
                      {VISIT_TYPES.map((visitType) => (
                        <div key={visitType.value} className="flex items-center space-x-2">
                          <Checkbox
                            id={visitType.value}
                            checked={selectedVisitTypes.includes(visitType.value)}
                            onCheckedChange={(checked) => handleVisitTypeChange(visitType.value, checked as boolean)}
                            className="data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                          />
                          <label htmlFor={visitType.value} className="text-xs cursor-pointer flex items-center space-x-1">
                            <i className={`${visitType.icon} text-xs`}></i>
                            <span>{visitType.label}</span>
                          </label>
                        </div>
                      ))}
                    </div>
                    {selectedVisitTypes.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {selectedVisitTypes.map((typeValue) => {
                          const visitType = VISIT_TYPES.find(t => t.value === typeValue);
                          return visitType ? (
                            <Badge key={typeValue} className={`text-xs ${visitType.color}`}>
                              <i className={`${visitType.icon} mr-1`}></i>
                              {visitType.label}
                            </Badge>
                          ) : null;
                        })}
                      </div>
                    )}
                  </div>

                  {/* Visit Category Selection */}
                  <FormField
                    control={form.control}
                    name="visitCategory"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Anatomical Category</FormLabel>
                        <FormControl>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select body region" />
                            </SelectTrigger>
                            <SelectContent>
                              {VISIT_CATEGORIES.map((category) => (
                                <SelectItem key={category.value} value={category.value}>
                                  <div className="flex items-center space-x-2">
                                    <i className={`${category.icon} text-sm`}></i>
                                    <span>{category.label}</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Chief Complaint */}
                  <FormField
                    control={form.control}
                    name="chiefComplaint"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Chief Complaint (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Right knee pain for 2 weeks" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Referral Source */}
                  <FormField
                    control={form.control}
                    name="referralSource"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Referral Source (Optional)</FormLabel>
                        <FormControl>
                          <Input placeholder="e.g., Dr. Smith, Self-referred, Insurance" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end space-x-2">
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => setIsDialogOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={createPatientMutation.isPending}
                      onClick={() => console.log('Create button clicked')}
                    >
                      {createPatientMutation.isPending ? "Creating..." : "Create Patient"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
        
        {patient ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-slate-500">Patient Name</p>
                <p className="font-medium text-slate-900">{patient.name}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">MRN</p>
                <p className="font-mono text-slate-900">{patient.mrn}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Date of Birth</p>
                <p className="text-slate-900">{patient.dateOfBirth}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Procedure</p>
                <p className="text-slate-900">{patient.defaultProcedure || session?.procedure || "Not specified"}</p>
              </div>
            </div>

            {/* Display Visit Types and Category - Priority: Patient data, fallback to session */}
            {(patient.preferredVisitTypes || patient.primaryAnatomicalCategory || session?.visitType || session?.visitCategory) && (
              <div className="border-t border-slate-200 pt-4">
                <p className="text-sm text-slate-500 mb-2">Visit Classification</p>
                <div className="flex flex-wrap gap-2">
                  {/* Display preferred visit types from patient record */}
                  {patient.preferredVisitTypes && (() => {
                    try {
                      const visitTypes = JSON.parse(patient.preferredVisitTypes);
                      return visitTypes.map((typeValue: string) => {
                        const visitType = VISIT_TYPES.find(t => t.value === typeValue);
                        return visitType ? (
                          <Badge key={typeValue} className={`${visitType.color} text-xs`}>
                            <i className={`${visitType.icon} mr-1`}></i>
                            {visitType.label}
                          </Badge>
                        ) : null;
                      });
                    } catch {
                      return null;
                    }
                  })()}
                  
                  {/* Fallback to session visit type if no patient preferences */}
                  {!patient.preferredVisitTypes && session?.visitType && (() => {
                    const visitType = VISIT_TYPES.find(t => t.value === session.visitType);
                    return visitType ? (
                      <Badge className={`${visitType.color} text-xs`}>
                        <i className={`${visitType.icon} mr-1`}></i>
                        {visitType.label}
                      </Badge>
                    ) : null;
                  })()}
                  
                  {/* Display anatomical category - prioritize patient data */}
                  {(patient.primaryAnatomicalCategory || session?.visitCategory) && (() => {
                    const categoryValue = patient.primaryAnatomicalCategory || session?.visitCategory;
                    const category = VISIT_CATEGORIES.find(c => c.value === categoryValue);
                    return category ? (
                      <Badge variant="outline" className="text-xs border-slate-300">
                        <i className={`${category.icon} mr-1 text-slate-600`}></i>
                        {category.label}
                      </Badge>
                    ) : null;
                  })()}
                </div>
                
                {/* Display chief complaint - prioritize patient data */}
                {(patient.lastChiefComplaint || session?.chiefComplaint) && (
                  <div className="mt-2">
                    <p className="text-xs text-slate-500">Chief Complaint</p>
                    <p className="text-sm text-slate-700">{patient.lastChiefComplaint || session?.chiefComplaint}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-slate-500 mb-4">No patient selected</p>
            <Button onClick={() => handleDialogOpen(true)}>
              <i className="fas fa-plus mr-2"></i>
              Add Patient
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
