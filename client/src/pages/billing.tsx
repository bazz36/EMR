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
  Calculator,
  RefreshCw,
  BarChart3,
  ListTodo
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/billing/bills'] });
      queryClient.invalidateQueries({ queryKey: ['/api/billing/stats'] });
      toast({ title: "Bill updated successfully" });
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
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                <DollarSign className="h-8 w-8 text-indigo-600" />
                Billing Agent
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                Automate workers' comp billing, track payments, and manage appeals
              </p>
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
              <TabsTrigger value="payers" className="data-[state=active]:bg-indigo-100 dark:data-[state=active]:bg-indigo-900">
                <Building2 className="h-4 w-4 mr-2" />
                Payers ({payers.length})
              </TabsTrigger>
              <TabsTrigger value="tasks" className="data-[state=active]:bg-indigo-100 dark:data-[state=active]:bg-indigo-900">
                <ListTodo className="h-4 w-4 mr-2" />
                Tasks ({tasks.length})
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
                      <CardTitle>All Bills</CardTitle>
                      <CardDescription>Manage your workers' comp bills</CardDescription>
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
                                  {/* Second Review button for underpaid bills */}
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
                      <CardTitle>Billing Tasks</CardTitle>
                      <CardDescription>Action items and reminders</CardDescription>
                    </div>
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
        </div>
      </div>
    </div>
  );
}
