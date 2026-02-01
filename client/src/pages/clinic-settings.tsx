import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { type ClinicSettings, type InsertClinicSettings } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Sidebar from "@/components/sidebar";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ArrowLeft } from "lucide-react";

const clinicSettingsFormSchema = z.object({
  clinicName: z.string().min(1, "Clinic name is required"),
  address: z.string().min(1, "Address is required"),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  zipCode: z.string().min(1, "ZIP code is required"),
  phone: z.string().min(1, "Phone number is required"),
  fax: z.string().optional(),
  email: z.string().email("Invalid email address").optional(),
  website: z.string().optional(),
  providerName: z.string().min(1, "Provider name is required"),
  providerTitle: z.string().optional(),
  providerSpecialty: z.string().optional(),
  providerNPI: z.string().optional(),
  providerLicense: z.string().optional(),
  providerDEA: z.string().optional(),
  letterhead: z.string().optional(),
  footerText: z.string().optional(),
  taxId: z.string().optional(),
});

type ClinicSettingsForm = z.infer<typeof clinicSettingsFormSchema>;

export default function ClinicSettings() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const { data: clinicSettings, isLoading } = useQuery<ClinicSettings>({
    queryKey: ["/api/clinic-settings"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/clinic-settings");
      return response.json();
    }
  });

  const form = useForm<ClinicSettingsForm>({
    resolver: zodResolver(clinicSettingsFormSchema),
    defaultValues: {
      clinicName: clinicSettings?.clinicName || "",
      address: clinicSettings?.address || "",
      city: clinicSettings?.city || "",
      state: clinicSettings?.state || "",
      zipCode: clinicSettings?.zipCode || "",
      phone: clinicSettings?.phone || "",
      fax: clinicSettings?.fax || "",
      email: clinicSettings?.email || "",
      website: clinicSettings?.website || "",
      providerName: clinicSettings?.providerName || "",
      providerTitle: clinicSettings?.providerTitle || "",
      providerSpecialty: clinicSettings?.providerSpecialty || "",
      providerNPI: clinicSettings?.providerNPI || "",
      providerLicense: clinicSettings?.providerLicense || "",
      providerDEA: clinicSettings?.providerDEA || "",
      letterhead: clinicSettings?.letterhead || "",
      footerText: clinicSettings?.footerText || "",
      taxId: clinicSettings?.taxId || "",
    }
  });

  const saveSettingsMutation = useMutation({
    mutationFn: async (data: ClinicSettingsForm) => {
      const method = clinicSettings ? "PUT" : "POST";
      const response = await apiRequest(method, "/api/clinic-settings", data);
      return response.json();
    },
    onSuccess: (savedData) => {
      // Update the query cache with the saved data immediately
      queryClient.setQueryData(["/api/clinic-settings"], savedData);
      
      // Then invalidate to ensure fresh data
      queryClient.invalidateQueries({ queryKey: ["/api/clinic-settings"] });
      
      toast({
        title: "Settings Saved",
        description: "Your clinic settings have been updated successfully."
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save settings. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Reset form when data loads, but not during mutation
  useEffect(() => {
    if (clinicSettings && !saveSettingsMutation.isPending) {
      form.reset({
        clinicName: clinicSettings.clinicName || "",
        address: clinicSettings.address || "",
        city: clinicSettings.city || "",
        state: clinicSettings.state || "",
        zipCode: clinicSettings.zipCode || "",
        phone: clinicSettings.phone || "",
        fax: clinicSettings.fax || "",
        email: clinicSettings.email || "",
        website: clinicSettings.website || "",
        providerName: clinicSettings.providerName || "",
        providerTitle: clinicSettings.providerTitle || "",
        providerSpecialty: clinicSettings.providerSpecialty || "",
        providerNPI: clinicSettings.providerNPI || "",
        providerLicense: clinicSettings.providerLicense || "",
        providerDEA: clinicSettings.providerDEA || "",
        letterhead: clinicSettings.letterhead || "",
        footerText: clinicSettings.footerText || "",
        taxId: clinicSettings.taxId || "",
      });
    }
  }, [clinicSettings, form, saveSettingsMutation.isPending]);

  const onSubmit = (data: ClinicSettingsForm) => {
    saveSettingsMutation.mutate(data);
  };

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="backdrop-blur-xl dark:bg-slate-900/80 shadow-sm border-b border-slate-200/50 dark:border-slate-700/50 px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLocation("/dashboard")}
                className="hover:bg-indigo-100 dark:hover:bg-slate-800"
                data-testid="button-back"
              >
                <ArrowLeft className="h-5 w-5 text-indigo-600" />
              </Button>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Clinic Settings</h2>
                <p className="text-slate-600">Configure your clinic and provider information</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Clinic Information */}
              <Card className="border-slate-200/50 shadow-sm">
              <CardHeader className="bg-gradient-to-r from-slate-50 to-white dark:from-slate-800 dark:to-slate-700 border-b border-slate-200/50">
                <CardTitle className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center space-x-3">
                  <i className="fas fa-hospital text-teal-600"></i>
                  <span>Clinic Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="clinicName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Clinic Name *</FormLabel>
                          <FormControl>
                            <Input placeholder="OrthoPal Medical Center" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Number *</FormLabel>
                          <FormControl>
                            <Input placeholder="(555) 123-4567" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Address *</FormLabel>
                        <FormControl>
                          <Input placeholder="123 Medical Drive" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City *</FormLabel>
                          <FormControl>
                            <Input placeholder="San Francisco" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State *</FormLabel>
                          <FormControl>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select state" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="AL">Alabama</SelectItem>
                                <SelectItem value="AK">Alaska</SelectItem>
                                <SelectItem value="AZ">Arizona</SelectItem>
                                <SelectItem value="AR">Arkansas</SelectItem>
                                <SelectItem value="CA">California</SelectItem>
                                <SelectItem value="CO">Colorado</SelectItem>
                                <SelectItem value="CT">Connecticut</SelectItem>
                                <SelectItem value="DE">Delaware</SelectItem>
                                <SelectItem value="FL">Florida</SelectItem>
                                <SelectItem value="GA">Georgia</SelectItem>
                                <SelectItem value="HI">Hawaii</SelectItem>
                                <SelectItem value="ID">Idaho</SelectItem>
                                <SelectItem value="IL">Illinois</SelectItem>
                                <SelectItem value="IN">Indiana</SelectItem>
                                <SelectItem value="IA">Iowa</SelectItem>
                                <SelectItem value="KS">Kansas</SelectItem>
                                <SelectItem value="KY">Kentucky</SelectItem>
                                <SelectItem value="LA">Louisiana</SelectItem>
                                <SelectItem value="ME">Maine</SelectItem>
                                <SelectItem value="MD">Maryland</SelectItem>
                                <SelectItem value="MA">Massachusetts</SelectItem>
                                <SelectItem value="MI">Michigan</SelectItem>
                                <SelectItem value="MN">Minnesota</SelectItem>
                                <SelectItem value="MS">Mississippi</SelectItem>
                                <SelectItem value="MO">Missouri</SelectItem>
                                <SelectItem value="MT">Montana</SelectItem>
                                <SelectItem value="NE">Nebraska</SelectItem>
                                <SelectItem value="NV">Nevada</SelectItem>
                                <SelectItem value="NH">New Hampshire</SelectItem>
                                <SelectItem value="NJ">New Jersey</SelectItem>
                                <SelectItem value="NM">New Mexico</SelectItem>
                                <SelectItem value="NY">New York</SelectItem>
                                <SelectItem value="NC">North Carolina</SelectItem>
                                <SelectItem value="ND">North Dakota</SelectItem>
                                <SelectItem value="OH">Ohio</SelectItem>
                                <SelectItem value="OK">Oklahoma</SelectItem>
                                <SelectItem value="OR">Oregon</SelectItem>
                                <SelectItem value="PA">Pennsylvania</SelectItem>
                                <SelectItem value="RI">Rhode Island</SelectItem>
                                <SelectItem value="SC">South Carolina</SelectItem>
                                <SelectItem value="SD">South Dakota</SelectItem>
                                <SelectItem value="TN">Tennessee</SelectItem>
                                <SelectItem value="TX">Texas</SelectItem>
                                <SelectItem value="UT">Utah</SelectItem>
                                <SelectItem value="VT">Vermont</SelectItem>
                                <SelectItem value="VA">Virginia</SelectItem>
                                <SelectItem value="WA">Washington</SelectItem>
                                <SelectItem value="WV">West Virginia</SelectItem>
                                <SelectItem value="WI">Wisconsin</SelectItem>
                                <SelectItem value="WY">Wyoming</SelectItem>
                                <SelectItem value="DC">District of Columbia</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="zipCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>ZIP Code *</FormLabel>
                          <FormControl>
                            <Input placeholder="94102" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="fax"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Fax Number</FormLabel>
                          <FormControl>
                            <Input placeholder="(555) 123-4568" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email</FormLabel>
                          <FormControl>
                            <Input placeholder="contact@clinic.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="website"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Website</FormLabel>
                        <FormControl>
                          <Input placeholder="https://www.clinic.com" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              {/* Provider Information */}
              <Card className="border-slate-200/50 shadow-sm">
                <CardHeader className="bg-gradient-to-r from-slate-50 to-white dark:from-slate-800 dark:to-slate-700 border-b border-slate-200/50">
                  <CardTitle className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center space-x-3">
                    <i className="fas fa-user-md text-teal-600"></i>
                    <span>Provider Information</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="providerName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Provider Name *</FormLabel>
                          <FormControl>
                            <Input placeholder="Dr. John Smith" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="providerTitle"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Title/Degree</FormLabel>
                          <FormControl>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <SelectTrigger>
                                <SelectValue placeholder="Select title" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="MD">MD</SelectItem>
                                <SelectItem value="DO">DO</SelectItem>
                                <SelectItem value="PA">PA</SelectItem>
                                <SelectItem value="NP">NP</SelectItem>
                                <SelectItem value="DPT">DPT</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="providerSpecialty"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Specialty</FormLabel>
                        <FormControl>
                          <Input placeholder="Orthopedic Surgery" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="providerNPI"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>NPI Number</FormLabel>
                          <FormControl>
                            <Input placeholder="1234567890" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="providerLicense"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>License Number</FormLabel>
                          <FormControl>
                            <Input placeholder="A12345" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <FormField
                      control={form.control}
                      name="providerDEA"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>DEA Number</FormLabel>
                          <FormControl>
                            <Input placeholder="BA1234567" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Additional Settings */}
              <Card className="border-slate-200/50 shadow-sm">
                <CardHeader className="bg-gradient-to-r from-slate-50 to-white dark:from-slate-800 dark:to-slate-700 border-b border-slate-200/50">
                  <CardTitle className="text-xl font-semibold text-slate-900 dark:text-slate-100 flex items-center space-x-3">
                    <i className="fas fa-file-medical text-teal-600"></i>
                    <span>Document Settings</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="letterhead"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Custom Letterhead Text</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Additional text to appear at the top of documents..."
                            rows={3}
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="footerText"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Footer Text</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Text to appear at the bottom of documents..."
                            rows={2}
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="taxId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tax ID / EIN</FormLabel>
                        <FormControl>
                          <Input placeholder="12-3456789" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>

              <div className="flex justify-end space-x-4 pt-4">
                <Button 
                  type="submit" 
                  disabled={saveSettingsMutation.isPending}
                  className="bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white font-semibold px-8 py-3 rounded-xl shadow-lg hover:shadow-xl transition-all duration-200"
                >
                  {saveSettingsMutation.isPending ? (
                    <>
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Saving...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-save mr-2"></i>
                      Save Settings
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Form>
        </main>
      </div>
    </div>
  );
}