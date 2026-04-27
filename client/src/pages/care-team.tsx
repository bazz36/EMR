import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import Sidebar from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { UserPlus, Users, Mail, Shield, Trash2, Check, X, Clock, ArrowLeft } from "lucide-react";
import { type CareTeamMember, type CareTeamInvitation } from "@shared/schema";

type CareTeamMemberResponse = CareTeamMember & { permissions?: string[], specialization?: string, addedAt?: string | Date };
type CareTeamInvitationResponse = CareTeamInvitation & { specialization?: string };

export default function CareTeamPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    inviteeEmail: "",
    inviteeName: "",
    specialization: "",
    role: "consultant" as const,
    permissions: ["VIEW_PATIENT", "VIEW_NOTES"] as string[],
    message: ""
  });

  // Fetch care team members
  const { data: careTeam = [], isLoading: loadingTeam } = useQuery<CareTeamMemberResponse[]>({
    queryKey: ["/api/care-team"],
    enabled: !!user
  });

  // Fetch sent invitations
  const { data: sentInvitations = [], isLoading: loadingSent } = useQuery<CareTeamInvitationResponse[]>({
    queryKey: ["/api/care-team/invitations/sent"],
    enabled: !!user
  });

  // Fetch pending invitations for current user
  const { data: pendingInvitations = [], isLoading: loadingPending } = useQuery<CareTeamInvitationResponse[]>({
    queryKey: ["/api/care-team/invitations/pending"],
    enabled: !!user
  });

  // Send invitation mutation
  const sendInvitationMutation = useMutation({
    mutationFn: async (data: typeof inviteForm) => {
      const response = await apiRequest("POST", "/api/care-team/invitations", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/care-team/invitations/sent"] });
      toast({
        title: "Invitation Sent",
        description: "Your care team invitation has been sent successfully."
      });
      setInviteDialogOpen(false);
      setInviteForm({
        inviteeEmail: "",
        inviteeName: "",
        specialization: "",
        role: "consultant",
        permissions: ["VIEW_PATIENT", "VIEW_NOTES"],
        message: ""
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send invitation",
        variant: "destructive"
      });
    }
  });

  // Accept invitation mutation
  const acceptInvitationMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      const response = await apiRequest("POST", `/api/care-team/invitations/${invitationId}/accept`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/care-team/invitations/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/care-team"] });
      toast({
        title: "Invitation Accepted",
        description: "You are now part of the care team!"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to accept invitation",
        variant: "destructive"
      });
    }
  });

  // Reject invitation mutation
  const rejectInvitationMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      const response = await apiRequest("POST", `/api/care-team/invitations/${invitationId}/reject`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/care-team/invitations/pending"] });
      toast({
        title: "Invitation Rejected",
        description: "The invitation has been declined."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to reject invitation",
        variant: "destructive"
      });
    }
  });

  // Remove team member mutation
  const removeTeamMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      const response = await apiRequest("DELETE", `/api/care-team/${memberId}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/care-team"] });
      toast({
        title: "Member Removed",
        description: "The team member has been removed from your care team."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove team member",
        variant: "destructive"
      });
    }
  });

  const handlePermissionToggle = (permission: string) => {
    setInviteForm(prev => ({
      ...prev,
      permissions: prev.permissions.includes(permission)
        ? prev.permissions.filter(p => p !== permission)
        : [...prev.permissions, permission]
    }));
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "primary_care": return "bg-indigo-500 text-white";
      case "specialist": return "bg-violet-500 text-white";
      case "consultant": return "bg-purple-500 text-white";
      case "resident": return "bg-blue-500 text-white";
      default: return "bg-gray-500 text-white";
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "pending": return "bg-yellow-500 text-white";
      case "accepted": return "bg-green-500 text-white";
      case "rejected": return "bg-red-500 text-white";
      default: return "bg-gray-500 text-white";
    }
  };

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
                onClick={() => setLocation("/dashboard")}
                className="hover:bg-indigo-100 dark:hover:bg-slate-800"
                data-testid="button-back"
              >
                <ArrowLeft className="h-5 w-5 text-indigo-600" />
              </Button>
              <h1 className="text-4xl font-bold text-slate-900 dark:text-white">
                Collaborative Care Network
              </h1>
            </div>
            <p className="text-lg text-slate-600 dark:text-slate-400 ml-14">
              Build your multi-provider care team and collaborate on patient cases
            </p>
          </div>

          {/* Pending Invitations Alert */}
          {pendingInvitations.length > 0 && (
            <Card className="mb-6 border-indigo-200 bg-indigo-50 dark:bg-indigo-950/30 dark:border-indigo-800">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-indigo-900 dark:text-indigo-100">
                  <Mail className="h-5 w-5" />
                  You have {pendingInvitations.length} pending invitation{pendingInvitations.length > 1 ? 's' : ''}
                </CardTitle>
                <CardDescription className="text-indigo-700 dark:text-indigo-300">
                  Review and respond to care team invitations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {pendingInvitations.map((invitation) => (
                    <div 
                      key={invitation.id}
                      className="flex items-center justify-between p-4 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      <div className="flex-1">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {invitation.inviterName} invited you to join their care team
                        </p>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                          Role: <span className="font-medium">{invitation.role.replace('_', ' ')}</span>
                          {invitation.specialization && ` • ${invitation.specialization}`}
                        </p>
                        {invitation.message && (
                          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 italic">
                            "{invitation.message}"
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2 ml-4">
                        <Button
                          size="sm"
                          onClick={() => acceptInvitationMutation.mutate(invitation.id)}
                          disabled={acceptInvitationMutation.isPending}
                          className="bg-green-600 hover:bg-green-700 text-white"
                          data-testid={`button-accept-invitation-${invitation.id}`}
                        >
                          <Check className="h-4 w-4 mr-1" />
                          Accept
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => rejectInvitationMutation.mutate(invitation.id)}
                          disabled={rejectInvitationMutation.isPending}
                          data-testid={`button-reject-invitation-${invitation.id}`}
                        >
                          <X className="h-4 w-4 mr-1" />
                          Decline
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <Tabs defaultValue="team" className="space-y-6">
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="team" data-testid="tab-team">
                <Users className="h-4 w-4 mr-2" />
                My Care Team ({careTeam.length})
              </TabsTrigger>
              <TabsTrigger value="invitations" data-testid="tab-invitations">
                <Mail className="h-4 w-4 mr-2" />
                Sent Invitations ({sentInvitations.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="team" className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                    Care Team Members
                  </h2>
                  <p className="text-slate-600 dark:text-slate-400">
                    Providers who collaborate with you on patient cases
                  </p>
                </div>
                <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-indigo-600 hover:bg-indigo-700 text-white" data-testid="button-invite-provider">
                      <UserPlus className="h-4 w-4 mr-2" />
                      Invite Provider
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Invite Provider to Care Team</DialogTitle>
                      <DialogDescription>
                        Send an invitation to another healthcare provider to collaborate on patient cases.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label htmlFor="inviteeName">Provider Name *</Label>
                        <Input
                          id="inviteeName"
                          value={inviteForm.inviteeName}
                          onChange={(e) => setInviteForm({...inviteForm, inviteeName: e.target.value})}
                          placeholder="Dr. Jane Smith"
                          data-testid="input-invitee-name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="inviteeEmail">Email Address *</Label>
                        <Input
                          id="inviteeEmail"
                          type="email"
                          value={inviteForm.inviteeEmail}
                          onChange={(e) => setInviteForm({...inviteForm, inviteeEmail: e.target.value})}
                          placeholder="jane.smith@hospital.com"
                          data-testid="input-invitee-email"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="specialization">Specialization</Label>
                        <Input
                          id="specialization"
                          value={inviteForm.specialization}
                          onChange={(e) => setInviteForm({...inviteForm, specialization: e.target.value})}
                          placeholder="e.g., Orthopedic Surgery, Physical Therapy"
                          data-testid="input-specialization"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="role">Role *</Label>
                        <Select
                          value={inviteForm.role}
                          onValueChange={(value: any) => setInviteForm({...inviteForm, role: value})}
                        >
                          <SelectTrigger data-testid="select-role">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="primary_care">Primary Care</SelectItem>
                            <SelectItem value="specialist">Specialist</SelectItem>
                            <SelectItem value="consultant">Consultant</SelectItem>
                            <SelectItem value="resident">Resident</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Permissions</Label>
                        <div className="space-y-2">
                          {[
                            { id: "VIEW_PATIENT", label: "View Patient Information" },
                            { id: "VIEW_NOTES", label: "View SOAP Notes" },
                            { id: "EDIT_NOTES", label: "Edit SOAP Notes" },
                            { id: "VIEW_LABS", label: "View Lab Results" },
                            { id: "ADD_COMMENTS", label: "Add Comments" }
                          ].map((permission) => (
                            <div key={permission.id} className="flex items-center space-x-2">
                              <Checkbox
                                id={permission.id}
                                checked={inviteForm.permissions.includes(permission.id)}
                                onCheckedChange={() => handlePermissionToggle(permission.id)}
                                data-testid={`checkbox-permission-${permission.id}`}
                              />
                              <Label htmlFor={permission.id} className="text-sm font-normal cursor-pointer">
                                {permission.label}
                              </Label>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="message">Personal Message (Optional)</Label>
                        <Input
                          id="message"
                          value={inviteForm.message}
                          onChange={(e) => setInviteForm({...inviteForm, message: e.target.value})}
                          placeholder="Looking forward to collaborating with you..."
                          data-testid="input-message"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setInviteDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button
                        onClick={() => sendInvitationMutation.mutate(inviteForm)}
                        disabled={!inviteForm.inviteeEmail || !inviteForm.inviteeName || sendInvitationMutation.isPending}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white"
                        data-testid="button-send-invitation"
                      >
                        Send Invitation
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>

              {loadingTeam ? (
                <div className="text-center py-12 text-slate-500">
                  Loading care team...
                </div>
              ) : careTeam.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Users className="h-12 w-12 text-slate-400 mb-4" />
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                      No team members yet
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 text-center mb-4">
                      Start building your collaborative care network by inviting providers
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {careTeam.map((member) => (
                    <Card key={member.id} className="hover:shadow-lg transition-shadow" data-testid={`card-team-member-${member.id}`}>
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <CardTitle className="text-lg">{member.memberName}</CardTitle>
                            <CardDescription className="text-sm">
                              {member.memberEmail}
                            </CardDescription>
                          </div>
                          <Badge className={getRoleBadgeColor((member as any).role)}>
                            {(member as any).role.replace('_', ' ')}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {member.specialization && (
                          <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                            {member.specialization}
                          </p>
                        )}
                        <div className="space-y-2">
                          <div className="flex items-center gap-2 text-sm">
                            <Shield className="h-4 w-4 text-indigo-500" />
                            <span className="text-slate-600 dark:text-slate-400">
                              {member.permissions?.length || 0} permission{(member.permissions?.length || 0) > 1 ? 's' : ''}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500">
                            Added {member.addedAt ? new Date(member.addedAt).toLocaleDateString() : 'Unknown'}
                          </div>
                        </div>
                        <div className="mt-4">
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950"
                            onClick={() => {
                              if (confirm(`Remove ${member.memberName} from your care team?`)) {
                                removeTeamMemberMutation.mutate(member.id);
                              }
                            }}
                            data-testid={`button-remove-member-${member.id}`}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Remove
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="invitations" className="space-y-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  Sent Invitations
                </h2>
                <p className="text-slate-600 dark:text-slate-400">
                  Track the status of invitations you've sent
                </p>
              </div>

              {loadingSent ? (
                <div className="text-center py-12 text-slate-500">
                  Loading invitations...
                </div>
              ) : sentInvitations.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Mail className="h-12 w-12 text-slate-400 mb-4" />
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                      No invitations sent
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 text-center">
                      Invite providers to collaborate on patient cases
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {sentInvitations.map((invitation) => (
                    <Card key={invitation.id} data-testid={`card-invitation-${invitation.id}`}>
                      <CardContent className="flex items-center justify-between p-6">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-slate-900 dark:text-white">
                              {invitation.inviteeName}
                            </h3>
                            <Badge className={getStatusBadgeColor(invitation.status)}>
                              {invitation.status === "pending" && <Clock className="h-3 w-3 mr-1" />}
                              {invitation.status === "accepted" && <Check className="h-3 w-3 mr-1" />}
                              {invitation.status === "rejected" && <X className="h-3 w-3 mr-1" />}
                              {invitation.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {invitation.inviteeEmail}
                          </p>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            Role: {invitation.role.replace('_', ' ')}
                            {invitation.specialization && ` • ${invitation.specialization}`}
                          </p>
                          <p className="text-xs text-slate-500 mt-2">
                            Sent {new Date(invitation.createdAt).toLocaleDateString()}
                            {invitation.acceptedAt && ` • Accepted ${new Date(invitation.acceptedAt).toLocaleDateString()}`}
                            {invitation.rejectedAt && ` • Rejected ${new Date(invitation.rejectedAt).toLocaleDateString()}`}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
