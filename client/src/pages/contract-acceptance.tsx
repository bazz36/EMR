import { useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ContractAcceptanceFlow } from "@/components/contract-acceptance-flow";
import { Stethoscope, CheckCircle2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ContractAcceptance() {
  const [, setLocation] = useLocation();
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState(false);

  // Get userId from query params
  const params = new URLSearchParams(window.location.search);
  const userId = params.get('userId');

  if (!userId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Invalid Request</CardTitle>
            <CardDescription>No user ID provided</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setLocation("/login")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleAllContractsAccepted = async () => {
    try {
      // Activate the account
      const response = await fetch('/api/auth/activate-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to activate account');
      }

      setSuccess(true);
      
      // Redirect to login after 2 seconds
      setTimeout(() => {
        setLocation('/login');
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Failed to activate account');
    }
  };

  const handleError = (errorMsg: string) => {
    setError(errorMsg);
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4">
        <Card className="max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 p-4 bg-green-100 dark:bg-green-900/20 rounded-full w-fit">
              <CheckCircle2 className="h-12 w-12 text-green-600 dark:text-green-400" />
            </div>
            <CardTitle className="text-2xl text-green-600 dark:text-green-400">Account Activated!</CardTitle>
            <CardDescription>
              Your account has been successfully activated. Redirecting to login...
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-r from-teal-400/10 to-blue-400/10 rounded-full blur-3xl animate-spin-slow float-animation"></div>
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-r from-purple-400/10 to-indigo-400/10 rounded-full blur-3xl animate-reverse-spin float-animation float-delay-2"></div>
      </div>
      
      <div className="w-full max-w-6xl space-y-6 relative z-10">
        {/* Logo and Brand */}
        <div className="text-center slide-in-up">
          <div className="flex justify-center items-center space-x-4 mb-6">
            <div className="p-4 bg-gradient-to-br from-teal-500 to-teal-700 rounded-2xl shadow-xl pulse-enhanced float-animation glow-effect">
              <Stethoscope className="h-10 w-10 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-teal-600 to-teal-800 dark:from-teal-400 dark:to-teal-600 bg-clip-text text-transparent gradient-text">
                OrthoPal AI Pro (Beta)
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">Complete Account Setup</p>
            </div>
          </div>
        </div>

        <Card className="border-0 shadow-xl glass-card">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-semibold text-gray-900 dark:text-gray-100">
              Contract Acceptance Required
            </CardTitle>
            <CardDescription className="text-gray-600 dark:text-gray-400">
              Please review and accept the required legal agreements to activate your account
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <ContractAcceptanceFlow
              userId={userId}
              onAllContractsAccepted={handleAllContractsAccepted}
              onError={handleError}
              isPilotUser={false}
            />
          </CardContent>
        </Card>

        <div className="text-center">
          <Button
            variant="ghost"
            onClick={() => setLocation("/login")}
            className="text-sm"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Login
          </Button>
        </div>
      </div>
    </div>
  );
}
