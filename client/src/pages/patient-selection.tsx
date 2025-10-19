import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { usePatient } from "@/contexts/PatientContext";
import { Search, UserPlus, User, Calendar, Phone, Stethoscope } from "lucide-react";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import type { Patient } from "@shared/schema";
import Sidebar from "@/components/sidebar";
import { motion } from "framer-motion";

const patientFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  mrn: z.string().min(1, "MRN is required"),
  dateOfBirth: z.string().min(1, "Date of birth is required"),
  phoneNumber: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  insurance: z.string().optional(),
});

export default function PatientSelection() {
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const { user } = useAuth();
  const { setSelectedPatient } = usePatient();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof patientFormSchema>>({
    resolver: zodResolver(patientFormSchema),
    defaultValues: {
      name: "",
      mrn: "",
      dateOfBirth: "",
      phoneNumber: "",
      email: "",
      address: "",
      insurance: "",
    },
  });

  // Fetch all patients
  const { data: patients = [], isLoading } = useQuery<Patient[]>({
    queryKey: ["/api/patients"],
  });

  // Filter patients based on search term
  const filteredPatients = patients.filter(patient => {
    const search = searchTerm.toLowerCase();
    return (
      patient.name.toLowerCase().includes(search) ||
      patient.mrn?.toLowerCase().includes(search) ||
      patient.dateOfBirth?.includes(search) ||
      patient.phoneNumber?.toLowerCase().includes(search)
    );
  });

  // Create patient mutation
  const createPatientMutation = useMutation({
    mutationFn: async (data: z.infer<typeof patientFormSchema>) => {
      const response = await apiRequest("POST", "/api/patients", data);
      return response.json();
    },
    onSuccess: (newPatient: Patient) => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients"] });
      setIsAddDialogOpen(false);
      form.reset();
      toast({
        title: "Patient Added",
        description: `${newPatient.name} has been successfully added.`,
      });
      // Automatically select the new patient
      handleSelectPatient(newPatient);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add patient. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSelectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    toast({
      title: "Patient Selected",
      description: `Now working with ${patient.name}`,
    });
    setLocation("/patient-summary");
  };

  const onSubmit = (data: z.infer<typeof patientFormSchema>) => {
    createPatientMutation.mutate(data);
  };

  return (
    <div className="min-h-screen flex">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden md:ml-0">
        {/* Header */}
        <header className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 shadow-lg border-b border-slate-200/60 dark:border-slate-700/60 px-4 md:px-8 py-6 pt-20 md:pt-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-col space-y-2">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-gradient-to-br from-teal-500 to-teal-700 rounded-xl shadow-lg">
                  <Stethoscope className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl md:text-4xl font-bold gradient-text">
                    Select Patient
                  </h1>
                  <p className="text-sm md:text-base text-slate-500 dark:text-slate-400">
                    Choose a patient to begin documentation
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 overflow-auto bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
            
            {/* Action Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              {/* Search Existing Patient */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
              >
                <motion.div
                  whileHover={{ scale: 1.02, y: -5 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  <Card className="border-2 border-blue-200 hover:border-blue-400 transition-all duration-300 shadow-lg hover:shadow-2xl hover:shadow-blue-200/50 dark:hover:shadow-blue-500/20">
                    <CardHeader>
                      <div className="flex items-center space-x-4">
                        <motion.div 
                          className="p-4 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg"
                          whileHover={{ rotate: [0, -10, 10, -10, 0], scale: 1.1 }}
                          transition={{ duration: 0.5 }}
                        >
                          <Search className="h-8 w-8 text-white" />
                        </motion.div>
                        <div>
                          <CardTitle className="text-2xl">Find Patient</CardTitle>
                          <CardDescription>Search by name, MRN, DOB, or phone</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        <motion.div 
                          className="relative"
                          whileFocus={{ scale: 1.02 }}
                        >
                          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-slate-400" />
                          <Input
                            placeholder="Search patients..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10 h-12 text-lg"
                            data-testid="input-patient-search"
                          />
                        </motion.div>
                        <div className="text-sm text-slate-600 dark:text-slate-400">
                          <p>You can search by:</p>
                          <ul className="list-disc list-inside mt-2 space-y-1">
                            <li>Patient Name</li>
                            <li>Medical Record Number (MRN)</li>
                            <li>Date of Birth</li>
                            <li>Phone Number</li>
                          </ul>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </motion.div>

              {/* Add New Patient */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
              >
                <motion.div
                  whileHover={{ scale: 1.02, y: -5 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                >
                  <Card className="border-2 border-green-200 hover:border-green-400 transition-all duration-300 shadow-lg hover:shadow-2xl hover:shadow-green-200/50 dark:hover:shadow-green-500/20">
                    <CardHeader>
                      <div className="flex items-center space-x-4">
                        <motion.div 
                          className="p-4 bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg"
                          whileHover={{ rotate: [0, -10, 10, -10, 0], scale: 1.1 }}
                          transition={{ duration: 0.5 }}
                        >
                          <UserPlus className="h-8 w-8 text-white" />
                        </motion.div>
                        <div>
                          <CardTitle className="text-2xl">New Patient</CardTitle>
                          <CardDescription>Register a new patient in the system</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
                        <DialogTrigger asChild>
                          <motion.div
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            transition={{ type: "spring", stiffness: 400, damping: 17 }}
                          >
                            <Button 
                              size="lg" 
                              className="w-full h-16 text-lg bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 shadow-md hover:shadow-lg"
                              data-testid="button-add-new-patient"
                            >
                              <UserPlus className="mr-2 h-6 w-6" />
                              Add New Patient
                            </Button>
                          </motion.div>
                        </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Add New Patient</DialogTitle>
                        <DialogDescription>
                          Enter patient information to create a new record
                        </DialogDescription>
                      </DialogHeader>
                      <Form {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <FormField
                              control={form.control}
                              name="name"
                              render={({ field }) => (
                                <FormItem className="col-span-2">
                                  <FormLabel>Full Name *</FormLabel>
                                  <FormControl>
                                    <Input placeholder="John Doe" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="mrn"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>MRN *</FormLabel>
                                  <FormControl>
                                    <Input placeholder="MRN-12345" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="dateOfBirth"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Date of Birth *</FormLabel>
                                  <FormControl>
                                    <Input type="date" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="phoneNumber"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Phone Number</FormLabel>
                                  <FormControl>
                                    <Input placeholder="(555) 123-4567" {...field} />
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
                                    <Input type="email" placeholder="patient@example.com" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="address"
                              render={({ field }) => (
                                <FormItem className="col-span-2">
                                  <FormLabel>Address</FormLabel>
                                  <FormControl>
                                    <Input placeholder="123 Main St, City, State ZIP" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            
                            <FormField
                              control={form.control}
                              name="insurance"
                              render={({ field }) => (
                                <FormItem className="col-span-2">
                                  <FormLabel>Insurance</FormLabel>
                                  <FormControl>
                                    <Input placeholder="Insurance provider" {...field} />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                          
                          <div className="flex justify-end space-x-4 pt-4">
                            <Button 
                              type="button" 
                              variant="outline" 
                              onClick={() => setIsAddDialogOpen(false)}
                            >
                              Cancel
                            </Button>
                            <Button 
                              type="submit" 
                              disabled={createPatientMutation.isPending}
                              data-testid="button-submit-patient"
                            >
                              {createPatientMutation.isPending ? "Adding..." : "Add Patient"}
                            </Button>
                          </div>
                        </form>
                      </Form>
                    </DialogContent>
                  </Dialog>
                </CardContent>
              </Card>
                </motion.div>
              </motion.div>
            </div>

            {/* Patient List */}
            {searchTerm && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <Card>
                  <CardHeader>
                    <CardTitle>Search Results ({filteredPatients.length})</CardTitle>
                    <CardDescription>
                      {filteredPatients.length === 0 
                        ? "No patients found matching your search"
                        : "Click on a patient to select them"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isLoading ? (
                      <div className="text-center py-8">
                        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
                        <p className="text-slate-600 mt-4">Loading patients...</p>
                      </div>
                    ) : filteredPatients.length === 0 ? (
                      <motion.div 
                        className="text-center py-8 text-slate-500"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.3 }}
                      >
                        <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No patients found</p>
                      </motion.div>
                    ) : (
                      <div className="space-y-2">
                        {filteredPatients.map((patient, index) => (
                          <motion.div
                            key={patient.id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3, delay: index * 0.05 }}
                          >
                            <motion.button
                              onClick={() => handleSelectPatient(patient)}
                              className="w-full p-4 text-left border-2 rounded-lg hover:border-teal-400 hover:bg-teal-50 dark:hover:bg-teal-900/20 transition-all duration-200 group"
                              data-testid={`patient-${patient.id}`}
                              whileHover={{ scale: 1.01, x: 5 }}
                              whileTap={{ scale: 0.98 }}
                              transition={{ type: "spring", stiffness: 400, damping: 25 }}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-4">
                                  <motion.div 
                                    className="p-3 bg-gradient-to-br from-teal-500 to-teal-600 rounded-lg group-hover:shadow-lg transition-shadow"
                                    whileHover={{ rotate: 360, scale: 1.1 }}
                                    transition={{ duration: 0.6 }}
                                  >
                                    <User className="h-6 w-6 text-white" />
                                  </motion.div>
                                  <div>
                                    <p className="font-semibold text-lg text-slate-800 dark:text-slate-200">
                                      {patient.name}
                                    </p>
                                    <div className="flex items-center space-x-4 mt-1 text-sm text-slate-600 dark:text-slate-400">
                                      <span className="flex items-center">
                                        <span className="font-medium mr-1">MRN:</span>
                                        {patient.mrn}
                                      </span>
                                      <span className="flex items-center">
                                        <Calendar className="h-3 w-3 mr-1" />
                                        {patient.dateOfBirth}
                                      </span>
                                      {patient.phoneNumber && (
                                        <span className="flex items-center">
                                      <Phone className="h-3 w-3 mr-1" />
                                      {patient.phoneNumber}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-teal-600 group-hover:translate-x-2 transition-transform">
                              →
                            </div>
                          </div>
                        </motion.button>
                      </motion.div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
