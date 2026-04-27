import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import Sidebar from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, Eye, FileText, Share2, UserCheck, Calendar, Activity, ArrowLeft } from "lucide-react";
import { type SharedPatientAccess, type Patient } from "@shared/schema";
import { useLocation } from "wouter";

type SharedPatientAccessResponse = SharedPatientAccess & {
  sharedByName?: string;
  accessLevel: string;
  sharedByUserId?: string;
  notes?: string;
  lastAccessedAt?: string | Date;
  sharedAt: Date;
};

export default function SharedPatientsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { setSelectedPatient } = usePatient();
  const [, navigate] = useLocation();

  // Fetch shared patients
  const { data: sharedAccess = [], isLoading } = useQuery<SharedPatientAccessResponse[]>({
    queryKey: ["/api/shared-patients"],
    enabled: !!user
  });

  // Update last access time
  const updateAccessTimeMutation = useMutation({
    mutationFn: async (accessId: string) => {
      const response = await apiRequest("POST", `/api/shared-access/${accessId}/access`, {});
      return response.json();
    }
  });

  const handleViewPatient = async (access: SharedPatientAccessResponse) => {
    // Update last access time
    await updateAccessTimeMutation.mutateAsync(access.id);
    
    // Create a patient object from the shared access data
    const patient: Patient = {
      id: access.patientId,
      mrn: "",
      name: `Shared Patient (${access.sharedByName})`,
      dateOfBirth: "",
      phone: "",
      email: "",
      address: "",
      insuranceProvider: "",
      insurancePolicyNumber: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      medicalHistory: "",
      allergies: "",
      currentMedications: "",
      createdAt: access.sharedAt,
      updatedAt: access.sharedAt,
      userId: String(user?.id || ""),
      profileId: null
    } as any as Patient;
    
    setSelectedPatient(patient);
    
    toast({
      title: "Patient Selected",
      description: `Viewing patient shared by ${access.sharedByName}`
    });
    
    // Navigate to patient notes
    navigate("/patients");
  };

  const getAccessLevelBadge = (level: string) => {
    switch (level) {
      case "view":
        return <Badge className="bg-blue-500 text-white"><Eye className="h-3 w-3 mr-1" />View Only</Badge>;
      case "comment":
        return <Badge className="bg-green-500 text-white"><FileText className="h-3 w-3 mr-1" />Comment</Badge>;
      case "edit":
        return <Badge className="bg-violet-500 text-white"><FileText className="h-3 w-3 mr-1" />Edit</Badge>;
      default:
        return <Badge>{level}</Badge>;
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const formatDateTime = (date: Date) => {
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Group shared patients by access level
  const groupedByLevel = sharedAccess.reduce((acc, access) => {
    const level = access.accessLevel;
    if (!acc[level]) acc[level] = [];
    acc[level].push(access);
    return acc;
  }, {} as Record<string, SharedPatientAccessResponse[]>);

  return (
    <div className="flex h-screen bg-gradient-to-br from-slate-50 via-white to-violet-50 dark:from-slate-900 dark:via-slate-800 dark:to-violet-950">
      <Sidebar />
      
      <main className="flex-1 overflow-y-auto">
        <div className="container mx-auto px-6 py-8">
          <div className="mb-8">
            <div className="flex items-center gap-4 mb-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/dashboard")}
                className="hover:bg-indigo-100 dark:hover:bg-slate-800"
                data-testid="button-back"
              >
                <ArrowLeft className="h-5 w-5 text-indigo-600" />
              </Button>
              <h1 className="text-4xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
                <Share2 className="h-10 w-10 text-indigo-600" />
                Shared Patients
              </h1>
            </div>
            <p className="text-lg text-slate-600 dark:text-slate-400 ml-14">
              View and collaborate on patient cases shared with you by other providers
            </p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <Card className="border-indigo-200 bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/30 dark:to-slate-900">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Total Shared</p>
                    <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400 mt-2">{sharedAccess.length}</p>
                  </div>
                  <div className="h-12 w-12 bg-indigo-100 dark:bg-indigo-900/50 rounded-lg flex items-center justify-center">
                    <Users className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-violet-200 bg-gradient-to-br from-violet-50 to-white dark:from-violet-950/30 dark:to-slate-900">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Active Cases</p>
                    <p className="text-3xl font-bold text-violet-600 dark:text-violet-400 mt-2">
                      {sharedAccess.filter(a => a.lastAccessedAt).length}
                    </p>
                  </div>
                  <div className="h-12 w-12 bg-violet-100 dark:bg-violet-900/50 rounded-lg flex items-center justify-center">
                    <Activity className="h-6 w-6 text-violet-600 dark:text-violet-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-green-200 bg-gradient-to-br from-green-50 to-white dark:from-green-950/30 dark:to-slate-900">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Providers</p>
                    <p className="text-3xl font-bold text-green-600 dark:text-green-400 mt-2">
                      {new Set(sharedAccess.map(a => a.sharedByUserId)).size}
                    </p>
                  </div>
                  <div className="h-12 w-12 bg-green-100 dark:bg-green-900/50 rounded-lg flex items-center justify-center">
                    <UserCheck className="h-6 w-6 text-green-600 dark:text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Shared Patients List */}
          {isLoading ? (
            <div className="text-center py-12 text-slate-500">
              Loading shared patients...
            </div>
          ) : sharedAccess.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-16">
                <Share2 className="h-16 w-16 text-slate-400 mb-4" />
                <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
                  No shared patients yet
                </h3>
                <p className="text-slate-600 dark:text-slate-400 text-center max-w-md">
                  When other providers share patient cases with you, they will appear here for collaborative care.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Tabs defaultValue="all" className="space-y-6">
              <TabsList>
                <TabsTrigger value="all" data-testid="tab-all">
                  All ({sharedAccess.length})
                </TabsTrigger>
                <TabsTrigger value="view" data-testid="tab-view">
                  View Only ({groupedByLevel.view?.length || 0})
                </TabsTrigger>
                <TabsTrigger value="comment" data-testid="tab-comment">
                  Comment ({groupedByLevel.comment?.length || 0})
                </TabsTrigger>
                <TabsTrigger value="edit" data-testid="tab-edit">
                  Edit ({groupedByLevel.edit?.length || 0})
                </TabsTrigger>
              </TabsList>

              <TabsContent value="all" className="space-y-4">
                {sharedAccess.map((access) => (
                  <Card key={access.id} className="hover:shadow-lg transition-shadow" data-testid={`card-shared-patient-${access.id}`}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <CardTitle className="text-lg">Patient Case</CardTitle>
                            {getAccessLevelBadge(access.accessLevel)}
                          </div>
                          <CardDescription>
                            Shared by <span className="font-semibold">{access.sharedByName}</span>
                            {access.sharedWithEmail && ` (${access.sharedWithEmail})`}
                          </CardDescription>
                        </div>
                        <Button
                          onClick={() => handleViewPatient(access)}
                          className="bg-indigo-600 hover:bg-indigo-700 text-white"
                          data-testid={`button-view-patient-${access.id}`}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          View Patient
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-slate-600 dark:text-slate-400 mb-1">
                            <Calendar className="h-4 w-4 inline mr-1" />
                            Shared On
                          </p>
                          <p className="font-medium text-slate-900 dark:text-white">
                            {formatDate(access.sharedAt)}
                          </p>
                        </div>
                        
                        {access.lastAccessedAt && (
                          <div>
                            <p className="text-slate-600 dark:text-slate-400 mb-1">
                              <Activity className="h-4 w-4 inline mr-1" />
                              Last Accessed
                            </p>
                            <p className="font-medium text-slate-900 dark:text-white">
                              {formatDateTime(access.lastAccessedAt)}
                            </p>
                          </div>
                        )}
                        
                        {access.notes && (
                          <div className="md:col-span-2">
                            <p className="text-slate-600 dark:text-slate-400 mb-1">Notes</p>
                            <p className="font-medium text-slate-900 dark:text-white italic">
                              "{access.notes}"
                            </p>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>

              {Object.entries(groupedByLevel).map(([level, accessList]) => (
                <TabsContent key={level} value={level} className="space-y-4">
                  {accessList.map((access) => (
                    <Card key={access.id} className="hover:shadow-lg transition-shadow">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <CardTitle className="text-lg">Patient Case</CardTitle>
                              {getAccessLevelBadge(access.accessLevel)}
                            </div>
                            <CardDescription>
                              Shared by <span className="font-semibold">{access.sharedByName}</span>
                            </CardDescription>
                          </div>
                          <Button
                            onClick={() => handleViewPatient(access)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white"
                          >
                            <Eye className="h-4 w-4 mr-2" />
                            View Patient
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                          <div>
                            <p className="text-slate-600 dark:text-slate-400 mb-1">
                              <Calendar className="h-4 w-4 inline mr-1" />
                              Shared On
                            </p>
                            <p className="font-medium text-slate-900 dark:text-white">
                              {formatDate(access.sharedAt)}
                            </p>
                          </div>
                          
                          {access.lastAccessedAt && (
                            <div>
                              <p className="text-slate-600 dark:text-slate-400 mb-1">
                                <Activity className="h-4 w-4 inline mr-1" />
                                Last Accessed
                              </p>
                              <p className="font-medium text-slate-900 dark:text-white">
                                {formatDateTime(access.lastAccessedAt)}
                              </p>
                            </div>
                          )}
                          
                          {access.notes && (
                            <div className="md:col-span-2">
                              <p className="text-slate-600 dark:text-slate-400 mb-1">Notes</p>
                              <p className="font-medium text-slate-900 dark:text-white italic">
                                "{access.notes}"
                              </p>
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>
              ))}
            </Tabs>
          )}
        </div>
      </main>
    </div>
  );
}
