import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Sidebar from "@/components/sidebar";
import QuickStats from "@/components/quick-stats";
import RecentNotes from "@/components/recent-notes";
import { useAuth } from "@/hooks/useAuth";
import { AnimatedWrapper, StaggerContainer, AnimatedCard } from "@/components/ui/animated-wrapper";
import { Sparkles, Calendar } from "lucide-react";
import LiveDemoHook from "@/components/LiveDemoHook";

export default function Home() {
  const { user } = useAuth();

  const navigationCards = [
    {
      title: "New Clinic Note",
      description: "Start recording and transcribing patient encounters with AI-enhanced medical terminology",
      icon: "fas fa-microphone",
      path: "/transcription",
      color: "from-teal-500 to-teal-600",
      features: ["Real-time speech recognition", "Medical term enhancement", "SOAP note generation"]
    },
    {
      title: "Patient Notes",
      description: "View, search, and manage all patient documentation and transcription history",
      icon: "fas fa-file-medical",
      path: "/patient-summary",
      color: "from-blue-500 to-blue-600",
      features: ["Patient record search", "Session history", "Note management"]
    },
    {
      title: "Templates",
      description: "Manage procedure-specific templates for consistent documentation",
      icon: "fas fa-clipboard-list",
      path: "/templates",
      color: "from-purple-500 to-purple-600",
      features: ["Procedure templates", "Custom forms", "Standardized workflows"]
    },
    {
      title: "Export & Reports",
      description: "Export documentation, generate reports, and integrate with EMR systems",
      icon: "fas fa-download",
      path: "/export",
      color: "from-green-500 to-green-600",
      features: ["PDF generation", "EMR integration", "Billing codes"]
    }
  ];

  const quickActions = [
    {
      title: "Start New Session",
      description: "Begin a new transcription session",
      icon: "fas fa-plus",
      path: "/transcription",
      variant: "default" as const
    },
    {
      title: "View Recent Notes",
      description: "Access your latest patient documentation",
      icon: "fas fa-history",
      path: "/patients",
      variant: "outline" as const
    },
    {
      title: "Settings",
      description: "Configure your preferences and clinic settings",
      icon: "fas fa-cog",
      path: "/settings",
      variant: "secondary" as const
    }
  ];

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden md:ml-0">
        {/* Header */}
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-xl border-b border-slate-200/60 dark:border-slate-700/60 px-6 md:px-12 py-8 pt-24 md:pt-8">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 lg:gap-8">
              <AnimatedWrapper variant="slideDown">
                <div className="space-y-3">
                  <h1 className="text-3xl md:text-5xl font-bold gradient-text flex items-center gap-3">
                    <Sparkles className="h-8 w-8 text-indigo-600 dark:text-indigo-400" />
                    Welcome back, {user?.firstName || 'Doctor'}
                  </h1>
                  <p className="text-xl md:text-2xl text-slate-600 dark:text-slate-300 font-semibold">
                    OrthoPal AI Pro - Your AI-Powered Medical Documentation Platform
                  </p>
                  <p className="text-base md:text-lg text-slate-500 dark:text-slate-400">
                    Streamline your practice with intelligent transcription and clinical documentation
                  </p>
                </div>
              </AnimatedWrapper>
              <AnimatedWrapper variant="slideLeft" delay={0.2}>
                <div className="hidden lg:block">
                  <Card variant="glass" className="p-6 min-w-[280px]">
                    <div className="flex items-center gap-3 mb-3">
                      <Calendar className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                      <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Today's Date</p>
                    </div>
                    <p className="text-xl font-bold text-slate-800 dark:text-slate-200">
                      {new Date().toLocaleDateString('en-US', { 
                        weekday: 'long', 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    </p>
                  </Card>
                </div>
              </AnimatedWrapper>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto px-6 md:px-12 py-12">
            
            {/* Live Demo Hook */}
            <AnimatedWrapper variant="fadeIn" delay={0.2}>
              <LiveDemoHook />
            </AnimatedWrapper>
            
            {/* Quick Actions */}
            <section className="mb-12 md:mb-16">
              <AnimatedWrapper variant="fadeIn" delay={0.3}>
                <h2 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-200 mb-6">Quick Actions</h2>
              </AnimatedWrapper>
              <StaggerContainer staggerDelay={0.1} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {quickActions.map((action, index) => (
                  <AnimatedWrapper key={action.title} variant="slideUp" delay={0.4 + index * 0.1}>
                    <Link href={action.path}>
                      <Button
                        variant={action.variant}
                        className="w-full h-auto p-8 text-left flex items-center gap-5 hover:scale-[1.02] hover:-translate-y-1 transition-all duration-300 shadow-md hover:shadow-xl"
                        data-testid={`quick-action-${action.title.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
                          <i className={`${action.icon} text-white text-2xl`}></i>
                        </div>
                        <div className="flex-1">
                          <p className="font-bold text-lg mb-1">{action.title}</p>
                          <p className="text-sm text-muted-foreground">{action.description}</p>
                        </div>
                      </Button>
                    </Link>
                  </AnimatedWrapper>
                ))}
              </StaggerContainer>
            </section>

            {/* Main Navigation Cards */}
            <section className="mb-12 md:mb-16">
              <AnimatedWrapper variant="fadeIn" delay={0.5}>
                <h2 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-200 mb-8">Platform Features</h2>
              </AnimatedWrapper>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {navigationCards.map((card, index) => (
                  <AnimatedCard key={card.title} delay={0.6 + index * 0.1}>
                    <Link href={card.path}>
                      <Card className="h-full cursor-pointer group border-2 hover:border-indigo-300 dark:hover:border-indigo-600 transition-all duration-300"
                            data-testid={`feature-card-${card.title.toLowerCase().replace(/\s+/g, '-')}`}>
                        <CardHeader className="space-y-4 p-8">
                          <div className="flex items-center gap-5">
                            <div className={`w-20 h-20 rounded-3xl bg-gradient-to-br ${card.color} flex items-center justify-center shadow-xl group-hover:shadow-2xl group-hover:scale-110 transition-all duration-300`}>
                              <i className={`${card.icon} text-white text-3xl`}></i>
                            </div>
                            <div className="flex-1">
                              <CardTitle className="text-2xl font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition-colors">
                                {card.title}
                              </CardTitle>
                              <CardDescription className="text-slate-600 dark:text-slate-400 mt-2 text-base">
                                {card.description}
                              </CardDescription>
                            </div>
                          </div>
                        </CardHeader>
                        <CardContent className="px-8 pb-8">
                          <div className="space-y-3">
                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3 uppercase tracking-wide">Key Features</p>
                            <ul className="space-y-2">
                              {card.features.map((feature, idx) => (
                                <li key={idx} className="text-base text-slate-600 dark:text-slate-400 flex items-center gap-3">
                                  <i className="fas fa-check-circle text-indigo-500 text-sm"></i>
                                  {feature}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </AnimatedCard>
                ))}
              </div>
            </section>

            {/* Dashboard Overview */}
            <section>
              <AnimatedWrapper variant="fadeIn" delay={0.8}>
                <h2 className="text-2xl md:text-3xl font-bold text-slate-800 dark:text-slate-200 mb-8">Practice Overview</h2>
              </AnimatedWrapper>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Quick Stats */}
                <AnimatedCard delay={0.9} className="lg:col-span-2">
                  <Card variant="glass" className="h-full">
                    <CardHeader className="p-8">
                      <CardTitle className="flex items-center gap-3 text-2xl">
                        <i className="fas fa-chart-line text-indigo-600"></i>
                        <span>Today's Statistics</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-8 pb-8">
                      <QuickStats />
                    </CardContent>
                  </Card>
                </AnimatedCard>

                {/* Recent Notes */}
                <AnimatedCard delay={1.0}>
                  <Card variant="glass" className="h-full">
                    <CardHeader className="p-8">
                      <CardTitle className="flex items-center gap-3 text-2xl">
                        <i className="fas fa-clock text-purple-600"></i>
                        <span>Recent Activity</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-8 pb-8">
                      <RecentNotes currentPatient={null} />
                    </CardContent>
                  </Card>
                </AnimatedCard>
              </div>
            </section>

            {/* Additional Information */}
            <AnimatedWrapper variant="scaleIn" delay={1.1}>
              <section className="mt-12 p-8 bg-gradient-to-r from-indigo-50 via-purple-50 to-blue-50 dark:from-indigo-900/20 dark:via-purple-900/20 dark:to-blue-900/20 rounded-3xl border border-indigo-200/50 dark:border-indigo-700/50 shadow-lg">
                <div className="text-center space-y-4">
                  <h3 className="text-2xl font-bold text-slate-800 dark:text-slate-200 flex items-center justify-center gap-3">
                    <Sparkles className="h-7 w-7 text-indigo-600" />
                    Professional Medical Documentation
                  </h3>
                  <p className="text-lg text-slate-600 dark:text-slate-400 max-w-3xl mx-auto leading-relaxed">
                    OrthoPal AI Pro streamlines your orthopedic practice with intelligent transcription, 
                    structured SOAP notes, and comprehensive patient management - all designed by doctors, for doctors.
                  </p>
                </div>
              </section>
            </AnimatedWrapper>
          </div>
        </div>
      </div>
    </div>
  );
}