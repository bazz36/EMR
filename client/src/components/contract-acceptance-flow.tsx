import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ContractDisplay } from './contract-display';
import { apiRequest } from '@/lib/queryClient';
import { CheckCircle2, AlertTriangle, FileText } from 'lucide-react';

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
}

interface ContractAcceptanceFlowProps {
  userId?: string;
  onAllContractsAccepted?: (acceptances: ContractAcceptance[]) => void;
  onError?: (error: string) => void;
  isPilotUser?: boolean;
  className?: string;
}

export function ContractAcceptanceFlow({
  userId,
  onAllContractsAccepted,
  onError,
  isPilotUser = false,
  className = ""
}: ContractAcceptanceFlowProps) {
  const [currentContractIndex, setCurrentContractIndex] = useState(0);
  const [acceptedContracts, setAcceptedContracts] = useState<string[]>([]);
  const [contractAcceptances, setContractAcceptances] = useState<ContractAcceptance[]>([]);
  const queryClient = useQueryClient();

  // Fetch required contracts (public endpoint for signup process)
  const { data: requiredContracts, isLoading, error } = useQuery({
    queryKey: ['public-contracts'],
    queryFn: async () => {
      const response = await fetch('/api/contracts/public/templates');
      if (!response.ok) {
        throw new Error('Failed to fetch contracts');
      }
      return response.json() as Promise<ContractTemplate[]>;
    }
  });

  // Filter contracts based on user type
  const filteredContracts = requiredContracts?.filter(contract => {
    if (isPilotUser) {
      // Pilot users need pilot agreement + BAA if handling PHI
      return contract.type === 'pilot_agreement' || contract.type === 'business_associate_agreement';
    } else {
      // Regular users need terms of service + BAA
      return contract.type === 'terms_of_service' || contract.type === 'business_associate_agreement';
    }
  }) || [];

  // Accept contract mutation
  const acceptContractMutation = useMutation({
    mutationFn: async (contractId: string) => {
      if (!userId) throw new Error('User ID required');
      
      const contract = filteredContracts.find(c => c.id === contractId);
      if (!contract) throw new Error('Contract not found');

      const response = await fetch('/api/contracts/accept/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          userId,
          contractTemplateId: contractId,
          contractType: contract.type,
          contractVersion: contract.version,
          userAgent: navigator.userAgent
          // acceptedAt and ipAddress will be set by server
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to accept contract');
      }

      return response.json() as Promise<ContractAcceptance>;
    },
    onSuccess: (acceptance) => {
      setAcceptedContracts(prev => [...prev, acceptance.contractTemplateId]);
      setContractAcceptances(prev => [...prev, acceptance]);
      
      // Move to next contract or complete flow
      if (currentContractIndex < filteredContracts.length - 1) {
        setCurrentContractIndex(prev => prev + 1);
      } else {
        // All contracts accepted
        onAllContractsAccepted?.(contractAcceptances.concat([acceptance]));
      }
      
      queryClient.invalidateQueries({ queryKey: ['public-contracts'] });
    },
    onError: (error) => {
      console.error('Error accepting contract:', error);
      onError?.(`Failed to accept contract: ${error.message}`);
    }
  });

  const handleContractAccept = (contractId: string) => {
    acceptContractMutation.mutate(contractId);
  };

  const currentContract = filteredContracts[currentContractIndex];
  const progressPercent = filteredContracts.length > 0 
    ? ((acceptedContracts.length) / filteredContracts.length) * 100 
    : 0;

  if (isLoading) {
    return (
      <Card className={`w-full max-w-4xl mx-auto ${className}`}>
        <CardContent className="p-8 text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-600 mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Loading required contracts...</p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Alert className="max-w-4xl mx-auto">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          Failed to load contracts. Please refresh the page and try again.
        </AlertDescription>
      </Alert>
    );
  }

  if (!filteredContracts || filteredContracts.length === 0) {
    return (
      <Card className={`w-full max-w-4xl mx-auto ${className}`}>
        <CardContent className="p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">
            All Contracts Up to Date
          </h3>
          <p className="text-slate-600 dark:text-slate-400">
            You have accepted all required contracts and can proceed with using OrthoPal AI Pro.
          </p>
        </CardContent>
      </Card>
    );
  }

  if (acceptedContracts.length === filteredContracts.length) {
    return (
      <Card className={`w-full max-w-4xl mx-auto ${className}`}>
        <CardContent className="p-8 text-center">
          <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">
            All Contracts Accepted
          </h3>
          <p className="text-slate-600 dark:text-slate-400 mb-4">
            Thank you for accepting all required contracts. You can now proceed with your account setup.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {contractAcceptances.map((acceptance) => (
              <Badge key={acceptance.id} className="bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300">
                {acceptance.contractType.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())} v{acceptance.contractVersion}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className={`w-full max-w-4xl mx-auto space-y-6 ${className}`}>
      {/* Progress Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <FileText className="h-5 w-5 text-teal-600" />
            <span>Contract Acceptance Required</span>
          </CardTitle>
          <div className="space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-slate-600 dark:text-slate-400">
                Step {acceptedContracts.length + 1} of {filteredContracts.length}
              </span>
              <span className="text-slate-600 dark:text-slate-400">
                {Math.round(progressPercent)}% Complete
              </span>
            </div>
            <Progress value={progressPercent} className="w-full" />
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {isPilotUser 
                ? "As a pilot user, you need to accept the Pilot Agreement and Business Associate Agreement to comply with HIPAA requirements."
                : "Please review and accept the following contracts to create your OrthoPal AI Pro account."
              }
            </p>
          </div>
        </CardHeader>
      </Card>

      {/* Contract Steps Overview */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-2">
            {filteredContracts.map((contract, index) => (
              <Badge
                key={contract.id}
                variant={acceptedContracts.includes(contract.id) ? "default" : index === currentContractIndex ? "secondary" : "outline"}
                className={`
                  ${acceptedContracts.includes(contract.id) 
                    ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300' 
                    : index === currentContractIndex 
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-300'
                      : ''
                  }
                `}
              >
                {acceptedContracts.includes(contract.id) && <CheckCircle2 className="h-3 w-3 mr-1" />}
                {contract.name}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Current Contract Display */}
      {currentContract && (
        <ContractDisplay
          contract={{
            ...currentContract,
            effectiveDate: new Date(currentContract.effectiveDate)
          }}
          onAccept={handleContractAccept}
          isAccepted={acceptedContracts.includes(currentContract.id)}
        />
      )}

      {/* Navigation */}
      <Card>
        <CardContent className="p-4">
          <div className="flex justify-between items-center">
            <Button
              variant="outline"
              onClick={() => setCurrentContractIndex(prev => Math.max(0, prev - 1))}
              disabled={currentContractIndex === 0}
              data-testid="button-previous-contract"
            >
              Previous Contract
            </Button>
            
            <div className="text-sm text-slate-600 dark:text-slate-400">
              Contract {currentContractIndex + 1} of {filteredContracts.length}
            </div>
            
            <Button
              variant="outline"
              onClick={() => setCurrentContractIndex(prev => Math.min(filteredContracts.length - 1, prev + 1))}
              disabled={currentContractIndex === filteredContracts.length - 1 || !acceptedContracts.includes(currentContract?.id || '')}
              data-testid="button-next-contract"
            >
              Next Contract
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default ContractAcceptanceFlow;