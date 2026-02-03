import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FileText, Copy, Check, Search, Stethoscope, ClipboardList } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface MTUSTemplate {
  category: string;
  bodyPart: string;
  treatmentType: string;
  cptCodes: string[];
  frequency: string;
  duration: string;
  authorizationText: string;
  mtusReference: string;
  indication: string;
  acoemLevel?: string;
  acoemCitation?: string;
  guidelineYear?: number;
}

interface MTUSTemplateSelectorProps {
  onInsertTemplate?: (text: string) => void;
  selectedBodyPart?: string;
}

const BODY_PARTS = [
  { value: "cervical", label: "Cervical Spine" },
  { value: "thoracic", label: "Thoracic Spine" },
  { value: "lumbar", label: "Lumbar Spine" },
  { value: "shoulder", label: "Shoulder" },
  { value: "knee", label: "Knee" },
  { value: "ankle", label: "Ankle/Foot" },
  { value: "elbow", label: "Elbow" },
  { value: "hand", label: "Hand/Wrist" },
];

const ACOEM_LEVEL_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  "A": { bg: "bg-green-100 dark:bg-green-900/30", text: "text-green-700 dark:text-green-300", label: "Strongly Recommended" },
  "B": { bg: "bg-blue-100 dark:bg-blue-900/30", text: "text-blue-700 dark:text-blue-300", label: "Moderately Recommended" },
  "C": { bg: "bg-yellow-100 dark:bg-yellow-900/30", text: "text-yellow-700 dark:text-yellow-300", label: "Recommended" },
  "I-R": { bg: "bg-gray-100 dark:bg-gray-900/30", text: "text-gray-700 dark:text-gray-300", label: "Consensus Recommended" },
  "I-NR": { bg: "bg-gray-100 dark:bg-gray-900/30", text: "text-gray-500 dark:text-gray-400", label: "Insufficient Evidence" },
  "I-Not": { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-700 dark:text-orange-300", label: "Not Recommended (Consensus)" },
  "Not-C": { bg: "bg-orange-100 dark:bg-orange-900/30", text: "text-orange-700 dark:text-orange-300", label: "Not Recommended" },
  "Not-B": { bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-700 dark:text-red-300", label: "Moderately Not Recommended" },
  "Not-A": { bg: "bg-red-100 dark:bg-red-900/30", text: "text-red-800 dark:text-red-300", label: "Strongly Not Recommended" },
};

export default function MTUSTemplateSelector({ onInsertTemplate, selectedBodyPart }: MTUSTemplateSelectorProps) {
  const [bodyPart, setBodyPart] = useState(selectedBodyPart || "cervical");
  const [selectedTemplate, setSelectedTemplate] = useState<MTUSTemplate | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCustomize, setShowCustomize] = useState(false);
  const [customizations, setCustomizations] = useState({
    discLevels: "",
    side: "",
    frequency: "",
    duration: ""
  });
  const { toast } = useToast();

  const { data: templates = [], isLoading } = useQuery<MTUSTemplate[]>({
    queryKey: ["/api/mtus-scribe-templates/body-part", bodyPart],
    enabled: !!bodyPart && !searchQuery,
  });

  const { data: searchResults = [] } = useQuery<MTUSTemplate[]>({
    queryKey: ["/api/mtus-scribe-templates/search", searchQuery],
    queryFn: async () => {
      const response = await fetch(`/api/mtus-scribe-templates/search?q=${encodeURIComponent(searchQuery)}`);
      return response.json();
    },
    enabled: !!searchQuery,
  });

  const displayedTemplates = searchQuery ? searchResults : templates;

  const copyToClipboard = async (text: string, templateId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(templateId);
      toast({
        title: "Copied to clipboard",
        description: "Authorization text has been copied",
      });
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Could not copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleInsert = (template: MTUSTemplate) => {
    let text = template.authorizationText;
    
    if (customizations.discLevels) {
      text = text.replace(/disc levels ____/g, `disc levels ${customizations.discLevels}`);
      text = text.replace(/____/g, customizations.discLevels);
    }
    if (customizations.side) {
      text = text.replace(/bilaterally\/right side\/left side/g, customizations.side);
      text = text.replace(/bilaterally \/ on the right side \/ on the left side/g, customizations.side);
    }

    if (onInsertTemplate) {
      onInsertTemplate(text);
      toast({
        title: "Template inserted",
        description: `${template.treatmentType} authorization added to notes`,
      });
    } else {
      copyToClipboard(text, `${template.bodyPart}-${template.treatmentType}`);
    }
    setShowCustomize(false);
    setCustomizations({ discLevels: "", side: "", frequency: "", duration: "" });
  };

  return (
    <Card className="border-indigo-200 dark:border-indigo-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300">
          <ClipboardList className="h-5 w-5" />
          MTUS Authorization Templates
        </CardTitle>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Pre-written authorization requests with MTUS guideline references
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <div className="flex-1">
            <Select value={bodyPart} onValueChange={(val) => { setBodyPart(val); setSearchQuery(""); }}>
              <SelectTrigger>
                <SelectValue placeholder="Select body part" />
              </SelectTrigger>
              <SelectContent>
                {BODY_PARTS.map((part) => (
                  <SelectItem key={part.value} value={part.value}>
                    {part.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search templates..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-4 text-slate-500">Loading templates...</div>
        ) : (
          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-3">
              {displayedTemplates.map((template, index) => (
                <Card key={`${template.bodyPart}-${template.treatmentType}-${index}`} className="border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                          <Stethoscope className="h-4 w-4 text-indigo-600" />
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {template.treatmentType}
                          </span>
                          <Badge variant="outline" className="text-xs bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300">
                            {template.bodyPart}
                          </Badge>
                          {template.acoemLevel && ACOEM_LEVEL_COLORS[template.acoemLevel] && (
                            <Badge 
                              className={`text-xs font-bold ${ACOEM_LEVEL_COLORS[template.acoemLevel].bg} ${ACOEM_LEVEL_COLORS[template.acoemLevel].text} border-0`}
                              title={ACOEM_LEVEL_COLORS[template.acoemLevel].label}
                            >
                              ACOEM {template.acoemLevel}
                            </Badge>
                          )}
                          {template.guidelineYear && (
                            <Badge variant="outline" className="text-xs text-slate-500">
                              {template.guidelineYear}
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1 mb-2">
                          {template.cptCodes.map((code) => (
                            <Badge key={code} variant="secondary" className="text-xs bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300">
                              CPT {code}
                            </Badge>
                          ))}
                          <Badge variant="outline" className="text-xs">
                            {template.frequency} × {template.duration}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {template.indication}
                        </p>
                        {template.acoemLevel && ACOEM_LEVEL_COLORS[template.acoemLevel] && (
                          <p className={`text-xs mt-1 font-medium ${ACOEM_LEVEL_COLORS[template.acoemLevel].text}`}>
                            {ACOEM_LEVEL_COLORS[template.acoemLevel].label}
                          </p>
                        )}
                        <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1 font-medium">
                          Ref: {template.mtusReference}
                        </p>
                      </div>
                      <div className="flex flex-col gap-1">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="sm" onClick={() => setSelectedTemplate(template)}>
                              <FileText className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl">
                            <DialogHeader>
                              <DialogTitle className="flex items-center gap-2">
                                <Stethoscope className="h-5 w-5 text-indigo-600" />
                                {template.treatmentType} - {template.bodyPart}
                              </DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4">
                              <div className="flex flex-wrap gap-2">
                                {template.cptCodes.map((code) => (
                                  <Badge key={code} className="bg-violet-600 text-white">
                                    CPT {code}
                                  </Badge>
                                ))}
                              </div>
                              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-lg">
                                <Label className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                                  Authorization Request Text:
                                </Label>
                                <Textarea
                                  value={template.authorizationText}
                                  readOnly
                                  className="mt-2 min-h-[200px] text-sm"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div>
                                  <Label className="text-slate-500">Frequency:</Label>
                                  <p className="font-medium">{template.frequency}</p>
                                </div>
                                <div>
                                  <Label className="text-slate-500">Duration:</Label>
                                  <p className="font-medium">{template.duration}</p>
                                </div>
                              </div>
                              <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg">
                                <Label className="text-sm text-indigo-700 dark:text-indigo-300 font-semibold">
                                  MTUS Reference:
                                </Label>
                                <p className="text-sm text-indigo-600 dark:text-indigo-400 mt-1">
                                  {template.mtusReference}
                                </p>
                              </div>
                              <div className="flex gap-2 justify-end">
                                <Button
                                  variant="outline"
                                  onClick={() => copyToClipboard(template.authorizationText, `${template.bodyPart}-${template.treatmentType}`)}
                                >
                                  {copiedId === `${template.bodyPart}-${template.treatmentType}` ? (
                                    <Check className="h-4 w-4 mr-2 text-green-600" />
                                  ) : (
                                    <Copy className="h-4 w-4 mr-2" />
                                  )}
                                  Copy Text
                                </Button>
                                {onInsertTemplate && (
                                  <Button
                                    className="bg-indigo-600 hover:bg-indigo-700"
                                    onClick={() => handleInsert(template)}
                                  >
                                    Insert into Notes
                                  </Button>
                                )}
                              </div>
                            </div>
                          </DialogContent>
                        </Dialog>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            if (onInsertTemplate) {
                              handleInsert(template);
                            } else {
                              copyToClipboard(template.authorizationText, `${template.bodyPart}-${template.treatmentType}`);
                            }
                          }}
                        >
                          {copiedId === `${template.bodyPart}-${template.treatmentType}` ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {displayedTemplates.length === 0 && (
                <div className="text-center py-8 text-slate-500">
                  No templates found for this selection
                </div>
              )}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
