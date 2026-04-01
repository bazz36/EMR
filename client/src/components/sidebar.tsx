import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { NotificationCenter } from "@/components/notification-center";
import { LogOut, User, Menu, X, UserCheck, Calendar } from "lucide-react";
import { useState } from "react";

export default function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { selectedPatient, clearPatient } = usePatient();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Determine subscription path based on user status
  const subscriptionPath = user?.subscriptionStatus === 'pro' ? '/account' : '/pricing';
  const subscriptionLabel = user?.subscriptionStatus === 'pro' ? 'Account' : 'Subscription';

  // Menu items that are always available
  const generalMenuItems = [
    { path: "/", icon: "fas fa-home", label: "Select Patient", active: location === "/" },
    { path: "/patient-summary", icon: "fas fa-notes-medical", label: "Patient Chart", active: location === "/patient-summary" },
    { path: "/scheduling", icon: "fas fa-calendar-alt", label: "Scheduling", active: location === "/scheduling" },
    { path: "/telehealth", icon: "fas fa-video", label: "Telehealth", active: location === "/telehealth" },
    { path: "/patient-intakes", icon: "fas fa-phone-volume", label: "Patient Intakes", active: location === "/patient-intakes" },
    { path: "/billing", icon: "fas fa-file-invoice-dollar", label: "Billing Agent", active: location === "/billing" },
    { path: "/library", icon: "fas fa-book-medical", label: "Ortho Library", active: location === "/library" },
    { path: "/analytics", icon: "fas fa-chart-line", label: "Analytics", active: location === "/analytics" },
    { path: "/care-team", icon: "fas fa-user-friends", label: "Care Team", active: location === "/care-team" },
    { path: "/shared-patients", icon: "fas fa-share-alt", label: "Shared Patients", active: location === "/shared-patients" },
    { path: "/clinic-settings", icon: "fas fa-building", label: "Clinic Settings", active: location === "/clinic-settings" },
    { path: "/settings", icon: "fas fa-cog", label: "Settings", active: location === "/settings" },
    { path: subscriptionPath, icon: "fas fa-credit-card", label: subscriptionLabel, active: location === "/pricing" || location === "/account" },
  ];

  // Menu items only available when patient is selected
  const patientMenuItems = selectedPatient ? [
    { path: "/dashboard", icon: "fas fa-microphone", label: "New Clinic Note", active: location === "/transcription" || location === "/live-transcription" || location === "/dashboard" },
    { path: "/templates", icon: "fas fa-clipboard-list", label: "Templates", active: location === "/templates" },
    { path: "/export", icon: "fas fa-download", label: "Export", active: location === "/export" },
  ] : [];

  const menuItems = [...generalMenuItems.slice(0, 1), ...patientMenuItems, ...generalMenuItems.slice(1)];

  const handleLogout = async () => {
    try {
      await logout();
      // Force redirect to login page after logout
      window.location.href = '/login';
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        className="md:hidden fixed top-4 left-4 z-50 p-3 backdrop-blur-xl bg-white/70 dark:bg-slate-800/80 rounded-xl shadow-lg border border-slate-200/50 dark:border-slate-700/50"
        data-testid="mobile-menu-button"
      >
        {isMobileMenuOpen ? (
          <X className="w-6 h-6 text-slate-600 dark:text-slate-300" />
        ) : (
          <Menu className="w-6 h-6 text-slate-600 dark:text-slate-300" />
        )}
      </button>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`fixed md:static inset-y-0 left-0 z-40 w-72 md:w-72 backdrop-blur-2xl bg-white/60 dark:bg-slate-900/80 shadow-2xl border-r border-slate-200/40 dark:border-slate-700/40 flex flex-col transform transition-transform duration-300 ease-in-out overflow-y-auto ${
        isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
      }`}>
      {/* Premium Brand Header */}
      <div className="p-8 border-b border-slate-200/50 dark:border-slate-700/50">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-gradient-to-br from-teal-500 to-teal-700 rounded-2xl flex items-center justify-center shadow-lg">
            <i className="fas fa-stethoscope text-white text-xl"></i>
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-teal-600 to-teal-800 dark:from-teal-400 dark:to-teal-600 bg-clip-text text-transparent gradient-text">
              OrthoPal AI Pro (Beta)
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 font-medium">Medical Intelligence</p>
          </div>
        </div>
      </div>

      {/* Current Patient Display */}
      {selectedPatient && (
        <div className="p-6 border-b border-slate-200/50 dark:border-slate-700/50 bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-900/20 dark:to-indigo-900/20">
          <div className="flex items-start justify-between">
            <div className="flex items-start space-x-3 flex-1 min-w-0">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                <UserCheck className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Current Patient</p>
                <p className="font-bold text-slate-900 dark:text-slate-100 truncate text-base mt-1">
                  {selectedPatient.name}
                </p>
                <div className="mt-2 space-y-1">
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    <span className="font-medium">MRN:</span> {selectedPatient.mrn}
                  </p>
                  {selectedPatient.dateOfBirth && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center">
                      <Calendar className="h-3 w-3 mr-1" />
                      {selectedPatient.dateOfBirth}
                    </p>
                  )}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearPatient();
                window.location.href = '/';
              }}
              className="ml-2 h-8 text-xs text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400"
              title="Change patient"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Premium Navigation */}
      <nav className="flex-1 p-6 min-h-0">
        <div className="space-y-3">
          {menuItems.map((item) => (
            <Link key={item.path} href={item.path}>
              <div 
                className={`group flex items-center space-x-4 px-5 py-4 rounded-2xl font-medium transition-all duration-200 cursor-pointer ${
                  item.active 
                    ? "bg-gradient-to-r from-teal-500 to-teal-600 text-white shadow-lg shadow-teal-500/30 transform scale-105" 
                    : "text-slate-600 dark:text-slate-300 hover:bg-gradient-to-r hover:from-teal-50 hover:to-teal-100 dark:hover:from-teal-900/20 dark:hover:to-teal-800/20 hover:text-teal-700 dark:hover:text-teal-300 hover:shadow-md hover:transform hover:scale-102"
                }`}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 ${
                  item.active
                    ? "bg-white/20 shadow-lg"
                    : "bg-slate-100 dark:bg-slate-700 group-hover:bg-teal-100 dark:group-hover:bg-teal-800/30"
                }`}>
                  <i className={`${item.icon} text-lg ${item.active ? "text-white" : "text-slate-600 dark:text-slate-300 group-hover:text-teal-600 dark:group-hover:text-teal-400"}`}></i>
                </div>
                <span className="text-base">{item.label}</span>
              </div>
            </Link>
          ))}
        </div>
      </nav>

      {/* Premium User Profile */}
      <div className="p-6 border-t border-slate-200/50 dark:border-slate-700/50 mt-auto flex-shrink-0">
        <div className="mb-6 p-4 bg-gradient-to-r from-slate-100/60 to-slate-50/60 dark:from-slate-800/60 dark:to-slate-700/60 rounded-2xl backdrop-blur-sm border border-slate-200/30 dark:border-slate-600/30">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-slate-600 to-slate-800 dark:from-slate-300 dark:to-slate-500 rounded-2xl flex items-center justify-center shadow-lg">
              <User className="h-6 w-6 text-white dark:text-slate-800" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                {user ? `${user.firstName} ${user.lastName}` : 'User'}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>
        </div>
        
        <div className="space-y-3">
          <div className="flex items-center justify-center gap-2">
            <NotificationCenter />
            <ThemeToggle />
          </div>
          <Button
            onClick={handleLogout}
            variant="ghost"
            className="w-full justify-center py-3 px-4 rounded-xl font-medium text-slate-600 hover:text-red-600 hover:bg-gradient-to-r hover:from-red-50 hover:to-red-100 dark:text-slate-300 dark:hover:text-red-400 dark:hover:from-red-900/20 dark:hover:to-red-800/20 transition-all duration-200 hover:shadow-md"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
    </>
  );
}
