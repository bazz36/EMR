import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Sidebar from "@/components/sidebar";
import QuickStats from "@/components/quick-stats";
import RecentNotes from "@/components/recent-notes";
import { useAuth } from "@/hooks/useAuth";

export default function Home() {
  const { user } = useAuth();

  const navigationCards = [
    {
      title: "Live Transcription",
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
      path: "/patients",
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
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-lg border-b border-slate-200/60 dark:border-slate-700/60 px-4 md:px-8 py-6 pt-20 md:pt-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
              <div className="space-y-2">
                <h1 className="text-2xl md:text-4xl font-bold gradient-text">
                  Welcome back, {user?.firstName || 'Doctor'}
                </h1>
                <p className="text-lg md:text-xl text-slate-600 dark:text-slate-300 font-medium">
                  OrthoPal AI Pro - Your AI-Powered Medical Documentation Platform
                </p>
                <p className="text-sm md:text-base text-slate-500 dark:text-slate-400">
                  Streamline your practice with intelligent transcription and clinical documentation
                </p>
              </div>
              <div className="hidden lg:flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-sm text-slate-500 dark:text-slate-400">Today's Date</p>
                  <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
                    {new Date().toLocaleDateString('en-US', { 
                      weekday: 'long', 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric' 
                    })}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
            
            {/* Quick Actions */}
            <section className="mb-6 md:mb-8">
              <h2 className="text-xl md:text-2xl font-bold text-slate-800 dark:text-slate-200 mb-4">Quick Actions</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {quickActions.map((action) => (
                  <Link key={action.title} href={action.path}>
                    <Button
                      variant={action.variant}
                      className="w-full h-auto p-6 text-left flex items-center space-x-4 hover:scale-105 transition-all duration-200"
                      data-testid={`quick-action-${action.title.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-500 to-teal-600 flex items-center justify-center shadow-lg">
                        <i className={`${action.icon} text-white text-xl`}></i>
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-base">{action.title}</p>
                        <p className="text-sm text-muted-foreground">{action.description}</p>
                      </div>
                    </Button>
                  </Link>
                ))}
              </div>
            </section>

            {/* Main Navigation Cards */}
            <section className="mb-6 md:mb-8">
              <h2 className="text-xl md:text-2xl font-bold text-slate-800 dark:text-slate-200 mb-4 md:mb-6">Platform Features</h2>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
                {navigationCards.map((card) => (
                  <Link key={card.title} href={card.path}>
                    <Card className="h-full card-hover cursor-pointer group border-2 hover:border-teal-200 dark:hover:border-teal-700 transition-all duration-300"
                          data-testid={`feature-card-${card.title.toLowerCase().replace(/\s+/g, '-')}`}>
                      <CardHeader className="space-y-4">
                        <div className="flex items-center space-x-4">
                          <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${card.color} flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300`}>
                            <i className={`${card.icon} text-white text-2xl`}></i>
                          </div>
                          <div className="flex-1">
                            <CardTitle className="text-xl font-bold text-slate-800 dark:text-slate-200 group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors">
                              {card.title}
                            </CardTitle>
                            <CardDescription className="text-slate-600 dark:text-slate-400 mt-1">
                              {card.description}
                            </CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <p className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Key Features:</p>
                          <ul className="space-y-1">
                            {card.features.map((feature, index) => (
                              <li key={index} className="text-sm text-slate-600 dark:text-slate-400 flex items-center">
                                <i className="fas fa-check text-teal-500 mr-2 text-xs"></i>
                                {feature}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>

            {/* Dashboard Overview */}
            <section>
              <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-200 mb-6">Practice Overview</h2>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Quick Stats */}
                <div className="lg:col-span-2">
                  <Card className="h-full">
                    <CardHeader>
                      <CardTitle className="flex items-center space-x-2">
                        <i className="fas fa-chart-line text-teal-600"></i>
                        <span>Today's Statistics</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <QuickStats />
                    </CardContent>
                  </Card>
                </div>

                {/* Recent Notes */}
                <div>
                  <Card className="h-full">
                    <CardHeader>
                      <CardTitle className="flex items-center space-x-2">
                        <i className="fas fa-clock text-teal-600"></i>
                        <span>Recent Activity</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <RecentNotes currentPatient={null} />
                    </CardContent>
                  </Card>
                </div>
              </div>
            </section>

            {/* Additional Information */}
            <section className="mt-8 p-6 bg-gradient-to-r from-teal-50 to-blue-50 dark:from-teal-900/20 dark:to-blue-900/20 rounded-2xl border border-teal-200/50 dark:border-teal-700/50">
              <div className="text-center space-y-2">
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-200">
                  🩺 Professional Medical Documentation
                </h3>
                <p className="text-slate-600 dark:text-slate-400 max-w-3xl mx-auto">
                  OrthoPal AI Pro streamlines your orthopedic practice with intelligent transcription, 
                  structured SOAP notes, and comprehensive patient management - all designed by doctors, for doctors.
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}