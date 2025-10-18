import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { FileText, Download, Save, RefreshCw } from "lucide-react";
import jsPDF from 'jspdf';
import { PDFDocument, PDFForm, PDFTextField, PDFCheckBox } from 'pdf-lib';

interface RFAFormData {
  // Employee Information
  employeeName: string;
  dateOfInjury: string;
  dateOfBirth: string;
  claimNumber: string;
  employer: string;

  // Request Type
  newRequest: boolean;
  resubmission: boolean;
  expeditedReview: boolean;
  writtenConfirmation: boolean;

  // Requesting Physician Information
  physicianName: string;
  practiceName: string;
  contactName: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  fax: string;
  specialty: string;
  npiNumber: string;
  email: string;

  // Claims Administrator Information
  companyName: string;
  adminContactName: string;
  adminAddress: string;
  adminCity: string;
  adminState: string;
  adminZipCode: string;
  adminPhone: string;
  adminFax: string;
  adminEmail: string;

  // Requested Treatment (up to 5 procedures)
  treatments: Array<{
    diagnosis: string;
    icdCode: string;
    serviceRequested: string;
    cptCode: string;
    otherInfo: string;
  }>;

  // Physician Signature
  physicianSignature: string;
  signatureDate: string;
}

interface RFAFormProps {
  selectedPatient?: any;
  patientData?: any;
  sessionData?: any;
  soapNotes?: string;
  onFormSubmit?: (formData: RFAFormData) => void;
  onClose?: () => void;
}

export default function RFAForm({ selectedPatient, patientData, sessionData, soapNotes, onFormSubmit, onClose }: RFAFormProps) {
  const [formData, setFormData] = useState<RFAFormData>({
    // Employee Information
    employeeName: '',
    dateOfInjury: '',
    dateOfBirth: '',
    claimNumber: '',
    employer: '',

    // Request Type
    newRequest: true,
    resubmission: false,
    expeditedReview: false,
    writtenConfirmation: false,

    // Requesting Physician Information
    physicianName: '',
    practiceName: '',
    contactName: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    phone: '',
    fax: '',
    specialty: 'Orthopedic Surgery',
    npiNumber: '',
    email: '',

    // Claims Administrator Information
    companyName: '',
    adminContactName: '',
    adminAddress: '',
    adminCity: '',
    adminState: '',
    adminZipCode: '',
    adminPhone: '',
    adminFax: '',
    adminEmail: '',

    // Requested Treatment
    treatments: [{
      diagnosis: '',
      icdCode: '',
      serviceRequested: '',
      cptCode: '',
      otherInfo: ''
    }],

    // Physician Signature
    physicianSignature: '',
    signatureDate: new Date().toISOString().split('T')[0]
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [needsReview, setNeedsReview] = useState(false);
  const { toast } = useToast();

  // Fetch clinic settings to auto-fill physician information
  const { data: clinicSettings } = useQuery({
    queryKey: ["/api/clinic-settings"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/clinic-settings");
      return response.json();
    }
  });

  // Auto-fill physician information from clinic settings
  useEffect(() => {
    if (clinicSettings) {
      setFormData(prev => ({
        ...prev,
        physicianName: clinicSettings.providerName || '',
        practiceName: clinicSettings.clinicName || '',
        address: clinicSettings.address || '',
        city: clinicSettings.city || '',
        state: clinicSettings.state || '',
        zipCode: clinicSettings.zipCode || '',
        phone: clinicSettings.phone || '',
        fax: clinicSettings.fax || '',
        npiNumber: clinicSettings.providerNPI || '',
        email: clinicSettings.email || ''
      }));
    }
  }, [clinicSettings]);

  // Auto-fill patient information
  useEffect(() => {
    const patient = selectedPatient || patientData || sessionData?.patient;
    if (patient) {
      setFormData(prev => ({
        ...prev,
        employeeName: patient.name || '',
        dateOfBirth: patient.dateOfBirth || '',
        employer: patient.employer || '',
        claimNumber: patient.claimNumber || patient.mrn || ''
      }));
    }
  }, [selectedPatient, patientData, sessionData]);

  // Auto-fill with AI-generated RFA data from SOAP notes
  const generateRFAMutation = useMutation({
    mutationFn: async () => {
      if (!soapNotes) {
        throw new Error("SOAP notes are required for RFA generation");
      }

      const response = await apiRequest("POST", "/api/rfa/generate-from-soap", {
        soapNotes,
        patientData,
        sessionData,
        currentFormData: formData
      });
      return response.json();
    },
    onSuccess: (data) => {
      // Auto-fill form with AI-generated data
      setFormData(prev => ({
        ...prev,
        dateOfInjury: data.dateOfInjury || prev.dateOfInjury,
        treatments: data.treatments || prev.treatments,
        // Keep existing physician and admin info
      }));
      setNeedsReview(true);
      setIsApproved(false);
      toast({
        title: "RFA Auto-Generated",
        description: "Form has been auto-filled based on SOAP notes. Please review and approve before generating PDF.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "RFA Generation Failed",
        description: error.message || "Failed to generate RFA from SOAP notes",
        variant: "destructive"
      });
    }
  });

  // Automatically trigger RFA generation when SOAP notes are available
  useEffect(() => {
    if (soapNotes && !generateRFAMutation.isSuccess && !generateRFAMutation.isPending) {
      // Only auto-generate if we haven't already done so
      generateRFAMutation.mutate();
    }
  }, [soapNotes]);

  const updateFormData = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Reset approval if user edits after approval
    if (isApproved) {
      setIsApproved(false);
      setNeedsReview(true);
    }
  };

  const updateTreatment = (index: number, field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      treatments: prev.treatments.map((treatment, i) => 
        i === index ? { ...treatment, [field]: value } : treatment
      )
    }));
    // Reset approval if user edits after approval
    if (isApproved) {
      setIsApproved(false);
      setNeedsReview(true);
    }
  };

  const addTreatment = () => {
    if (formData.treatments.length < 5) {
      setFormData(prev => ({
        ...prev,
        treatments: [...prev.treatments, {
          diagnosis: '',
          icdCode: '',
          serviceRequested: '',
          cptCode: '',
          otherInfo: ''
        }]
      }));
      // Reset approval if user modifies treatments after approval
      if (isApproved) {
        setIsApproved(false);
        setNeedsReview(true);
      }
    }
  };

  const removeTreatment = (index: number) => {
    if (formData.treatments.length > 1) {
      setFormData(prev => ({
        ...prev,
        treatments: prev.treatments.filter((_, i) => i !== index)
      }));
      // Reset approval if user modifies treatments after approval
      if (isApproved) {
        setIsApproved(false);
        setNeedsReview(true);
      }
    }
  };

  const generatePDF = async () => {
    try {
      // Load the original PDF form
      const response = await fetch('/attached_assets/IMR_FormRFAClean_1754433097299.pdf');
      const existingPdfBytes = await response.arrayBuffer();

      // Load the PDF document
      const pdfDoc = await PDFDocument.load(existingPdfBytes);
      const form = pdfDoc.getForm();

      // Get all form fields to understand the structure
      const fields = form.getFields();
      console.log('Available form fields:', fields.map(field => ({ name: field.getName(), type: field.constructor.name })));

      // Try to fill form fields based on common field names
      // Employee Information
      try {
        const employeeNameField = form.getTextField('employee_name') || form.getTextField('name') || form.getTextField('patient_name');
        if (employeeNameField) employeeNameField.setText(formData.employeeName);
      } catch (e) { console.log('Employee name field not found'); }

      try {
        const dateOfInjuryField = form.getTextField('date_of_injury') || form.getTextField('injury_date');
        if (dateOfInjuryField) dateOfInjuryField.setText(formData.dateOfInjury);
      } catch (e) { console.log('Date of injury field not found'); }

      try {
        const dateOfBirthField = form.getTextField('date_of_birth') || form.getTextField('dob');
        if (dateOfBirthField) dateOfBirthField.setText(formData.dateOfBirth);
      } catch (e) { console.log('Date of birth field not found'); }

      try {
        const claimNumberField = form.getTextField('claim_number') || form.getTextField('claim_no');
        if (claimNumberField) claimNumberField.setText(formData.claimNumber);
      } catch (e) { console.log('Claim number field not found'); }

      try {
        const employerField = form.getTextField('employer') || form.getTextField('employer_name');
        if (employerField) employerField.setText(formData.employer);
      } catch (e) { console.log('Employer field not found'); }

      // Physician Information
      try {
        const physicianNameField = form.getTextField('physician_name') || form.getTextField('doctor_name');
        if (physicianNameField) physicianNameField.setText(formData.physicianName);
      } catch (e) { console.log('Physician name field not found'); }

      try {
        const practiceNameField = form.getTextField('practice_name') || form.getTextField('clinic_name');
        if (practiceNameField) practiceNameField.setText(formData.practiceName);
      } catch (e) { console.log('Practice name field not found'); }

      try {
        const addressField = form.getTextField('address') || form.getTextField('physician_address');
        if (addressField) addressField.setText(formData.address);
      } catch (e) { console.log('Address field not found'); }

      try {
        const cityField = form.getTextField('city') || form.getTextField('physician_city');
        if (cityField) cityField.setText(formData.city);
      } catch (e) { console.log('City field not found'); }

      try {
        const stateField = form.getTextField('state') || form.getTextField('physician_state');
        if (stateField) stateField.setText(formData.state);
      } catch (e) { console.log('State field not found'); }

      try {
        const zipField = form.getTextField('zip') || form.getTextField('zip_code') || form.getTextField('postal_code');
        if (zipField) zipField.setText(formData.zipCode);
      } catch (e) { console.log('Zip field not found'); }

      try {
        const phoneField = form.getTextField('phone') || form.getTextField('physician_phone');
        if (phoneField) phoneField.setText(formData.phone);
      } catch (e) { console.log('Phone field not found'); }

      try {
        const npiField = form.getTextField('npi') || form.getTextField('npi_number');
        if (npiField) npiField.setText(formData.npiNumber);
      } catch (e) { console.log('NPI field not found'); }

      try {
        const emailField = form.getTextField('email') || form.getTextField('physician_email');
        if (emailField) emailField.setText(formData.email);
      } catch (e) { console.log('Email field not found'); }

      // Treatment Information
      formData.treatments.forEach((treatment, index) => {
        try {
          const diagnosisField = form.getTextField(`diagnosis_${index + 1}`) || form.getTextField(`diagnosis${index + 1}`);
          if (diagnosisField) diagnosisField.setText(treatment.diagnosis);
        } catch (e) { console.log(`Diagnosis ${index + 1} field not found`); }

        try {
          const icdField = form.getTextField(`icd_${index + 1}`) || form.getTextField(`icd${index + 1}`);
          if (icdField) icdField.setText(treatment.icdCode);
        } catch (e) { console.log(`ICD ${index + 1} field not found`); }

        try {
          const serviceField = form.getTextField(`service_${index + 1}`) || form.getTextField(`service${index + 1}`);
          if (serviceField) serviceField.setText(treatment.serviceRequested);
        } catch (e) { console.log(`Service ${index + 1} field not found`); }

        try {
          const cptField = form.getTextField(`cpt_${index + 1}`) || form.getTextField(`cpt${index + 1}`);
          if (cptField) cptField.setText(treatment.cptCode);
        } catch (e) { console.log(`CPT ${index + 1} field not found`); }
      });

      // Request Type Checkboxes
      try {
        const newRequestBox = form.getCheckBox('new_request') || form.getCheckBox('new');
        if (newRequestBox && formData.newRequest) newRequestBox.check();
      } catch (e) { console.log('New request checkbox not found'); }

      try {
        const resubmissionBox = form.getCheckBox('resubmission') || form.getCheckBox('resubmit');
        if (resubmissionBox && formData.resubmission) resubmissionBox.check();
      } catch (e) { console.log('Resubmission checkbox not found'); }

      try {
        const expeditedBox = form.getCheckBox('expedited') || form.getCheckBox('expedited_review');
        if (expeditedBox && formData.expeditedReview) expeditedBox.check();
      } catch (e) { console.log('Expedited checkbox not found'); }

      // Signature and Date
      try {
        const signatureField = form.getTextField('signature') || form.getTextField('physician_signature');
        if (signatureField) signatureField.setText(formData.physicianSignature);
      } catch (e) { console.log('Signature field not found'); }

      try {
        const signatureDateField = form.getTextField('signature_date') || form.getTextField('date');
        if (signatureDateField) signatureDateField.setText(formData.signatureDate);
      } catch (e) { console.log('Signature date field not found'); }

      // Serialize the PDF
      const pdfBytes = await pdfDoc.save();

      // Create blob and download
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `RFA_${formData.employeeName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: "RFA PDF Generated",
        description: `Downloaded filled PDF form: ${a.download}`,
      });

    } catch (error) {
      console.error('PDF generation error:', error);
      
      // Fallback: If the original PDF can't be filled, create a new one that looks similar
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.width;
      const margin = 20;
      let yPosition = margin;

      // Header - State of California, Division of Workers' Compensation
      pdf.setFontSize(12);
      pdf.setFont("helvetica", "bold");
      pdf.text("State of California, Division of Workers' Compensation", pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 8;
      pdf.text("REQUEST FOR AUTHORIZATION", pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 6;
      pdf.text("DWC Form RFA (Auto-Generated)", pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 15;

      // Employee Information
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.text("Employee Information", margin, yPosition);
      yPosition += 10;

      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Name: ${formData.employeeName}`, margin, yPosition);
      yPosition += 6;
      pdf.text(`Date of Injury: ${formData.dateOfInjury}`, margin, yPosition);
      pdf.text(`DOB: ${formData.dateOfBirth}`, margin + 100, yPosition);
      yPosition += 6;
      pdf.text(`Claim #: ${formData.claimNumber}`, margin, yPosition);
      pdf.text(`Employer: ${formData.employer}`, margin + 100, yPosition);
      yPosition += 15;

      // Add other sections...
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.text("Requesting Physician", margin, yPosition);
      yPosition += 10;

      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Name: ${formData.physicianName}`, margin, yPosition);
      yPosition += 6;
      pdf.text(`Practice: ${formData.practiceName}`, margin, yPosition);
      yPosition += 6;
      pdf.text(`Address: ${formData.address}, ${formData.city}, ${formData.state} ${formData.zipCode}`, margin, yPosition);
      yPosition += 6;
      pdf.text(`Phone: ${formData.phone} | NPI: ${formData.npiNumber}`, margin, yPosition);
      yPosition += 15;

      // Treatment
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.text("Requested Treatment", margin, yPosition);
      yPosition += 10;

      formData.treatments.forEach((treatment, index) => {
        pdf.setFontSize(10);
        pdf.setFont("helvetica", "normal");
        pdf.text(`${index + 1}. Diagnosis: ${treatment.diagnosis} (${treatment.icdCode})`, margin, yPosition);
        yPosition += 6;
        pdf.text(`   Service: ${treatment.serviceRequested} (${treatment.cptCode})`, margin, yPosition);
        yPosition += 6;
        if (treatment.otherInfo) {
          pdf.text(`   Notes: ${treatment.otherInfo}`, margin, yPosition);
          yPosition += 6;
        }
        yPosition += 3;
      });

      const fileName = `RFA_${formData.employeeName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(fileName);

      toast({
        title: "RFA PDF Generated (Fallback)",
        description: "Original form couldn't be filled, created new PDF with your data",
        variant: "destructive"
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onFormSubmit) {
      onFormSubmit(formData);
    }
    toast({
      title: "RFA Form Saved",
      description: "Request for Authorization has been saved successfully.",
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-blue-600" />
              Request for Authorization (RFA) - DWC Form
            </CardTitle>
            <p className="text-sm text-slate-600 mt-1">
              California Division of Workers' Compensation - Auto-filled from SOAP notes
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => generateRFAMutation.mutate()}
              disabled={generateRFAMutation.isPending || !soapNotes}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${generateRFAMutation.isPending ? 'animate-spin' : ''}`} />
              Auto-Fill from SOAP
            </Button>
            <Button 
              type="button" 
              variant="outline" 
              onClick={async () => {
                try {
                  const response = await apiRequest("GET", "/api/rfa/pdf-fields");
                  const data = await response.json();
                  console.log('PDF Form Analysis:', data);
                  toast({
                    title: "PDF Form Analysis",
                    description: `Found ${data.fieldCount || 0} form fields. Check console for details.`,
                  });
                } catch (error) {
                  console.error('PDF analysis error:', error);
                  toast({
                    title: "PDF Analysis Failed",
                    description: "Could not analyze PDF form fields",
                    variant: "destructive"
                  });
                }
              }}
            >
              <FileText className="h-4 w-4 mr-2" />
              Analyze PDF
            </Button>
            <Button type="button" variant="outline" onClick={generatePDF}>
              <Download className="h-4 w-4 mr-2" />
              Fill & Download PDF
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Request Type */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Request Type</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="new-request"
                    checked={formData.newRequest}
                    onCheckedChange={(checked) => updateFormData('newRequest', checked)}
                  />
                  <Label htmlFor="new-request">New Request</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="resubmission"
                    checked={formData.resubmission}
                    onCheckedChange={(checked) => updateFormData('resubmission', checked)}
                  />
                  <Label htmlFor="resubmission">Resubmission – Change in Material Facts</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="expedited-review"
                    checked={formData.expeditedReview}
                    onCheckedChange={(checked) => updateFormData('expeditedReview', checked)}
                  />
                  <Label htmlFor="expedited-review">Expedited Review (Imminent threat to health)</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="written-confirmation"
                    checked={formData.writtenConfirmation}
                    onCheckedChange={(checked) => updateFormData('writtenConfirmation', checked)}
                  />
                  <Label htmlFor="written-confirmation">Written confirmation of prior oral request</Label>
                </div>
              </div>
            </div>

            {/* Employee Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Employee Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="employee-name">Name (Last, First, Middle)</Label>
                  <Input
                    id="employee-name"
                    value={formData.employeeName}
                    onChange={(e) => updateFormData('employeeName', e.target.value)}
                    placeholder="Enter patient/employee name"
                  />
                </div>
                <div>
                  <Label htmlFor="date-of-injury">Date of Injury (MM/DD/YYYY)</Label>
                  <Input
                    id="date-of-injury"
                    type="date"
                    value={formData.dateOfInjury}
                    onChange={(e) => updateFormData('dateOfInjury', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="date-of-birth">Date of Birth (MM/DD/YYYY)</Label>
                  <Input
                    id="date-of-birth"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={(e) => updateFormData('dateOfBirth', e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="claim-number">Claim Number</Label>
                  <Input
                    id="claim-number"
                    value={formData.claimNumber}
                    onChange={(e) => updateFormData('claimNumber', e.target.value)}
                    placeholder="Enter claim number"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="employer">Employer</Label>
                  <Input
                    id="employer"
                    value={formData.employer}
                    onChange={(e) => updateFormData('employer', e.target.value)}
                    placeholder="Enter employer name"
                  />
                </div>
              </div>
            </div>

            {/* Requesting Physician Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Requesting Physician Information</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="physician-name">Name</Label>
                  <Input
                    id="physician-name"
                    value={formData.physicianName}
                    onChange={(e) => updateFormData('physicianName', e.target.value)}
                    placeholder="Physician name"
                  />
                </div>
                <div>
                  <Label htmlFor="practice-name">Practice Name</Label>
                  <Input
                    id="practice-name"
                    value={formData.practiceName}
                    onChange={(e) => updateFormData('practiceName', e.target.value)}
                    placeholder="Practice/clinic name"
                  />
                </div>
                <div>
                  <Label htmlFor="contact-name">Contact Name</Label>
                  <Input
                    id="contact-name"
                    value={formData.contactName}
                    onChange={(e) => updateFormData('contactName', e.target.value)}
                    placeholder="Contact person"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => updateFormData('address', e.target.value)}
                    placeholder="Street address"
                  />
                </div>
                <div>
                  <Label htmlFor="city">City</Label>
                  <Input
                    id="city"
                    value={formData.city}
                    onChange={(e) => updateFormData('city', e.target.value)}
                    placeholder="City"
                  />
                </div>
                <div>
                  <Label htmlFor="state">State</Label>
                  <Input
                    id="state"
                    value={formData.state}
                    onChange={(e) => updateFormData('state', e.target.value)}
                    placeholder="State"
                    maxLength={2}
                  />
                </div>
                <div>
                  <Label htmlFor="zip-code">Zip Code</Label>
                  <Input
                    id="zip-code"
                    value={formData.zipCode}
                    onChange={(e) => updateFormData('zipCode', e.target.value)}
                    placeholder="Zip code"
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => updateFormData('phone', e.target.value)}
                    placeholder="Phone number"
                  />
                </div>
                <div>
                  <Label htmlFor="fax">Fax Number</Label>
                  <Input
                    id="fax"
                    value={formData.fax}
                    onChange={(e) => updateFormData('fax', e.target.value)}
                    placeholder="Fax number"
                  />
                </div>
                <div>
                  <Label htmlFor="specialty">Specialty</Label>
                  <Input
                    id="specialty"
                    value={formData.specialty}
                    onChange={(e) => updateFormData('specialty', e.target.value)}
                    placeholder="Medical specialty"
                  />
                </div>
                <div>
                  <Label htmlFor="npi-number">NPI Number</Label>
                  <Input
                    id="npi-number"
                    value={formData.npiNumber}
                    onChange={(e) => updateFormData('npiNumber', e.target.value)}
                    placeholder="NPI number"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="email">E-mail Address</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => updateFormData('email', e.target.value)}
                    placeholder="Email address"
                  />
                </div>
              </div>
            </div>

            {/* Claims Administrator Information */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Claims Administrator Information</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="company-name">Company Name</Label>
                  <Input
                    id="company-name"
                    value={formData.companyName}
                    onChange={(e) => updateFormData('companyName', e.target.value)}
                    placeholder="Insurance company name"
                  />
                </div>
                <div>
                  <Label htmlFor="admin-contact-name">Contact Name</Label>
                  <Input
                    id="admin-contact-name"
                    value={formData.adminContactName}
                    onChange={(e) => updateFormData('adminContactName', e.target.value)}
                    placeholder="Contact person"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="admin-address">Address</Label>
                  <Input
                    id="admin-address"
                    value={formData.adminAddress}
                    onChange={(e) => updateFormData('adminAddress', e.target.value)}
                    placeholder="Street address"
                  />
                </div>
                <div>
                  <Label htmlFor="admin-city">City</Label>
                  <Input
                    id="admin-city"
                    value={formData.adminCity}
                    onChange={(e) => updateFormData('adminCity', e.target.value)}
                    placeholder="City"
                  />
                </div>
                <div>
                  <Label htmlFor="admin-state">State</Label>
                  <Input
                    id="admin-state"
                    value={formData.adminState}
                    onChange={(e) => updateFormData('adminState', e.target.value)}
                    placeholder="State"
                    maxLength={2}
                  />
                </div>
                <div>
                  <Label htmlFor="admin-zip-code">Zip Code</Label>
                  <Input
                    id="admin-zip-code"
                    value={formData.adminZipCode}
                    onChange={(e) => updateFormData('adminZipCode', e.target.value)}
                    placeholder="Zip code"
                  />
                </div>
                <div>
                  <Label htmlFor="admin-phone">Phone</Label>
                  <Input
                    id="admin-phone"
                    value={formData.adminPhone}
                    onChange={(e) => updateFormData('adminPhone', e.target.value)}
                    placeholder="Phone number"
                  />
                </div>
                <div>
                  <Label htmlFor="admin-fax">Fax Number</Label>
                  <Input
                    id="admin-fax"
                    value={formData.adminFax}
                    onChange={(e) => updateFormData('adminFax', e.target.value)}
                    placeholder="Fax number"
                  />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="admin-email">E-mail Address</Label>
                  <Input
                    id="admin-email"
                    type="email"
                    value={formData.adminEmail}
                    onChange={(e) => updateFormData('adminEmail', e.target.value)}
                    placeholder="Email address"
                  />
                </div>
              </div>
            </div>

            {/* Requested Treatment */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-medium">Requested Treatment (up to 5 procedures)</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addTreatment}
                  disabled={formData.treatments.length >= 5}
                >
                  Add Treatment
                </Button>
              </div>
              
              {formData.treatments.map((treatment, index) => (
                <div key={index} className="border rounded-lg p-4 space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="font-medium">Treatment #{index + 1}</h4>
                    {formData.treatments.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeTreatment(index)}
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>Diagnosis (Required)</Label>
                      <Input
                        value={treatment.diagnosis}
                        onChange={(e) => updateTreatment(index, 'diagnosis', e.target.value)}
                        placeholder="Primary diagnosis"
                        required
                      />
                    </div>
                    <div>
                      <Label>ICD-Code (Required)</Label>
                      <Input
                        value={treatment.icdCode}
                        onChange={(e) => updateTreatment(index, 'icdCode', e.target.value)}
                        placeholder="ICD-10 code"
                        required
                      />
                    </div>
                    <div>
                      <Label>Service/Good Requested (Required)</Label>
                      <Input
                        value={treatment.serviceRequested}
                        onChange={(e) => updateTreatment(index, 'serviceRequested', e.target.value)}
                        placeholder="Specific service or treatment"
                        required
                      />
                    </div>
                    <div>
                      <Label>CPT/HCPCS Code (If known)</Label>
                      <Input
                        value={treatment.cptCode}
                        onChange={(e) => updateTreatment(index, 'cptCode', e.target.value)}
                        placeholder="CPT or HCPCS code"
                      />
                    </div>
                    <div className="col-span-2">
                      <Label>Other Information (Frequency, Duration, Quantity, etc.)</Label>
                      <Textarea
                        value={treatment.otherInfo}
                        onChange={(e) => updateTreatment(index, 'otherInfo', e.target.value)}
                        placeholder="Additional details about frequency, duration, quantity, etc."
                        rows={2}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Physician Signature */}
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Requesting Physician Signature</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="physician-signature">Signature</Label>
                  <Input
                    id="physician-signature"
                    value={formData.physicianSignature}
                    onChange={(e) => updateFormData('physicianSignature', e.target.value)}
                    placeholder="Digital signature or name"
                  />
                </div>
                <div>
                  <Label htmlFor="signature-date">Date</Label>
                  <Input
                    id="signature-date"
                    type="date"
                    value={formData.signatureDate}
                    onChange={(e) => updateFormData('signatureDate', e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Approval Section - Shows when form is auto-filled from SOAP notes */}
            {needsReview && !isApproved && (
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <div className="flex items-start space-x-3">
                  <FileText className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <h4 className="font-medium text-blue-800 dark:text-blue-200">Doctor Approval Required</h4>
                    <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                      This RFA form has been auto-filled with medical codes from the SOAP note. Please review all information carefully before approving.
                    </p>
                    <div className="flex space-x-3 mt-3">
                      <Button
                        type="button"
                        variant="default"
                        onClick={() => {
                          setIsApproved(true);
                          setNeedsReview(false);
                          toast({
                            title: "RFA Approved",
                            description: "Form data has been approved and is ready for PDF generation.",
                          });
                        }}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        Approve RFA Data
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setNeedsReview(false);
                          toast({
                            title: "Continue Editing",
                            description: "You can modify the form fields as needed.",
                          });
                        }}
                      >
                        Review & Edit Manually
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Approval Confirmation - Shows when approved */}
            {isApproved && (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                <div className="flex items-center space-x-3">
                  <FileText className="w-5 h-5 text-green-600 dark:text-green-400" />
                  <div className="flex-1">
                    <h4 className="font-medium text-green-800 dark:text-green-200">RFA Data Approved</h4>
                    <p className="text-sm text-green-700 dark:text-green-300">Form is ready for PDF generation.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Form Actions */}
            <div className="flex justify-end space-x-4 pt-6 border-t">
              <Button type="button" variant="outline" onClick={generatePDF} disabled={needsReview && !isApproved}>
                <Download className="h-4 w-4 mr-2" />
                Download PDF
              </Button>
              <Button type="submit" disabled={needsReview && !isApproved}>
                <Save className="h-4 w-4 mr-2" />
                Save RFA Form
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}