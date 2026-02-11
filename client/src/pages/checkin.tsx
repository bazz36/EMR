import { useState, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  CheckCircle2, Upload, Camera, FileImage, ArrowLeft, Loader2,
  Calendar, Clock, User, Shield, X, AlertCircle
} from "lucide-react";

type Step = "lookup" | "confirm" | "upload" | "success";

interface AppointmentInfo {
  id: string;
  patientName: string;
  appointmentType: string;
  appointmentDate: string;
  duration: number;
  status: string;
  caseType?: string;
  checkedInAt?: string;
}

interface DocumentUpload {
  documentType: "government_id" | "insurance_front" | "insurance_back";
  fileName: string;
  mimeType: string;
  fileData: string;
  preview?: string;
}

export default function CheckinPage() {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("lookup");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [appointments, setAppointments] = useState<AppointmentInfo[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<AppointmentInfo | null>(null);
  const [documents, setDocuments] = useState<DocumentUpload[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");

  const idInputRef = useRef<HTMLInputElement>(null!);
  const insuranceFrontRef = useRef<HTMLInputElement>(null!);
  const insuranceBackRef = useRef<HTMLInputElement>(null!);

  const needsInsurance = selectedAppointment?.caseType === "commercial" ||
    selectedAppointment?.caseType === "medicare" ||
    selectedAppointment?.caseType === "private_insurance";

  const handleLookup = async () => {
    if (!lastName.trim() || !dateOfBirth) {
      setLookupError("Please enter your last name and date of birth.");
      return;
    }
    setIsLoading(true);
    setLookupError("");
    try {
      const res = await fetch("/api/public/checkin/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lastName: lastName.trim(), dateOfBirth }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLookupError(data.error || "Could not find your appointment.");
        return;
      }
      if (data.length === 0) {
        setLookupError("No appointments found for today. Please check your information or ask the front desk for help.");
        return;
      }
      setAppointments(data);
      if (data.length === 1) {
        setSelectedAppointment(data[0]);
        if (data[0].checkedInAt) {
          setStep("success");
        } else {
          setStep("confirm");
        }
      } else {
        setStep("confirm");
      }
    } catch {
      setLookupError("Something went wrong. Please ask the front desk for help.");
    } finally {
      setIsLoading(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(",")[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = useCallback(async (
    file: File,
    documentType: "government_id" | "insurance_front" | "insurance_back"
  ) => {
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "File too large", description: "Please use a file smaller than 10MB.", variant: "destructive" });
      return;
    }
    if (!file.type.startsWith("image/") && file.type !== "application/pdf") {
      toast({ title: "Invalid file type", description: "Please upload an image or PDF.", variant: "destructive" });
      return;
    }
    try {
      const fileData = await fileToBase64(file);
      const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
      setDocuments(prev => {
        const filtered = prev.filter(d => d.documentType !== documentType);
        return [...filtered, { documentType, fileName: file.name, mimeType: file.type, fileData, preview }];
      });
    } catch {
      toast({ title: "Upload failed", description: "Could not process file.", variant: "destructive" });
    }
  }, [toast]);

  const removeDocument = (documentType: string) => {
    setDocuments(prev => prev.filter(d => d.documentType !== documentType));
  };

  const handleSubmit = async () => {
    if (!selectedAppointment) return;
    const hasId = documents.some(d => d.documentType === "government_id");
    if (!hasId) {
      toast({ title: "ID Required", description: "Please upload a photo of your government-issued ID.", variant: "destructive" });
      return;
    }
    if (needsInsurance) {
      const hasFront = documents.some(d => d.documentType === "insurance_front");
      if (!hasFront) {
        toast({ title: "Insurance Card Required", description: "Please upload the front of your insurance card.", variant: "destructive" });
        return;
      }
    }

    setIsLoading(true);
    try {
      const docsPayload = documents.map(({ documentType, fileName, mimeType, fileData }) => ({
        documentType, fileName, mimeType, fileData,
      }));
      const res = await fetch("/api/public/checkin/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: selectedAppointment.id,
          lastName: lastName.trim(),
          dateOfBirth,
          documents: docsPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Check-in failed", description: data.error || "Please ask the front desk for help.", variant: "destructive" });
        return;
      }
      setStep("success");
    } catch {
      toast({ title: "Error", description: "Something went wrong. Please ask the front desk.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch { return ""; }
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
    } catch { return ""; }
  };

  const resetAll = () => {
    setStep("lookup");
    setLastName("");
    setDateOfBirth("");
    setAppointments([]);
    setSelectedAppointment(null);
    setDocuments([]);
    setLookupError("");
  };

  const DocumentUploadCard = ({ type, label, description, inputRef }: {
    type: "government_id" | "insurance_front" | "insurance_back";
    label: string;
    description: string;
    inputRef: any;
  }) => {
    const doc = documents.find(d => d.documentType === type);
    return (
      <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 relative">
        {doc ? (
          <div className="flex items-center gap-3">
            {doc.preview ? (
              <img src={doc.preview} alt={label} className="w-16 h-16 object-cover rounded-lg" />
            ) : (
              <div className="w-16 h-16 bg-indigo-50 rounded-lg flex items-center justify-center">
                <FileImage className="w-8 h-8 text-indigo-500" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-sm text-gray-900 truncate">{doc.fileName}</p>
              <p className="text-xs text-green-600 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Uploaded
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => removeDocument(type)}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div
            className="flex flex-col items-center gap-2 cursor-pointer py-4"
            onClick={() => inputRef.current?.click()}
          >
            <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center">
              <Camera className="w-6 h-6 text-indigo-500" />
            </div>
            <div className="text-center">
              <p className="font-medium text-sm">{label}</p>
              <p className="text-xs text-gray-500">{description}</p>
            </div>
            <Button variant="outline" size="sm" className="mt-1">
              <Upload className="w-4 h-4 mr-1" /> Take Photo or Upload
            </Button>
          </div>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileUpload(file, type);
            e.target.value = "";
          }}
        />
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-violet-50 flex items-start justify-center p-4 pt-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 bg-white rounded-full px-4 py-2 shadow-sm mb-4">
            <Shield className="w-5 h-5 text-indigo-600" />
            <span className="font-semibold text-indigo-700">OrthoPal</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Patient Check-In</h1>
          <p className="text-sm text-gray-500 mt-1">Welcome! Let's get you checked in for your appointment.</p>
        </div>

        {step === "lookup" && (
          <Card className="shadow-lg border-0">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg">Find Your Appointment</CardTitle>
              <CardDescription>Enter your last name and date of birth to look up today's appointment.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="lastName" className="text-sm font-medium">Last Name</Label>
                <Input
                  id="lastName"
                  placeholder="e.g. Smith"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="mt-1 h-12 text-lg"
                  autoFocus
                  onKeyDown={(e) => e.key === "Enter" && handleLookup()}
                />
              </div>
              <div>
                <Label htmlFor="dob" className="text-sm font-medium">Date of Birth</Label>
                <Input
                  id="dob"
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="mt-1 h-12 text-lg"
                  onKeyDown={(e) => e.key === "Enter" && handleLookup()}
                />
              </div>
              {lookupError && (
                <div className="flex items-start gap-2 bg-red-50 text-red-700 p-3 rounded-lg text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  {lookupError}
                </div>
              )}
              <Button
                className="w-full h-12 text-lg bg-indigo-600 hover:bg-indigo-700"
                onClick={handleLookup}
                disabled={isLoading}
              >
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : null}
                Find My Appointment
              </Button>
            </CardContent>
          </Card>
        )}

        {step === "confirm" && (
          <Card className="shadow-lg border-0">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setStep("lookup")}>
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <CardTitle className="text-lg">
                  {appointments.length > 1 ? "Select Your Appointment" : "Confirm Your Appointment"}
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {appointments.map((apt) => (
                <div
                  key={apt.id}
                  className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    selectedAppointment?.id === apt.id
                      ? "border-indigo-500 bg-indigo-50"
                      : "border-gray-100 hover:border-indigo-200 bg-white"
                  } ${apt.checkedInAt ? "opacity-60" : ""}`}
                  onClick={() => {
                    if (!apt.checkedInAt) setSelectedAppointment(apt);
                  }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <User className="w-4 h-4 text-indigo-500" />
                    <span className="font-semibold text-gray-900">{apt.patientName}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {formatDate(apt.appointmentDate)}
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatTime(apt.appointmentDate)}
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className="inline-block text-xs font-medium bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full">
                      {apt.appointmentType.replace(/_/g, " ")}
                    </span>
                    
                  </div>
                  {apt.checkedInAt && (
                    <p className="text-xs text-green-600 mt-2 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Already checked in
                    </p>
                  )}
                </div>
              ))}
              {selectedAppointment && !selectedAppointment.checkedInAt && (
                <Button
                  className="w-full h-12 text-lg bg-indigo-600 hover:bg-indigo-700 mt-2"
                  onClick={() => setStep("upload")}
                >
                  Continue to Check-In
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {step === "upload" && (
          <Card className="shadow-lg border-0">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => setStep("confirm")}>
                  <ArrowLeft className="w-4 h-4" />
                </Button>
                <div>
                  <CardTitle className="text-lg">Upload Documents</CardTitle>
                  <CardDescription className="text-xs">
                    Please provide the following for your records.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <DocumentUploadCard
                type="government_id"
                label="Government-Issued ID"
                description="Driver's license, passport, or state ID"
                inputRef={idInputRef}
              />

              {needsInsurance && (
                <>
                  <div className="text-sm font-medium text-gray-700 flex items-center gap-2 pt-2">
                    <Shield className="w-4 h-4 text-indigo-500" />
                    Insurance Card
                  </div>
                  <DocumentUploadCard
                    type="insurance_front"
                    label="Insurance Card - Front"
                    description="Front side of your insurance card"
                    inputRef={insuranceFrontRef}
                  />
                  <DocumentUploadCard
                    type="insurance_back"
                    label="Insurance Card - Back"
                    description="Back side of your insurance card"
                    inputRef={insuranceBackRef}
                  />
                </>
              )}

              <Button
                className="w-full h-12 text-lg bg-green-600 hover:bg-green-700 mt-2"
                onClick={handleSubmit}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    Checking In...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-5 h-5 mr-2" />
                    Complete Check-In
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {step === "success" && (
          <Card className="shadow-lg border-0">
            <CardContent className="pt-8 pb-8 text-center">
              <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-10 h-10 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">You're Checked In!</h2>
              <p className="text-gray-600 mb-1">
                {selectedAppointment?.patientName}
              </p>
              <p className="text-sm text-gray-500 mb-6">
                {selectedAppointment && formatTime(selectedAppointment.appointmentDate)} &mdash;{" "}
                {selectedAppointment?.appointmentType.replace(/_/g, " ")}
              </p>
              <div className="bg-indigo-50 rounded-xl p-4 text-sm text-indigo-700">
                Please have a seat in the waiting area. We'll call you when the doctor is ready.
              </div>
              <Button variant="outline" className="mt-6" onClick={resetAll}>
                Check in another patient
              </Button>
            </CardContent>
          </Card>
        )}

        <p className="text-center text-xs text-gray-400 mt-6">
          Secure &amp; HIPAA Compliant &bull; OrthoPal AI Pro
        </p>
      </div>
    </div>
  );
}