import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth, type SignupRequest } from "@/hooks/useAuth";
import { signupSchema } from "@shared/schema";
import { ContractAcceptanceFlow } from "@/components/contract-acceptance-flow";
import { Eye, EyeOff, UserPlus, Stethoscope, CheckCircle2, ArrowLeft } from "lucide-react";

type SignupStep = 'details' | 'contracts' | 'complete';

export default function Signup() {
  const [, setLocation] = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string>("");
  const [currentStep, setCurrentStep] = useState<SignupStep>('details');
  const [signupData, setSignupData] = useState<SignupRequest | null>(null);
  const [tempUserId, setTempUserId] = useState<string | null>(null);
  const { signup, isLoading } = useAuth();
  const { toast } = useToast();

  const form = useForm<SignupRequest>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
      firstName: "",
      lastName: "",
    },
  });

  const onSubmit = async (data: SignupRequest) => {
    try {
      setError("");
      setSignupData(data);
      
      // Create a temporary user account that will be activated after contract acceptance
      const response = await fetch('/api/auth/signup-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create account');
      }
      
      const { userId } = await response.json();
      setTempUserId(userId);
      setCurrentStep('contracts');
      
      toast({
        title: "Account details saved!",
        description: "Please review and accept the required contracts to complete your registration.",
      });
    } catch (err: any) {
      if (err.message === "Email already registered") {
        setError("This email is already in use. Please sign in or use a different email address.");
      } else {
        setError(err.message || "Failed to create account. Please try again.");
      }
    }
  };

  const handleContractsAccepted = async () => {
    try {
      if (!tempUserId) {
        throw new Error('User ID not found');
      }
      
      // Activate the user account after contract acceptance
      const response = await fetch('/api/auth/activate-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: tempUserId })
      });
      
      if (!response.ok) {
        throw new Error('Failed to activate account');
      }
      
      setCurrentStep('complete');
      toast({
        title: "Account created successfully!",
        description: "Welcome to OrthoPal AI Pro (Beta). You can now start using the platform.",
      });
      
      // Auto-redirect after a short delay
      setTimeout(() => {
        setLocation("/login");
      }, 3000);
    } catch (err: any) {
      setError(err.message || "Failed to complete account setup. Please try again.");
    }
  };

  const handleBackToDetails = () => {
    setCurrentStep('details');
    setError('');
  };

  // Step progress indicator
  const getStepStatus = (step: SignupStep) => {
    const steps: SignupStep[] = ['details', 'contracts', 'complete'];
    const currentIndex = steps.indexOf(currentStep);
    const stepIndex = steps.indexOf(step);
    
    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'current';
    return 'upcoming';
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-r from-teal-400/10 to-blue-400/10 rounded-full blur-3xl animate-spin-slow float-animation"></div>
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-r from-purple-400/10 to-indigo-400/10 rounded-full blur-3xl animate-reverse-spin float-animation float-delay-2"></div>
      </div>
      
      <div className={`w-full ${currentStep === 'contracts' ? 'max-w-6xl' : 'max-w-md'} space-y-6 relative z-10`}>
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
              <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">Medical Intelligence</p>
            </div>
          </div>
        </div>

        {/* Step Progress Indicator */}
        {currentStep !== 'complete' && (
          <Card className="border-0 shadow-lg glass-card">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Badge variant={getStepStatus('details') === 'completed' ? 'default' : getStepStatus('details') === 'current' ? 'secondary' : 'outline'}>
                    {getStepStatus('details') === 'completed' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                    Account Details
                  </Badge>
                  <div className="w-8 h-0.5 bg-gray-300 dark:bg-gray-600"></div>
                  <Badge variant={getStepStatus('contracts') === 'completed' ? 'default' : getStepStatus('contracts') === 'current' ? 'secondary' : 'outline'}>
                    {getStepStatus('contracts') === 'completed' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                    Legal Agreements
                  </Badge>
                  <div className="w-8 h-0.5 bg-gray-300 dark:bg-gray-600"></div>
                  <Badge variant={getStepStatus('complete') === 'completed' ? 'default' : getStepStatus('complete') === 'current' ? 'secondary' : 'outline'}>
                    {getStepStatus('complete') === 'completed' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                    Complete
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step Content */}
        {currentStep === 'details' && (
          <Card className="border-0 shadow-xl glass-card card-hover transition-enhanced slide-in-up glow-effect">
            <CardHeader className="text-center pb-4">
              <CardTitle className="text-2xl font-semibold text-gray-900 dark:text-gray-100 gradient-text">
                Create Your Account
              </CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-400">
                Join OrthoPal AI (Beta) to streamline your medical documentation
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    placeholder="John"
                    {...form.register("firstName")}
                    className="h-11"
                  />
                  {form.formState.errors.firstName && (
                    <p className="text-sm text-red-600">{form.formState.errors.firstName.message}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    placeholder="Doe"
                    {...form.register("lastName")}
                    className="h-11"
                  />
                  {form.formState.errors.lastName && (
                    <p className="text-sm text-red-600">{form.formState.errors.lastName.message}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="doctor@hospital.com"
                  {...form.register("email")}
                  className="h-11"
                />
                {form.formState.errors.email && (
                  <p className="text-sm text-red-600">{form.formState.errors.email.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a strong password"
                    {...form.register("password")}
                    className="h-11 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {form.formState.errors.password && (
                  <p className="text-sm text-red-600">{form.formState.errors.password.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm your password"
                    {...form.register("confirmPassword")}
                    className="h-11 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {form.formState.errors.confirmPassword && (
                  <p className="text-sm text-red-600">{form.formState.errors.confirmPassword.message}</p>
                )}
              </div>

              <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded-lg">
                <p className="font-medium mb-1">Password requirements:</p>
                <ul className="text-xs space-y-1">
                  <li>• At least 8 characters long</li>
                  <li>• Mix of uppercase and lowercase letters recommended</li>
                  <li>• Include numbers and special characters for better security</li>
                </ul>
              </div>

              <Button
                type="submit"
                className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white font-medium"
                disabled={isLoading}
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Creating Account...</span>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <UserPlus className="h-4 w-4" />
                    <span>Create Account</span>
                  </div>
                )}
              </Button>
            </form>

            <div className="text-center pt-4 border-t border-gray-200">
              <p className="text-gray-600">
                Already have an account?{" "}
                <Link href="/login" className="text-blue-600 hover:text-blue-800 font-medium">
                  Sign In
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
        )}

        {/* Contract Acceptance Step */}
        {currentStep === 'contracts' && tempUserId && (
          <div className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            
            <div className="flex items-center space-x-2 mb-4">
              <Button
                variant="outline"
                size="sm"
                onClick={handleBackToDetails}
                className="flex items-center space-x-2"
                data-testid="button-back-to-details"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Details</span>
              </Button>
            </div>
            
            <ContractAcceptanceFlow
              userId={tempUserId}
              onAllContractsAccepted={handleContractsAccepted}
              onError={(error) => setError(error)}
              isPilotUser={false}
            />
          </div>
        )}

        {/* Completion Step */}
        {currentStep === 'complete' && (
          <Card className="border-0 shadow-xl glass-card">
            <CardContent className="p-8 text-center">
              <div className="space-y-6">
                <CheckCircle2 className="h-16 w-16 text-green-600 mx-auto" />
                <div>
                  <h3 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 mb-2">
                    Welcome to OrthoPal AI Pro!
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 mb-4">
                    Your account has been successfully created and all contracts have been accepted.
                  </p>
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300">
                    Account Activated
                  </Badge>
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-400">
                  <p>You will be redirected to the login page in a few seconds...</p>
                  <p className="mt-2">
                    Or{" "}
                    <Link href="/login" className="text-teal-600 hover:text-teal-800 font-medium">
                      click here to sign in now
                    </Link>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {currentStep === 'details' && (
          <div className="text-center text-xs text-gray-500 slide-in-up float-delay-4 space-y-3">
            <p>
              By creating an account, you agree to our Terms of Service and Privacy Policy
            </p>
            <div className="flex justify-center">
              <Link href="/features">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs px-4 py-2 bg-gradient-to-r from-teal-50 to-blue-50 dark:from-teal-900/20 dark:to-blue-900/20 border-teal-200 dark:border-teal-700 text-teal-700 dark:text-teal-300 hover:from-teal-100 hover:to-blue-100 dark:hover:from-teal-800/30 dark:hover:to-blue-800/30 transition-all duration-200 transform hover:scale-105 interactive-hover"
                  data-testid="learn-more-button"
                >
                  Learn More About OrthoPal AI Pro
                </Button>
              </Link>
            </div>
            <p className="text-xs font-medium text-teal-600 dark:text-teal-400">
              Made by Doctors for Doctors
            </p>
          </div>
        )}
      </div>
    </div>
  );
}