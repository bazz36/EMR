import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth, type UserProfile } from "@/lib/auth";
import Sidebar from "@/components/sidebar";
import { insertUserProfileSchema } from "@shared/schema";
import { Plus, Edit, Trash2, User, Building, Shield, ArrowLeft } from "lucide-react";

interface ProfileFormData {
  profileName: string;
  specialty: string;
  licenseNumber?: string;
  npiNumber?: string;
  hospitalAffiliation?: string;
  isDefault: boolean;
}

export default function Profiles() {
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<UserProfile | null>(null);
  const { user, refreshUserData } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: profiles = [], isLoading } = useQuery({
    queryKey: ['/api/profiles'],
    queryFn: async () => {
      const token = localStorage.getItem('auth_token');
      const response = await fetch('/api/profiles', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch profiles');
      return response.json();
    },
  });

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(insertUserProfileSchema.omit({ userId: true })),
    defaultValues: {
      profileName: "",
      specialty: "",
      licenseNumber: "",
      npiNumber: "",
      hospitalAffiliation: "",
      isDefault: false,
    },
  });

  const createProfileMutation = useMutation({
    mutationFn: async (data: ProfileFormData) => {
      const token = localStorage.getItem('auth_token');
      const response = await fetch('/api/profiles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create profile');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/profiles'] });
      refreshUserData();
      setIsCreateDialogOpen(false);
      form.reset();
      toast({
        title: "Profile Created",
        description: "Your new doctor profile has been created successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<ProfileFormData> }) => {
      const token = localStorage.getItem('auth_token');
      const response = await fetch(`/api/profiles/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update profile');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/profiles'] });
      refreshUserData();
      setEditingProfile(null);
      form.reset();
      toast({
        title: "Profile Updated",
        description: "Profile has been updated successfully.",
      });
    },
  });

  const deleteProfileMutation = useMutation({
    mutationFn: async (id: number) => {
      const token = localStorage.getItem('auth_token');
      const response = await fetch(`/api/profiles/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete profile');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/profiles'] });
      refreshUserData();
      toast({
        title: "Profile Deleted",
        description: "Profile has been deleted successfully.",
      });
    },
  });

  const onSubmit = (data: ProfileFormData) => {
    if (editingProfile) {
      updateProfileMutation.mutate({ id: editingProfile.id, data });
    } else {
      createProfileMutation.mutate(data);
    }
  };

  const handleEdit = (profile: UserProfile) => {
    setEditingProfile(profile);
    form.reset({
      profileName: profile.profileName,
      specialty: profile.specialty,
      licenseNumber: profile.licenseNumber || "",
      npiNumber: profile.npiNumber || "",
      hospitalAffiliation: profile.hospitalAffiliation || "",
      isDefault: profile.isDefault,
    });
    setIsCreateDialogOpen(true);
  };

  const handleDelete = (profile: UserProfile) => {
    if (confirm(`Are you sure you want to delete the profile "${profile.profileName}"?`)) {
      deleteProfileMutation.mutate(profile.id);
    }
  };

  const handleCloseDialog = () => {
    setIsCreateDialogOpen(false);
    setEditingProfile(null);
    form.reset();
  };

  const specialties = [
    "Orthopedic Surgery",
    "Sports Medicine",
    "Spine Surgery",
    "Hand Surgery",
    "Foot and Ankle Surgery",
    "Pediatric Orthopedics",
    "Trauma Surgery",
    "Joint Replacement",
    "Arthroscopic Surgery",
    "Other",
  ];

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white shadow-sm border-b border-slate-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLocation("/dashboard")}
                className="hover:bg-indigo-100"
                data-testid="button-back"
              >
                <ArrowLeft className="h-5 w-5 text-indigo-600" />
              </Button>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Doctor Profiles</h2>
                <p className="text-slate-600">Manage multiple doctor profiles for your account</p>
              </div>
            </div>
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Profile
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {editingProfile ? 'Edit Profile' : 'Create New Profile'}
                  </DialogTitle>
                  <DialogDescription>
                    {editingProfile 
                      ? 'Update the doctor profile information'
                      : 'Add a new doctor profile to your account'
                    }
                  </DialogDescription>
                </DialogHeader>
                
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="profileName">Profile Name</Label>
                    <Input
                      id="profileName"
                      placeholder="Dr. John Smith - Orthopedic Surgery"
                      {...form.register("profileName")}
                    />
                    {form.formState.errors.profileName && (
                      <p className="text-sm text-red-600">{form.formState.errors.profileName.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="specialty">Specialty</Label>
                    <Select 
                      value={form.watch("specialty")} 
                      onValueChange={(value) => form.setValue("specialty", value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select specialty" />
                      </SelectTrigger>
                      <SelectContent>
                        {specialties.map((specialty) => (
                          <SelectItem key={specialty} value={specialty}>
                            {specialty}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {form.formState.errors.specialty && (
                      <p className="text-sm text-red-600">{form.formState.errors.specialty.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="licenseNumber">Medical License Number</Label>
                    <Input
                      id="licenseNumber"
                      placeholder="e.g., MD123456"
                      {...form.register("licenseNumber")}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="npiNumber">NPI Number</Label>
                    <Input
                      id="npiNumber"
                      placeholder="e.g., 1234567890"
                      {...form.register("npiNumber")}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="hospitalAffiliation">Hospital/Clinic Affiliation</Label>
                    <Input
                      id="hospitalAffiliation"
                      placeholder="e.g., City General Hospital"
                      {...form.register("hospitalAffiliation")}
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="isDefault"
                      {...form.register("isDefault")}
                      className="rounded border-gray-300"
                    />
                    <Label htmlFor="isDefault" className="text-sm">
                      Set as default profile
                    </Label>
                  </div>

                  <div className="flex justify-end space-x-2 pt-4">
                    <Button type="button" variant="outline" onClick={handleCloseDialog}>
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={createProfileMutation.isPending || updateProfileMutation.isPending}
                    >
                      {createProfileMutation.isPending || updateProfileMutation.isPending ? (
                        <div className="flex items-center space-x-2">
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>{editingProfile ? 'Updating...' : 'Creating...'}</span>
                        </div>
                      ) : (
                        editingProfile ? 'Update Profile' : 'Create Profile'
                      )}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </header>

        <div className="flex-1 p-6 overflow-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : profiles.length === 0 ? (
            <div className="text-center py-12">
              <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Profiles Yet</h3>
              <p className="text-gray-600 mb-6">
                Create your first doctor profile to get started with OrthoPal AI
              </p>
              <Button onClick={() => setIsCreateDialogOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create First Profile
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {profiles.map((profile: UserProfile) => (
                <Card key={profile.id} className="hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="text-lg flex items-center">
                          {profile.profileName}
                          {profile.isDefault && (
                            <Badge variant="secondary" className="ml-2 text-xs">
                              Default
                            </Badge>
                          )}
                        </CardTitle>
                        <CardDescription className="flex items-center mt-1">
                          <Shield className="h-4 w-4 mr-1" />
                          {profile.specialty}
                        </CardDescription>
                      </div>
                      <div className="flex space-x-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEdit(profile)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(profile)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    {profile.licenseNumber && (
                      <div className="flex items-center text-gray-600">
                        <span className="font-medium w-20">License:</span>
                        <span>{profile.licenseNumber}</span>
                      </div>
                    )}
                    {profile.npiNumber && (
                      <div className="flex items-center text-gray-600">
                        <span className="font-medium w-20">NPI:</span>
                        <span>{profile.npiNumber}</span>
                      </div>
                    )}
                    {profile.hospitalAffiliation && (
                      <div className="flex items-center text-gray-600">
                        <Building className="h-4 w-4 mr-2" />
                        <span>{profile.hospitalAffiliation}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}