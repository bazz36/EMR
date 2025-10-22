import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Activity, Save, TrendingUp } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const outcomeFormSchema = z.object({
  treatmentType: z.string().min(1, "Treatment type is required"),
  diagnosis: z.string().min(1, "Diagnosis is required"),
  diagnosisICD: z.string().optional(),
  procedure: z.string().optional(),
  procedureCPT: z.string().optional(),
  outcomeDate: z.string().min(1, "Outcome date is required"),
  followUpWeeks: z.coerce.number().min(0, "Follow-up weeks must be positive"),
  painLevelBefore: z.coerce.number().min(0).max(10).optional(),
  painLevelAfter: z.coerce.number().min(0).max(10, "Pain level must be 0-10"),
  functionalStatus: z.enum(["excellent", "good", "fair", "poor", "declined"]),
  returnedToWork: z.boolean().optional(),
  patientSatisfaction: z.coerce.number().min(1).max(5).optional(),
  complications: z.string().optional(),
  reoperation: z.boolean().optional(),
  notes: z.string().optional(),
});

type OutcomeFormData = z.infer<typeof outcomeFormSchema>;

interface OutcomeLoggerProps {
  patientId: string;
  sessionId?: string;
  defaultValues?: Partial<OutcomeFormData>;
}

export function OutcomeLogger({ patientId, sessionId, defaultValues }: OutcomeLoggerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const form = useForm<OutcomeFormData>({
    resolver: zodResolver(outcomeFormSchema),
    defaultValues: {
      treatmentType: defaultValues?.treatmentType || "",
      diagnosis: defaultValues?.diagnosis || "",
      diagnosisICD: defaultValues?.diagnosisICD || "",
      procedure: defaultValues?.procedure || "",
      procedureCPT: defaultValues?.procedureCPT || "",
      outcomeDate: defaultValues?.outcomeDate || new Date().toISOString().split('T')[0],
      followUpWeeks: defaultValues?.followUpWeeks || 0,
      painLevelBefore: defaultValues?.painLevelBefore,
      painLevelAfter: defaultValues?.painLevelAfter || 0,
      functionalStatus: defaultValues?.functionalStatus || "good",
      returnedToWork: defaultValues?.returnedToWork || false,
      patientSatisfaction: defaultValues?.patientSatisfaction,
      complications: defaultValues?.complications || "",
      reoperation: defaultValues?.reoperation || false,
      notes: defaultValues?.notes || "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: OutcomeFormData) => {
      return await apiRequest("POST", "/api/outcomes", {
        ...data,
        patientId,
        sessionId,
        painLevelBefore: data.painLevelBefore || undefined,
        patientSatisfaction: data.patientSatisfaction || undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId, "outcomes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/outcomes"] });
      toast({
        title: "Outcome logged successfully",
        description: "Treatment outcome has been recorded for AI analysis",
      });
      form.reset();
      setOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Failed to log outcome",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: OutcomeFormData) => {
    createMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" data-testid="button-log-outcome">
          <TrendingUp className="h-4 w-4 mr-2" />
          Log Outcome
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-indigo-600" />
            Log Treatment Outcome
          </DialogTitle>
          <DialogDescription>
            Record patient outcomes to build physician-specific AI insights
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="treatmentType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Treatment Type*</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="e.g., Physical Therapy, Surgery"
                        data-testid="input-treatment-type"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="diagnosis"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Diagnosis*</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="e.g., Rotator Cuff Tear"
                        data-testid="input-diagnosis"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="diagnosisICD"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ICD-10 Code</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="M75.10" data-testid="input-icd" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="procedure"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Procedure</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="e.g., Arthroscopic Repair"
                        data-testid="input-procedure"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="procedureCPT"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CPT Code</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="29827" data-testid="input-cpt" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="outcomeDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Outcome Date*</FormLabel>
                    <FormControl>
                      <Input {...field} type="date" data-testid="input-outcome-date" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="followUpWeeks"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Follow-up (weeks)*</FormLabel>
                    <FormControl>
                      <Input {...field} type="number" min="0" data-testid="input-followup-weeks" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="functionalStatus"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Functional Status*</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-functional-status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="excellent">Excellent</SelectItem>
                        <SelectItem value="good">Good</SelectItem>
                        <SelectItem value="fair">Fair</SelectItem>
                        <SelectItem value="poor">Poor</SelectItem>
                        <SelectItem value="declined">Declined</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="painLevelBefore"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pain Before (0-10)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min="0"
                        max="10"
                        placeholder="0-10"
                        data-testid="input-pain-before"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="painLevelAfter"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pain After (0-10)*</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min="0"
                        max="10"
                        placeholder="0-10"
                        data-testid="input-pain-after"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="patientSatisfaction"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Satisfaction (1-5)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="number"
                        min="1"
                        max="5"
                        placeholder="1-5"
                        data-testid="input-satisfaction"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex gap-4">
              <FormField
                control={form.control}
                name="returnedToWork"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="checkbox-returned-to-work"
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>Returned to work</FormLabel>
                    </div>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="reoperation"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="checkbox-reoperation"
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel>Required reoperation</FormLabel>
                    </div>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="complications"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Complications</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Describe any complications..."
                      className="min-h-[80px]"
                      data-testid="textarea-complications"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Additional Notes</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Any additional observations..."
                      className="min-h-[80px]"
                      data-testid="textarea-notes"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                data-testid="button-submit"
              >
                <Save className="h-4 w-4 mr-2" />
                {createMutation.isPending ? "Saving..." : "Save Outcome"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
