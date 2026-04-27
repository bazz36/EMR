import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow, format } from "date-fns";
import { 
  FileText, 
  Save, 
  Eye, 
  Edit3, 
  Lock, 
  Unlock, 
  Signature, 
  History, 
  AlertCircle,
  CheckCircle,
  Clock,
  User,
  Shield,
  DollarSign,
  GraduationCap
} from "lucide-react";
import ScholarSearchPanel from "./scholar-search-panel";

interface SoapNoteEditorProps {
  patientId: string;
  sessionId: string;
  initialNoteId?: string;
  onNoteChange?: (noteId: string) => void;
  className?: string;
}

interface SoapNote {
  id: string;
  patientId: string;
  sessionId: string;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  version: number;
  isSigned: boolean;
  isLocked: boolean;
  signedBy?: string;
  signedAt?: string;
  lockedAt?: string;
  signatureHash?: string;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

interface SoapNoteVersion {
  id: string;
  noteId: string;
  version: number;
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  changeDescription: string;
  createdAt: string;
  authorId: string;
}

interface BillingAnalysis {
  id: string;
  noteId: string;
  cptCodes: string[];
  icd10Codes: string[];
  eAndMLevel: string;
  revenueEstimate: number;
  complianceScore: number;
  documentationGaps: string[];
  recommendations: string[];
}

export default function SoapNoteEditor({ 
  patientId, 
  sessionId, 
  initialNoteId, 
  onNoteChange, 
  className 
}: SoapNoteEditorProps) {
  const [activeTab, setActiveTab] = useState("edit");
  const [isEditing, setIsEditing] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [editContent, setEditContent] = useState({
    subjective: "",
    objective: "",
    assessment: "",
    plan: ""
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get existing SOAP note or create new one
  const { data: soapNote, isLoading: noteLoading } = useQuery<SoapNote>({
    queryKey: ["/api/soap-notes", initialNoteId],
    queryFn: async () => {
      if (!initialNoteId) {
        // Try to find existing note for this session
        const response = await apiRequest("GET", `/api/soap-notes?patientId=${patientId}&sessionId=${sessionId}&limit=1`);
        const notes = await response.json();
        return notes[0] || null;
      } else {
        const response = await apiRequest("GET", `/api/soap-notes/${initialNoteId}`);
        return response.json();
      }
    },
    enabled: !!patientId && !!sessionId
  });

  // Get version history
  const { data: versions = [] } = useQuery<SoapNoteVersion[]>({
    queryKey: ["/api/soap-notes", soapNote?.id, "versions"],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/soap-notes/${soapNote?.id}/versions`);
      return response.json();
    },
    enabled: !!soapNote?.id
  });

  // Get billing analysis
  const { data: billingAnalysis } = useQuery<BillingAnalysis>({
    queryKey: ["/api/soap-notes", soapNote?.id, "billing-analysis"],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/soap-notes/${soapNote?.id}/billing-analysis`);
      if (response.ok) {
        return response.json();
      }
      return null;
    },
    enabled: !!soapNote?.id
  });

  // Initialize edit content when note changes
  useEffect(() => {
    if (soapNote) {
      setEditContent({
        subjective: soapNote.subjective || "",
        objective: soapNote.objective || "",
        assessment: soapNote.assessment || "",
        plan: soapNote.plan || ""
      });
      onNoteChange?.(soapNote.id);
    }
  }, [soapNote, onNoteChange]);

  // Create new SOAP note
  const createNoteMutation = useMutation({
    mutationFn: async (content: typeof editContent) => {
      const response = await apiRequest("POST", "/api/soap-notes", {
        patientId,
        sessionId,
        ...content,
        noteType: "structured"
      });
      return response.json();
    },
    onSuccess: (newNote) => {
      toast({
        title: "SOAP Note Created",
        description: "New SOAP note has been created successfully."
      });
      queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
      onNoteChange?.(newNote.id);
      window.dispatchEvent(new CustomEvent("soapNoteCreated", {
        detail: { soapNote: newNote, patient: undefined }
      }));
    }
  });

  // Update existing SOAP note
  const updateNoteMutation = useMutation({
    mutationFn: async (content: typeof editContent) => {
      const response = await apiRequest("PATCH", `/api/soap-notes/${soapNote?.id}`, content);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "SOAP Note Updated",
        description: "Note has been saved with automatic versioning."
      });
      queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
      setIsEditing(false);
    }
  });

  // Sign SOAP note
  const signNoteMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/soap-notes/${soapNote?.id}/sign`, {});
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "SOAP Note Signed",
        description: "Note has been electronically signed and is now immutable.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
    }
  });

  // Lock SOAP note
  const lockNoteMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/soap-notes/${soapNote?.id}/lock`, {});
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "SOAP Note Locked",
        description: "Signed note has been locked and finalized.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
    }
  });

  // Generate billing analysis
  const generateBillingMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/soap-notes/${soapNote?.id}/billing-analysis`, {
        analysisType: "comprehensive"
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Billing Analysis Generated",
        description: "Comprehensive billing analysis has been completed.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/soap-notes"] });
    }
  });

  const handleSave = () => {
    if (!soapNote) {
      createNoteMutation.mutate(editContent);
    } else {
      updateNoteMutation.mutate(editContent);
    }
  };

  const handleStartEditing = () => {
    if (soapNote?.isLocked || soapNote?.isSigned) {
      toast({
        title: "Cannot Edit",
        description: "This note is signed/locked and cannot be modified.",
        variant: "destructive"
      });
      return;
    }
    setIsEditing(true);
  };

  const getVersionContent = (version: number) => {
    const versionData = versions.find(v => v.version === version);
    return versionData || soapNote;
  };

  const displayContent = selectedVersion 
    ? getVersionContent(selectedVersion)
    : (isEditing ? editContent : soapNote);

  if (noteLoading) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            <span className="ml-3 text-gray-600">Loading SOAP note...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className} data-testid="soap-note-editor">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <FileText className="w-5 h-5 text-blue-600" />
            <CardTitle className="text-xl">SOAP Note Editor</CardTitle>
            {soapNote && (
              <div className="flex items-center space-x-2">
                <Badge variant="outline" data-testid="note-version">
                  Version {selectedVersion || soapNote.version}
                </Badge>
                {soapNote.isSigned && (
                  <Badge className="bg-green-100 text-green-800">
                    <Signature className="w-3 h-3 mr-1" />
                    Signed
                  </Badge>
                )}
                {soapNote.isLocked && (
                  <Badge className="bg-red-100 text-red-800">
                    <Lock className="w-3 h-3 mr-1" />
                    Locked
                  </Badge>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {soapNote && !soapNote.isLocked && !soapNote.isSigned && (
              <>
                {!isEditing ? (
                  <Button 
                    onClick={handleStartEditing} 
                    variant="outline" 
                    size="sm"
                    data-testid="button-edit"
                  >
                    <Edit3 className="w-4 h-4 mr-2" />
                    Edit
                  </Button>
                ) : (
                  <Button 
                    onClick={handleSave} 
                    size="sm"
                    disabled={updateNoteMutation.isPending || createNoteMutation.isPending}
                    data-testid="button-save"
                  >
                    <Save className="w-4 h-4 mr-2" />
                    Save
                  </Button>
                )}
              </>
            )}

            {soapNote && !soapNote.isSigned && !isEditing && (
              <Button
                onClick={() => signNoteMutation.mutate()}
                disabled={signNoteMutation.isPending}
                className="bg-green-600 hover:bg-green-700"
                size="sm"
                data-testid="button-sign"
              >
                <Signature className="w-4 h-4 mr-2" />
                Sign
              </Button>
            )}

            {soapNote?.isSigned && !soapNote.isLocked && (
              <Button
                onClick={() => lockNoteMutation.mutate()}
                disabled={lockNoteMutation.isPending}
                variant="destructive"
                size="sm"
                data-testid="button-lock"
              >
                <Lock className="w-4 h-4 mr-2" />
                Lock
              </Button>
            )}
          </div>
        </div>

        {soapNote?.isSigned && (
          <Alert className="mt-4">
            <Shield className="w-4 h-4" />
            <AlertDescription>
              This note was electronically signed by {soapNote.signedBy} on{" "}
              {format(new Date(soapNote.signedAt!), "PPP 'at' p")}
              {soapNote.isLocked && " and is permanently locked."}
            </AlertDescription>
          </Alert>
        )}
      </CardHeader>

      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="edit" data-testid="tab-edit">Editor</TabsTrigger>
            <TabsTrigger value="versions" disabled={!soapNote} data-testid="tab-versions">
              History ({versions.length})
            </TabsTrigger>
            <TabsTrigger value="billing" disabled={!soapNote} data-testid="tab-billing">Billing</TabsTrigger>
            <TabsTrigger value="literature" data-testid="tab-literature">
              <GraduationCap className="h-3 w-3 mr-1" />
              Literature
            </TabsTrigger>
            <TabsTrigger value="preview" disabled={!displayContent} data-testid="tab-preview">Preview</TabsTrigger>
          </TabsList>

          <TabsContent value="edit" className="mt-6">
            <div className="space-y-6">
              {/* Subjective Section */}
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-medium text-gray-900">Subjective</h3>
                  <Badge variant="outline" className="text-xs">S</Badge>
                </div>
                <Textarea
                  value={isEditing ? editContent.subjective : displayContent?.subjective || ""}
                  onChange={(e) => isEditing && setEditContent(prev => ({ ...prev, subjective: e.target.value }))}
                  placeholder="Chief complaint, history of present illness, review of systems..."
                  className="min-h-[100px] resize-y"
                  disabled={!isEditing}
                  data-testid="textarea-subjective"
                />
              </div>

              {/* Objective Section */}
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-medium text-gray-900">Objective</h3>
                  <Badge variant="outline" className="text-xs">O</Badge>
                </div>
                <Textarea
                  value={isEditing ? editContent.objective : displayContent?.objective || ""}
                  onChange={(e) => isEditing && setEditContent(prev => ({ ...prev, objective: e.target.value }))}
                  placeholder="Vital signs, physical examination findings, diagnostic results..."
                  className="min-h-[100px] resize-y"
                  disabled={!isEditing}
                  data-testid="textarea-objective"
                />
              </div>

              {/* Assessment Section */}
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-medium text-gray-900">Assessment</h3>
                  <Badge variant="outline" className="text-xs">A</Badge>
                </div>
                <Textarea
                  value={isEditing ? editContent.assessment : displayContent?.assessment || ""}
                  onChange={(e) => isEditing && setEditContent(prev => ({ ...prev, assessment: e.target.value }))}
                  placeholder="Clinical impression, differential diagnosis, ICD-10 codes..."
                  className="min-h-[100px] resize-y"
                  disabled={!isEditing}
                  data-testid="textarea-assessment"
                />
              </div>

              {/* Plan Section */}
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <h3 className="text-lg font-medium text-gray-900">Plan</h3>
                  <Badge variant="outline" className="text-xs">P</Badge>
                </div>
                <Textarea
                  value={isEditing ? editContent.plan : displayContent?.plan || ""}
                  onChange={(e) => isEditing && setEditContent(prev => ({ ...prev, plan: e.target.value }))}
                  placeholder="Treatment plan, medications, follow-up instructions, procedures..."
                  className="min-h-[100px] resize-y"
                  disabled={!isEditing}
                  data-testid="textarea-plan"
                />
              </div>

              {!soapNote && (
                <Button 
                  onClick={handleSave}
                  disabled={createNoteMutation.isPending}
                  className="w-full"
                  data-testid="button-create-note"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Create SOAP Note
                </Button>
              )}
            </div>
          </TabsContent>

          <TabsContent value="versions" className="mt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Version History</h3>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setSelectedVersion(null)}
                  disabled={!selectedVersion}
                  data-testid="button-current-version"
                >
                  Current Version
                </Button>
              </div>

              <ScrollArea className="h-[400px]" data-testid="version-history">
                <div className="space-y-3">
                  {/* Current Version */}
                  <div 
                    className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                      !selectedVersion ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"
                    }`}
                    onClick={() => setSelectedVersion(null)}
                    data-testid={`version-current`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Badge>Current (v{soapNote?.version})</Badge>
                        <span className="text-sm text-gray-600">
                          {soapNote?.updatedAt && formatDistanceToNow(new Date(soapNote.updatedAt), { addSuffix: true })}
                        </span>
                      </div>
                      {!selectedVersion && <CheckCircle className="w-4 h-4 text-blue-500" />}
                    </div>
                  </div>

                  {/* Version History */}
                  {versions.map((version) => (
                    <div 
                      key={version.id}
                      className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                        selectedVersion === version.version ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"
                      }`}
                      onClick={() => setSelectedVersion(version.version)}
                      data-testid={`version-${version.version}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <Badge variant="outline">Version {version.version}</Badge>
                          <span className="text-sm text-gray-600">
                            {formatDistanceToNow(new Date(version.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                        {selectedVersion === version.version && (
                          <CheckCircle className="w-4 h-4 text-blue-500" />
                        )}
                      </div>
                      {version.changeDescription && (
                        <p className="text-sm text-gray-600 mt-2">
                          {version.changeDescription}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          </TabsContent>

          <TabsContent value="billing" className="mt-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Billing Analysis</h3>
                <Button 
                  onClick={() => generateBillingMutation.mutate()}
                  disabled={generateBillingMutation.isPending}
                  size="sm"
                  data-testid="button-generate-billing"
                >
                  <DollarSign className="w-4 h-4 mr-2" />
                  {billingAnalysis ? "Refresh" : "Generate"} Analysis
                </Button>
              </div>

              {billingAnalysis ? (
                <div className="grid gap-4 md:grid-cols-2" data-testid="billing-analysis">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">CPT Codes</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {billingAnalysis.cptCodes?.map((code, index) => (
                          <Badge key={index} variant="outline">{code}</Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">ICD-10 Codes</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {billingAnalysis.icd10Codes?.map((code, index) => (
                          <Badge key={index} variant="outline" className="bg-blue-50">{code}</Badge>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Revenue Estimate</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-green-600">
                        ${billingAnalysis.revenueEstimate?.toFixed(2)}
                      </div>
                      <div className="text-sm text-gray-600">E&M Level: {billingAnalysis.eAndMLevel}</div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Compliance Score</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-blue-600">
                        {billingAnalysis.complianceScore}%
                      </div>
                      <div className="text-sm text-gray-600">Documentation Quality</div>
                    </CardContent>
                  </Card>
                </div>
              ) : (
                <div className="text-center py-8" data-testid="no-billing-analysis">
                  <DollarSign className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No billing analysis available</p>
                  <p className="text-sm text-gray-500 mt-2">Generate analysis to see CPT codes, revenue estimates, and compliance scores</p>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="literature" className="mt-6">
            <ScholarSearchPanel
              diagnosis={(soapNote as any)?.primaryDiagnosis || soapNote?.assessment?.split("\n")[0] || ""}
              treatment={soapNote?.plan?.split("\n")[0] || ""}
              onInsertCitation={(text) => {
                if (!isEditing) {
                  setIsEditing(true);
                }
                setEditContent(prev => ({
                  ...prev,
                  plan: prev.plan + (prev.plan ? "\n\n" : "") + "Reference: " + text
                }));
                toast({ title: "Citation Added", description: "Citation inserted into Plan section. Save to keep changes." });
              }}
              onInsertSupport={(text) => {
                if (!isEditing) {
                  setIsEditing(true);
                }
                setEditContent(prev => ({
                  ...prev,
                  plan: prev.plan + (prev.plan ? "\n\n" : "") + "LITERATURE SUPPORT:\n" + text
                }));
                toast({ title: "Literature Support Added", description: "Support statement inserted into Plan section. Save to keep changes." });
              }}
              compact
            />
          </TabsContent>

          <TabsContent value="preview" className="mt-6">
            <div className="space-y-6" data-testid="soap-preview">
              {displayContent ? (
                <>
                  {/* Subjective */}
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Subjective</h3>
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="whitespace-pre-wrap">{displayContent.subjective || "No subjective content"}</p>
                    </div>
                  </div>

                  {/* Objective */}
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Objective</h3>
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="whitespace-pre-wrap">{displayContent.objective || "No objective content"}</p>
                    </div>
                  </div>

                  {/* Assessment */}
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Assessment</h3>
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="whitespace-pre-wrap">{displayContent.assessment || "No assessment content"}</p>
                    </div>
                  </div>

                  {/* Plan */}
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Plan</h3>
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="whitespace-pre-wrap">{displayContent.plan || "No plan content"}</p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600">No content available for preview</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}