import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { loadStripe } from "@stripe/stripe-js";
import { useState } from "react";
import { CheckCircle, Zap, Brain, Shield, Star, Heart, Activity, ArrowLeft } from "lucide-react";
import { Link } from "wouter";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY || 'pk_live_51SBnDlFCZQKLcuT4SHB3i4Sl9m2B3j0XJFLGnWDzj7E8jQFn2D7bffgkbzKJmbVTZK8VDMVAFYjVzcHsrRU8omBK00bFjBS3pj');

export default function PricingPage() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubscribe = async () => {
    setIsLoading(true);
    try {
      console.log("1. Starting handleSubscribe...");
      const token = localStorage.getItem("auth_token");
      console.log("2. Auth token:", token ? "found" : "not found");

      const res = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ priceId: import.meta.env.VITE_STRIPE_PRICE_ID || "price_1SBnwoFCZQKLcuT4dQPpkOwk" }),
      });

      console.log("3. Received response from server with status:", res.status);
      console.log("4. Response ok:", res.ok);

      const responseData = await res.json();
      console.log("5. Parsed response data:", responseData);

      if (!res.ok) {
        throw new Error(responseData.message || 'Request failed');
      }

      const { sessionId } = responseData;
      console.log("6. Extracted sessionId:", sessionId);

      const stripe = await stripePromise;
      if (stripe) {
        console.log("7. Redirecting to Stripe with sessionId:", sessionId);
        stripe.redirectToCheckout({ sessionId });
      } else {
        console.error("8. Stripe.js not loaded");
      }
    } catch (error) {
      console.error("FINAL CATCH BLOCK - Error creating checkout session:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const features = [
    { icon: Brain, text: "AI-Powered SOAP Note Generation", color: "text-teal-400" },
    { icon: Activity, text: "Real-time Medical Transcription", color: "text-emerald-400" },
    { icon: Shield, text: "HIPAA-Compliant Security", color: "text-slate-400" },
    { icon: Zap, text: "Instant Clinical Intelligence", color: "text-cyan-400" },
    { icon: Heart, text: "Orthopedic Specialty Focus", color: "text-emerald-400" },
    { icon: Star, text: "Revenue Optimization Tools", color: "text-teal-400" }
  ];

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Navigation Header */}
      <div className="absolute top-0 left-0 right-0 z-50 p-4">
        <Link href="/">
          <Button variant="ghost" size="sm" className="text-white/80 hover:text-white hover:bg-white/10 backdrop-blur-sm">
            <ArrowLeft className="w-4 h-4 mr-1 sm:mr-2" />
            <span className="hidden sm:inline">Back to App</span>
            <span className="sm:hidden">Back</span>
          </Button>
        </Link>
      </div>

      {/* Animated Gradient Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-teal-900 to-emerald-900">
        <div className="absolute inset-0 bg-gradient-to-r from-teal-400/15 via-emerald-500/15 to-slate-500/15 animate-gradient-x"></div>
      </div>
      
      {/* Animated Wavy Background */}
      <div className="absolute inset-0">
        <svg className="absolute bottom-0 left-0 w-full h-64 transform animate-float" viewBox="0 0 1440 320">
          <path fill="rgba(20, 184, 166, 0.08)" fillOpacity="1" d="M0,96L48,112C96,128,192,160,288,160C384,160,480,128,576,112C672,96,768,96,864,112C960,128,1056,160,1152,160C1248,160,1344,128,1392,112L1440,96L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"></path>
        </svg>
        <svg className="absolute bottom-0 left-0 w-full h-48 transform animate-float-reverse opacity-60" viewBox="0 0 1440 320">
          <path fill="rgba(16, 185, 129, 0.08)" fillOpacity="1" d="M0,224L48,208C96,192,192,160,288,160C384,160,480,192,576,208C672,224,768,224,864,208C960,192,1056,160,1152,160C1248,160,1344,192,1392,208L1440,224L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"></path>
        </svg>
      </div>

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen px-4 py-12">
        {/* Header */}
        <div className="text-center mb-8 md:mb-12 animate-fade-in-up px-4">
          <div className="inline-flex items-center justify-center p-2 mb-6 bg-white/10 rounded-full backdrop-blur-sm border border-white/20">
            <Activity className="w-6 h-6 md:w-8 md:h-8 text-teal-400 mr-2" />
            <Heart className="w-6 h-6 md:w-8 md:h-8 text-emerald-400 animate-pulse" />
          </div>
          <h1 className="text-3xl md:text-6xl font-bold bg-gradient-to-r from-teal-400 via-emerald-400 to-slate-400 bg-clip-text text-transparent mb-4">
            OrthoPal AI Pro
          </h1>
          <p className="text-lg md:text-xl text-white/80 mb-2">Transform Your Medical Practice</p>
          <p className="text-base md:text-lg text-teal-300 font-light">The Future of Orthopedic Documentation</p>
        </div>

        {/* Pricing Card */}
        <div className="w-full max-w-lg mx-4 transform hover:scale-105 transition-all duration-300 animate-fade-in-up animation-delay-200">
          <div className="relative">
            {/* Glowing Border Effect */}
            <div className="absolute -inset-0.5 bg-gradient-to-r from-teal-400 to-emerald-500 rounded-2xl blur opacity-60 group-hover:opacity-100 transition duration-300 animate-pulse"></div>
            
            <div className="relative bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-6 md:p-8 space-y-6 md:space-y-8">
              {/* Pricing Header */}
              <div className="text-center">
                <div className="inline-flex items-center justify-center px-4 py-2 bg-gradient-to-r from-teal-500/20 to-emerald-500/20 rounded-full border border-teal-400/30 mb-6">
                  <Star className="w-5 h-5 text-emerald-400 mr-2" />
                  <span className="text-white font-medium">Professional Plan</span>
                  <Star className="w-5 h-5 text-emerald-400 ml-2" />
                </div>
                
                <div className="mb-4 md:mb-6">
                  <span className="text-4xl md:text-5xl font-bold text-white">$150</span>
                  <span className="text-lg md:text-xl text-white/60 ml-2">/ month</span>
                </div>
                
                <p className="text-sm md:text-base text-white/80">Everything you need for modern orthopedic practice</p>
              </div>

              {/* Features */}
              <div className="space-y-4">
                {features.map((feature, index) => (
                  <div 
                    key={index}
                    className="flex items-center space-x-3 group hover:transform hover:translateX-2 transition-all duration-200"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="flex-shrink-0 w-8 h-8 bg-white/10 rounded-full flex items-center justify-center group-hover:bg-white/20 transition-colors">
                      <feature.icon className={`w-4 h-4 ${feature.color}`} />
                    </div>
                    <span className="text-white/90 group-hover:text-white transition-colors">{feature.text}</span>
                  </div>
                ))}
              </div>

              {/* CTA Button */}
              <div className="text-center pt-4">
                <Button
                  onClick={handleSubscribe}
                  disabled={isLoading}
                  className="w-full bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 text-white font-semibold py-4 px-8 rounded-xl shadow-lg transform hover:scale-105 transition-all duration-200 border-0"
                  data-testid="subscribe-button"
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Processing...
                    </div>
                  ) : (
                    <div className="flex items-center justify-center">
                      <Zap className="w-5 h-5 mr-2" />
                      Start Your AI Journey
                      <Zap className="w-5 h-5 ml-2" />
                    </div>
                  )}
                </Button>
              </div>

              {/* Trust Indicators */}
              <div className="flex items-center justify-center space-x-6 text-white/60 text-sm">
                <div className="flex items-center">
                  <Shield className="w-4 h-4 mr-1 text-emerald-400" />
                  <span>HIPAA Secure</span>
                </div>
                <div className="flex items-center">
                  <CheckCircle className="w-4 h-4 mr-1 text-teal-400" />
                  <span>Cancel Anytime</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="text-center mt-12 animate-fade-in-up animation-delay-400">
          <p className="text-white/60 text-sm">
            Join thousands of orthopedic surgeons already using AI to enhance their practice
          </p>
        </div>
      </div>

      {/* Floating Particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full bg-white/5 animate-float-slow"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              width: `${Math.random() * 8 + 4}px`,
              height: `${Math.random() * 8 + 4}px`,
              animationDelay: `${Math.random() * 20}s`,
              animationDuration: `${Math.random() * 10 + 15}s`
            }}
          />
        ))}
      </div>
    </div>
  );
}
