import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery } from "@tanstack/react-query";
import { type ProcedureTemplate } from "@shared/schema";

interface TemplatePanelProps {
  selectedTemplate: ProcedureTemplate | null;
  onTemplateSelect: (template: ProcedureTemplate) => void;
  onTemplateApply: (template: ProcedureTemplate) => void;
}

export default function TemplatePanel({
  selectedTemplate,
  onTemplateSelect,
  onTemplateApply
}: TemplatePanelProps) {
  const { data: templates = [], isLoading } = useQuery<ProcedureTemplate[]>({
    queryKey: ["/api/templates"]
  });

  const getTemplateIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case 'knee surgery':
        return 'fas fa-walking';
      case 'hip surgery':
        return 'fas fa-bone';
      case 'shoulder surgery':
        return 'fas fa-hand-rock';
      case 'spine surgery':
        return 'fas fa-spine';
      default:
        return 'fas fa-file-medical';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Procedure Templates</h3>
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="w-full p-3 bg-slate-100 rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-slate-200 rounded-lg"></div>
                    <div className="flex-1">
                      <div className="h-4 bg-slate-200 rounded mb-2"></div>
                      <div className="h-3 bg-slate-200 rounded w-2/3"></div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="card-hover transition-enhanced relative">
      <CardContent className="p-6">
        <h3 className="text-lg font-semibold text-slate-900 mb-4 gradient-text">Procedure Templates</h3>
        <ScrollArea className="h-80">
          <div className="space-y-3">
            {templates.map((template, index) => (
              <Button
                key={template.id}
                variant="ghost"
                className={`w-full p-3 h-auto text-left justify-start transition-colors animate-button slide-in-up interactive-hover ${
                  selectedTemplate?.id === template.id
                    ? 'bg-blue-50 border-blue-200 border pulse-enhanced'
                    : 'bg-slate-50 hover:bg-blue-50 border border-slate-200'
                }`}
                onClick={() => onTemplateSelect(template)}
              >
                <div className="flex items-center space-x-3 w-full">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    selectedTemplate?.id === template.id 
                      ? 'bg-blue-100' 
                      : 'bg-blue-50'
                  }`}>
                    <i className={`${getTemplateIcon(template.category)} text-blue-600`}></i>
                  </div>
                  <div className="flex-1 text-left">
                    <p className="font-medium text-slate-900">{template.name}</p>
                    <p className="text-sm text-slate-500">{template.description}</p>
                  </div>
                </div>
              </Button>
            ))}
          </div>
        </ScrollArea>
        
        {selectedTemplate && (
          <div className="mt-4">
            <Button
              onClick={() => onTemplateApply(selectedTemplate)}
              className="w-full"
            >
              <i className="fas fa-plus mr-2"></i>
              Apply Template
            </Button>
          </div>
        )}
        
        <Button
          variant="outline"
          className="w-full mt-4 border-dashed border-slate-300 text-slate-500 hover:border-blue-500 hover:text-blue-600"
        >
          <i className="fas fa-plus mr-2"></i>
          Create Custom Template
        </Button>
      </CardContent>
    </Card>
  );
}
