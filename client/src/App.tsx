import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { PatientProvider } from "@/contexts/PatientContext";
import Home from "@/pages/home";
import PatientSelection from "@/pages/patient-selection";
import PatientSummary from "@/pages/patient-summary";
import Dashboard from "@/pages/dashboard-optimized";
import PatientNotes from "@/pages/patient-notes";
import Templates from "@/pages/templates";
import Export from "@/pages/export";
import Settings from "@/pages/settings";
import ClinicSettings from "@/pages/clinic-settings";
import ComplianceDashboard from "@/pages/compliance-dashboard";
import Login from "@/pages/login";
import Signup from "@/pages/signup";
import ForgotPassword from "@/pages/forgot-password";
import Features from "@/pages/features";
import Demo from "@/pages/demo";
import NotFound from "@/pages/not-found";
import PricingPage from "@/pages/pricing";
import AccountPage from "@/pages/account";
import ContractManagement from "@/pages/contract-management";
import ContractAcceptance from "@/pages/contract-acceptance";
import NotificationSettings from "@/pages/notification-settings";
import CareTeamPage from "@/pages/care-team";
import SharedPatientsPage from "@/pages/shared-patients";
import AnalyticsDashboard from "@/pages/analytics-dashboard";
import SchedulingPage from "@/pages/scheduling";
import PatientIntakesPage from "@/pages/patient-intakes";
import BillingDashboard from "@/pages/billing";
import LibraryPage from "@/pages/library";
import TelehealthPage from "@/pages/telehealth";
import CheckinPage from "@/pages/checkin";
import CopyrightFooter from "@/components/copyright-footer";
import { AIAssistant } from "@/components/ai-assistant";

import SubscriptionSuccessPage from "@/pages/subscription-success";
import SubscriptionCanceledPage from "@/pages/subscription-canceled";

function Router() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [location] = useLocation();

  if (location === '/checkin') {
    return <CheckinPage />;
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-600">Loading OrthoPal AI...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Signup} />
        <Route path="/contract-acceptance" component={ContractAcceptance} />
        <Route path="/forgot-password" component={ForgotPassword} />
        <Route path="/features" component={Features} />
        <Route path="/demo" component={Demo} />
        <Route path="/">
          <Redirect to="/features" />
        </Route>
        <Route>
          <Redirect to="/features" />
        </Route>
      </Switch>
    );
  }

  // If the user is authenticated but not subscribed, and not on the pricing page, redirect them.
  if (user && user.subscriptionStatus !== 'pro' && location !== '/pricing') {
    return <Redirect to="/pricing" />;
  }

  return (
    <>
      <Switch>
        <Route path="/" component={PatientSelection} />
        <Route path="/patient-summary" component={PatientSummary} />
        <Route path="/home" component={Home} />
        <Route path="/transcription" component={Dashboard} />
        <Route path="/live-transcription" component={Dashboard} />
        <Route path="/dashboard" component={Dashboard} />
        <Route path="/patients" component={PatientNotes} />
        <Route path="/templates" component={Templates} />
        <Route path="/export" component={Export} />
        <Route path="/settings" component={Settings} />
        <Route path="/clinic-settings" component={ClinicSettings} />
        <Route path="/notification-settings" component={NotificationSettings} />
        <Route path="/care-team" component={CareTeamPage} />
        <Route path="/shared-patients" component={SharedPatientsPage} />
        <Route path="/analytics" component={AnalyticsDashboard} />
        <Route path="/scheduling" component={SchedulingPage} />
        <Route path="/patient-intakes" component={PatientIntakesPage} />
        <Route path="/compliance" component={ComplianceDashboard} />
        <Route path="/billing" component={BillingDashboard} />
        <Route path="/telehealth" component={TelehealthPage} />
        <Route path="/library" component={LibraryPage} />
        <Route path="/demo" component={Demo} />
        <Route path="/pricing" component={PricingPage} />
        <Route path="/account" component={AccountPage} />
        <Route path="/contracts" component={ContractManagement} />
        <Route path="/subscription-success" component={SubscriptionSuccessPage} />
        <Route path="/subscription-canceled" component={SubscriptionCanceledPage} />
        <Route component={NotFound} />
      </Switch>
      <AIAssistant />
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PatientProvider>
          <ThemeProvider defaultTheme="system" storageKey="orthomate-ui-theme">
            <TooltipProvider>
              <Toaster />
              <Router />
              <CopyrightFooter />
            </TooltipProvider>
          </ThemeProvider>
        </PatientProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
