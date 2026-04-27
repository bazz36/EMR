import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ContractDisplay } from '@/components/contract-display';
import { apiRequest } from '@/lib/queryClient';
import { useAuth } from '@/hooks/useAuth';
import { 
  FileText, 
  Shield, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Eye,
  Calendar,
  User,
  Building,
  ArrowLeft
} from 'lucide-react';

interface ContractTemplate {
  id: string;
  name: string;
  type: 'terms_of_service' | 'business_associate_agreement' | 'pilot_agreement';
  version: string;
  content: string;
  effectiveDate: string;
}

interface ContractAcceptance {
  id: string;
  contractTemplateId: string;
  contractType: string;
  contractVersion: string;
  acceptedAt: string;
  ipAddress?: string;
  userAgent?: string;
  isValid: boolean;
}

export default function ContractManagement() {
  const [selectedContract, setSelectedContract] = useState<ContractTemplate | null>(null);
  const { user } = useAuth();
  const [, setLocation] = useLocation();

  // Fetch user's contract acceptances
  const { data: acceptances, isLoading: acceptancesLoading } = useQuery({
    queryKey: ['contract-acceptances', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const response = await apiRequest("GET", `/api/contracts/acceptances/${user.id}`);
      return response.json() as Promise<ContractAcceptance[]>;
    },
    enabled: !!user?.id
  });

  // Fetch available contract templates
  const { data: templates, isLoading: templatesLoading } = useQuery({
    queryKey: ['contract-templates'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/contracts/templates');
      return response.json() as Promise<ContractTemplate[]>;
    }
  });

  const getContractIcon = (type: string) => {
    switch (type) {
      case 'terms_of_service':
        return <FileText className="h-5 w-5 text-blue-600" />;
      case 'business_associate_agreement':
        return <Shield className="h-5 w-5 text-green-600" />;
      case 'pilot_agreement':
        return <Clock className="h-5 w-5 text-orange-600" />;
      default:
        return <FileText className="h-5 w-5 text-gray-600" />;
    }
  };

  const getContractBadgeColor = (type: string) => {
    switch (type) {
      case 'terms_of_service':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-300';
      case 'business_associate_agreement':
        return 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300';
      case 'pilot_agreement':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-300';
    }
  };

  const isContractAccepted = (contractType: string, version?: string) => {
    if (!acceptances) return false;
    return acceptances.some(acceptance => 
      acceptance.contractType === contractType && 
      acceptance.isValid &&
      (!version || acceptance.contractVersion === version)
    );
  };

  const getAcceptanceDetails = (contractType: string) => {
    if (!acceptances) return null;
    return acceptances.find(acceptance => 
      acceptance.contractType === contractType && acceptance.isValid
    );
  };

  if (acceptancesLoading || templatesLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600"></div>
            <span className="ml-3 text-slate-600 dark:text-slate-400">Loading contract information...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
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
              <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">
                Contract Management
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                View and manage your legal agreements with OrthoPal AI Pro
              </p>
            </div>
          </div>
          <div className="text-right text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-center space-x-2">
              <User className="h-4 w-4" />
              <span>{user?.firstName} {user?.lastName}</span>
            </div>
            <div className="flex items-center space-x-2 mt-1">
              <Building className="h-4 w-4" />
              <span>OrthoPal AI Pro Account</span>
            </div>
          </div>
        </div>

        {/* Contract Status Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
              <span>Contract Compliance Status</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {templates?.map((template) => {
                const isAccepted = isContractAccepted(template.type, template.version);
                const acceptanceDetails = getAcceptanceDetails(template.type);
                
                return (
                  <div
                    key={template.id}
                    className={`p-4 rounded-lg border-2 transition-all duration-200 ${
                      isAccepted 
                        ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20' 
                        : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        {getContractIcon(template.type)}
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {template.name}
                        </span>
                      </div>
                      {isAccepted ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                      ) : (
                        <AlertTriangle className="h-5 w-5 text-red-600" />
                      )}
                    </div>
                    
                    <div className="space-y-2">
                      <Badge className={getContractBadgeColor(template.type)}>
                        Version {template.version}
                      </Badge>
                      
                      {isAccepted && acceptanceDetails ? (
                        <div className="text-sm space-y-1">
                          <div className="flex items-center space-x-2 text-green-700 dark:text-green-300">
                            <Calendar className="h-3 w-3" />
                            <span>Accepted: {new Date(acceptanceDetails.acceptedAt).toLocaleDateString()}</span>
                          </div>
                          <div className="text-green-600 dark:text-green-400 font-medium">
                            ✓ Compliant
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-red-600 dark:text-red-400">
                          ⚠ Not accepted
                        </div>
                      )}
                    </div>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full mt-3"
                      onClick={() => setSelectedContract(template)}
                      data-testid={`view-contract-${template.type}`}
                    >
                      <Eye className="h-3 w-3 mr-2" />
                      View Contract
                    </Button>
                  </div>
                );
              })}
            </div>
            
            {(!templates || templates.length === 0) && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  No contract templates are currently available. Please contact support if you need to review your agreements.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Contract History */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Calendar className="h-5 w-5 text-slate-600" />
              <span>Contract Acceptance History</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {acceptances && acceptances.length > 0 ? (
              <div className="space-y-3">
                {acceptances
                  .sort((a, b) => new Date(b.acceptedAt).getTime() - new Date(a.acceptedAt).getTime())
                  .map((acceptance) => (
                    <div
                      key={acceptance.id}
                      className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800 rounded-lg"
                    >
                      <div className="flex items-center space-x-3">
                        {getContractIcon(acceptance.contractType)}
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-100">
                            {acceptance.contractType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </div>
                          <div className="text-sm text-slate-600 dark:text-slate-400">
                            Version {acceptance.contractVersion} • {new Date(acceptance.acceptedAt).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {acceptance.isValid ? (
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300">
                            Valid
                          </Badge>
                        ) : (
                          <Badge className="bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300">
                            Invalid
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-600 dark:text-slate-400">
                <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No contract acceptances found</p>
                <p className="text-sm">Contract acceptances will appear here once you accept agreements</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contract Viewer Modal */}
        {selectedContract && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-slate-900 rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                  {selectedContract.name}
                </h3>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedContract(null)}
                  data-testid="close-contract-viewer"
                >
                  Close
                </Button>
              </div>
              <div className="p-4 overflow-y-auto max-h-[calc(90vh-80px)]">
                <ContractDisplay
                  contract={{
                    ...selectedContract,
                    effectiveDate: new Date(selectedContract.effectiveDate)
                  }}
                  isAccepted={isContractAccepted(selectedContract.type, selectedContract.version)}
                  readOnly={true}
                />
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <Card>
          <CardContent className="p-4">
            <div className="text-center text-sm text-slate-600 dark:text-slate-400">
              <p>
                For questions about your contracts or legal agreements, please contact{" "}
                <a href="mailto:drbasem@orthopal.care" className="text-teal-600 hover:text-teal-800 font-medium">
                  drbasem@orthopal.care
                </a>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}