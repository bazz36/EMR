import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import Sidebar from "@/components/sidebar";
import { 
  DollarSign, 
  FileText,
  FileCheck,
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  TrendingUp,
  Plus,
  Send,
  Gavel,
  Building2,
  Calendar,
  ArrowRight,
  ArrowLeft,
  Calculator,
  RefreshCw,
  BarChart3,
  ListTodo,
  Upload,
  Download,
  FileInput,
  CreditCard,
  Brain,
  PieChart,
  AlertCircle,
  Paperclip,
  Target,
  Percent,
  Eye,
  Trash2
} from "lucide-react";
import type { BillingBill, BillingAppeal, BillingPayer, BillingTask, Patient } from "@shared/schema";

type BillingStats = {
  totalBilled: number;
  totalPaid: number;
  totalOutstanding: number;
  totalDenied: number;
  avgDaysToPay: number;
  avgDaysOutstanding: number;
  openAppeals: number;
  pendingTasks: number;
  aging: { current: number; over30: number; over60: number; over90: number };
};

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDate(date: string | Date | null): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getStatusBadge(status: string | null) {
  const statusConfig: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
    draft: { variant: "secondary", label: "Draft" },
    pending: { variant: "outline", label: "Pending" },
    submitted: { variant: "default", label: "Submitted" },
    paid: { variant: "default", label: "Paid" },
    partial: { variant: "outline", label: "Partial" },
    denied: { variant: "destructive", label: "Denied" },
    appealed: { variant: "secondary", label: "Appealed" },
    won: { variant: "default", label: "Won" },
    lost: { variant: "destructive", label: "Lost" },
  };
  const config = statusConfig[status || 'draft'] || { variant: "secondary", label: status || 'Unknown' };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

export default function BillingDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");
  const [showNewPayerDialog, setShowNewPayerDialog] = useState(false);
  const [newPayerName, setNewPayerName] = useState("");
  const [newPayerType, setNewPayerType] = useState("claims_administrator");
  // Second Review state
  const [showSecondReviewDialog, setShowSecondReviewDialog] = useState(false);
  const [selectedBillForReview, setSelectedBillForReview] = useState<any>(null);
  const [reviewReason, setReviewReason] = useState("fee_schedule_discrepancy");
  const [reviewDescription, setReviewDescription] = useState("");
  const [eorDate, setEorDate] = useState("");
  // Fee Schedule Calculator state
  const [calcCptCode, setCalcCptCode] = useState("");
  const [calcUnits, setCalcUnits] = useState(1);
  const [calcModifiers, setCalcModifiers] = useState("");
  const [calcFacilityType, setCalcFacilityType] = useState("non-facility");
  const [calcResult, setCalcResult] = useState<any>(null);
  // ERA/EOB Import state
  const [showEraImportDialog, setShowEraImportDialog] = useState(false);
  const [eraFileContent, setEraFileContent] = useState("");
  const [eraFileName, setEraFileName] = useState("");
  const [selectedEraImport, setSelectedEraImport] = useState<any>(null);
  // Denial Analysis state
  const [aiInsights, setAiInsights] = useState<any>(null);
  // Batch submission state
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  // Create New Bill state
  const [showCreateBillDialog, setShowCreateBillDialog] = useState(false);
  const [selectedPatientForBill, setSelectedPatientForBill] = useState("");
  const [selectedSoapNoteForBill, setSelectedSoapNoteForBill] = useState("");
  const [billCptCodes, setBillCptCodes] = useState<{code: string; description: string; units: number; chargeAmount: number; allowedAmount: number}[]>([]);
  const [billIcdCodes, setBillIcdCodes] = useState<string[]>([]);
  const [billDateOfService, setBillDateOfService] = useState("");
  // Bill Detail state
  const [showBillDetailDialog, setShowBillDetailDialog] = useState(false);
  const [selectedBillDetail, setSelectedBillDetail] = useState<any>(null);

  // Fetch billing stats
  const { data: stats, isLoading: statsLoading } = useQuery<BillingStats>({
    queryKey: ['/api/billing/stats'],
  });

  // Fetch bills
  const { data: bills = [], isLoading: billsLoading } = useQuery<BillingBill[]>({
    queryKey: ['/api/billing/bills'],
  });

  // Fetch appeals
  const { data: appeals = [], isLoading: appealsLoading } = useQuery<BillingAppeal[]>({
    queryKey: ['/api/billing/appeals'],
  });

  // Fetch payers
  const { data: payers = [], isLoading: payersLoading } = useQuery<BillingPayer[]>({
    queryKey: ['/api/billing/payers'],
  });

  // Fetch pending tasks only
  const { data: tasks = [], isLoading: tasksLoading } = useQuery<BillingTask[]>({
    queryKey: ['/api/billing/tasks?pending=true'],
  });

  // Fetch patients for bill creation
  const { data: patients = [] } = useQuery<Patient[]>({
    queryKey: ['/api/patients'],
  });

  // Fetch documents attached to selected bill
  const { data: billDocuments = [], isLoading: billDocsLoading } = useQuery<any[]>({
    queryKey: ['/api/billing/bills', selectedBillDetail?.id, 'documents'],
    enabled: !!selectedBillDetail?.id,
  });

  // Fetch patient records for attachment (SOAP notes, RFAs, medical records)
  const billPatientId = selectedBillDetail?.patientId;
  const { data: billPatientSoapNotes = [] } = useQuery<any[]>({
    queryKey: ['/api/patients', billPatientId, 'soap-notes'],
    enabled: !!billPatientId && showBillDetailDialog,
  });
  const { data: billPatientRfas = [] } = useQuery<any[]>({
    queryKey: ['/api/patients', billPatientId, 'rfa-forms'],
    enabled: !!billPatientId && showBillDetailDialog,
  });
  const { data: billPatientMedRecords = [] } = useQuery<any[]>({
    queryKey: ['/api/patients', billPatientId, 'medical-records'],
    enabled: !!billPatientId && showBillDetailDialog,
  });
  const { data: billPatientImaging = [] } = useQuery<any[]>({
    queryKey: ['/api/patients', billPatientId, 'dicom-studies'],
    enabled: !!billPatientId && showBillDetailDialog,
  });

  // Fetch SOAP notes for selected patient
  const { data: patientSoapNotes = [] } = useQuery<any[]>({
    queryKey: ['/api/patients', selectedPatientForBill, 'soap-notes'],
    enabled: !!selectedPatientForBill,
  });

  // Create payer mutation
  const createPayerMutation = useMutation({
    mutationFn: async (data: { name: string; type: string }) => {
      const res = await apiRequest('POST', '/api/billing/payers', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/payers'] });
      setShowNewPayerDialog(false);
      setNewPayerName("");
      toast({ title: "Payer created successfully" });
    },
    onError: () => {
      toast({ title: "Failed to create payer", variant: "destructive" });
    },
  });

  // Update bill status mutation
  const updateBillMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const res = await apiRequest('PATCH', `/api/billing/bills/${id}`, updates);
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/bills'] });
      queryClient.invalidateQueries({ queryKey: ['/api/billing/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/unread/count'] });

      if (data.missingDenialDocs && data.missingDenialDocs.length > 0) {
        toast({
          title: "Denied - Missing Documentation Alert",
          description: `Missing: ${data.missingDenialDocs.join(', ')}. ${data.denialAlertSent ? 'An email alert has been sent to the referral source.' : 'No referral source email on file.'}`,
          variant: "destructive",
          duration: 10000,
        });
      } else {
        toast({ title: "Bill updated successfully" });
      }
    },
  });

  // Query for second reviews
  const { data: secondReviews = [] } = useQuery<any[]>({
    queryKey: ['/api/billing/second-reviews'],
  });

  // Query for fee schedule
  const { data: feeScheduleItems = [], isLoading: feeScheduleLoading } = useQuery<any[]>({
    queryKey: ['/api/billing/fee-schedule'],
  });

  // Query for ERA imports
  const { data: eraImports = [], isLoading: eraImportsLoading } = useQuery<any[]>({
    queryKey: ['/api/billing/era-imports'],
  });

  // Query for ERA line items (when an import is selected)
  const { data: eraLineItems = [], isLoading: eraLineItemsLoading } = useQuery<any[]>({
    queryKey: ['/api/billing/era-imports', selectedEraImport?.id, 'line-items'],
    enabled: !!selectedEraImport,
  });

  // Query for denial analysis
  const { data: denialAnalysis, isLoading: denialAnalysisLoading } = useQuery<any>({
    queryKey: ['/api/billing/denial-analysis'],
  });

  // Query for payer performance
  const { data: payerPerformance, isLoading: payerPerformanceLoading } = useQuery<any>({
    queryKey: ['/api/billing/analytics/payer-performance'],
  });

  // Query for revenue forecast
  const { data: revenueForecast, isLoading: revenueForecastLoading } = useQuery<any>({
    queryKey: ['/api/billing/analytics/revenue-forecast'],
  });

  // Fee schedule calculator mutation
  const calculateFeeMutation = useMutation({
    mutationFn: async (data: { cptCode: string; units: number; modifiers: string[]; facilityType: string }) => {
      const res = await apiRequest('POST', '/api/billing/fee-schedule/calculate', data);
      return res.json();
    },
    onSuccess: (data) => {
      setCalcResult(data);
    },
    onError: (error: any) => {
      toast({ 
        title: "Calculation Error", 
        description: error.message || "CPT code not found in fee schedule",
        variant: "destructive" 
      });
      setCalcResult(null);
    },
  });

  // Seed fee schedule mutation
  const seedFeeScheduleMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/billing/fee-schedule/seed', {});
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/fee-schedule'] });
      toast({ 
        title: "Fee Schedule Loaded",
        description: `${data.count || 'OMFS'} rates loaded successfully`,
      });
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to Load Fee Schedule", 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  // Parse ERA file mutation
  const parseEraMutation = useMutation({
    mutationFn: async (data: { fileName: string; fileContent: string }) => {
      const res = await apiRequest('POST', '/api/billing/era-imports/parse', data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/era-imports'] });
      toast({
        title: "ERA File Imported",
        description: `${data.totalClaims} claims parsed, ${data.matchedClaims} matched to bills`,
      });
      setShowEraImportDialog(false);
      setEraFileContent("");
      setEraFileName("");
    },
    onError: (error: any) => {
      toast({
        title: "Import Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Post payments from ERA mutation
  const postPaymentsMutation = useMutation({
    mutationFn: async (importId: string) => {
      const res = await apiRequest('POST', `/api/billing/era-imports/${importId}/post-payments`, {});
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing'] });
      toast({
        title: "Payments Posted",
        description: `${data.postedCount} payments applied to bills`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Post Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // AI denial insights mutation
  const getAiInsightsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/billing/denial-analysis/ai-insights', {});
      return res.json();
    },
    onSuccess: (data) => {
      setAiInsights(data);
      toast({
        title: "AI Analysis Complete",
        description: "Denial insights generated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Analysis Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Generate follow-up tasks mutation
  const generateFollowupsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/billing/tasks/generate-followups', {});
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/tasks'] });
      toast({
        title: "Follow-up Tasks Generated",
        description: data.tasksCreated > 0 
          ? `Created ${data.tasksCreated} new tasks for aging bills`
          : "No new follow-up tasks needed - all aging bills already have tasks",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Batch bill submission mutation
  const batchSubmitMutation = useMutation({
    mutationFn: async (billIds: string[]) => {
      const res = await apiRequest('POST', '/api/billing/bills/batch-submit', { billIds });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing'] });
      setSelectedBillIds([]);
      toast({
        title: "Batch Submission Complete",
        description: `${data.submitted?.length || 0} bills submitted, ${data.failed?.length || 0} failed, ${data.skipped?.length || 0} skipped`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Batch Submission Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Create bill from SOAP note mutation
  const createBillFromSoapMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/billing/bills/from-soap-note/${selectedSoapNoteForBill}`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/bills'] });
      queryClient.invalidateQueries({ queryKey: ['/api/billing/stats'] });
      setShowCreateBillDialog(false);
      setSelectedPatientForBill("");
      setSelectedSoapNoteForBill("");
      setBillCptCodes([]);
      setBillIcdCodes([]);
      setBillDateOfService("");
      toast({ title: "Bill Created", description: "Bill created from SOAP note successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to Create Bill", description: error.message, variant: "destructive" });
    },
  });

  // Create manual bill mutation
  const createManualBillMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/billing/bills', {
        patientId: selectedPatientForBill,
        dateOfService: billDateOfService || new Date().toISOString().split('T')[0],
        cptCodes: billCptCodes,
        icdCodes: billIcdCodes,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/bills'] });
      queryClient.invalidateQueries({ queryKey: ['/api/billing/stats'] });
      setShowCreateBillDialog(false);
      setSelectedPatientForBill("");
      setSelectedSoapNoteForBill("");
      setBillCptCodes([]);
      setBillIcdCodes([]);
      setBillDateOfService("");
      toast({ title: "Bill Created", description: "Manual bill created successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to Create Bill", description: error.message, variant: "destructive" });
    },
  });

  // Attach document to bill mutation
  const attachDocumentMutation = useMutation({
    mutationFn: async (data: { billId: string; documentType: string; documentName: string; fileName: string; description?: string }) => {
      const res = await apiRequest('POST', '/api/billing/documents', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/bills', selectedBillDetail?.id, 'documents'] });
      toast({ title: "Document Attached", description: "Medical record attached to bill" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to Attach", description: error.message, variant: "destructive" });
    },
  });

  // Remove document from bill mutation
  const removeDocumentMutation = useMutation({
    mutationFn: async (documentId: string) => {
      await apiRequest('DELETE', `/api/billing/documents/${documentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/bills', selectedBillDetail?.id, 'documents'] });
      toast({ title: "Document Removed" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to Remove", description: error.message, variant: "destructive" });
    },
  });

  // E-Billing submission mutation
  const submitElectronicallyMutation = useMutation({
    mutationFn: async (billId: string) => {
      const res = await apiRequest('POST', '/api/billing/submit', {
        billId,
        submissionType: 'initial',
        clearinghouse: 'direct',
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/bills'] });
      queryClient.invalidateQueries({ queryKey: ['/api/billing/stats'] });
      toast({ 
        title: "Bill Submitted Electronically",
        description: `Transaction ID: ${data.ediTransactionId}`,
      });
    },
    onError: (error: any) => {
      toast({ 
        title: "Submission Failed", 
        description: error.message || "Failed to submit bill electronically",
        variant: "destructive" 
      });
    },
  });

  // Second Review mutation
  const createSecondReviewMutation = useMutation({
    mutationFn: async (data: { billId: string; reviewReason: string; reasonDescription: string; originalEorDate?: string }) => {
      const res = await apiRequest('POST', '/api/billing/second-reviews', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/second-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['/api/billing/bills'] });
      toast({ 
        title: "Second Review Created",
        description: "Your Second Review request has been created. Submit it within 90 days of the EOR.",
      });
      setShowSecondReviewDialog(false);
      setSelectedBillForReview(null);
      setReviewReason("fee_schedule_discrepancy");
      setReviewDescription("");
      setEorDate("");
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to Create Second Review", 
        description: error.message || "Could not create second review request",
        variant: "destructive" 
      });
    },
  });

  const outstandingBills = bills.filter(b => ['submitted', 'pending', 'partial'].includes(b.status || ''));
  const deniedBills = bills.filter(b => b.status === 'denied');
  const openAppeals = appeals.filter(a => ['draft', 'submitted', 'pending'].includes(a.status || ''));

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50 dark:from-slate-900 dark:to-indigo-950">
      <Sidebar />
      
      <div className="flex-1 p-6 ml-64">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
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
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                  <DollarSign className="h-8 w-8 text-indigo-600" />
                  Billing Agent
                </h1>
                <p className="text-gray-600 dark:text-gray-400 mt-1">
                  Automate workers' comp billing, track payments, and manage appeals
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => {
                queryClient.invalidateQueries({ queryKey: ['/api/billing/stats'] });
                queryClient.invalidateQueries({ queryKey: ['/api/billing/bills'] });
                queryClient.invalidateQueries({ queryKey: ['/api/billing/payers'] });
                queryClient.invalidateQueries({ queryKey: ['/api/billing/appeals'] });
                queryClient.invalidateQueries({ queryKey: ['/api/billing/second-reviews'] });
                queryClient.invalidateQueries({ queryKey: ['/api/billing/tasks?pending=true'] });
              }}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
              <Dialog open={showNewPayerDialog} onOpenChange={setShowNewPayerDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Building2 className="h-4 w-4 mr-2" />
                    Add Payer
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add New Payer</DialogTitle>
                    <DialogDescription>Add a new claims administrator or insurance carrier</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div>
                      <Label>Payer Name</Label>
                      <Input 
                        value={newPayerName} 
                        onChange={(e) => setNewPayerName(e.target.value)}
                        placeholder="e.g., State Compensation Insurance Fund"
                      />
                    </div>
                    <div>
                      <Label>Payer Type</Label>
                      <Select value={newPayerType} onValueChange={setNewPayerType}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="claims_administrator">Claims Administrator</SelectItem>
                          <SelectItem value="insurance">Insurance Carrier</SelectItem>
                          <SelectItem value="self_insured">Self-Insured Employer</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setShowNewPayerDialog(false)}>Cancel</Button>
                    <Button 
                      onClick={() => createPayerMutation.mutate({ name: newPayerName, type: newPayerType })}
                      disabled={!newPayerName || createPayerMutation.isPending}
                    >
                      Add Payer
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/20 dark:to-green-800/20 border-green-200 dark:border-green-800">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-green-700 dark:text-green-400">Total Collected</p>
                    <p className="text-2xl font-bold text-green-800 dark:text-green-300">
                      {statsLoading ? '...' : formatCurrency(stats?.totalPaid || 0)}
                    </p>
                  </div>
                  <CheckCircle className="h-10 w-10 text-green-500" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-900/20 dark:to-amber-800/20 border-amber-200 dark:border-amber-800">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-amber-700 dark:text-amber-400">Outstanding</p>
                    <p className="text-2xl font-bold text-amber-800 dark:text-amber-300">
                      {statsLoading ? '...' : formatCurrency(stats?.totalOutstanding || 0)}
                    </p>
                  </div>
                  <Clock className="h-10 w-10 text-amber-500" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-red-50 to-red-100 dark:from-red-900/20 dark:to-red-800/20 border-red-200 dark:border-red-800">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-red-700 dark:text-red-400">Denied</p>
                    <p className="text-2xl font-bold text-red-800 dark:text-red-300">
                      {statsLoading ? '...' : formatCurrency(stats?.totalDenied || 0)}
                    </p>
                  </div>
                  <AlertTriangle className="h-10 w-10 text-red-500" />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-indigo-50 to-indigo-100 dark:from-indigo-900/20 dark:to-indigo-800/20 border-indigo-200 dark:border-indigo-800">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-indigo-700 dark:text-indigo-400">Avg Days to Pay</p>
                    <p className="text-2xl font-bold text-indigo-800 dark:text-indigo-300">
                      {statsLoading ? '...' : `${stats?.avgDaysToPay || 0} days`}
                    </p>
                  </div>
                  <TrendingUp className="h-10 w-10 text-indigo-500" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList className="bg-white dark:bg-slate-800 p-1">
              <TabsTrigger value="overview" className="data-[state=active]:bg-indigo-100 dark:data-[state=active]:bg-indigo-900">
                <BarChart3 className="h-4 w-4 mr-2" />
                Overview
              </TabsTrigger>
              <TabsTrigger value="bills" className="data-[state=active]:bg-indigo-100 dark:data-[state=active]:bg-indigo-900">
                <FileText className="h-4 w-4 mr-2" />
                Bills ({bills.length})
              </TabsTrigger>
              <TabsTrigger value="second-reviews" className="data-[state=active]:bg-violet-100 dark:data-[state=active]:bg-violet-900">
                <FileCheck className="h-4 w-4 mr-2" />
                2nd Reviews ({secondReviews.length})
              </TabsTrigger>
              <TabsTrigger value="appeals" className="data-[state=active]:bg-indigo-100 dark:data-[state=active]:bg-indigo-900">
                <Gavel className="h-4 w-4 mr-2" />
                Appeals ({openAppeals.length})
              </TabsTrigger>
              <TabsTrigger value="fee-schedule" className="data-[state=active]:bg-lime-100 dark:data-[state=active]:bg-lime-900">
                <Calculator className="h-4 w-4 mr-2" />
                Fee Schedule
              </TabsTrigger>
              <TabsTrigger value="era-imports" className="data-[state=active]:bg-violet-100 dark:data-[state=active]:bg-violet-900">
                <FileInput className="h-4 w-4 mr-2" />
                ERA/EOB ({eraImports.length})
              </TabsTrigger>
              <TabsTrigger value="denial-analysis" className="data-[state=active]:bg-red-100 dark:data-[state=active]:bg-red-900">
                <PieChart className="h-4 w-4 mr-2" />
                Denial Analysis
              </TabsTrigger>
              <TabsTrigger value="payers" className="data-[state=active]:bg-indigo-100 dark:data-[state=active]:bg-indigo-900">
                <Building2 className="h-4 w-4 mr-2" />
                Payers ({payers.length})
              </TabsTrigger>
              <TabsTrigger value="tasks" className="data-[state=active]:bg-indigo-100 dark:data-[state=active]:bg-indigo-900">
                <ListTodo className="h-4 w-4 mr-2" />
                Tasks ({tasks.length})
              </TabsTrigger>
              <TabsTrigger value="analytics" className="data-[state=active]:bg-lime-100 dark:data-[state=active]:bg-lime-900">
                <Target className="h-4 w-4 mr-2" />
                Analytics
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Outstanding Bills */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="h-5 w-5 text-amber-500" />
                      Outstanding Bills
                    </CardTitle>
                    <CardDescription>Bills awaiting payment</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {outstandingBills.length === 0 ? (
                      <p className="text-gray-500 text-center py-8">No outstanding bills</p>
                    ) : (
                      <div className="space-y-3">
                        {outstandingBills.slice(0, 5).map((bill) => (
                          <div key={bill.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
                            <div>
                              <p className="font-medium">{bill.billNumber}</p>
                              <p className="text-sm text-gray-500">{formatDate(bill.dateOfService)}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-amber-600">{formatCurrency(bill.balanceDue || 0)}</p>
                              {getStatusBadge(bill.status)}
                            </div>
                          </div>
                        ))}
                        {outstandingBills.length > 5 && (
                          <Button variant="ghost" className="w-full" onClick={() => setActiveTab("bills")}>
                            View all {outstandingBills.length} bills <ArrowRight className="h-4 w-4 ml-2" />
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Aging Report */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-indigo-500" />
                      Aging Report
                    </CardTitle>
                    <CardDescription>
                      Outstanding balance by age • Avg {stats?.avgDaysOutstanding || 0} days outstanding
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {statsLoading ? (
                      <p className="text-gray-500 text-center py-8">Loading...</p>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                            <span className="font-medium">Current (0-30 days)</span>
                          </div>
                          <span className="font-semibold text-green-700 dark:text-green-400">
                            {formatCurrency(stats?.aging?.current || 0)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                            <span className="font-medium">31-60 days</span>
                          </div>
                          <span className="font-semibold text-yellow-700 dark:text-yellow-400">
                            {formatCurrency(stats?.aging?.over30 || 0)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                            <span className="font-medium">61-90 days</span>
                          </div>
                          <span className="font-semibold text-orange-700 dark:text-orange-400">
                            {formatCurrency(stats?.aging?.over60 || 0)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                            <span className="font-medium">Over 90 days</span>
                          </div>
                          <span className="font-semibold text-red-700 dark:text-red-400">
                            {formatCurrency(stats?.aging?.over90 || 0)}
                          </span>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Open Appeals */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Gavel className="h-5 w-5 text-red-500" />
                      Open Appeals
                    </CardTitle>
                    <CardDescription>Appeals requiring attention</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {openAppeals.length === 0 ? (
                      <p className="text-gray-500 text-center py-8">No open appeals</p>
                    ) : (
                      <div className="space-y-3">
                        {openAppeals.slice(0, 5).map((appeal) => (
                          <div key={appeal.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
                            <div>
                              <p className="font-medium capitalize">{appeal.appealType} Appeal</p>
                              <p className="text-sm text-gray-500">
                                Deadline: {formatDate(appeal.appealDeadline)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-red-600">{formatCurrency(appeal.appealAmount)}</p>
                              {getStatusBadge(appeal.status)}
                            </div>
                          </div>
                        ))}
                        {openAppeals.length > 5 && (
                          <Button variant="ghost" className="w-full" onClick={() => setActiveTab("appeals")}>
                            View all {openAppeals.length} appeals <ArrowRight className="h-4 w-4 ml-2" />
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Pending Tasks */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ListTodo className="h-5 w-5 text-indigo-500" />
                      Pending Tasks
                    </CardTitle>
                    <CardDescription>Action items requiring attention</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {tasks.length === 0 ? (
                      <p className="text-gray-500 text-center py-8">No pending tasks</p>
                    ) : (
                      <div className="space-y-3">
                        {tasks.slice(0, 5).map((task) => (
                          <div key={task.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
                            <div>
                              <p className="font-medium">{task.title}</p>
                              <p className="text-sm text-gray-500">Due: {formatDate(task.dueDate)}</p>
                            </div>
                            <Badge variant={task.priority === 'urgent' ? 'destructive' : task.priority === 'high' ? 'default' : 'secondary'}>
                              {task.priority}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Payer Performance */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-green-500" />
                      Payer Performance
                    </CardTitle>
                    <CardDescription>Claims administrators & insurance carriers</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {payers.length === 0 ? (
                      <div className="text-center py-8">
                        <p className="text-gray-500 mb-4">No payers added yet</p>
                        <Button variant="outline" onClick={() => setShowNewPayerDialog(true)}>
                          <Plus className="h-4 w-4 mr-2" />
                          Add First Payer
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {payers.slice(0, 5).map((payer) => (
                          <div key={payer.id} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
                            <div>
                              <p className="font-medium">{payer.name}</p>
                              <p className="text-sm text-gray-500 capitalize">{payer.type?.replace('_', ' ')}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm text-gray-500">
                                {payer.avgDaysToPay ? `${payer.avgDaysToPay} days avg` : 'No data'}
                              </p>
                              {payer.paymentRating && (
                                <Badge variant={payer.paymentRating === 'A' ? 'default' : payer.paymentRating === 'F' ? 'destructive' : 'secondary'}>
                                  Grade: {payer.paymentRating}
                                </Badge>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            {/* Bills Tab */}
            <TabsContent value="bills" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <FileText className="h-5 w-5 text-indigo-600" />
                        All Bills
                      </CardTitle>
                      <CardDescription>Manage your workers' comp bills with batch submission support</CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      {selectedBillIds.length > 0 && (
                        <Button
                          onClick={() => batchSubmitMutation.mutate(selectedBillIds)}
                          disabled={batchSubmitMutation.isPending}
                          className="bg-indigo-600 hover:bg-indigo-700"
                        >
                          <Send className="h-4 w-4 mr-2" />
                          {batchSubmitMutation.isPending ? 'Submitting...' : `Batch Submit (${selectedBillIds.length})`}
                        </Button>
                      )}
                      {selectedBillIds.length > 0 && (
                        <Button
                          variant="outline"
                          onClick={() => setSelectedBillIds([])}
                        >
                          Clear Selection
                        </Button>
                      )}
                      <Button className="bg-indigo-600 hover:bg-indigo-700" onClick={() => setShowCreateBillDialog(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Create New Bill
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {billsLoading ? (
                    <p className="text-center py-8">Loading bills...</p>
                  ) : bills.length === 0 ? (
                    <div className="text-center py-12">
                      <FileText className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No bills yet</h3>
                      <p className="text-gray-500 mb-4">Bills are automatically created from finalized SOAP notes</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-3 px-2 w-10">
                              <input
                                type="checkbox"
                                checked={selectedBillIds.length === bills.filter(b => ['draft', 'pending', 'rejected'].includes(b.status || '')).length && selectedBillIds.length > 0}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedBillIds(bills.filter(b => ['draft', 'pending', 'rejected'].includes(b.status || '')).map(b => b.id));
                                  } else {
                                    setSelectedBillIds([]);
                                  }
                                }}
                                className="h-4 w-4 rounded border-gray-300"
                              />
                            </th>
                            <th className="text-left py-3 px-4">Bill #</th>
                            <th className="text-left py-3 px-4">Date of Service</th>
                            <th className="text-left py-3 px-4">Status</th>
                            <th className="text-left py-3 px-4">EDI Status</th>
                            <th className="text-right py-3 px-4">Charged</th>
                            <th className="text-right py-3 px-4">Paid</th>
                            <th className="text-right py-3 px-4">Balance</th>
                            <th className="text-right py-3 px-4">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {bills.map((bill) => (
                            <tr key={bill.id} className="border-b hover:bg-gray-50 dark:hover:bg-slate-800">
                              <td className="py-3 px-2">
                                {['draft', 'pending', 'rejected'].includes(bill.status || '') && (
                                  <input
                                    type="checkbox"
                                    checked={selectedBillIds.includes(bill.id)}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedBillIds([...selectedBillIds, bill.id]);
                                      } else {
                                        setSelectedBillIds(selectedBillIds.filter(id => id !== bill.id));
                                      }
                                    }}
                                    className="h-4 w-4 rounded border-gray-300"
                                  />
                                )}
                              </td>
                              <td className="py-3 px-4 font-medium">{bill.billNumber}</td>
                              <td className="py-3 px-4">{formatDate(bill.dateOfService)}</td>
                              <td className="py-3 px-4">{getStatusBadge(bill.status)}</td>
                              <td className="py-3 px-4">
                                {bill.ediStatus ? (
                                  <Badge variant={bill.ediStatus === 'accepted' ? 'default' : bill.ediStatus === 'rejected' ? 'destructive' : 'secondary'} 
                                    className={bill.ediStatus === 'accepted' ? 'bg-green-500' : ''}>
                                    {bill.ediStatus === 'accepted' ? '✓ Accepted' : bill.ediStatus === 'rejected' ? '✗ Rejected' : '⋯ Pending'}
                                  </Badge>
                                ) : (
                                  <span className="text-gray-400 text-sm">-</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">{formatCurrency(bill.totalCharged || 0)}</td>
                              <td className="py-3 px-4 text-right text-green-600">{formatCurrency(bill.totalPaid || 0)}</td>
                              <td className="py-3 px-4 text-right text-amber-600">{formatCurrency(bill.balanceDue || 0)}</td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex justify-end gap-2">
                                  <Button size="sm" variant="outline" onClick={() => { setSelectedBillDetail(bill); setShowBillDetailDialog(true); }}>
                                    <Eye className="h-3 w-3 mr-1" /> View
                                  </Button>
                                  {(bill.status === 'draft' || bill.status === 'pending') && (
                                    <Button 
                                      size="sm" 
                                      onClick={() => submitElectronicallyMutation.mutate(bill.id)}
                                      disabled={submitElectronicallyMutation.isPending}
                                      className="bg-indigo-600 hover:bg-indigo-700"
                                    >
                                      <Send className="h-3 w-3 mr-1" />
                                      {submitElectronicallyMutation.isPending ? 'Submitting...' : 'e-Submit'}
                                    </Button>
                                  )}
                                  {bill.status === 'denied' && (
                                    <Button size="sm" variant="destructive">
                                      <Gavel className="h-3 w-3 mr-1" />
                                      Appeal
                                    </Button>
                                  )}
                                  {(bill.status === 'paid' || bill.status === 'partial') && 
                                   (bill.totalCharged || 0) > (bill.totalPaid || 0) && (
                                    <Button 
                                      size="sm" 
                                      variant="outline"
                                      className="border-violet-500 text-violet-600 hover:bg-violet-50"
                                      onClick={() => {
                                        setSelectedBillForReview(bill);
                                        setShowSecondReviewDialog(true);
                                      }}
                                    >
                                      <FileText className="h-3 w-3 mr-1" />
                                      2nd Review
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Second Reviews Tab */}
            <TabsContent value="second-reviews" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <FileCheck className="h-5 w-5 text-violet-600" />
                        Second Review Requests
                      </CardTitle>
                      <CardDescription>
                        Track underpayment disputes within 90 days of the Explanation of Review (EOR)
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {secondReviews.length === 0 ? (
                    <div className="text-center py-12">
                      <FileCheck className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No Second Reviews</h3>
                      <p className="text-gray-500">Create a second review from underpaid bills in the Bills tab</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-3 px-4">Review ID</th>
                            <th className="text-left py-3 px-4">Reason</th>
                            <th className="text-right py-3 px-4">Disputed</th>
                            <th className="text-left py-3 px-4">Status</th>
                            <th className="text-left py-3 px-4">Deadline</th>
                            <th className="text-right py-3 px-4">Response</th>
                            <th className="text-right py-3 px-4">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {secondReviews.map((review: any) => (
                            <tr key={review.id} className="border-b hover:bg-gray-50 dark:hover:bg-slate-800">
                              <td className="py-3 px-4 font-medium text-sm">{review.id.slice(0, 16)}...</td>
                              <td className="py-3 px-4">
                                <Badge variant="outline" className="capitalize">
                                  {review.reviewReason?.replace(/_/g, ' ')}
                                </Badge>
                              </td>
                              <td className="py-3 px-4 text-right font-medium text-violet-600">
                                {formatCurrency(review.amountDisputed || 0)}
                              </td>
                              <td className="py-3 px-4">
                                {getStatusBadge(review.status)}
                              </td>
                              <td className="py-3 px-4">
                                {review.deadlineDate && (
                                  <span className={new Date(review.deadlineDate) < new Date() ? 'text-red-500' : ''}>
                                    {formatDate(review.deadlineDate)}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                {review.responseAmount ? (
                                  <span className="text-green-600 font-medium">
                                    {formatCurrency(review.responseAmount)}
                                  </span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="flex justify-end gap-2">
                                  {review.status === 'draft' && (
                                    <Button 
                                      size="sm"
                                      className="bg-violet-600 hover:bg-violet-700"
                                      onClick={() => {
                                        // Submit the second review
                                        apiRequest('PATCH', `/api/billing/second-reviews/${review.id}`, { status: 'submitted' })
                                          .then(() => {
                                            queryClient.invalidateQueries({ queryKey: ['/api/billing/second-reviews'] });
                                            toast({ title: "Second Review Submitted" });
                                          });
                                      }}
                                    >
                                      <Send className="h-3 w-3 mr-1" />
                                      Submit
                                    </Button>
                                  )}
                                  {review.status === 'denied' && !review.escalatedToIbr && (
                                    <Button size="sm" variant="destructive">
                                      Escalate to IBR
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Appeals Tab */}
            <TabsContent value="appeals" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Appeals Management</CardTitle>
                      <CardDescription>Track and manage payment appeals</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {appealsLoading ? (
                    <p className="text-center py-8">Loading appeals...</p>
                  ) : appeals.length === 0 ? (
                    <div className="text-center py-12">
                      <Gavel className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No appeals</h3>
                      <p className="text-gray-500">Create appeals for denied or underpaid bills</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-3 px-4">Type</th>
                            <th className="text-left py-3 px-4">Reason</th>
                            <th className="text-left py-3 px-4">Status</th>
                            <th className="text-right py-3 px-4">Amount</th>
                            <th className="text-left py-3 px-4">Deadline</th>
                            <th className="text-right py-3 px-4">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {appeals.map((appeal) => (
                            <tr key={appeal.id} className="border-b hover:bg-gray-50 dark:hover:bg-slate-800">
                              <td className="py-3 px-4 font-medium capitalize">{appeal.appealType}</td>
                              <td className="py-3 px-4">{appeal.appealReason}</td>
                              <td className="py-3 px-4">{getStatusBadge(appeal.status)}</td>
                              <td className="py-3 px-4 text-right">{formatCurrency(appeal.appealAmount)}</td>
                              <td className="py-3 px-4">{formatDate(appeal.appealDeadline)}</td>
                              <td className="py-3 px-4 text-right">
                                {appeal.status === 'draft' && (
                                  <Button size="sm">
                                    <Send className="h-3 w-3 mr-1" />
                                    Submit
                                  </Button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Fee Schedule Tab */}
            <TabsContent value="fee-schedule" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Calculator className="h-5 w-5 text-lime-600" />
                        California OMFS Fee Schedule Calculator
                      </CardTitle>
                      <CardDescription>
                        Look up and calculate CA Workers' Comp allowed amounts with modifiers
                      </CardDescription>
                    </div>
                    {feeScheduleItems.length === 0 && (
                      <Button 
                        onClick={() => seedFeeScheduleMutation.mutate()}
                        disabled={seedFeeScheduleMutation.isPending}
                        className="bg-lime-600 hover:bg-lime-700"
                      >
                        {seedFeeScheduleMutation.isPending ? 'Loading...' : 'Load OMFS Rates'}
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Calculator Form */}
                    <div className="space-y-4">
                      <h4 className="font-medium">Fee Calculator</h4>
                      <div>
                        <Label>CPT Code</Label>
                        <div className="flex gap-2">
                          <Input
                            placeholder="e.g., 99214"
                            value={calcCptCode}
                            onChange={(e) => setCalcCptCode(e.target.value.toUpperCase())}
                            className="font-mono"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label>Units</Label>
                          <Input
                            type="number"
                            min={1}
                            value={calcUnits}
                            onChange={(e) => setCalcUnits(parseInt(e.target.value) || 1)}
                          />
                        </div>
                        <div>
                          <Label>Facility Type</Label>
                          <Select value={calcFacilityType} onValueChange={setCalcFacilityType}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="non-facility">Non-Facility (Office)</SelectItem>
                              <SelectItem value="facility">Facility (Hospital/ASC)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div>
                        <Label>Modifiers (comma-separated)</Label>
                        <Input
                          placeholder="e.g., 25, 59"
                          value={calcModifiers}
                          onChange={(e) => setCalcModifiers(e.target.value)}
                        />
                        <p className="text-xs text-gray-500 mt-1">Common: 25, 26, 50, 51, 59, TC, GP</p>
                      </div>
                      <Button 
                        onClick={() => {
                          if (calcCptCode) {
                            calculateFeeMutation.mutate({
                              cptCode: calcCptCode,
                              units: calcUnits,
                              modifiers: calcModifiers.split(',').map(m => m.trim()).filter(m => m),
                              facilityType: calcFacilityType,
                            });
                          }
                        }}
                        disabled={!calcCptCode || calculateFeeMutation.isPending}
                        className="w-full bg-lime-600 hover:bg-lime-700"
                      >
                        {calculateFeeMutation.isPending ? 'Calculating...' : 'Calculate Allowed Amount'}
                      </Button>

                      {/* Result Display */}
                      {calcResult && (
                        <div className="mt-4 p-4 bg-lime-50 dark:bg-lime-900/20 rounded-lg border border-lime-200 dark:border-lime-800">
                          <h5 className="font-medium text-lime-800 dark:text-lime-200 mb-2">Calculation Result</h5>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-600 dark:text-gray-400">CPT Code:</span>
                              <span className="font-mono font-medium">{calcResult.cptCode}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600 dark:text-gray-400">Description:</span>
                              <span className="text-right max-w-[200px]">{calcResult.description}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600 dark:text-gray-400">Base Rate:</span>
                              <span>{formatCurrency(calcResult.baseRate)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600 dark:text-gray-400">Units:</span>
                              <span>{calcResult.units}</span>
                            </div>
                            {calcResult.modifiers?.length > 0 && (
                              <div className="flex justify-between">
                                <span className="text-gray-600 dark:text-gray-400">Modifiers:</span>
                                <span>{calcResult.modifiers.map((m: any) => m.modifier).join(', ')}</span>
                              </div>
                            )}
                            <div className="flex justify-between">
                              <span className="text-gray-600 dark:text-gray-400">Modifier Multiplier:</span>
                              <span>{(calcResult.modifierMultiplier * 100).toFixed(0)}%</span>
                            </div>
                            <hr className="border-lime-300 dark:border-lime-700" />
                            <div className="flex justify-between font-bold text-lg text-lime-700 dark:text-lime-300">
                              <span>Allowed Amount:</span>
                              <span>{formatCurrency(calcResult.calculatedAmount)}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Fee Schedule List */}
                    <div>
                      <h4 className="font-medium mb-4">Fee Schedule ({feeScheduleItems.length} codes)</h4>
                      {feeScheduleLoading ? (
                        <p className="text-center py-8">Loading fee schedule...</p>
                      ) : feeScheduleItems.length === 0 ? (
                        <div className="text-center py-8 bg-gray-50 dark:bg-slate-800 rounded-lg">
                          <Calculator className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-500">No fee schedule data loaded</p>
                          <p className="text-sm text-gray-400">Click "Load OMFS Rates" to get started</p>
                        </div>
                      ) : (
                        <div className="max-h-[500px] overflow-y-auto">
                          <table className="w-full text-sm">
                            <thead className="sticky top-0 bg-white dark:bg-slate-900">
                              <tr className="border-b">
                                <th className="text-left py-2 px-2">CPT</th>
                                <th className="text-left py-2 px-2">Description</th>
                                <th className="text-right py-2 px-2">Allowed</th>
                              </tr>
                            </thead>
                            <tbody>
                              {feeScheduleItems.map((item: any) => (
                                <tr key={item.id} className="border-b hover:bg-gray-50 dark:hover:bg-slate-800 cursor-pointer"
                                  onClick={() => setCalcCptCode(item.cptCode)}>
                                  <td className="py-2 px-2 font-mono text-indigo-600">{item.cptCode}</td>
                                  <td className="py-2 px-2 truncate max-w-[200px]">{item.description}</td>
                                  <td className="py-2 px-2 text-right font-medium">{formatCurrency(item.allowedAmount)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ERA/EOB Import Tab */}
            <TabsContent value="era-imports" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <FileInput className="h-5 w-5 text-violet-600" />
                        ERA/EOB Payment Import
                      </CardTitle>
                      <CardDescription>
                        Import electronic remittance advice (ERA 835) or enter EOB data manually
                      </CardDescription>
                    </div>
                    <Dialog open={showEraImportDialog} onOpenChange={setShowEraImportDialog}>
                      <DialogTrigger asChild>
                        <Button className="bg-violet-600 hover:bg-violet-700">
                          <Upload className="h-4 w-4 mr-2" />
                          Import ERA File
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>Import ERA 835 File</DialogTitle>
                          <DialogDescription>
                            Paste the contents of your ERA 835 file to auto-import payment data
                          </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4">
                          <div>
                            <Label>File Name</Label>
                            <Input
                              placeholder="e.g., ERA_2025_01_15.835"
                              value={eraFileName}
                              onChange={(e) => setEraFileName(e.target.value)}
                            />
                          </div>
                          <div>
                            <Label>ERA 835 Content</Label>
                            <Textarea
                              placeholder="Paste ERA 835 file content here..."
                              value={eraFileContent}
                              onChange={(e) => setEraFileContent(e.target.value)}
                              className="font-mono text-xs h-64"
                            />
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setShowEraImportDialog(false)}>
                            Cancel
                          </Button>
                          <Button
                            onClick={() => parseEraMutation.mutate({ fileName: eraFileName || 'ERA Import', fileContent: eraFileContent })}
                            disabled={!eraFileContent || parseEraMutation.isPending}
                            className="bg-violet-600 hover:bg-violet-700"
                          >
                            {parseEraMutation.isPending ? 'Parsing...' : 'Import & Parse'}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* ERA Imports List */}
                    <div>
                      <h4 className="font-medium mb-4">Import History</h4>
                      {eraImportsLoading ? (
                        <p className="text-center py-8">Loading imports...</p>
                      ) : eraImports.length === 0 ? (
                        <div className="text-center py-8 bg-gray-50 dark:bg-slate-800 rounded-lg">
                          <FileInput className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-500">No ERA/EOB imports yet</p>
                          <p className="text-sm text-gray-400">Import an ERA file to get started</p>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[400px] overflow-y-auto">
                          {eraImports.map((eraImport: any) => (
                            <div
                              key={eraImport.id}
                              className={`p-4 border rounded-lg cursor-pointer transition-all ${
                                selectedEraImport?.id === eraImport.id
                                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/20'
                                  : 'hover:border-violet-300'
                              }`}
                              onClick={() => setSelectedEraImport(eraImport)}
                            >
                              <div className="flex items-center justify-between mb-2">
                                <span className="font-medium truncate">{eraImport.fileName}</span>
                                <Badge className={
                                  eraImport.status === 'completed' ? 'bg-green-100 text-green-800' :
                                  eraImport.status === 'processing' ? 'bg-yellow-100 text-yellow-800' :
                                  'bg-red-100 text-red-800'
                                }>
                                  {eraImport.status}
                                </Badge>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-sm text-gray-600 dark:text-gray-400">
                                <div>Payer: {eraImport.payerName || 'Unknown'}</div>
                                <div>Check: {eraImport.checkNumber || 'N/A'}</div>
                                <div>Claims: {eraImport.totalClaimsCount || 0}</div>
                                <div>Matched: {eraImport.matchedClaimsCount || 0}</div>
                              </div>
                              <div className="flex justify-between items-center mt-2 pt-2 border-t">
                                <span className="text-sm font-medium text-violet-600">
                                  Total Paid: {formatCurrency(eraImport.totalPaidAmount || 0)}
                                </span>
                                {eraImport.matchedClaimsCount > 0 && (
                                  <Button
                                    size="sm"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      postPaymentsMutation.mutate(eraImport.id);
                                    }}
                                    disabled={postPaymentsMutation.isPending}
                                    className="bg-green-600 hover:bg-green-700"
                                  >
                                    <CreditCard className="h-3 w-3 mr-1" />
                                    Post Payments
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Line Items Detail */}
                    <div>
                      <h4 className="font-medium mb-4">
                        {selectedEraImport ? `Payment Details - ${selectedEraImport.fileName}` : 'Select an Import'}
                      </h4>
                      {!selectedEraImport ? (
                        <div className="text-center py-8 bg-gray-50 dark:bg-slate-800 rounded-lg">
                          <Download className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                          <p className="text-gray-500">Select an import to view payment details</p>
                        </div>
                      ) : eraLineItemsLoading ? (
                        <p className="text-center py-8">Loading line items...</p>
                      ) : eraLineItems.length === 0 ? (
                        <div className="text-center py-8 bg-gray-50 dark:bg-slate-800 rounded-lg">
                          <p className="text-gray-500">No line items found</p>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[400px] overflow-y-auto">
                          {eraLineItems.map((item: any) => (
                            <div key={item.id} className="p-3 border rounded-lg text-sm">
                              <div className="flex justify-between items-start mb-2">
                                <div>
                                  <span className="font-medium">{item.patientName || 'Unknown Patient'}</span>
                                  {item.cptCode && <span className="ml-2 text-gray-500">({item.cptCode})</span>}
                                </div>
                                <Badge className={
                                  item.matchStatus === 'matched' ? 'bg-green-100 text-green-800' :
                                  item.matchStatus === 'unmatched' ? 'bg-yellow-100 text-yellow-800' :
                                  'bg-red-100 text-red-800'
                                }>
                                  {item.matchStatus}
                                </Badge>
                              </div>
                              <div className="grid grid-cols-3 gap-2 text-xs text-gray-600 dark:text-gray-400">
                                <div>Billed: {formatCurrency(item.billedAmount || 0)}</div>
                                <div>Allowed: {formatCurrency(item.allowedAmount || 0)}</div>
                                <div className="font-medium text-green-600">Paid: {formatCurrency(item.paidAmount || 0)}</div>
                              </div>
                              {item.adjustmentReasonCode && (
                                <div className="mt-1 text-xs text-orange-600">
                                  Adj: {item.adjustmentReasonCode} - {item.adjustmentDescription || ''} ({formatCurrency(item.adjustmentAmount || 0)})
                                </div>
                              )}
                              {item.isPosted && (
                                <Badge className="mt-2 bg-blue-100 text-blue-800">Posted</Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Denial Analysis Tab */}
            <TabsContent value="denial-analysis" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <PieChart className="h-5 w-5 text-red-600" />
                        Denial Pattern Analysis
                      </CardTitle>
                      <CardDescription>
                        Analyze denial trends and get AI-powered insights to reduce claim rejections
                      </CardDescription>
                    </div>
                    <Button
                      onClick={() => getAiInsightsMutation.mutate()}
                      disabled={getAiInsightsMutation.isPending}
                      className="bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700"
                    >
                      <Brain className="h-4 w-4 mr-2" />
                      {getAiInsightsMutation.isPending ? 'Analyzing...' : 'Get AI Insights'}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {denialAnalysisLoading ? (
                    <div className="text-center py-8">Loading denial analysis...</div>
                  ) : !denialAnalysis ? (
                    <div className="text-center py-8 bg-gray-50 dark:bg-slate-800 rounded-lg">
                      <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <p className="text-gray-500">No denial data available</p>
                      <p className="text-sm text-gray-400">Import ERA files or process bill denials to see analysis</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Summary Stats */}
                      <div className="space-y-4">
                        <h4 className="font-medium">Denial Summary</h4>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg">
                            <div className="text-2xl font-bold text-red-600">{denialAnalysis.summary?.totalDenialCount || 0}</div>
                            <div className="text-sm text-gray-600 dark:text-gray-400">Total Denials</div>
                          </div>
                          <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg">
                            <div className="text-2xl font-bold text-red-600">{formatCurrency(denialAnalysis.summary?.totalDenialAmount || 0)}</div>
                            <div className="text-sm text-gray-600 dark:text-gray-400">Denial Amount</div>
                          </div>
                          <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg">
                            <div className="text-2xl font-bold text-orange-600">{denialAnalysis.summary?.denialRate || 0}%</div>
                            <div className="text-sm text-gray-600 dark:text-gray-400">Denial Rate</div>
                          </div>
                          <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg">
                            <div className="text-2xl font-bold text-blue-600">{denialAnalysis.summary?.analyzedBills || 0}</div>
                            <div className="text-sm text-gray-600 dark:text-gray-400">Bills Analyzed</div>
                          </div>
                        </div>

                        {/* Top Denial Reasons */}
                        <h4 className="font-medium mt-6">Top Denial Reasons</h4>
                        {denialAnalysis.topReasons?.length > 0 ? (
                          <div className="space-y-2">
                            {denialAnalysis.topReasons.map((reason: any, idx: number) => (
                              <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
                                <div>
                                  <span className="font-mono text-sm font-medium text-red-600">{reason.code}</span>
                                  <p className="text-xs text-gray-500 truncate max-w-[200px]">
                                    {reason.descriptions?.[0] || 'No description'}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <div className="font-medium">{reason.count}x</div>
                                  <div className="text-xs text-gray-500">{formatCurrency(reason.totalAmount)}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">No denial reasons found</p>
                        )}

                        {/* Top Denied CPT Codes */}
                        <h4 className="font-medium mt-6">Frequently Denied CPT Codes</h4>
                        {denialAnalysis.topCPTs?.length > 0 ? (
                          <div className="space-y-2">
                            {denialAnalysis.topCPTs.slice(0, 5).map((cpt: any, idx: number) => (
                              <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-800 rounded-lg">
                                <span className="font-mono text-sm font-medium text-indigo-600">{cpt.code}</span>
                                <div className="text-right">
                                  <div className="font-medium">{cpt.count}x</div>
                                  <div className="text-xs text-gray-500">{formatCurrency(cpt.totalAmount)}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">No CPT denial data found</p>
                        )}
                      </div>

                      {/* AI Insights */}
                      <div>
                        <h4 className="font-medium mb-4 flex items-center gap-2">
                          <Brain className="h-4 w-4 text-violet-600" />
                          AI-Powered Insights
                        </h4>
                        {!aiInsights ? (
                          <div className="text-center py-8 bg-gradient-to-br from-violet-50 to-indigo-50 dark:from-violet-900/20 dark:to-indigo-900/20 rounded-lg">
                            <Brain className="h-12 w-12 text-violet-300 mx-auto mb-4" />
                            <p className="text-gray-500">Click "Get AI Insights" to analyze denial patterns</p>
                            <p className="text-sm text-gray-400">AI will identify root causes and provide recommendations</p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {/* Summary */}
                            {aiInsights.summary && (
                              <div className="p-4 bg-violet-50 dark:bg-violet-900/20 rounded-lg">
                                <p className="text-sm">{aiInsights.summary}</p>
                              </div>
                            )}

                            {/* Key Patterns */}
                            {aiInsights.keyPatterns?.length > 0 && (
                              <div>
                                <h5 className="text-sm font-medium mb-2">Key Patterns Identified</h5>
                                <div className="space-y-2">
                                  {aiInsights.keyPatterns.map((pattern: any, idx: number) => (
                                    <div key={idx} className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg text-sm">
                                      <div className="font-medium text-orange-700 dark:text-orange-300">{pattern.pattern}</div>
                                      <div className="text-gray-600 dark:text-gray-400 mt-1">{pattern.cause}</div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Recommendations */}
                            {aiInsights.recommendations?.length > 0 && (
                              <div>
                                <h5 className="text-sm font-medium mb-2">Recommendations</h5>
                                <div className="space-y-2">
                                  {aiInsights.recommendations.map((rec: any, idx: number) => (
                                    <div key={idx} className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg text-sm">
                                      <div className="flex items-start gap-2">
                                        <Badge className="bg-green-600 text-white">#{rec.priority || idx + 1}</Badge>
                                        <div>
                                          <div className="font-medium text-green-700 dark:text-green-300">{rec.action}</div>
                                          {rec.expectedImpact && (
                                            <div className="text-gray-600 dark:text-gray-400 mt-1">Impact: {rec.expectedImpact}</div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Estimated Recovery */}
                            {aiInsights.estimatedRecovery && (
                              <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                                <div className="text-sm text-gray-600 dark:text-gray-400">Estimated Revenue Recovery</div>
                                <div className="text-xl font-bold text-blue-600">{aiInsights.estimatedRecovery}</div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Payers Tab */}
            <TabsContent value="payers" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Payer Directory</CardTitle>
                      <CardDescription>Manage claims administrators and insurance carriers</CardDescription>
                    </div>
                    <Button onClick={() => setShowNewPayerDialog(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Add Payer
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {payersLoading ? (
                    <p className="text-center py-8">Loading payers...</p>
                  ) : payers.length === 0 ? (
                    <div className="text-center py-12">
                      <Building2 className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No payers added</h3>
                      <p className="text-gray-500 mb-4">Add claims administrators and insurance carriers to track payment performance</p>
                      <Button onClick={() => setShowNewPayerDialog(true)}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add First Payer
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {payers.map((payer) => (
                        <Card key={payer.id} className="bg-gray-50 dark:bg-slate-800">
                          <CardContent className="pt-6">
                            <h3 className="font-semibold mb-1">{payer.name}</h3>
                            <p className="text-sm text-gray-500 capitalize mb-3">{payer.type?.replace('_', ' ')}</p>
                            <div className="grid grid-cols-2 gap-2 text-sm">
                              <div>
                                <p className="text-gray-500">Billed</p>
                                <p className="font-medium">{formatCurrency(payer.totalBilled || 0)}</p>
                              </div>
                              <div>
                                <p className="text-gray-500">Collected</p>
                                <p className="font-medium text-green-600">{formatCurrency(payer.totalPaid || 0)}</p>
                              </div>
                              <div>
                                <p className="text-gray-500">Avg Days</p>
                                <p className="font-medium">{payer.avgDaysToPay || '-'}</p>
                              </div>
                              <div>
                                <p className="text-gray-500">Rating</p>
                                <p className="font-medium">{payer.paymentRating || '-'}</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tasks Tab */}
            <TabsContent value="tasks" className="space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <ListTodo className="h-5 w-5 text-indigo-600" />
                        Billing Tasks
                      </CardTitle>
                      <CardDescription>Action items and reminders with auto-generation at aging thresholds</CardDescription>
                    </div>
                    <Button
                      onClick={() => generateFollowupsMutation.mutate()}
                      disabled={generateFollowupsMutation.isPending}
                      className="bg-indigo-600 hover:bg-indigo-700"
                    >
                      <Clock className="h-4 w-4 mr-2" />
                      {generateFollowupsMutation.isPending ? 'Generating...' : 'Generate Follow-ups'}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {tasksLoading ? (
                    <p className="text-center py-8">Loading tasks...</p>
                  ) : tasks.length === 0 ? (
                    <div className="text-center py-12">
                      <ListTodo className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No pending tasks</h3>
                      <p className="text-gray-500">Tasks are automatically created for overdue bills and appeals</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {tasks.map((task) => (
                        <div key={task.id} className="flex items-center justify-between p-4 bg-gray-50 dark:bg-slate-800 rounded-lg">
                          <div className="flex items-center gap-4">
                            <div className={`w-2 h-2 rounded-full ${
                              task.priority === 'urgent' ? 'bg-red-500' :
                              task.priority === 'high' ? 'bg-amber-500' :
                              'bg-gray-400'
                            }`} />
                            <div>
                              <p className="font-medium">{task.title}</p>
                              <p className="text-sm text-gray-500">{task.description}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <div className="text-right">
                              <p className="text-sm text-gray-500">Due</p>
                              <p className="font-medium">{formatDate(task.dueDate)}</p>
                            </div>
                            <Button size="sm" variant="outline">Complete</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Analytics Tab - Collection Rate by Payer & Revenue Forecasting */}
            <TabsContent value="analytics" className="space-y-4">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Collection Rate by Payer */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Percent className="h-5 w-5 text-lime-600" />
                      Collection Rate by Payer
                    </CardTitle>
                    <CardDescription>Performance metrics for each insurance payer</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {payerPerformanceLoading ? (
                      <p className="text-center py-8">Loading payer analytics...</p>
                    ) : !payerPerformance?.payerPerformance?.length ? (
                      <div className="text-center py-12">
                        <Percent className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No payer data</h3>
                        <p className="text-gray-500">Submit bills to see payer performance</p>
                      </div>
                    ) : (
                      <>
                        {/* Summary */}
                        <div className="grid grid-cols-2 gap-4 mb-6 p-4 bg-lime-50 dark:bg-lime-900/20 rounded-lg">
                          <div className="text-center">
                            <p className="text-3xl font-bold text-lime-600">{payerPerformance.summary.avgCollectionRate}%</p>
                            <p className="text-sm text-gray-500">Avg Collection Rate</p>
                          </div>
                          <div className="text-center">
                            <p className="text-3xl font-bold text-red-500">{payerPerformance.summary.avgDenialRate}%</p>
                            <p className="text-sm text-gray-500">Avg Denial Rate</p>
                          </div>
                        </div>
                        {/* Payer Table */}
                        <div className="space-y-3 max-h-[400px] overflow-y-auto">
                          {payerPerformance.payerPerformance.map((payer: any, idx: number) => (
                            <div key={idx} className="p-4 bg-gray-50 dark:bg-slate-800 rounded-lg">
                              <div className="flex items-center justify-between mb-2">
                                <p className="font-medium">{payer.payerName}</p>
                                <span className={`px-2 py-1 text-xs rounded-full ${
                                  payer.collectionRate >= 80 ? 'bg-green-100 text-green-700' :
                                  payer.collectionRate >= 60 ? 'bg-amber-100 text-amber-700' :
                                  'bg-red-100 text-red-700'
                                }`}>
                                  {payer.collectionRate.toFixed(1)}% collected
                                </span>
                              </div>
                              <div className="grid grid-cols-4 gap-2 text-sm">
                                <div>
                                  <p className="text-gray-500">Billed</p>
                                  <p className="font-medium">${payer.totalBilled.toLocaleString()}</p>
                                </div>
                                <div>
                                  <p className="text-gray-500">Paid</p>
                                  <p className="font-medium text-green-600">${payer.totalPaid.toLocaleString()}</p>
                                </div>
                                <div>
                                  <p className="text-gray-500">Bills</p>
                                  <p className="font-medium">{payer.billCount}</p>
                                </div>
                                <div>
                                  <p className="text-gray-500">Avg Days</p>
                                  <p className="font-medium">{payer.avgDaysToPay || '-'}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>

                {/* Revenue Forecasting */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-violet-600" />
                      Revenue Forecast
                    </CardTitle>
                    <CardDescription>Projected collections based on aging buckets and historical data</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {revenueForecastLoading ? (
                      <p className="text-center py-8">Loading forecast...</p>
                    ) : !revenueForecast ? (
                      <div className="text-center py-12">
                        <TrendingUp className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No forecast data</h3>
                        <p className="text-gray-500">Submit bills to generate forecast</p>
                      </div>
                    ) : (
                      <>
                        {/* Total Outstanding */}
                        <div className="p-4 bg-violet-50 dark:bg-violet-900/20 rounded-lg mb-6">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-gray-600 dark:text-gray-300">Total Outstanding</span>
                            <span className="text-2xl font-bold">${revenueForecast.currentOutstanding.total.toLocaleString()}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-gray-600 dark:text-gray-300">Expected Collection</span>
                            <span className="text-2xl font-bold text-violet-600">
                              ${Math.round(revenueForecast.currentOutstanding.expectedCollection).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-sm text-gray-500 mt-2">
                            {revenueForecast.currentOutstanding.overallProbability}% probability based on aging
                          </p>
                        </div>

                        {/* Aging Buckets */}
                        <div className="space-y-3 mb-6">
                          <h4 className="font-medium text-gray-700 dark:text-gray-300">Aging Analysis</h4>
                          {[
                            { label: '0-30 Days', key: 'current', color: 'bg-green-500' },
                            { label: '30-60 Days', key: 'days30_60', color: 'bg-lime-500' },
                            { label: '60-90 Days', key: 'days60_90', color: 'bg-amber-500' },
                            { label: '90+ Days', key: 'over90', color: 'bg-red-500' },
                          ].map(({ label, key, color }) => (
                            <div key={key} className="flex items-center gap-4">
                              <div className={`w-3 h-3 rounded-full ${color}`} />
                              <div className="flex-1">
                                <div className="flex justify-between text-sm">
                                  <span>{label}</span>
                                  <span className="font-medium">
                                    ${revenueForecast.agingForecast[key].amount.toLocaleString()}
                                  </span>
                                </div>
                                <div className="flex justify-between text-xs text-gray-500">
                                  <span>{(revenueForecast.agingForecast[key].probability * 100)}% probability</span>
                                  <span className="text-green-600">
                                    Expected: ${Math.round(revenueForecast.agingForecast[key].expectedCollection).toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Monthly Projection */}
                        <div className="p-4 bg-gray-50 dark:bg-slate-800 rounded-lg">
                          <h4 className="font-medium mb-3">Monthly Projection</h4>
                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <p className="text-gray-500">Avg Monthly Billed</p>
                              <p className="font-medium">${revenueForecast.monthlyProjection.avgMonthlyBilled.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-gray-500">Avg Monthly Collected</p>
                              <p className="font-medium text-green-600">${revenueForecast.monthlyProjection.avgMonthlyCollected.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-gray-500">Next 30 Days</p>
                              <p className="font-medium text-violet-600">${revenueForecast.monthlyProjection.projectedNext30Days.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-gray-500">Next 90 Days</p>
                              <p className="font-medium text-violet-600">${revenueForecast.monthlyProjection.projectedNext90Days.toLocaleString()}</p>
                            </div>
                          </div>
                          <p className="text-xs text-gray-500 mt-3">
                            Historical collection rate: {revenueForecast.monthlyProjection.historicalCollectionRate}%
                          </p>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>

          {/* Second Review Dialog */}
          <Dialog open={showSecondReviewDialog} onOpenChange={setShowSecondReviewDialog}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-violet-600" />
                  Create Second Review Request
                </DialogTitle>
                <DialogDescription>
                  Request a second review for underpaid bills within 90 days of the Explanation of Review (EOR)
                </DialogDescription>
              </DialogHeader>
              {selectedBillForReview && (
                <div className="space-y-4 py-4">
                  <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
                    <h4 className="font-medium mb-2">Bill Details</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>Bill #: <span className="font-medium">{selectedBillForReview.billNumber}</span></div>
                      <div>DOS: <span className="font-medium">{formatDate(selectedBillForReview.dateOfService)}</span></div>
                      <div>Billed: <span className="font-medium text-indigo-600">{formatCurrency(selectedBillForReview.totalCharged || 0)}</span></div>
                      <div>Paid: <span className="font-medium text-green-600">{formatCurrency(selectedBillForReview.totalPaid || 0)}</span></div>
                      <div className="col-span-2">
                        Disputed Amount: <span className="font-bold text-violet-600">
                          {formatCurrency((selectedBillForReview.totalCharged || 0) - (selectedBillForReview.totalPaid || 0))}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <Label>Reason for Second Review</Label>
                    <Select value={reviewReason} onValueChange={setReviewReason}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fee_schedule_discrepancy">Fee Schedule Discrepancy (OMFS)</SelectItem>
                        <SelectItem value="incorrect_modifier">Incorrect Modifier Application</SelectItem>
                        <SelectItem value="missing_units">Missing or Incorrect Units</SelectItem>
                        <SelectItem value="bundling_dispute">Incorrect Bundling/Unbundling</SelectItem>
                        <SelectItem value="medical_necessity">Medical Necessity Dispute</SelectItem>
                        <SelectItem value="duplicate_denial">Improper Duplicate Denial</SelectItem>
                        <SelectItem value="timely_filing">Timely Filing Dispute</SelectItem>
                        <SelectItem value="authorization_issue">Authorization Issue</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Detailed Explanation</Label>
                    <Textarea
                      placeholder="Explain why you believe this bill was underpaid. Reference specific CPT codes, OMFS rates, or other supporting information..."
                      value={reviewDescription}
                      onChange={(e) => setReviewDescription(e.target.value)}
                      className="min-h-[100px]"
                    />
                    <p className="text-xs text-gray-500 mt-1">Minimum 10 characters required</p>
                  </div>

                  <div>
                    <Label>Explanation of Review (EOR) Date</Label>
                    <Input
                      type="date"
                      value={eorDate}
                      onChange={(e) => setEorDate(e.target.value)}
                      max={new Date().toISOString().split('T')[0]}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Date you received the EOR from the claims administrator. Deadline is 90 days from this date.
                    </p>
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <Button variant="outline" onClick={() => {
                      setShowSecondReviewDialog(false);
                      setSelectedBillForReview(null);
                      setReviewDescription("");
                      setEorDate("");
                    }}>
                      Cancel
                    </Button>
                    <Button 
                      onClick={() => {
                        if (selectedBillForReview && reviewDescription.length >= 10) {
                          createSecondReviewMutation.mutate({
                            billId: selectedBillForReview.id,
                            reviewReason,
                            reasonDescription: reviewDescription,
                            originalEorDate: eorDate || undefined,
                          });
                        }
                      }}
                      disabled={reviewDescription.length < 10 || createSecondReviewMutation.isPending}
                      className="bg-violet-600 hover:bg-violet-700"
                    >
                      {createSecondReviewMutation.isPending ? 'Creating...' : 'Create Second Review'}
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>

          {/* Create New Bill Dialog */}
          <Dialog open={showCreateBillDialog} onOpenChange={setShowCreateBillDialog}>
            <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Plus className="h-5 w-5 text-indigo-600" />
                  Create New Bill
                </DialogTitle>
                <DialogDescription>
                  Create a bill from a SOAP note or manually enter billing codes
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Patient</Label>
                    <Select value={selectedPatientForBill} onValueChange={(val) => {
                      setSelectedPatientForBill(val);
                      setSelectedSoapNoteForBill("");
                      setBillCptCodes([]);
                      setBillIcdCodes([]);
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select patient" />
                      </SelectTrigger>
                      <SelectContent>
                        {patients.map((p: any) => (
                          <SelectItem key={p.id} value={p.id}>{p.name} (MRN: {p.mrn})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Date of Service</Label>
                    <Input type="date" value={billDateOfService} onChange={(e) => setBillDateOfService(e.target.value)} />
                  </div>
                </div>

                {selectedPatientForBill && (
                  <div className="space-y-2">
                    <Label>SOAP Note (optional - auto-populates codes)</Label>
                    <Select value={selectedSoapNoteForBill} onValueChange={(val) => {
                      setSelectedSoapNoteForBill(val);
                      const note = patientSoapNotes.find((n: any) => n.id === val);
                      if (note) {
                        const cptArr = (note.cptCodes || []).map((code: string) => ({
                          code,
                          description: '',
                          units: 1,
                          chargeAmount: 0,
                          allowedAmount: 0,
                        }));
                        setBillCptCodes(cptArr.length > 0 ? cptArr : [{ code: '', description: '', units: 1, chargeAmount: 0, allowedAmount: 0 }]);
                        const icdArr = note.primaryDiagnosis
                          ? [note.primaryDiagnosis, ...(note.secondaryDiagnoses || [])]
                          : (note.secondaryDiagnoses || []);
                        setBillIcdCodes(icdArr);
                        if (note.createdAt) {
                          setBillDateOfService(new Date(note.createdAt).toISOString().split('T')[0]);
                        }
                      }
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select SOAP note" />
                      </SelectTrigger>
                      <SelectContent>
                        {patientSoapNotes.map((note: any) => (
                          <SelectItem key={note.id} value={note.id}>
                            {note.title || `Note ${formatDate(note.createdAt)}`} - {note.status}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">CPT Codes</Label>
                    <Button size="sm" variant="outline" onClick={() => setBillCptCodes([...billCptCodes, { code: '', description: '', units: 1, chargeAmount: 0, allowedAmount: 0 }])}>
                      <Plus className="h-3 w-3 mr-1" /> Add CPT
                    </Button>
                  </div>
                  {billCptCodes.map((cpt, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-2">
                        <Label className="text-xs">Code</Label>
                        <Input value={cpt.code} onChange={(e) => {
                          const updated = [...billCptCodes];
                          updated[idx] = { ...updated[idx], code: e.target.value };
                          setBillCptCodes(updated);
                        }} placeholder="99213" />
                      </div>
                      <div className="col-span-4">
                        <Label className="text-xs">Description</Label>
                        <Input value={cpt.description} onChange={(e) => {
                          const updated = [...billCptCodes];
                          updated[idx] = { ...updated[idx], description: e.target.value };
                          setBillCptCodes(updated);
                        }} placeholder="Office visit" />
                      </div>
                      <div className="col-span-1">
                        <Label className="text-xs">Units</Label>
                        <Input type="number" min={1} value={cpt.units} onChange={(e) => {
                          const updated = [...billCptCodes];
                          updated[idx] = { ...updated[idx], units: parseInt(e.target.value) || 1 };
                          setBillCptCodes(updated);
                        }} />
                      </div>
                      <div className="col-span-2">
                        <Label className="text-xs">Charge ($)</Label>
                        <Input type="number" min={0} step="0.01" value={cpt.chargeAmount} onChange={(e) => {
                          const updated = [...billCptCodes];
                          updated[idx] = { ...updated[idx], chargeAmount: parseFloat(e.target.value) || 0 };
                          setBillCptCodes(updated);
                        }} />
                      </div>
                      <div className="col-span-2">
                        <Label className="text-xs">Allowed ($)</Label>
                        <Input type="number" min={0} step="0.01" value={cpt.allowedAmount} onChange={(e) => {
                          const updated = [...billCptCodes];
                          updated[idx] = { ...updated[idx], allowedAmount: parseFloat(e.target.value) || 0 };
                          setBillCptCodes(updated);
                        }} />
                      </div>
                      <div className="col-span-1">
                        <Button size="sm" variant="ghost" className="text-red-500" onClick={() => {
                          setBillCptCodes(billCptCodes.filter((_, i) => i !== idx));
                        }}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {billCptCodes.length > 0 && (
                    <div className="text-right text-sm font-medium">
                      Total Charged: {formatCurrency(billCptCodes.reduce((sum, c) => sum + (c.chargeAmount * c.units), 0))}
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">ICD-10 Codes</Label>
                    <Button size="sm" variant="outline" onClick={() => setBillIcdCodes([...billIcdCodes, ''])}>
                      <Plus className="h-3 w-3 mr-1" /> Add ICD
                    </Button>
                  </div>
                  {billIcdCodes.map((icd, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <Input value={icd} onChange={(e) => {
                        const updated = [...billIcdCodes];
                        updated[idx] = e.target.value;
                        setBillIcdCodes(updated);
                      }} placeholder="M54.5" className="flex-1" />
                      <Button size="sm" variant="ghost" className="text-red-500" onClick={() => {
                        setBillIcdCodes(billIcdCodes.filter((_, i) => i !== idx));
                      }}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t">
                  <Button variant="outline" onClick={() => {
                    setShowCreateBillDialog(false);
                    setSelectedPatientForBill("");
                    setSelectedSoapNoteForBill("");
                    setBillCptCodes([]);
                    setBillIcdCodes([]);
                    setBillDateOfService("");
                  }}>
                    Cancel
                  </Button>
                  {selectedSoapNoteForBill && (
                    <Button
                      onClick={() => createBillFromSoapMutation.mutate()}
                      disabled={createBillFromSoapMutation.isPending}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      {createBillFromSoapMutation.isPending ? 'Creating...' : 'Create from SOAP Note'}
                    </Button>
                  )}
                  <Button
                    onClick={() => createManualBillMutation.mutate()}
                    disabled={!selectedPatientForBill || billCptCodes.length === 0 || createManualBillMutation.isPending}
                    className="bg-indigo-600 hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {createManualBillMutation.isPending ? 'Creating...' : 'Create Manual Bill'}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Bill Detail Dialog */}
          <Dialog open={showBillDetailDialog} onOpenChange={setShowBillDetailDialog}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Eye className="h-5 w-5 text-indigo-600" />
                  Bill Details
                </DialogTitle>
                <DialogDescription>
                  {selectedBillDetail?.billNumber || 'Bill details'}
                </DialogDescription>
              </DialogHeader>
              {selectedBillDetail && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-xs text-gray-500">Bill Number</Label>
                      <p className="font-semibold">{selectedBillDetail.billNumber}</p>
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">Status</Label>
                      <div>{getStatusBadge(selectedBillDetail.status)}</div>
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">Date of Service</Label>
                      <p>{formatDate(selectedBillDetail.dateOfService)}</p>
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">Patient</Label>
                      <p>{patients.find((p: any) => p.id === selectedBillDetail.patientId)?.name || 'Unknown'}</p>
                    </div>
                  </div>

                  {selectedBillDetail.cptCodes && (selectedBillDetail.cptCodes as any[]).length > 0 && (
                    <div>
                      <Label className="text-base font-semibold mb-2 block">CPT Codes</Label>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2 px-2">Code</th>
                            <th className="text-left py-2 px-2">Description</th>
                            <th className="text-right py-2 px-2">Units</th>
                            <th className="text-right py-2 px-2">Charge</th>
                            <th className="text-right py-2 px-2">Allowed</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(selectedBillDetail.cptCodes as any[]).map((cpt: any, idx: number) => (
                            <tr key={idx} className="border-b">
                              <td className="py-2 px-2 font-mono">{typeof cpt === 'string' ? cpt : cpt.code}</td>
                              <td className="py-2 px-2">{typeof cpt === 'string' ? '' : (cpt.description || '-')}</td>
                              <td className="py-2 px-2 text-right">{typeof cpt === 'string' ? 1 : (cpt.units || 1)}</td>
                              <td className="py-2 px-2 text-right">{typeof cpt === 'string' ? '-' : formatCurrency(cpt.chargeAmount || 0)}</td>
                              <td className="py-2 px-2 text-right">{typeof cpt === 'string' ? '-' : formatCurrency(cpt.allowedAmount || 0)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {selectedBillDetail.icdCodes && (selectedBillDetail.icdCodes as any[]).length > 0 && (
                    <div>
                      <Label className="text-base font-semibold mb-2 block">ICD-10 Codes</Label>
                      <div className="flex flex-wrap gap-2">
                        {(selectedBillDetail.icdCodes as any[]).map((icd: string, idx: number) => (
                          <Badge key={idx} variant="outline" className="font-mono">{icd}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  <Card>
                    <CardContent className="pt-4">
                      <div className="grid grid-cols-4 gap-4 text-center">
                        <div>
                          <p className="text-xs text-gray-500">Charged</p>
                          <p className="text-lg font-bold">{formatCurrency(selectedBillDetail.totalCharged || 0)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Allowed</p>
                          <p className="text-lg font-bold">{formatCurrency(selectedBillDetail.totalAllowed || 0)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Paid</p>
                          <p className="text-lg font-bold text-green-600">{formatCurrency(selectedBillDetail.totalPaid || 0)}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Balance</p>
                          <p className="text-lg font-bold text-amber-600">{formatCurrency(selectedBillDetail.balanceDue || 0)}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {selectedBillDetail.status === 'denied' && (
                    <Card className="border-red-300 bg-red-50 dark:bg-red-950/20 dark:border-red-800">
                      <CardContent className="pt-4">
                        <div className="flex items-start gap-3">
                          <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
                          <div className="space-y-2 flex-1">
                            <p className="font-semibold text-red-800 dark:text-red-300">Claim Denied - Required Documentation Check</p>
                            <p className="text-sm text-red-700 dark:text-red-400">
                              The following documents are required for the appeals process. Missing items will trigger an automatic alert to the referral source.
                            </p>
                            <div className="space-y-1 mt-2">
                              {[
                                { label: 'Denial Letter', check: billDocuments.some((d: any) => { const t = ((d.documentType || '') + ' ' + (d.documentName || '')).toLowerCase(); return t.includes('denial') && (t.includes('letter') || t.includes('correspondence') || t.includes('denial_letter')); }) },
                                { label: 'Claim Number', check: !!selectedBillDetail.claimNumber },
                                { label: 'Application of Adjudication (EOB/EOR)', check: billDocuments.some((d: any) => { const t = ((d.documentType || '') + ' ' + (d.documentName || '')).toLowerCase(); return t.includes('adjudication') || t.includes('eob') || t.includes('eor') || t.includes('explanation'); }) },
                              ].map((item) => (
                                <div key={item.label} className="flex items-center gap-2 text-sm">
                                  {item.check ? (
                                    <CheckCircle className="h-4 w-4 text-green-600" />
                                  ) : (
                                    <AlertCircle className="h-4 w-4 text-red-500" />
                                  )}
                                  <span className={item.check ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400 font-medium'}>
                                    {item.label} {item.check ? '- On file' : '- MISSING'}
                                  </span>
                                </div>
                              ))}
                            </div>
                            {selectedBillDetail.denialReason && (
                              <p className="text-sm text-red-600 dark:text-red-400 mt-2">
                                <span className="font-medium">Denial Reason:</span> {selectedBillDetail.denialReason}
                              </p>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Attached Medical Records */}
                  <div>
                    <Label className="text-base font-semibold mb-3 block flex items-center gap-2">
                      <Paperclip className="h-4 w-4 text-indigo-600" />
                      Attached Medical Records
                    </Label>
                    {billDocsLoading ? (
                      <p className="text-sm text-gray-500">Loading documents...</p>
                    ) : billDocuments.length === 0 ? (
                      <p className="text-sm text-gray-400 italic">No documents attached yet. Attach records below to support this claim.</p>
                    ) : (
                      <div className="space-y-2 mb-3">
                        {billDocuments.map((doc: any) => (
                          <div key={doc.id} className="flex items-center justify-between p-2 bg-indigo-50 border border-indigo-200 rounded-lg">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-indigo-600" />
                              <div>
                                <p className="text-sm font-medium">{doc.documentName}</p>
                                <p className="text-xs text-gray-500">{doc.documentType?.replace(/_/g, ' ')} {doc.description ? `- ${doc.description}` : ''}</p>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-red-500 hover:bg-red-50"
                              onClick={() => removeDocumentMutation.mutate(doc.id)}
                              disabled={removeDocumentMutation.isPending}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Available Records to Attach */}
                    <div className="border rounded-lg p-3 bg-gray-50 space-y-3">
                      <p className="text-sm font-medium text-gray-700">Attach Patient Records:</p>
                      
                      {/* SOAP Notes */}
                      {billPatientSoapNotes.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500 mb-1 uppercase tracking-wide">SOAP Notes</p>
                          <div className="space-y-1">
                            {billPatientSoapNotes.map((note: any) => (
                              <div key={note.id} className="flex items-center justify-between p-2 bg-white rounded border">
                                <div className="flex items-center gap-2">
                                  <FileText className="h-3 w-3 text-blue-500" />
                                  <span className="text-sm">{note.title || `SOAP Note - ${formatDate(note.createdAt)}`}</span>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  disabled={attachDocumentMutation.isPending || billDocuments.some((d: any) => d.fileName === `soap_note_${note.id}.pdf`)}
                                  onClick={() => attachDocumentMutation.mutate({
                                    billId: selectedBillDetail.id,
                                    documentType: 'medical_record',
                                    documentName: note.title || `SOAP Note - ${formatDate(note.createdAt)}`,
                                    fileName: `soap_note_${note.id}.pdf`,
                                    description: `SOAP Note ID: ${note.id}`,
                                  })}
                                >
                                  {billDocuments.some((d: any) => d.fileName === `soap_note_${note.id}.pdf`) ? 'Attached' : 'Attach'}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* RFA Forms */}
                      {billPatientRfas.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500 mb-1 uppercase tracking-wide">RFA / Authorization Forms</p>
                          <div className="space-y-1">
                            {billPatientRfas.map((rfa: any) => (
                              <div key={rfa.id} className="flex items-center justify-between p-2 bg-white rounded border">
                                <div className="flex items-center gap-2">
                                  <FileCheck className="h-3 w-3 text-green-500" />
                                  <span className="text-sm">{rfa.formType || 'RFA'} - {formatDate(rfa.createdAt)}</span>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  disabled={attachDocumentMutation.isPending || billDocuments.some((d: any) => d.fileName === `rfa_${rfa.id}.pdf`)}
                                  onClick={() => attachDocumentMutation.mutate({
                                    billId: selectedBillDetail.id,
                                    documentType: 'authorization',
                                    documentName: `${rfa.formType || 'RFA'} - ${formatDate(rfa.createdAt)}`,
                                    fileName: `rfa_${rfa.id}.pdf`,
                                    description: `RFA ID: ${rfa.id}`,
                                  })}
                                >
                                  {billDocuments.some((d: any) => d.fileName === `rfa_${rfa.id}.pdf`) ? 'Attached' : 'Attach'}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Medical Records */}
                      {billPatientMedRecords.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500 mb-1 uppercase tracking-wide">Uploaded Medical Records</p>
                          <div className="space-y-1">
                            {billPatientMedRecords.map((rec: any) => (
                              <div key={rec.id} className="flex items-center justify-between p-2 bg-white rounded border">
                                <div className="flex items-center gap-2">
                                  <Upload className="h-3 w-3 text-purple-500" />
                                  <span className="text-sm">{rec.fileName || rec.title || 'Medical Record'}</span>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  disabled={attachDocumentMutation.isPending || billDocuments.some((d: any) => d.fileName === (rec.fileName || `record_${rec.id}.pdf`))}
                                  onClick={() => attachDocumentMutation.mutate({
                                    billId: selectedBillDetail.id,
                                    documentType: 'medical_record',
                                    documentName: rec.fileName || rec.title || 'Medical Record',
                                    fileName: rec.fileName || `record_${rec.id}.pdf`,
                                    description: `Record ID: ${rec.id}`,
                                  })}
                                >
                                  {billDocuments.some((d: any) => d.fileName === (rec.fileName || `record_${rec.id}.pdf`)) ? 'Attached' : 'Attach'}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Imaging Studies */}
                      {billPatientImaging.length > 0 && (
                        <div>
                          <p className="text-xs text-gray-500 mb-1 uppercase tracking-wide">Imaging Studies</p>
                          <div className="space-y-1">
                            {billPatientImaging.map((study: any) => (
                              <div key={study.id} className="flex items-center justify-between p-2 bg-white rounded border">
                                <div className="flex items-center gap-2">
                                  <Target className="h-3 w-3 text-teal-500" />
                                  <span className="text-sm">{study.description || study.modality || 'Imaging Study'} - {formatDate(study.studyDate || study.createdAt)}</span>
                                </div>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  disabled={attachDocumentMutation.isPending || billDocuments.some((d: any) => d.fileName === `imaging_${study.id}.dcm`)}
                                  onClick={() => attachDocumentMutation.mutate({
                                    billId: selectedBillDetail.id,
                                    documentType: 'imaging',
                                    documentName: `${study.description || study.modality || 'Imaging'} - ${formatDate(study.studyDate || study.createdAt)}`,
                                    fileName: `imaging_${study.id}.dcm`,
                                    description: `Study ID: ${study.id}`,
                                  })}
                                >
                                  {billDocuments.some((d: any) => d.fileName === `imaging_${study.id}.dcm`) ? 'Attached' : 'Attach'}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {billPatientSoapNotes.length === 0 && billPatientRfas.length === 0 && billPatientMedRecords.length === 0 && billPatientImaging.length === 0 && (
                        <p className="text-sm text-gray-400 italic text-center py-2">No patient records available to attach</p>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-4 border-t">
                    <Button variant="outline" onClick={() => setShowBillDetailDialog(false)}>
                      Close
                    </Button>
                    {(selectedBillDetail.status === 'draft' || selectedBillDetail.status === 'pending') && (
                      <Button
                        className="bg-indigo-600 hover:bg-indigo-700"
                        onClick={() => {
                          submitElectronicallyMutation.mutate(selectedBillDetail.id);
                          setShowBillDetailDialog(false);
                        }}
                      >
                        <Send className="h-4 w-4 mr-2" />
                        e-Submit
                      </Button>
                    )}
                    {(selectedBillDetail.status === 'submitted' || selectedBillDetail.status === 'partial') && (
                      <>
                        <Button
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => {
                            updateBillMutation.mutate({ id: selectedBillDetail.id, updates: { status: 'paid', totalPaid: selectedBillDetail.totalCharged, balanceDue: 0 } });
                            setShowBillDetailDialog(false);
                          }}
                        >
                          <CheckCircle className="h-4 w-4 mr-2" />
                          Mark as Paid
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => {
                            updateBillMutation.mutate({ 
                              id: selectedBillDetail.id, 
                              updates: { 
                                status: 'denied',
                                denialDate: new Date().toISOString(),
                              } 
                            });
                            setShowBillDetailDialog(false);
                          }}
                        >
                          <AlertTriangle className="h-4 w-4 mr-2" />
                          Mark as Denied
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}
