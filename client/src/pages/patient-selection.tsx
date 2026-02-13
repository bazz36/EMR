import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Search, UserPlus, User, Calendar, Phone, Stethoscope, Users, Briefcase, ArrowLeft, Upload, FileText, Loader2, CheckCircle2, Sparkles } from "lucide-react";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import type { Patient } from "@shared/schema";
import Sidebar from "@/components/sidebar";
import { EmptyState } from "@/components/ui/empty-state";
import { AnimatedWrapper, AnimatedCard } from "@/components/ui/animated-wrapper";

const patientFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  mrn: z.string().min(1, "MRN is required"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  caseType: z.string().min(1, "Case type is required"),
  caseStatus: z.string().optional(),
  claimsAdjusterContact: z.string().optional(),
  adjusterNumber: z.string().optional(),
  claimNumber: z.string().optional(),
  dateOfInjury: z.string().optional(),
  urNumber: z.string().optional(),
  bodyPartsOnClaim: z.string().optional(),
  settlementAmount: z.string().optional(),
  settlementDate: z.string().optional(),
  surgeryNeeded: z.string().optional(),
  surgeryStatus: z.string().optional(),
  phoneNumber: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  insurance: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.caseType === "workers_comp") {
    if (!data.claimsAdjusterContact) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Claims adjuster contact is required for Workers' Compensation cases",
        path: ["claimsAdjusterContact"],
      });
    }
    if (!data.claimNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Claim number is required for Workers' Compensation cases",
        path: ["claimNumber"],
      });
    }
    if (!data.dateOfInjury) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Date of injury is required for Workers' Compensation cases",
        path: ["dateOfInjury"],
      });
    }
  }
});

export default function PatientSelection() {
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const { user } = useAuth();
  const { setSelectedPatient } = usePatient();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof patientFormSchema>>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: {
      name: "",
      mrn: "",
      dateOfBirth: "",
      caseType: "private_insurance",
      caseStatus: "unknown",
      claimsAdjusterContact: "",
      adjusterNumber: "",
      claimNumber: "",
      dateOfInjury: "",
      urNumber: "",
      bodyPartsOnClaim: "",
      settlementAmount: "",
      settlementDate: "",
      surgeryNeeded: "unknown",
      surgeryStatus: "",
      phoneNumber: "",
      email: "",
      address: "",
      insurance: "",
    },
  });

  const watchCaseType = form.watch("caseType");
  const [addPatientTab, setAddPatientTab] = useState("manual");
  const [referralFile, setReferralFile] = useState<File | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedFields, setExtractedFields] = useState<string[]>([]);

  const handleReferralUpload = async (file: File) => {
    setReferralFile(file);
    setIsExtracting(true);
    setExtractedFields([]);
    try {
      const reader = new FileReader();
      const base64Data = await new Promise<string>((resolve, reject) => {
        reader.onload = () => {
          const result = reader.result as string;
          const base64 = result.split(',')[1];
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const response = await apiRequest("POST", "/api/extract-referral", {
        fileData: base64Data,
        fileName: file.name,
        mimeType: file.type,
      });

      const data = await response.json();
      if (data.extracted) {
        const populated: string[] = [];
        const e = data.extracted;

        if (e.name) { form.setValue("name", e.name); populated.push("Name"); }
        if (e.dateOfBirth) { form.setValue("dateOfBirth", e.dateOfBirth); populated.push("Date of Birth"); }
        if (e.phone) { form.setValue("phoneNumber", e.phone); populated.push("Phone"); }
        if (e.email) { form.setValue("email", e.email); populated.push("Email"); }
        
        const addressParts = [e.address, e.city, e.state, e.zipCode].filter(Boolean);
        if (addressParts.length > 0) { form.setValue("address", addressParts.join(', ')); populated.push("Address"); }
        
        if (e.insuranceProvider) { form.setValue("insurance", e.insuranceProvider); populated.push("Insurance"); }
        
        if (e.caseType) {
          const ct = e.caseType.toLowerCase().replace(/['\s]/g, '_');
          if (['workers_comp', 'personal_injury', 'private_insurance'].includes(ct)) {
            form.setValue("caseType", ct);
            populated.push("Case Type");
          }
        }
        
        if (e.claimNumber) { form.setValue("claimNumber", e.claimNumber); populated.push("Claim Number"); }
        if (e.dateOfInjury) { form.setValue("dateOfInjury", e.dateOfInjury); populated.push("Date of Injury"); }
        if (e.bodyPartsOnClaim) { form.setValue("bodyPartsOnClaim", e.bodyPartsOnClaim); populated.push("Body Parts"); }
        if (e.adjusterName) { form.setValue("claimsAdjusterContact", e.adjusterName); populated.push("Adjuster"); }
        if (e.adjusterNumber) { form.setValue("adjusterNumber", e.adjusterNumber); populated.push("Adjuster Number"); }

        setExtractedFields(populated);
        setAddPatientTab("manual");

        toast({
          title: "Referral data extracted successfully",
          description: `${populated.length} fields auto-populated from the referral letter. Please review and complete any remaining fields.`,
        });
      }
    } catch (error) {
      console.error("Referral extraction error:", error);
      toast({
        title: "Failed to extract referral data",
        description: "Please enter patient information manually.",
        variant: "destructive",
      });
    } finally {
      setIsExtracting(false);
    }
  };

  // Fetch all patients
  const { data: patients = [], isLoading } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
  });

  // Filter patients based on search term
  const filteredPatients = patients.filter(patient => {
    const search = searchTerm.toLowerCase();
    return (
      patient.name.toLowerCase().includes(search) ||
      patient.mrn?.toLowerCase().includes(search) ||
      patient.dateOfBirth?.includes(search) ||
      patient.phoneNumber?.toLowerCase().includes(search)
    );
  });

  // Create patient mutation
  const createPatientMutation = useMutation({
    mutationFn: async (data: z.infer<typeof patientFormSchema>) => {
      const response = await apiRequest("POST", "/api/patients", data);
      return response.json();
    },
    onSuccess: (newPatient: Patient) => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setIsAddDialogOpen(false);
      form.reset();
      toast({
        title: "Patient Added",
        description: `${newPatient.name} has been successfully added.`,
      });
      // Automatically select the new patient
      handleSelectPatient(newPatient);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add patient. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSelectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    toast({
      title: "Patient Selected",
      description: `Now working with ${patient.name}`,
    });
    setLocation("/patient-summary");
  };

  const onSubmit = (data: z.infer<typeof patientFormSchema>) => {
    createPatientMutation.mutate(data);
  };

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden md:ml-0">
        {/* Header */}
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-xl border-b border-slate-200/60 dark:border-slate-700/60 px-6 md:px-12 py-8 pt-24 md:pt-8">
          <div className="max-w-7xl mx-auto">
            <AnimatedWrapper variant="slideDown">
              <div className="flex items-center gap-5">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setLocation("/dashboard")}
                  className="hover:bg-indigo-100 dark:hover:bg-slate-800"
                  data-testid="button-back"
                >
                  <ArrowLeft className="h-6 w-6 text-indigo-600" />
                </Button>
                <div className="p-4 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl shadow-xl">
                  <Stethoscope className="h-10 w-10 text-white" />
                </div>
                <div>
                  <h1 className="text-4xl md:text-5xl font-bold gradient-text">
                    Select Patient
                  </h1>
                  <p className="text-base md:text-lg text-slate-500 dark:text-slate-400 mt-1">
                    Choose a patient to begin documentation
                  </p>
                </div>
              </div>
            </AnimatedWrapper>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 overflow-auto bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
          <div className="max-w-7xl mx-auto px-6 md:px-12 py-12">
            
            {/* Show empty state if no patients and not searching */}
            {!searchTerm && patients.length === 0 && !isLoading && (
              <AnimatedWrapper variant="fadeIn">
                <EmptyState
                  icon={Users}
                  title="No Patients Yet"
                  description="Get started by adding your first patient to the system. Once you've added patients, you can search for them and begin documentation."
                  actionLabel="Add Your First Patient"
                  onAction={() => setIsAddDialogOpen(true)}
                />
              </AnimatedWrapper>
            )}
            
            {/* Action Cards */}
            {(searchTerm || patients.length > 0 || isLoading) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
              {/* Search Existing Patient */}
              <div className="animate-fadeInUp" style={{ animationDelay: '100ms' }}>
                <Card className="border-2 border-blue-200 hover:border-blue-400 transition-all duration-300 shadow-lg hover:shadow-2xl hover:shadow-blue-200/50 dark:hover:shadow-blue-500/20 hover:-translate-y-2 hover:scale-[1.02] group">
                  <CardHeader>
                    <div className="flex items-center space-x-4">
                      <div className="p-4 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg group-hover:rotate-12 group-hover:scale-110 transition-transform duration-300">
                        <Search className="h-8 w-8 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-2xl">Find Patient</CardTitle>
                        <CardDescription>Search by name, MRN, DOB, or phone</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
                        <Input
                          placeholder="Search patients..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="pl-10 h-12 text-lg transition-all duration-200 focus:scale-[1.01]"
                          data-testid="input-patient-search"
                        />
                      </div>
                      <div className="text-sm text-slate-600 dark:text-slate-400">
                        <p>You can search by:</p>
                        <ul className="list-disc list-inside mt-2 space-y-1">
                          <li>Patient Name</li>
                          <li>Medical Record Number (MRN)</li>
                          <li>Date of Birth</li>
                          <li>Phone Number</li>
                        </ul>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Add New Patient */}
              <div className="animate-fadeInUp" style={{ animationDelay: '200ms' }}>
                <Card className="border-2 border-green-200 hover:border-green-400 transition-all duration-300 shadow-lg hover:shadow-2xl hover:shadow-green-200/50 dark:hover:shadow-green-500/20 hover:-translate-y-2 hover:scale-[1.02] group">
                  <CardHeader>
                    <div className="flex items-center space-x-4">
                      <div className="p-4 bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg group-hover:rotate-12 group-hover:scale-110 transition-transform duration-300">
                        <UserPlus className="h-8 w-8 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-2xl">New Patient</CardTitle>
                        <CardDescription>Register a new patient in the system</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
                        setIsAddDialogOpen(open);
                        if (!open) {
                          setAddPatientTab("manual");
                          setReferralFile(null);
                          setExtractedFields([]);
                        }
                      }}>
                      <DialogTrigger asChild>
                        <Button 
                          size="lg" 
                          className="w-full h-16 text-lg bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 shadow-md hover:shadow-lg transition-all duration-200 active:scale-95 hover:scale-105"
                          data-testid="button-add-new-patient"
                        >
                          <UserPlus className="mr-2 h-6 w-6" />
                          Add New Patient
                        </Button>
                      </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto backdrop-blur-xl bg-white/95 dark:bg-slate-900/95">
                      <DialogHeader>
                        <DialogTitle>Add New Patient</DialogTitle>
                        <DialogDescription>
                          Upload a referral letter to auto-fill patient info, or enter it manually
                        </DialogDescription>
                      </DialogHeader>
                      
                      <Tabs value={addPatientTab} onValueChange={setAddPatientTab}>
                        <TabsList className="grid w-full grid-cols-2 mb-4">
                          <TabsTrigger value="referral" className="flex items-center gap-2">
                            <Upload className="h-4 w-4" />
                            Upload Referral
                          </TabsTrigger>
                          <TabsTrigger value="manual" className="flex items-center gap-2">
                            <UserPlus className="h-4 w-4" />
                            Manual Entry
                            {extractedFields.length > 0 && (
                              <Badge variant="secondary" className="ml-1 bg-green-100 text-green-700 text-xs">
                                {extractedFields.length} filled
                              </Badge>
                            )}
                          </TabsTrigger>
                        </TabsList>

                        <TabsContent value="referral" className="space-y-4">
                          <div className="border-2 border-dashed border-indigo-300 dark:border-indigo-600 rounded-xl p-8 text-center bg-indigo-50/50 dark:bg-indigo-950/20">
                            {isExtracting ? (
                              <div className="flex flex-col items-center gap-3 py-4">
                                <Loader2 className="h-10 w-10 text-indigo-600 animate-spin" />
                                <p className="text-lg font-medium text-indigo-700 dark:text-indigo-300">Extracting patient information...</p>
                                <p className="text-sm text-slate-500">AI is reading the referral letter and identifying demographics</p>
                              </div>
                            ) : referralFile && extractedFields.length > 0 ? (
                              <div className="flex flex-col items-center gap-3 py-2">
                                <CheckCircle2 className="h-10 w-10 text-green-500" />
                                <p className="text-lg font-medium text-green-700 dark:text-green-300">Data Extracted Successfully</p>
                                <div className="flex flex-wrap gap-2 justify-center mt-2">
                                  {extractedFields.map((field) => (
                                    <Badge key={field} variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300">
                                      <CheckCircle2 className="h-3 w-3 mr-1" />
                                      {field}
                                    </Badge>
                                  ))}
                                </div>
                                <p className="text-sm text-slate-500 mt-2">
                                  Switched to Manual Entry tab — review and complete the form
                                </p>
                                <Button 
                                  variant="outline" 
                                  className="mt-2"
                                  onClick={() => {
                                    setReferralFile(null);
                                    setExtractedFields([]);
                                  }}
                                >
                                  Upload a Different Referral
                                </Button>
                              </div>
                            ) : (
                              <>
                                <div className="flex flex-col items-center gap-3">
                                  <div className="p-4 bg-indigo-100 dark:bg-indigo-900/40 rounded-full">
                                    <FileText className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
                                  </div>
                                  <div>
                                    <p className="text-lg font-medium text-slate-700 dark:text-slate-200">Upload Referral Letter</p>
                                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                                      Upload a referral document and AI will extract patient demographics automatically
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 mt-2">
                                    <Sparkles className="h-4 w-4 text-violet-500" />
                                    <span className="text-xs text-violet-600 dark:text-violet-400">Powered by AI — supports PDF, JPG, PNG</span>
                                  </div>
                                </div>
                                <input
                                  type="file"
                                  id="referral-upload"
                                  className="hidden"
                                  accept=".pdf,.jpg,.jpeg,.png,.tiff,.bmp,image/*"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleReferralUpload(file);
                                  }}
                                />
                                <Button
                                  type="button"
                                  className="mt-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700"
                                  onClick={() => document.getElementById('referral-upload')?.click()}
                                >
                                  <Upload className="h-4 w-4 mr-2" />
                                  Choose File
                                </Button>
                              </>
                            )}
                          </div>
                          <p className="text-xs text-center text-slate-400">
                            Or switch to Manual Entry to fill in patient information by hand
                          </p>
                        </TabsContent>

                        <TabsContent value="manual">
                      <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <FormField
                              control={form.control}
                              name="name"
                              render={({ field }) => (
                                <FormItem className="col-span-2">
                                  <FormLabel>Full Name *</FormLabel>
                                  <FormControl>
                                    <Input placeholder="John Doe" {...field} />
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
                                  <FormLabel>MRN *</FormLabel>
                                  <FormControl>
                                    <Input placeholder="MRN-12345" {...field} />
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
                                  <FormLabel>Date of Birth *</FormLabel>
                                  <FormControl>
                                    <Input type="date" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="caseType"
                              render={({ field }) => (
                                <FormItem className="col-span-2">
                                  <FormLabel>Case Type *</FormLabel>
                                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                                    <FormControl>
                                      <SelectTrigger data-testid="select-case-type">
                                        <SelectValue placeholder="Select case type" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="workers_comp">Workers' Compensation</SelectItem>
                                      <SelectItem value="personal_injury">Personal Injury</SelectItem>
                                      <SelectItem value="private_insurance">Private Insurance / Medicare</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            {watchCaseType === "workers_comp" && (
                              <>
                                <div className="col-span-2 mt-2">
                                  <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                                    <h4 className="font-semibold text-amber-800 dark:text-amber-300 mb-2 flex items-center gap-2">
                                      <Briefcase className="h-4 w-4" />
                                      Workers' Compensation Case Status
                                    </h4>
                                    <p className="text-sm text-amber-700 dark:text-amber-400 mb-3">
                                      Is this claim accepted, denied, or still pending determination?
                                    </p>
                                    <FormField
                                      control={form.control}
                                      name="caseStatus"
                                      render={({ field }) => (
                                        <FormItem>
                                          <Select onValueChange={field.onChange} defaultValue={field.value || "unknown"}>
                                            <FormControl>
                                              <SelectTrigger data-testid="select-case-status">
                                                <SelectValue placeholder="Select case status" />
                                              </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                              <SelectItem value="accepted">
                                                <span className="flex items-center gap-2">
                                                  <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                                  Accepted
                                                </span>
                                              </SelectItem>
                                              <SelectItem value="denied">
                                                <span className="flex items-center gap-2">
                                                  <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                                  Denied
                                                </span>
                                              </SelectItem>
                                              <SelectItem value="pending">
                                                <span className="flex items-center gap-2">
                                                  <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
                                                  Pending
                                                </span>
                                              </SelectItem>
                                              <SelectItem value="unknown">
                                                <span className="flex items-center gap-2">
                                                  <span className="w-2 h-2 rounded-full bg-gray-400"></span>
                                                  Unknown
                                                </span>
                                              </SelectItem>
                                            </SelectContent>
                                          </Select>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                  </div>
                                </div>

                                <FormField
                                  control={form.control}
                                  name="claimNumber"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Claim Number *</FormLabel>
                                      <FormControl>
                                        <Input placeholder="WC-123456" {...field} data-testid="input-claim-number" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                                
                                <FormField
                                  control={form.control}
                                  name="dateOfInjury"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Date of Injury *</FormLabel>
                                      <FormControl>
                                        <Input type="date" {...field} data-testid="input-date-of-injury" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                                
                                <FormField
                                  control={form.control}
                                  name="claimsAdjusterContact"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Claims Adjuster Contact *</FormLabel>
                                      <FormControl>
                                        <Input placeholder="(555) 123-4567" {...field} data-testid="input-claims-adjuster-contact" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={form.control}
                                  name="adjusterNumber"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Adjuster Number</FormLabel>
                                      <FormControl>
                                        <Input placeholder="ADJ-123456" {...field} data-testid="input-adjuster-number" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                                
                                <FormField
                                  control={form.control}
                                  name="urNumber"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>UR Number</FormLabel>
                                      <FormControl>
                                        <Input placeholder="UR-123456" {...field} data-testid="input-ur-number" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                                
                                <FormField
                                  control={form.control}
                                  name="bodyPartsOnClaim"
                                  render={({ field }) => (
                                    <FormItem className="col-span-2">
                                      <FormLabel>Body Parts on Claim</FormLabel>
                                      <FormControl>
                                        <Input placeholder="e.g., Right Shoulder, Left Knee" {...field} data-testid="input-body-parts" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              </>
                            )}
                            
                            {watchCaseType === "personal_injury" && (
                              <>
                                <div className="col-span-2 mt-2">
                                  <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
                                    <h4 className="font-semibold text-red-800 dark:text-red-300 mb-2 flex items-center gap-2">
                                      <Briefcase className="h-4 w-4" />
                                      Personal Injury Case Status
                                    </h4>
                                    <p className="text-sm text-red-700 dark:text-red-400 mb-3">
                                      Has this case been settled?
                                    </p>
                                    <FormField
                                      control={form.control}
                                      name="caseStatus"
                                      render={({ field }) => (
                                        <FormItem>
                                          <Select onValueChange={field.onChange} defaultValue={field.value || "pending"}>
                                            <FormControl>
                                              <SelectTrigger data-testid="select-pi-case-status">
                                                <SelectValue placeholder="Select case status" />
                                              </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                              <SelectItem value="settled">
                                                <span className="flex items-center gap-2">
                                                  <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                                  Settled
                                                </span>
                                              </SelectItem>
                                              <SelectItem value="pending">
                                                <span className="flex items-center gap-2">
                                                  <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
                                                  Pending / In Litigation
                                                </span>
                                              </SelectItem>
                                            </SelectContent>
                                          </Select>
                                          <FormMessage />
                                        </FormItem>
                                      )}
                                    />
                                  </div>
                                </div>

                                <FormField
                                  control={form.control}
                                  name="dateOfInjury"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Date of Accident</FormLabel>
                                      <FormControl>
                                        <Input type="date" {...field} data-testid="input-pi-date-of-injury" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={form.control}
                                  name="bodyPartsOnClaim"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Body Parts Involved</FormLabel>
                                      <FormControl>
                                        <Input placeholder="e.g., Cervical Spine, Right Shoulder" {...field} data-testid="input-pi-body-parts" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={form.control}
                                  name="settlementAmount"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Settlement Amount (if settled)</FormLabel>
                                      <FormControl>
                                        <Input placeholder="$0.00" {...field} data-testid="input-settlement-amount" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />

                                <FormField
                                  control={form.control}
                                  name="settlementDate"
                                  render={({ field }) => (
                                    <FormItem>
                                      <FormLabel>Settlement Date</FormLabel>
                                      <FormControl>
                                        <Input type="date" {...field} data-testid="input-settlement-date" />
                                      </FormControl>
                                      <FormMessage />
                                    </FormItem>
                                  )}
                                />
                              </>
                            )}
                            
                            <FormField
                              control={form.control}
                              name="phoneNumber"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Phone Number</FormLabel>
                                  <FormControl>
                                    <Input placeholder="(555) 123-4567" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="email"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Email</FormLabel>
                                  <FormControl>
                                    <Input type="email" placeholder="patient@example.com" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="address"
                              render={({ field }) => (
                                <FormItem className="col-span-2">
                                  <FormLabel>Address</FormLabel>
                                  <FormControl>
                                    <Input placeholder="123 Main St, City, State ZIP" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="insurance"
                              render={({ field }) => (
                                <FormItem className="col-span-2">
                                  <FormLabel>Insurance</FormLabel>
                                  <FormControl>
                                    <Input placeholder="Insurance provider" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                          
                          <div className="flex justify-end space-x-4 pt-4">
                            <Button 
                              type="button" 
                              variant="outline" 
                              onClick={() => setIsAddDialogOpen(false)}
                            >
                              Cancel
                            </Button>
                            <Button 
                              type="submit" 
                              disabled={createPatientMutation.isPending}
                              data-testid="button-submit-patient"
                            >
                              {createPatientMutation.isPending ? "Adding..." : "Add Patient"}
                            </Button>
                          </div>
                        </form>
                      </Form>
                        </TabsContent>
                      </Tabs>
                    </DialogContent>
                  </Dialog>
                </CardContent>
              </Card>
              </div>
            </div>
            )}

            {/* Patient List */}
            {searchTerm && (
              <div className="animate-fadeInUp">
                <Card>
                  <CardHeader>
                    <CardTitle>Search Results ({filteredPatients.length})</CardTitle>
                    <CardDescription>
                      {filteredPatients.length === 0 
                        ? "No patients found matching your search"
                        : "Click on a patient to select them"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isLoading ? (
                      <div className="text-center py-8">
                        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
                        <p className="text-slate-600 mt-4">Loading patients...</p>
                      </div>
                    ) : filteredPatients.length === 0 ? (
                      <EmptyState
                        icon={Users}
                        title="No Patients Found"
                        description="No patients match your search criteria. Try adjusting your search term or add a new patient to get started."
                        actionLabel="Add New Patient"
                        onAction={() => setIsAddDialogOpen(true)}
                      />
                    ) : (
                      <div className="space-y-2">
                        {filteredPatients.map((patient, index) => (
                          <div
                            key={patient.id}
                            className="animate-slideInLeft"
                            style={{ animationDelay: `${index * 50}ms` }}
                          >
                            <button
                              onClick={() => handleSelectPatient(patient)}
                              className="w-full p-4 text-left border-2 rounded-lg hover:border-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-all duration-200 group hover:scale-[1.01] hover:translate-x-1 active:scale-[0.98]"
                              data-testid={`patient-${patient.id}`}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-4">
                                  <div className="p-3 bg-gradient-to-br from-teal-500 to-teal-600 rounded-lg group-hover:shadow-lg group-hover:rotate-[360deg] group-hover:scale-110 transition-all duration-500">
                                    <User className="h-6 w-6 text-white" />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-lg text-slate-800 dark:text-slate-200">
                                      {patient.name}
                                    </p>
                                    <div className="flex items-center space-x-4 mt-1 text-sm text-slate-600 dark:text-slate-400">
                                      <span className="flex items-center">
                                        <span className="font-medium mr-1">MRN:</span>
                                        {patient.mrn}
                                      </span>
                                      <span className="flex items-center">
                                        <Calendar className="h-3 w-3 mr-1" />
                                        {patient.dateOfBirth}
                                      </span>
                                      {patient.phoneNumber && (
                                        <span className="flex items-center">
                                      <Phone className="h-3 w-3 mr-1" />
                                      {patient.phoneNumber}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-teal-600 group-hover:translate-x-2 transition-transform">
                              →
                            </div>
                          </div>
                        </button>
                      </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
