import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import {
  Search,
  BookOpen,
  ExternalLink,
  Star,
  RefreshCw,
  Copy,
  FileText,
  Sparkles,
  CheckCircle,
  GraduationCap,
} from "lucide-react";

interface ScholarArticle {
  id: string;
  title: string;
  authors: string;
  journal: string;
  year: string;
  abstract: string;
  url: string;
  doi?: string;
  pmid?: string;
  relevanceScore?: number;
  relevanceSummary?: string;
  citationText?: string;
  source: "pubmed" | "scholar";
}

interface ScholarSearchResult {
  articles: ScholarArticle[];
  searchQuery: string;
  totalFound: number;
}

interface ScholarSearchPanelProps {
  diagnosis?: string;
  treatment?: string;
  bodyPart?: string;
  onInsertCitation?: (text: string) => void;
  onInsertSupport?: (text: string) => void;
  compact?: boolean;
}

function RelevanceBadge({ score }: { score?: number }) {
  if (!score) return null;
  const color =
    score >= 8
      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
      : score >= 5
        ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
        : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400";

  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium ${color}`}>
      <Star className="h-3 w-3" />
      {score}/10
    </span>
  );
}

export default function ScholarSearchPanel({
  diagnosis: initialDiagnosis = "",
  treatment: initialTreatment = "",
  bodyPart: initialBodyPart = "",
  onInsertCitation,
  onInsertSupport,
  compact = false,
}: ScholarSearchPanelProps) {
  const [diagnosis, setDiagnosis] = useState(initialDiagnosis);
  const [treatment, setTreatment] = useState(initialTreatment);
  const [bodyPart, setBodyPart] = useState(initialBodyPart);
  const [results, setResults] = useState<ScholarSearchResult | null>(null);

  useEffect(() => {
    if (initialDiagnosis && initialDiagnosis !== diagnosis) setDiagnosis(initialDiagnosis);
  }, [initialDiagnosis]);

  useEffect(() => {
    if (initialTreatment && initialTreatment !== treatment) setTreatment(initialTreatment);
  }, [initialTreatment]);

  useEffect(() => {
    if (initialBodyPart && initialBodyPart !== bodyPart) setBodyPart(initialBodyPart);
  }, [initialBodyPart]);
  const [selectedArticles, setSelectedArticles] = useState<Set<string>>(new Set());
  const [supportStatement, setSupportStatement] = useState<string>("");
  const [expandedArticle, setExpandedArticle] = useState<string | null>(null);
  const { toast } = useToast();

  const searchMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/scholar/search", {
        diagnosis,
        treatment,
        bodyPart: bodyPart || undefined,
      });
      return response.json() as Promise<ScholarSearchResult>;
    },
    onSuccess: (data) => {
      setResults(data);
      setSelectedArticles(new Set());
      setSupportStatement("");
      if (data.articles.length === 0) {
        toast({
          title: "No Articles Found",
          description: "Try broadening your search terms.",
        });
      }
    },
    onError: () => {
      toast({
        title: "Search Failed",
        description: "Could not search medical literature. Please try again.",
        variant: "destructive",
      });
    },
  });

  const generateSupportMutation = useMutation({
    mutationFn: async () => {
      const selected = results?.articles.filter((a) => selectedArticles.has(a.id)) || [];
      const response = await apiRequest("POST", "/api/scholar/generate-support", {
        articles: selected,
        diagnosis,
        treatment,
      });
      return response.json() as Promise<{ statement: string }>;
    },
    onSuccess: (data) => {
      setSupportStatement(data.statement);
      toast({
        title: "Support Statement Generated",
        description: "Literature support statement is ready to insert.",
      });
    },
    onError: () => {
      toast({
        title: "Generation Failed",
        description: "Could not generate support statement.",
        variant: "destructive",
      });
    },
  });

  const toggleArticle = (id: string) => {
    setSelectedArticles((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied", description: "Text copied to clipboard." });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <GraduationCap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
        <h3 className="font-semibold text-slate-900 dark:text-slate-100">
          Medical Literature Search
        </h3>
        <Badge variant="outline" className="text-xs">PubMed</Badge>
      </div>

      <div className={`grid gap-3 ${compact ? "grid-cols-1" : "grid-cols-2"}`}>
        <div>
          <Label htmlFor="scholar-diagnosis" className="text-xs font-medium">
            Diagnosis / Condition
          </Label>
          <Input
            id="scholar-diagnosis"
            placeholder="e.g., Rotator Cuff Tear"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="scholar-treatment" className="text-xs font-medium">
            Treatment / Procedure
          </Label>
          <Input
            id="scholar-treatment"
            placeholder="e.g., Arthroscopic Repair"
            value={treatment}
            onChange={(e) => setTreatment(e.target.value)}
            className="mt-1"
          />
        </div>
        {!compact && (
          <div>
            <Label htmlFor="scholar-bodypart" className="text-xs font-medium">
              Body Part (optional)
            </Label>
            <Input
              id="scholar-bodypart"
              placeholder="e.g., Shoulder"
              value={bodyPart}
              onChange={(e) => setBodyPart(e.target.value)}
              className="mt-1"
            />
          </div>
        )}
      </div>

      <Button
        onClick={() => searchMutation.mutate()}
        disabled={searchMutation.isPending || !diagnosis || !treatment}
        className="w-full bg-blue-600 hover:bg-blue-700"
      >
        {searchMutation.isPending ? (
          <>
            <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            Searching PubMed...
          </>
        ) : (
          <>
            <Search className="h-4 w-4 mr-2" />
            Search Medical Literature
          </>
        )}
      </Button>

      {results && results.articles.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Found {results.articles.length} articles · Ranked by AI relevance
            </p>
            {selectedArticles.size > 0 && (
              <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                {selectedArticles.size} selected
              </Badge>
            )}
          </div>

          <ScrollArea className={compact ? "max-h-[250px]" : "max-h-[350px]"}>
            <div className="space-y-2 pr-2">
              {results.articles.map((article) => (
                <Card
                  key={article.id}
                  className={`transition-colors cursor-pointer ${
                    selectedArticles.has(article.id)
                      ? "border-blue-400 bg-blue-50/50 dark:bg-blue-900/20 dark:border-blue-600"
                      : "hover:border-slate-300 dark:hover:border-slate-600"
                  }`}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        checked={selectedArticles.has(article.id)}
                        onCheckedChange={() => toggleArticle(article.id)}
                        className="mt-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            className="text-left"
                            onClick={() =>
                              setExpandedArticle(
                                expandedArticle === article.id ? null : article.id
                              )
                            }
                          >
                            <p className="text-sm font-medium text-slate-900 dark:text-slate-100 leading-snug">
                              {article.title}
                            </p>
                          </button>
                          <RelevanceBadge score={article.relevanceScore} />
                        </div>

                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {article.authors} · <span className="font-medium">{article.journal}</span>{" "}
                          ({article.year})
                        </p>

                        {article.relevanceSummary && (
                          <p className="text-xs text-blue-600 dark:text-blue-400 mt-1 italic">
                            {article.relevanceSummary}
                          </p>
                        )}

                        {expandedArticle === article.id && article.abstract && (
                          <div className="mt-2 p-2 bg-slate-50 dark:bg-slate-800 rounded text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {article.abstract}
                          </div>
                        )}

                        <div className="flex items-center gap-2 mt-2">
                          <a
                            href={article.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                          >
                            <ExternalLink className="h-3 w-3" />
                            PubMed
                          </a>
                          {article.doi && (
                            <a
                              href={`https://doi.org/${article.doi}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                            >
                              <BookOpen className="h-3 w-3" />
                              DOI
                            </a>
                          )}
                          {article.citationText && onInsertCitation && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 text-xs px-2"
                              onClick={() => onInsertCitation(article.citationText!)}
                            >
                              <Copy className="h-3 w-3 mr-1" />
                              Insert Citation
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </ScrollArea>

          <Separator />

          <div className="space-y-2">
            <Button
              onClick={() => generateSupportMutation.mutate()}
              disabled={
                generateSupportMutation.isPending || selectedArticles.size === 0
              }
              variant="outline"
              className="w-full border-purple-300 text-purple-700 hover:bg-purple-50 dark:border-purple-600 dark:text-purple-400 dark:hover:bg-purple-900/20"
            >
              {generateSupportMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Generating Support Statement...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Generate Literature Support Statement ({selectedArticles.size} article
                  {selectedArticles.size !== 1 ? "s" : ""})
                </>
              )}
            </Button>

            {supportStatement && (
              <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-sm font-semibold text-green-800 dark:text-green-300">
                      Literature Support Statement
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => copyToClipboard(supportStatement)}
                    >
                      <Copy className="h-3 w-3 mr-1" />
                      Copy
                    </Button>
                    {onInsertSupport && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs text-green-700 dark:text-green-400"
                        onClick={() => onInsertSupport(supportStatement)}
                      >
                        <FileText className="h-3 w-3 mr-1" />
                        Insert
                      </Button>
                    )}
                  </div>
                </div>
                <div className="text-xs text-green-900 dark:text-green-200 whitespace-pre-wrap leading-relaxed max-h-[200px] overflow-y-auto">
                  {supportStatement}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {results && results.articles.length === 0 && (
        <div className="text-center py-6 text-slate-500 dark:text-slate-400">
          <BookOpen className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">No articles found. Try different search terms.</p>
        </div>
      )}
    </div>
  );
}
