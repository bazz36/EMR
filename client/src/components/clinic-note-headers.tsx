import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, GripVertical, Settings2, FileText, Check, X, Edit2 } from "lucide-react";

interface ClinicNoteHeader {
  id: string;
  name: string;
  displayOrder: number;
  isActive: boolean;
  isDefault: boolean;
}

interface HeaderSelectorProps {
  selectedHeaders: string[];
  onSelectionChange: (headers: string[]) => void;
  autoSelectDefaults?: boolean; // When true, auto-selects defaults on mount
}

export function HeaderSelector({ selectedHeaders, onSelectionChange, autoSelectDefaults = true }: HeaderSelectorProps) {
  const hasAutoSeededRef = useRef(false);
  
  const { data: headers = [], isLoading } = useQuery<ClinicNoteHeader[]>({
    queryKey: ["/api/clinic-note-headers"],
  });

  const activeHeaders = headers.filter(h => h.isActive);
  
  // Auto-select default headers only once on initial mount when autoSelectDefaults is true
  useEffect(() => {
    if (autoSelectDefaults && !hasAutoSeededRef.current && headers.length > 0 && selectedHeaders.length === 0) {
      const defaultHeaders = headers.filter(h => h.isDefault && h.isActive).map(h => h.id);
      if (defaultHeaders.length > 0) {
        onSelectionChange(defaultHeaders);
      }
      hasAutoSeededRef.current = true;
    }
  }, [headers, selectedHeaders.length, onSelectionChange, autoSelectDefaults]);

  const toggleHeader = (headerId: string) => {
    if (selectedHeaders.includes(headerId)) {
      onSelectionChange(selectedHeaders.filter(id => id !== headerId));
    } else {
      onSelectionChange([...selectedHeaders, headerId]);
    }
  };

  const selectAll = () => {
    onSelectionChange(activeHeaders.map(h => h.id));
  };

  const clearAll = () => {
    onSelectionChange([]);
  };

  if (isLoading) {
    return (
      <div className="p-4 text-center text-slate-500">
        Loading headers...
      </div>
    );
  }

  return (
    <Card className="border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-indigo-600" />
            <CardTitle className="text-lg">Note Sections</CardTitle>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={selectAll}>
              Select All
            </Button>
            <Button variant="outline" size="sm" onClick={clearAll}>
              Clear
            </Button>
          </div>
        </div>
        <CardDescription>
          Choose which sections to include in your clinic note
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[200px]">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {activeHeaders.map((header) => {
              const isSelected = selectedHeaders.includes(header.id);
              return (
                <label
                  key={header.id}
                  className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-indigo-100 border-indigo-300"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleHeader(header.id)}
                  />
                  <span className="text-sm font-medium text-slate-700">{header.name}</span>
                  {header.isDefault && (
                    <Badge variant="secondary" className="ml-auto text-xs">
                      Default
                    </Badge>
                  )}
                </label>
              );
            })}
          </div>
        </ScrollArea>
        {selectedHeaders.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-200">
            <p className="text-sm text-slate-600">
              <strong>{selectedHeaders.length}</strong> section{selectedHeaders.length !== 1 ? 's' : ''} selected
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

interface HeaderManagerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function HeaderManager({ open, onOpenChange }: HeaderManagerProps) {
  const [newHeaderName, setNewHeaderName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: headers = [], isLoading } = useQuery<ClinicNoteHeader[]>({
    queryKey: ["/api/clinic-note-headers"],
  });

  const createHeaderMutation = useMutation({
    mutationFn: async (name: string) => {
      const response = await apiRequest("POST", "/api/clinic-note-headers", {
        name,
        displayOrder: headers.length,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clinic-note-headers"] });
      setNewHeaderName("");
      toast({ title: "Header Added", description: "New section header has been created." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create header.", variant: "destructive" });
    },
  });

  const updateHeaderMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<ClinicNoteHeader> }) => {
      const response = await apiRequest("PUT", `/api/clinic-note-headers/${id}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clinic-note-headers"] });
      setEditingId(null);
      toast({ title: "Header Updated", description: "Section header has been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update header.", variant: "destructive" });
    },
  });

  const deleteHeaderMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/clinic-note-headers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clinic-note-headers"] });
      toast({ title: "Header Deleted", description: "Section header has been removed." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete header.", variant: "destructive" });
    },
  });

  const handleAddHeader = () => {
    if (newHeaderName.trim()) {
      createHeaderMutation.mutate(newHeaderName.trim());
    }
  };

  const handleSaveEdit = (id: string) => {
    if (editingName.trim()) {
      updateHeaderMutation.mutate({ id, updates: { name: editingName.trim() } });
    }
  };

  const handleToggleActive = (header: ClinicNoteHeader) => {
    updateHeaderMutation.mutate({ id: header.id, updates: { isActive: !header.isActive } });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-indigo-600" />
            Manage Note Headers
          </DialogTitle>
          <DialogDescription>
            Add, edit, or remove section headers for your clinic notes
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          <div className="flex gap-2">
            <Input
              placeholder="New header name..."
              value={newHeaderName}
              onChange={(e) => setNewHeaderName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddHeader()}
              className="flex-1"
            />
            <Button
              onClick={handleAddHeader}
              disabled={!newHeaderName.trim() || createHeaderMutation.isPending}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>

          <ScrollArea className="flex-1 border rounded-lg">
            <div className="p-2 space-y-1">
              {isLoading ? (
                <div className="text-center py-8 text-slate-500">Loading...</div>
              ) : headers.length === 0 ? (
                <div className="text-center py-8 text-slate-500">
                  No headers yet. Add your first header above.
                </div>
              ) : (
                headers.map((header) => (
                  <div
                    key={header.id}
                    className={`flex items-center gap-2 p-3 rounded-lg border transition-colors ${
                      header.isActive ? "bg-white border-slate-200" : "bg-slate-50 border-slate-100 opacity-60"
                    }`}
                  >
                    <GripVertical className="h-4 w-4 text-slate-400 cursor-move" />
                    
                    {editingId === header.id ? (
                      <Input
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleSaveEdit(header.id)}
                        className="flex-1"
                        autoFocus
                      />
                    ) : (
                      <span className="flex-1 font-medium text-slate-700">{header.name}</span>
                    )}

                    {header.isDefault && (
                      <Badge variant="secondary" className="text-xs">Default</Badge>
                    )}

                    <div className="flex items-center gap-1">
                      {editingId === header.id ? (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleSaveEdit(header.id)}
                            className="h-8 w-8 p-0 text-green-600"
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingId(null)}
                            className="h-8 w-8 p-0 text-slate-400"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingId(header.id);
                              setEditingName(header.name);
                            }}
                            className="h-8 w-8 p-0 text-slate-400 hover:text-indigo-600"
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleActive(header)}
                            className={`h-8 w-8 p-0 ${header.isActive ? "text-green-600" : "text-slate-400"}`}
                          >
                            {header.isActive ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                          </Button>
                          {!header.isDefault && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => deleteHeaderMutation.mutate(header.id)}
                              className="h-8 w-8 p-0 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
