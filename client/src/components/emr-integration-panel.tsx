import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { RefreshCw, Plus, Zap, Database, ArrowUpDown, Settings, CheckCircle, AlertCircle, Clock } from "lucide-react";

interface EmrConnection {
  id: number;
  emrSystem: string;
  connectionName: string;
  baseUrl?: string;
  isActive: boolean;
  lastSyncAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface SyncLog {
  id: number;
  syncType: string;
  status: string;
  recordsProcessed: number;
  recordsSuccessful: number;
  recordsFailed: number;
  syncDuration?: number;
  createdAt: string;
}

export default function EMRIntegrationPanel() {
  const [showNewConnectionDialog, setShowNewConnectionDialog] = useState(false);
  const [selectedConnection, setSelectedConnection] = useState<EmrConnection | null>(null);
  const [syncInProgress, setSyncInProgress] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch EMR connections
  const { data: connections = [], isLoading: connectionsLoading } = useQuery<EmrConnection[]>({
    queryKey: ["/api/emr/connections"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/emr/connections");
      return response.json();
    }
  });

  // Create new connection mutation
  const createConnectionMutation = useMutation({
    mutationFn: async (connectionData: {
      emrSystem: string;
      connectionName: string;
      baseUrl?: string;
      clientId: string;
      clientSecret: string;
    }) => {
      const response = await apiRequest("POST", "/api/emr/connections", connectionData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emr/connections"] });
      setShowNewConnectionDialog(false);
      toast({
        title: "Connection Created",
        description: "EMR connection created successfully. Complete OAuth setup to activate.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create EMR connection",
        variant: "destructive",
      });
    }
  });

  // Sync patients mutation
  const syncPatientsMutation = useMutation({
    mutationFn: async (connectionId: number) => {
      const response = await apiRequest("POST", `/api/emr/connections/${connectionId}/sync/patients`);
      return response.json();
    },
    onSuccess: (data) => {
      setSyncInProgress(null);
      toast({
        title: "Sync Complete",
        description: `Synced ${data.recordsSuccessful} of ${data.recordsProcessed} patients successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/emr/connections"] });
    },
    onError: (error: any) => {
      setSyncInProgress(null);
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync patients",
        variant: "destructive",
      });
    }
  });

  // Sync encounters mutation
  const syncEncountersMutation = useMutation({
    mutationFn: async (connectionId: number) => {
      const response = await apiRequest("POST", `/api/emr/connections/${connectionId}/sync/encounters`);
      return response.json();
    },
    onSuccess: (data) => {
      setSyncInProgress(null);
      toast({
        title: "Sync Complete",
        description: `Synced ${data.recordsSuccessful} of ${data.recordsProcessed} encounters successfully.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/emr/connections"] });
    },
    onError: (error: any) => {
      setSyncInProgress(null);
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync encounters",
        variant: "destructive",
      });
    }
  });

  const handleSyncPatients = async (connectionId: number) => {
    setSyncInProgress(connectionId);
    syncPatientsMutation.mutate(connectionId);
  };

  const handleSyncEncounters = async (connectionId: number) => {
    setSyncInProgress(connectionId);
    syncEncountersMutation.mutate(connectionId);
  };

  const getEmrSystemIcon = (system: string) => {
    switch (system.toLowerCase()) {
      case 'epic':
        return '🏥';
      case 'cerner':
        return '🔬';
      case 'allscripts':
        return '📋';
      case 'athenahealth':
        return '⚕️';
      default:
        return '🏥';
    }
  };

  const getStatusBadge = (connection: EmrConnection) => {
    if (!connection.isActive) {
      return <Badge variant="secondary" className="text-orange-600">Setup Required</Badge>;
    }
    
    const lastSync = connection.lastSyncAt ? new Date(connection.lastSyncAt) : null;
    const hoursSinceSync = lastSync ? (Date.now() - lastSync.getTime()) / (1000 * 60 * 60) : null;
    
    if (!lastSync) {
      return <Badge variant="secondary" className="text-blue-600">Never Synced</Badge>;
    } else if (hoursSinceSync && hoursSinceSync < 1) {
      return <Badge variant="default" className="bg-green-500 text-white">Recently Synced</Badge>;
    } else if (hoursSinceSync && hoursSinceSync < 24) {
      return <Badge variant="secondary" className="text-green-600">Synced Today</Badge>;
    } else {
      return <Badge variant="secondary" className="text-gray-600">Needs Sync</Badge>;
    }
  };

  const NewConnectionDialog = () => {
    const [formData, setFormData] = useState({
      emrSystem: '',
      connectionName: '',
      baseUrl: '',
      clientId: '',
      clientSecret: ''
    });

    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!formData.emrSystem || !formData.connectionName || !formData.clientId || !formData.clientSecret) {
        toast({
          title: "Missing Fields",
          description: "Please fill in all required fields",
          variant: "destructive",
        });
        return;
      }
      createConnectionMutation.mutate(formData);
    };

    return (
      <Dialog open={showNewConnectionDialog} onOpenChange={setShowNewConnectionDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <Plus className="w-5 h-5 text-teal-600" />
              <span>Connect EMR System</span>
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="emrSystem">EMR System *</Label>
              <Select value={formData.emrSystem} onValueChange={(value) => setFormData(prev => ({...prev, emrSystem: value}))}>
                <SelectTrigger>
                  <SelectValue placeholder="Select EMR system" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="epic">Epic Systems</SelectItem>
                  <SelectItem value="cerner">Oracle Cerner</SelectItem>
                  <SelectItem value="allscripts">Allscripts</SelectItem>
                  <SelectItem value="athenahealth">athenahealth</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="connectionName">Connection Name *</Label>
              <Input
                id="connectionName"
                value={formData.connectionName}
                onChange={(e) => setFormData(prev => ({...prev, connectionName: e.target.value}))}
                placeholder="e.g., Main Hospital Epic"
              />
            </div>
            
            <div>
              <Label htmlFor="baseUrl">Base URL (Optional)</Label>
              <Input
                id="baseUrl"
                value={formData.baseUrl}
                onChange={(e) => setFormData(prev => ({...prev, baseUrl: e.target.value}))}
                placeholder="https://fhir.yourhospital.com/r4"
              />
            </div>
            
            <div>
              <Label htmlFor="clientId">Client ID *</Label>
              <Input
                id="clientId"
                value={formData.clientId}
                onChange={(e) => setFormData(prev => ({...prev, clientId: e.target.value}))}
                placeholder="Your app's client ID"
              />
            </div>
            
            <div>
              <Label htmlFor="clientSecret">Client Secret *</Label>
              <Input
                id="clientSecret"
                type="password"
                value={formData.clientSecret}
                onChange={(e) => setFormData(prev => ({...prev, clientSecret: e.target.value}))}
                placeholder="Your app's client secret"
              />
            </div>
            
            <div className="flex justify-end space-x-2 pt-4">
              <Button type="button" variant="outline" onClick={() => setShowNewConnectionDialog(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createConnectionMutation.isPending}>
                {createConnectionMutation.isPending ? "Creating..." : "Create Connection"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    );
  };

  if (connectionsLoading) {
    return (
      <Card className="card-hover transition-enhanced relative">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Database className="w-5 h-5 text-teal-600" />
            <span>EMR Integration</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="w-full p-4 bg-slate-100 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-slate-200 rounded"></div>
                      <div>
                        <div className="h-4 bg-slate-200 rounded w-32 mb-2"></div>
                        <div className="h-3 bg-slate-200 rounded w-20"></div>
                      </div>
                    </div>
                    <div className="w-16 h-6 bg-slate-200 rounded"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="card-hover transition-enhanced relative">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Database className="w-5 h-5 text-teal-600" />
              <span className="gradient-text">EMR Integration</span>
            </div>
            <Button
              size="sm"
              onClick={() => setShowNewConnectionDialog(true)}
              className="bg-teal-600 hover:bg-teal-700 text-white"
            >
              <Plus className="w-4 h-4 mr-1" />
              Connect EMR
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {connections.length === 0 ? (
            <div className="text-center py-8">
              <Database className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-700 mb-2">No EMR Connections</h3>
              <p className="text-slate-500 mb-4">
                Connect your EMR system to sync patient data, encounters, and export notes directly.
              </p>
              <Button onClick={() => setShowNewConnectionDialog(true)} className="bg-teal-600 hover:bg-teal-700 text-white">
                <Plus className="w-4 h-4 mr-2" />
                Connect Your First EMR
              </Button>
            </div>
          ) : (
            <ScrollArea className="h-80">
              <div className="space-y-3">
                {connections.map((connection) => (
                  <div key={connection.id} className="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-teal-700 rounded-lg flex items-center justify-center text-white text-lg">
                          {getEmrSystemIcon(connection.emrSystem)}
                        </div>
                        <div>
                          <h4 className="font-medium text-slate-900">{connection.connectionName}</h4>
                          <p className="text-sm text-slate-500 capitalize">{connection.emrSystem}</p>
                        </div>
                      </div>
                      {getStatusBadge(connection)}
                    </div>

                    {connection.lastSyncAt && (
                      <div className="text-xs text-slate-500 mb-3 flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>Last sync: {new Date(connection.lastSyncAt).toLocaleString()}</span>
                      </div>
                    )}

                    <Separator className="my-3" />

                    <div className="flex items-center justify-between">
                      <div className="flex space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSyncPatients(connection.id)}
                          disabled={syncInProgress === connection.id}
                          className="text-xs"
                        >
                          {syncInProgress === connection.id ? (
                            <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 mr-1" />
                          )}
                          Sync Patients
                        </Button>
                        
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleSyncEncounters(connection.id)}
                          disabled={syncInProgress === connection.id}
                          className="text-xs"
                        >
                          {syncInProgress === connection.id ? (
                            <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                          ) : (
                            <Zap className="w-3 h-3 mr-1" />
                          )}
                          Sync Encounters
                        </Button>
                      </div>

                      <Button size="sm" variant="ghost" className="text-slate-500">
                        <Settings className="w-3 h-3" />
                      </Button>
                    </div>

                    {!connection.isActive && (
                      <div className="mt-3 p-3 bg-orange-50 border border-orange-200 rounded-lg">
                        <div className="flex items-center space-x-2 text-orange-700">
                          <AlertCircle className="w-4 h-4" />
                          <span className="text-sm font-medium">OAuth Setup Required</span>
                        </div>
                        <p className="text-xs text-orange-600 mt-1">
                          Complete the OAuth authorization to activate this connection.
                        </p>
                        <Button size="sm" className="mt-2 bg-orange-600 hover:bg-orange-700 text-white">
                          Complete Setup
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <NewConnectionDialog />
    </>
  );
}