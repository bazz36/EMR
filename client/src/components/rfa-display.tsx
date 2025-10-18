import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

interface RFAData {
  detectedProcedures: Array<{
    procedure: string;
    cptCode: string;
    justification: string;
    condition: string;
  }>;
  rfaSection?: string;
}

interface RFADisplayProps {
  rfaData: RFAData | null;
  isVisible: boolean;
}

export default function RFADisplay({ rfaData, isVisible }: RFADisplayProps) {
  const { toast } = useToast();

  if (!isVisible || !rfaData || !rfaData.detectedProcedures?.length) {
    return null;
  }

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({
        title: "Copied to Clipboard",
        description: `${type} copied successfully for insurance portal.`
      });
    });
  };

  const copyAllRFA = () => {
    const fullRFA = rfaData.rfaSection || generateRFAText();
    copyToClipboard(fullRFA, "Complete RFA");
  };

  const generateRFAText = () => {
    let rfaText = "REQUEST FOR AUTHORIZATION\n\n";
    
    rfaData.detectedProcedures.forEach((proc, index) => {
      rfaText += `${index + 1}. PROCEDURE: ${proc.procedure}\n`;
      rfaText += `   CPT CODE: ${proc.cptCode}\n`;
      rfaText += `   DIAGNOSIS: ${proc.condition}\n`;
      rfaText += `   MEDICAL NECESSITY:\n   ${proc.justification}\n\n`;
    });

    rfaText += "This authorization request is submitted for medical necessity based on clinical findings and failed conservative treatment as documented above.";
    return rfaText;
  };

  return (
    <Card className="mt-4 border-orange-200 bg-orange-50">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-orange-900 flex items-center">
            <i className="fas fa-file-medical mr-2"></i>
            Request for Authorization (RFA)
          </CardTitle>
          <Badge variant="secondary" className="bg-orange-100 text-orange-800">
            {rfaData.detectedProcedures.length} Procedure{rfaData.detectedProcedures.length > 1 ? 's' : ''}
          </Badge>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {rfaData.detectedProcedures.map((procedure, index) => (
          <div key={index} className="border border-orange-200 rounded-lg p-4 bg-white">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-gray-900">{procedure.procedure}</h4>
              <div className="flex items-center space-x-2">
                <Badge variant="outline" className="font-mono">
                  CPT: {procedure.cptCode}
                </Badge>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyToClipboard(
                    `${procedure.procedure}\nCPT: ${procedure.cptCode}\nDiagnosis: ${procedure.condition}\nJustification: ${procedure.justification}`,
                    procedure.procedure
                  )}
                >
                  <i className="fas fa-copy mr-1"></i>
                  Copy
                </Button>
              </div>
            </div>
            
            <div className="space-y-2 text-sm">
              <div>
                <span className="font-medium text-gray-700">Diagnosis:</span>
                <span className="ml-2 text-gray-900">{procedure.condition}</span>
              </div>
              
              <div>
                <span className="font-medium text-gray-700">Medical Necessity:</span>
                <p className="mt-1 text-gray-900 leading-relaxed">{procedure.justification}</p>
              </div>
            </div>
          </div>
        ))}
        
        {rfaData.rfaSection && (
          <div className="border border-orange-200 rounded-lg p-4 bg-white">
            <h4 className="font-semibold text-gray-900 mb-2">Complete RFA Text</h4>
            <pre className="text-sm text-gray-900 whitespace-pre-wrap font-sans leading-relaxed">
              {rfaData.rfaSection}
            </pre>
          </div>
        )}
        
        <div className="flex justify-end space-x-2 pt-2 border-t border-orange-200">
          <Button
            onClick={copyAllRFA}
            className="bg-orange-600 hover:bg-orange-700 text-white"
          >
            <i className="fas fa-clipboard mr-2"></i>
            Copy Complete RFA
          </Button>
        </div>
        
        <div className="text-xs text-orange-700 bg-orange-100 p-2 rounded">
          <i className="fas fa-info-circle mr-1"></i>
          Ready to paste into insurance portal or EMR system
        </div>
      </CardContent>
    </Card>
  );
}