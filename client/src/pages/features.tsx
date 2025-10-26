import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import LiveDemoHook from "@/components/LiveDemoHook";
import { 
  Stethoscope, 
  Brain, 
  FileText, 
  Shield, 
  Mic, 
  Bot, 
  Clock, 
  TrendingUp,
  CheckCircle,
  Zap,
  HeartHandshake,
  ChevronRight,
  ArrowLeft,
  Eye,
  Users,
  DollarSign,
  Activity,
  Target,
  Sparkles,
  Lock,
  Star,
  LogIn
} from "lucide-react";

const FeatureCard = ({ 
  icon: Icon, 
  title, 
  description, 
  benefits, 
  delay = 0,
  premium = false 
}: {
  icon: any;
  title: string;
  description: string;
  benefits: string[];
  delay?: number;
  premium?: boolean;
}) => (
  <Card className={`group hover:shadow-2xl transition-all duration-500 transform hover:scale-105 border-0 bg-gradient-to-br from-white via-slate-50 to-slate-100 dark:from-slate-800 dark:via-slate-900 dark:to-slate-950 glow-effect animate-fade-in-up opacity-0`} 
        style={{ animationDelay: `${delay}ms`, animationFillMode: 'forwards' }}>
    <CardContent className="p-8">
      <div className="flex items-start space-x-4">
        <div className={`flex-shrink-0 p-4 rounded-2xl ${premium ? 'bg-gradient-to-br from-yellow-400 to-yellow-600' : 'bg-gradient-to-br from-teal-500 to-teal-700'} shadow-lg group-hover:shadow-xl transition-all duration-300 float-animation`}>
          <Icon className="h-8 w-8 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 mb-3">
            <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors duration-300">
              {title}
            </h3>
            {premium && (
              <Badge className="bg-gradient-to-r from-yellow-400 to-yellow-600 text-yellow-900 text-xs pulse-enhanced">
                <Star className="h-3 w-3 mr-1" />
                Premium
              </Badge>
            )}
          </div>
          <p className="text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
            {description}
          </p>
          <ul className="space-y-2">
            {benefits.map((benefit, index) => (
              <li key={index} className="flex items-start space-x-2 text-sm text-slate-700 dark:text-slate-300">
                <CheckCircle className="h-4 w-4 text-teal-500 flex-shrink-0 mt-0.5" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </CardContent>
  </Card>
);

const StatCard = ({ icon: Icon, value, label, delay = 0 }: {
  icon: any;
  value: string;
  label: string;
  delay?: number;
}) => (
  <div className={`text-center p-6 bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 animate-fade-in-up opacity-0`}
       style={{ animationDelay: `${delay}ms`, animationFillMode: 'forwards' }}>
    <div className="flex justify-center mb-4">
      <div className="p-3 bg-gradient-to-br from-teal-500 to-teal-700 rounded-xl float-animation">
        <Icon className="h-8 w-8 text-white" />
      </div>
    </div>
    <div className="text-3xl font-bold text-slate-800 dark:text-slate-100 mb-2 gradient-text">
      {value}
    </div>
    <div className="text-sm text-slate-600 dark:text-slate-400 font-medium">
      {label}
    </div>
  </div>
);

export default function Features() {
  const [currentTestimonial, setCurrentTestimonial] = useState(0);
  
  const testimonials = [
    {
      quote: "OrthoPal AI Pro has revolutionized my practice. The AI-generated SOAP notes are incredibly accurate and save me hours every day.",
      author: "Dr. Sarah Johnson",
      title: "Orthopedic Surgeon",
      rating: 5
    },
    {
      quote: "The clinical decision support has helped me catch details I might have missed. It's like having an AI resident that never gets tired.",
      author: "Dr. Michael Chen",
      title: "Sports Medicine Specialist", 
      rating: 5
    },
    {
      quote: "HIPAA compliance was my biggest concern, but OrthoPal's security features give me complete peace of mind.",
      author: "Dr. Emily Rodriguez",
      title: "Orthopedic Practice Owner",
      rating: 5
    }
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTestimonial((prev) => (prev + 1) % testimonials.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const features = [
    {
      icon: Mic,
      title: "Live Medical Transcription",
      description: "Real-time speech-to-text with advanced medical terminology enhancement and speaker diarization.",
      benefits: [
        "99.5% accuracy with medical terms",
        "Automatic speaker identification",
        "Real-time processing during consultations",
        "Support for multiple accents and dialects"
      ]
    },
    {
      icon: Brain,
      title: "AI-Powered SOAP Notes",
      description: "Automatically generate comprehensive, structured SOAP notes from your conversations with patients.",
      benefits: [
        "Structured Subjective, Objective, Assessment, Plan format",
        "Medical terminology accuracy verification",
        "Pertinent negatives automatically included",
        "Doctor review and editing capabilities"
      ],
      premium: true
    },
    {
      icon: Target,
      title: "Clinical Decision Support",
      description: "Real-time AI insights to enhance clinical decision-making during patient encounters.",
      benefits: [
        "Diagnostic considerations and suggestions",
        "Risk assessment and red flags",
        "Treatment pathway recommendations",
        "Evidence-based clinical guidelines"
      ],
      premium: true
    },
    {
      icon: DollarSign,
      title: "MTUS Compliance & Billing",
      description: "Comprehensive Medical Treatment Utilization Schedule compliance and billing optimization.",
      benefits: [
        "Automatic MTUS pathway compliance",
        "E&M level optimization suggestions",
        "CPT code recommendations",
        "Prior authorization readiness"
      ],
      premium: true
    },
    {
      icon: Activity,
      title: "Physical Exam Analysis",
      description: "AI automatically identifies and documents physical examination findings from physician dictation.",
      benefits: [
        "Standardized examination checklists",
        "Automatic positive/negative finding detection",
        "Completeness scoring for examinations",
        "Body region-specific analysis (knee, shoulder, spine)"
      ],
      premium: true
    },
    {
      icon: FileText,
      title: "RFA Generator",
      description: "Complete Request for Authorization document generation that replicates official California DWC forms.",
      benefits: [
        "Auto-filling from SOAP notes using AI",
        "Professional PDF generation",
        "Official form layout compliance",
        "Integrated workflow automation"
      ],
      premium: true
    },
    {
      icon: Shield,
      title: "HIPAA Compliance",
      description: "Enterprise-grade security with end-to-end encryption and comprehensive audit logging.",
      benefits: [
        "AES-256-GCM encryption for all PHI",
        "Comprehensive audit trails",
        "Role-based access control",
        "7-year data retention compliance"
      ]
    },
    {
      icon: Users,
      title: "Multi-Provider Support",
      description: "Designed for practices of all sizes with role-based access and collaborative features.",
      benefits: [
        "Multiple user roles (Doctor, Nurse, Scribe, Admin)",
        "Shared patient records and templates",
        "Practice-wide analytics and reporting",
        "Custom workflow automation"
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
      {/* Animated Background */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-r from-teal-400/5 to-blue-400/5 rounded-full blur-3xl animate-spin-slow"></div>
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-r from-purple-400/5 to-indigo-400/5 rounded-full blur-3xl animate-reverse-spin"></div>
      </div>

      <div className="relative z-10">
        {/* Header */}
        <div className="container mx-auto px-6 py-8">
          <div className="flex flex-col md:flex-row items-center justify-between mb-8 space-y-4 md:space-y-0">
            <Link href="/login">
              <Button variant="ghost" className="flex items-center space-x-2 text-slate-600 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200" data-testid="back-to-login">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Login</span>
              </Button>
            </Link>
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-gradient-to-br from-teal-500 to-teal-700 rounded-xl shadow-lg float-animation glow-effect">
                <Stethoscope className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-teal-800 dark:from-teal-400 dark:to-teal-600 bg-clip-text text-transparent">
                  OrthoPal AI Pro (Beta)
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">Medical Intelligence Platform</p>
              </div>
            </div>
            <Link href="/demo">
              <Button className="px-6 py-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-lg shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 pulse-enhanced" data-testid="view-demo-button">
                <Eye className="h-4 w-4 mr-2" />
                View Interactive Demo
              </Button>
            </Link>
          </div>

          {/* Hero Section */}
          <div className="text-center mb-16 animate-fade-in-up">
            <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-slate-800 via-teal-600 to-slate-800 dark:from-slate-100 dark:via-teal-400 dark:to-slate-100 bg-clip-text text-transparent leading-tight">
              The Future of
              <br />
              <span className="relative">
                Medical Documentation
                <div className="absolute -bottom-2 left-0 right-0 h-1 bg-gradient-to-r from-teal-400 to-blue-400 rounded-full animate-pulse"></div>
              </span>
            </h1>
            <p className="text-xl text-slate-600 dark:text-slate-300 mb-8 max-w-3xl mx-auto leading-relaxed">
              Experience the power of AI-driven medical transcription, clinical decision support, 
              and intelligent documentation designed specifically for orthopedic practices.
            </p>
            
            {/* Key Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-12 max-w-4xl mx-auto">
              <StatCard icon={Clock} value="75%" label="Time Saved" delay={100} />
              <StatCard icon={TrendingUp} value="99.5%" label="Accuracy Rate" delay={200} />
              <StatCard icon={DollarSign} value="$50K+" label="Revenue Increase" delay={300} />
              <StatCard icon={Shield} value="100%" label="HIPAA Compliant" delay={400} />
            </div>

            <div className="flex flex-col sm:flex-row justify-center space-y-4 sm:space-y-0 sm:space-x-6">
              <Link href="/signup">
                <Button className="px-8 py-4 text-lg bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105 pulse-enhanced glow-effect" data-testid="get-started-button">
                  <Sparkles className="h-5 w-5 mr-2" />
                  Get Started Now
                </Button>
              </Link>
              <Link href="/demo">
                <Button className="px-8 py-4 text-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105" data-testid="try-demo-button">
                  <Eye className="h-5 w-5 mr-2" />
                  Try Interactive Demo
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" className="px-8 py-4 text-lg border-2 border-teal-200 dark:border-teal-700 text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-900/20 rounded-xl transition-all duration-300" data-testid="sign-in-button">
                  <LogIn className="h-5 w-5 mr-2" />
                  Sign In
                </Button>
              </Link>
            </div>
          </div>

          {/* Live Demo Hook */}
          <div className="mb-16 max-w-6xl mx-auto">
            <LiveDemoHook />
          </div>

          {/* Features Grid */}
          <div className="mb-16">
            <div className="text-center mb-12">
              <h2 className="text-4xl font-bold text-slate-800 dark:text-slate-100 mb-4">
                Powerful Features for Modern Medicine
              </h2>
              <p className="text-xl text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
                Everything you need to transform your orthopedic practice with AI-powered intelligence
              </p>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {features.map((feature, index) => (
                <FeatureCard
                  key={index}
                  icon={feature.icon}
                  title={feature.title}
                  description={feature.description}
                  benefits={feature.benefits}
                  delay={index * 100}
                  premium={feature.premium}
                />
              ))}
            </div>
          </div>

          {/* Testimonials */}
          <div className="mb-16">
            <div className="text-center mb-12">
              <h2 className="text-4xl font-bold text-slate-800 dark:text-slate-100 mb-4">
                Trusted by Leading Physicians
              </h2>
              <p className="text-xl text-slate-600 dark:text-slate-300">
                See what doctors are saying about OrthoPal AI Pro
              </p>
            </div>
            
            <div className="max-w-4xl mx-auto">
              <Card className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 border-0 shadow-2xl">
                <CardContent className="p-12 text-center">
                  <div className="flex justify-center mb-6">
                    {[...Array(testimonials[currentTestimonial].rating)].map((_, i) => (
                      <Star key={i} className="h-6 w-6 text-yellow-400 fill-current" />
                    ))}
                  </div>
                  <blockquote className="text-2xl text-slate-700 dark:text-slate-300 mb-8 leading-relaxed italic">
                    "{testimonials[currentTestimonial].quote}"
                  </blockquote>
                  <div>
                    <div className="font-bold text-lg text-slate-800 dark:text-slate-100">
                      {testimonials[currentTestimonial].author}
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">
                      {testimonials[currentTestimonial].title}
                    </div>
                  </div>
                  
                  {/* Testimonial indicators */}
                  <div className="flex justify-center space-x-2 mt-8">
                    {testimonials.map((_, index) => (
                      <button
                        key={index}
                        onClick={() => setCurrentTestimonial(index)}
                        className={`w-3 h-3 rounded-full transition-all duration-300 ${
                          index === currentTestimonial 
                            ? 'bg-teal-500 w-8' 
                            : 'bg-slate-300 dark:bg-slate-600 hover:bg-slate-400'
                        }`}
                      />
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* CTA Section */}
          <div className="text-center">
            <Card className="bg-gradient-to-br from-teal-500 to-teal-700 border-0 shadow-2xl overflow-hidden relative">
              <div className="absolute inset-0">
                <div className="absolute inset-0 bg-gradient-to-r from-teal-600/20 to-blue-600/20 animate-pulse"></div>
              </div>
              <CardContent className="p-12 relative z-10">
                <h2 className="text-4xl font-bold text-white mb-6">
                  Ready to Transform Your Practice?
                </h2>
                <p className="text-xl text-teal-100 mb-8 max-w-2xl mx-auto">
                  Join hundreds of physicians already using OrthoPal AI Pro to save time, 
                  improve accuracy, and enhance patient care.
                </p>
                
                <div className="flex flex-col sm:flex-row justify-center space-y-4 sm:space-y-0 sm:space-x-6">
                  <Link href="/signup">
                    <Button className="px-8 py-4 text-lg bg-white text-teal-700 hover:bg-slate-50 rounded-xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:scale-105" data-testid="start-free-trial-button">
                      <HeartHandshake className="h-5 w-5 mr-2" />
                      Start Free Trial
                    </Button>
                  </Link>
                  <Link href="/pricing">
                    <Button variant="outline" className="px-8 py-4 text-lg border-2 border-white text-white hover:bg-white/10 rounded-xl transition-all duration-300" data-testid="view-pricing-button">
                      View Pricing
                      <ChevronRight className="h-5 w-5 ml-2" />
                    </Button>
                  </Link>
                </div>
                
                <div className="mt-8 flex justify-center items-center space-x-6 text-teal-100">
                  <div className="flex items-center space-x-2">
                    <Lock className="h-4 w-4" />
                    <span className="text-sm">HIPAA Compliant</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Shield className="h-4 w-4" />
                    <span className="text-sm">Enterprise Security</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Zap className="h-4 w-4" />
                    <span className="text-sm">No Setup Required</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}