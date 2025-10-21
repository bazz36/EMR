import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { useAuth, type LoginRequest } from "@/hooks/useAuth";
import { loginSchema } from "@shared/schema";
import { Eye, EyeOff, LogIn, Stethoscope } from "lucide-react";

export default function Login() {
  const [, setLocation] = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string>("");
  const { login, isLoading } = useAuth();
  const { toast } = useToast();

  const form = useForm<LoginRequest>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginRequest) => {
    try {
      setError("");
      await login(data);
      
      toast({
        title: "Welcome back!",
        description: "Successfully logged in to OrthoPal AI Pro (Beta)",
      });
      
      // Redirect to home page - user state should be updated now
      setLocation("/");
    } catch (err: any) {
      // Check if user needs to complete contract acceptance
      if (err.requiresContractAcceptance && err.userId) {
        toast({
          title: "Account Setup Required",
          description: "Please complete contract acceptance to activate your account",
        });
        // Redirect to contract acceptance page with userId
        setLocation(`/contract-acceptance?userId=${err.userId}`);
        return;
      }
      setError(err.message || "Login failed. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-4 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-r from-teal-400/10 to-blue-400/10 rounded-full blur-3xl animate-spin-slow float-animation"></div>
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-r from-purple-400/10 to-indigo-400/10 rounded-full blur-3xl animate-reverse-spin float-animation float-delay-2"></div>
      </div>
      
      <div className="w-full max-w-md space-y-6 relative z-10">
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

        <Card className="border-0 shadow-xl slide-in-up relative z-20 bg-white dark:bg-slate-800">
          <CardHeader className="text-center pb-4">
            <CardTitle className="text-2xl font-semibold text-gray-900 dark:text-gray-100 gradient-text">
              Welcome Back
            </CardTitle>
            <CardDescription className="text-gray-600 dark:text-gray-400">
              Sign in to your account to continue
            </CardDescription>
            <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border-l-4 border-blue-500 text-sm text-blue-700 dark:text-blue-300">
              <p className="font-medium">First time using OrthoPal?</p>
              <p>You'll need to <Link href="/signup" className="underline hover:text-blue-800">create an account</Link> first before signing in.</p>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 relative z-30">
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
                    placeholder="Enter your password"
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

              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="remember"
                    className="rounded border-gray-300"
                  />
                  <Label htmlFor="remember" className="text-gray-600">
                    Remember me
                  </Label>
                </div>
                <Link href="/forgot-password" className="text-blue-600 hover:text-blue-800 font-medium interactive-hover">
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                className="w-full h-12 bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 animate-button pulse-enhanced glow-effect interactive-hover"
                disabled={isLoading}
              >
                {isLoading ? (
                  <div className="flex items-center space-x-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Signing In...</span>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <LogIn className="h-4 w-4" />
                    <span>Sign In</span>
                  </div>
                )}
              </Button>
            </form>

            <div className="text-center pt-4 border-t border-gray-200">
              <p className="text-gray-600">
                Don't have an account?{" "}
                <Link href="/signup" className="text-blue-600 hover:text-blue-800 font-medium interactive-hover">
                  Create Account
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="text-center text-xs text-gray-500 slide-in-up float-delay-4 space-y-3">
          <p>
            Secure medical transcription platform compliant with HIPAA regulations
          </p>
          <div className="flex justify-center gap-3">
            <Link href="/demo">
              <Button
                variant="outline"
                size="sm"
                className="text-xs px-4 py-2 bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-900/20 dark:to-violet-900/20 border-indigo-200 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:from-indigo-100 hover:to-violet-100 dark:hover:from-indigo-800/30 dark:hover:to-violet-800/30 transition-all duration-200 transform hover:scale-105 interactive-hover"
                data-testid="view-demo-button"
              >
                View Interactive Demo
              </Button>
            </Link>
            <Link href="/features">
              <Button
                variant="outline"
                size="sm"
                className="text-xs px-4 py-2 bg-gradient-to-r from-teal-50 to-blue-50 dark:from-teal-900/20 dark:to-blue-900/20 border-teal-200 dark:border-teal-700 text-teal-700 dark:text-teal-300 hover:from-teal-100 hover:to-blue-100 dark:hover:from-teal-800/30 dark:hover:to-blue-800/30 transition-all duration-200 transform hover:scale-105 interactive-hover"
                data-testid="learn-more-button"
              >
                Learn More
              </Button>
            </Link>
          </div>
          <p className="text-xs font-medium text-teal-600 dark:text-teal-400">
            Made by Doctors for Doctors
          </p>
        </div>
      </div>
    </div>
  );
}