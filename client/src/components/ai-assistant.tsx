import { useState, useRef, useEffect, useCallback } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { usePatient } from "@/contexts/PatientContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  MessageCircle,
  X,
  Send,
  Bot,
  User,
  Loader2,
  Sparkles,
  FileText,
  Minimize2,
  Maximize2,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  noteUpdates?: NoteUpdate[];
  applied?: boolean;
  timestamp: Date;
}

interface NoteUpdate {
  field: string;
  value: any;
  explanation: string;
}

interface AIAssistantContext {
  soapNote?: any;
  patient?: any;
  conversationHistory?: { role: string; content: string }[];
}

export function AIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hi! I'm your AI clinical assistant. I can help you edit SOAP notes, convert ICD codes, suggest CPT codes, and answer clinical documentation questions.\n\nTo edit a note, just tell me what you'd like to change — for example:\n• \"Switch the diagnosis codes to ICD-9\"\n• \"Add pertinent negatives for the shoulder exam\"\n• \"Change the plan to include physical therapy 3x/week\"",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [activeSoapNote, setActiveSoapNote] = useState<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { selectedPatient } = usePatient();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const refreshSoapNote = useCallback(async () => {
    if (!selectedPatient) return;
    try {
      const token = localStorage.getItem("auth_token");
      const res = await fetch(
        `/api/patients/${selectedPatient.id}/soap-notes`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: "include",
        }
      );
      if (res.ok) {
        const notes = await res.json();
        if (notes.length > 0) {
          const latest = notes.sort(
            (a: any, b: any) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          )[0];
          setActiveSoapNote(latest);
        }
      }
    } catch (e) {
      // silent
    }
  }, [selectedPatient]);

  useEffect(() => {
    if (selectedPatient) {
      refreshSoapNote();
    } else {
      setActiveSoapNote(null);
    }
  }, [selectedPatient, refreshSoapNote]);

  const sendMessage = useMutation({
    mutationFn: async (userMessage: string) => {
      const conversationHistory = messages
        .filter((m) => m.id !== "welcome")
        .map((m) => ({ role: m.role, content: m.content }));

      const context: AIAssistantContext = {
        conversationHistory,
      };

      if (activeSoapNote) {
        context.soapNote = activeSoapNote;
      }
      if (selectedPatient) {
        context.patient = selectedPatient;
      }

      const res = await apiRequest("POST", "/api/ai-assistant", {
        message: userMessage,
        context,
      });
      return res.json();
    },
    onSuccess: (data) => {
      const cleanContent = data.message
        .replace(/```json:noteUpdate\s*\n[\s\S]*?```/g, "")
        .trim();

      const newMessage: Message = {
        id: `msg-${Date.now()}`,
        role: "assistant",
        content: cleanContent,
        noteUpdates: data.noteUpdates,
        applied: data.applied,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, newMessage]);

      if (data.applied && data.noteUpdates?.length > 0) {
        toast({
          title: "Note Updated",
          description: `${data.noteUpdates.length} change${data.noteUpdates.length > 1 ? "s" : ""} applied to the SOAP note.`,
        });
        queryClient.invalidateQueries({
          queryKey: ["/api/patients", selectedPatient?.id?.toString(), "soap-notes"],
        });
        refreshSoapNote();
      }
    },
    onError: (error: Error) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            "I'm sorry, I encountered an error processing your request. Please try again.",
          timestamp: new Date(),
        },
      ]);
    },
  });

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || sendMessage.isPending) return;

    const userMsg: Message = {
      id: `msg-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    sendMessage.mutate(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatFieldName = (field: string) => {
    const map: Record<string, string> = {
      subjective: "Subjective",
      objective: "Objective",
      assessment: "Assessment",
      plan: "Plan",
      chiefComplaint: "Chief Complaint",
      historyOfPresentIllness: "HPI",
      pastMedicalHistory: "PMH",
      physicalExamination: "Physical Exam",
      imaging: "Imaging",
      primaryDiagnosis: "Primary Dx",
      secondaryDiagnoses: "Secondary Dx",
      cptCodes: "CPT Codes",
      emLevel: "E/M Level",
      medications: "Medications",
      procedures: "Procedures",
      pertinentNegatives: "Pertinent Negatives",
      structuredNote: "Structured Note",
    };
    return map[field] || field;
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-full px-5 py-3 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-105 group"
      >
        <Sparkles className="h-5 w-5 group-hover:animate-pulse" />
        <span className="font-medium">AI Assistant</span>
      </button>
    );
  }

  return (
    <div
      className={`fixed z-50 bg-white dark:bg-slate-900 border-2 border-indigo-200 dark:border-indigo-800 rounded-2xl shadow-2xl flex flex-col transition-all duration-300 ${
        isExpanded
          ? "bottom-4 right-4 left-4 top-4 md:left-auto md:w-[600px] md:top-4"
          : "bottom-6 right-6 w-[420px] h-[600px] max-h-[80vh]"
      }`}
    >
      <div className="flex items-center justify-between p-4 border-b border-indigo-100 dark:border-indigo-800 bg-gradient-to-r from-indigo-600 to-violet-600 rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <h3 className="text-white font-semibold text-sm">AI Clinical Assistant</h3>
            <div className="flex items-center gap-1.5">
              {activeSoapNote ? (
                <Badge className="bg-white/20 text-white text-[10px] px-1.5 py-0 border-0 font-normal">
                  <FileText className="h-2.5 w-2.5 mr-1" />
                  Note active
                </Badge>
              ) : (
                <Badge className="bg-white/10 text-white/70 text-[10px] px-1.5 py-0 border-0 font-normal">
                  No note selected
                </Badge>
              )}
              {selectedPatient && (
                <Badge className="bg-white/20 text-white text-[10px] px-1.5 py-0 border-0 font-normal">
                  {selectedPatient.name}
                </Badge>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-lg hover:bg-white/20 text-white transition-colors"
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/20 text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
          >
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${
                msg.role === "user"
                  ? "bg-indigo-100 dark:bg-indigo-900"
                  : "bg-violet-100 dark:bg-violet-900"
              }`}
            >
              {msg.role === "user" ? (
                <User className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <Bot className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
              )}
            </div>
            <div
              className={`flex-1 max-w-[85%] ${msg.role === "user" ? "text-right" : ""}`}
            >
              <div
                className={`inline-block text-left rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white rounded-tr-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 rounded-tl-sm"
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.content}</p>
              </div>

              {msg.noteUpdates && msg.noteUpdates.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {msg.noteUpdates.map((update, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-xs"
                    >
                      {msg.applied ? (
                        <CheckCircle className="h-3.5 w-3.5 text-green-600 mt-0.5 flex-shrink-0" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                      )}
                      <div>
                        <span className="font-semibold text-green-800 dark:text-green-300">
                          {formatFieldName(update.field)}
                        </span>
                        <span className="text-green-600 dark:text-green-400">
                          {" "}
                          — {update.explanation}
                        </span>
                      </div>
                    </div>
                  ))}
                  {msg.applied && (
                    <p className="text-[10px] text-green-600 dark:text-green-400 font-medium pl-1">
                      Changes applied to note
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {sendMessage.isPending && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-full bg-violet-100 dark:bg-violet-900 flex items-center justify-center flex-shrink-0">
              <Bot className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            </div>
            <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl rounded-tl-sm px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Thinking...
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-700">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              activeSoapNote
                ? "Ask to edit the note, convert codes..."
                : "Ask a clinical question..."
            }
            className="flex-1 resize-none rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white min-h-[40px] max-h-[100px]"
            rows={1}
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || sendMessage.isPending}
            size="sm"
            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl px-3 self-end"
          >
            {sendMessage.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        <div className="flex items-center justify-between mt-1.5 px-1">
          <p className="text-[10px] text-slate-400">
            Shift+Enter for new line
          </p>
          {activeSoapNote && (
            <p className="text-[10px] text-indigo-500 font-medium">
              Editing: {activeSoapNote.chiefComplaint || "SOAP Note"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
