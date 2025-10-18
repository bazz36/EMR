import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { FileText, Shield, Clock, CheckCircle2 } from 'lucide-react';

interface ContractDisplayProps {
  contract: {
    id: string;
    name: string;
    type: 'terms_of_service' | 'business_associate_agreement' | 'pilot_agreement';
    version: string;
    content: string;
    effectiveDate: Date;
  };
  isAccepted?: boolean;
  onAccept?: (contractId: string) => void;
  readOnly?: boolean;
  className?: string;
}

// Contract content templates
const getContractContent = (type: string): string => {
  switch (type) {
    case 'terms_of_service':
      return `
**ORTHOMATE AI PRO TERMS OF SERVICE**

Effective Date: ${new Date().toLocaleDateString()}
Last Updated: ${new Date().toLocaleDateString()}

**1. ACCEPTANCE OF TERMS**
By accessing or using OrthoPal AI Pro ("Service"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree, do not use the Service.

**2. DESCRIPTION OF SERVICE**
OrthoPal AI Pro is a cloud-based medical transcription and clinical decision support platform designed for healthcare providers. The Service includes real-time speech-to-text, AI-powered SOAP note generation, clinical analytics, and billing optimization tools.

**3. LICENSE GRANT**
Subject to these Terms, we grant you a limited, non-exclusive, non-transferable, revocable license to access and use the Service for your internal healthcare operations.

**4. USER RESTRICTIONS**
You may not:
a) Reverse engineer, decompile, or disassemble the Service
b) Resell, sublicense, or distribute the Service
c) Use the Service for patient-facing diagnosis without independent clinical validation
d) Share login credentials or allow unauthorized access
e) Use the Service for any unlawful purpose
f) Attempt to circumvent usage limitations or security measures

**5. CLINICAL USE AND MEDICAL DISCLAIMER**
a) **CLINICAL DECISION SUPPORT**: The Service provides clinical decision support tools that require independent professional judgment
b) **NOT MEDICAL ADVICE**: The Service does not provide medical advice, diagnosis, or treatment recommendations
c) **PROFESSIONAL RESPONSIBILITY**: You remain solely responsible for all clinical decisions and patient care
d) **VALIDATION REQUIRED**: All AI-generated content must be reviewed and validated by qualified healthcare professionals
e) **NO PATIENT-FACING USE**: The Service is not intended for direct patient interaction without clinician oversight

**6. SUBSCRIPTION AND PAYMENT**
a) Subscriptions are billed monthly at $150 per provider
b) Payment processing is handled by Stripe
c) Fees are non-refundable except as required by law
d) We may suspend Service for non-payment after 15 days notice
e) You may cancel at any time; cancellation takes effect at end of current billing period

**7. PHI AND DATA HANDLING**
a) Use of Protected Health Information is governed by our Business Associate Agreement
b) Our Privacy Policy describes additional data collection and use practices
c) You are responsible for obtaining necessary patient consents
d) Data retention policies are specified in your Service Agreement

**8. INTELLECTUAL PROPERTY**
a) All rights in the Service remain with ATTUM MEDICAL INC.
b) You retain ownership of your input data and content
c) You grant us a license to use your data to provide and improve the Service
d) Feedback you provide becomes our intellectual property

**9. UPTIME AND AVAILABILITY**
a) We strive for 99.9% uptime but do not guarantee uninterrupted service
b) Scheduled maintenance will be announced in advance when possible
c) We are not liable for service interruptions or data loss

**10. WARRANTIES AND DISCLAIMERS**
a) THE SERVICE IS PROVIDED "AS IS" WITHOUT WARRANTY OF ANY KIND
b) WE DISCLAIM ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY AND FITNESS FOR PARTICULAR PURPOSE
c) WE DO NOT WARRANT CLINICAL ACCURACY, PATIENT SAFETY, OR REGULATORY COMPLIANCE
d) You are responsible for validating all outputs before clinical use

**11. LIMITATION OF LIABILITY**
a) Our total liability is limited to fees paid in the prior 12 months
b) WE ARE NOT LIABLE FOR INDIRECT, INCIDENTAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES
c) WE ARE NOT LIABLE FOR PATIENT HARM, MALPRACTICE CLAIMS, OR REGULATORY VIOLATIONS
d) Some jurisdictions do not allow liability limitations, so these may not apply to you

**12. INDEMNIFICATION**
You agree to indemnify and hold us harmless from claims arising from your use of the Service, violation of these Terms, or violation of applicable laws.

**13. TERMINATION**
a) Either party may terminate with 30 days written notice
b) We may terminate immediately for material breach
c) Upon termination, your access ceases and we may delete your data per our retention policy

**14. GOVERNING LAW AND DISPUTES**
a) These Terms are governed by California law
b) Disputes will be resolved through binding arbitration in California
c) Class action lawsuits are waived

**15. CHANGES TO TERMS**
We may modify these Terms with 30 days notice. Continued use constitutes acceptance of modified Terms.

**16. CONTACT INFORMATION**
For questions about these Terms, contact us at **drbasem@orthopal.care**.
      `;

    case 'business_associate_agreement':
      return `
**BUSINESS ASSOCIATE AGREEMENT**

This Business Associate Agreement ("BAA") is entered into between the healthcare provider ("Covered Entity") and ATTUM MEDICAL INC. ("Business Associate") to ensure compliance with HIPAA Privacy and Security Rules.

**1. DEFINITIONS**
All capitalized terms have meanings set forth in 45 CFR §§ 160.103 and 164.501, including "PHI," "HIPAA Rules," "Required by Law," "Secretary," and "Security Incident."

**2. BUSINESS ASSOCIATE OBLIGATIONS**
Business Associate agrees to:
a) Use or disclose PHI only as permitted by this BAA or as Required by Law
b) Implement administrative, physical, and technical safeguards per 45 CFR § 164.308, 164.310, and 164.312
c) Report any Security Incident or PHI breach to Covered Entity within 24 hours of discovery
d) Ensure any subcontractors handling PHI agree to same restrictions
e) Make PHI available for individual access within 30 days of request
f) Make PHI available for amendment within 60 days of request
g) Document disclosures for accounting purposes
h) Make internal practices and records available to Secretary for compliance determination

**3. PERMITTED USES AND DISCLOSURES**
Business Associate may use or disclose PHI only to:
a) Perform services specified in the underlying Service Agreement
b) Perform proper management and administration of Business Associate
c) Provide data aggregation services if permitted by underlying agreement
d) De-identify PHI in accordance with 45 CFR § 164.514

**4. MINIMUM NECESSARY STANDARD**
Business Associate will use, disclose, and request only the minimum necessary PHI to accomplish the intended purpose, except for disclosures to healthcare providers for treatment.

**5. SECURITY REQUIREMENTS**
Business Associate will implement and maintain appropriate safeguards including:
a) Access controls and user authentication
b) Audit logs and monitoring
c) Data encryption at rest and in transit
d) Secure data transmission protocols
e) Regular security risk assessments

**6. SUBCONTRACTORS**
Business Associate will ensure any subcontractors that handle PHI agree to equivalent restrictions and conditions.

**7. BREACH NOTIFICATION**
Business Associate will notify Covered Entity of any breach within 24 hours of discovery and provide:
a) Description of what occurred
b) Types of PHI involved
c) Steps taken to investigate and mitigate
d) Contact information for further information

**8. TERMINATION**
a) Term: Coterminous with underlying Service Agreement
b) Survival: Sections 2, 4, 5, and 9 survive termination
c) Upon termination, Business Associate will return or destroy all PHI unless retention is required by law

**9. MISCELLANEOUS**
a) This BAA supplements and does not replace other agreements
b) HIPAA law governs interpretation
c) Amendments automatically incorporate regulatory changes
d) If any provision is invalid, remainder remains enforceable

**Contact Information**: drbasem@orthopal.care
      `;

    case 'pilot_agreement':
      return `
**ORTHOMATE AI PRO PILOT AGREEMENT**

This Pilot Agreement ("Agreement") is entered into as of the date of electronic acceptance ("Effective Date") by and between ATTUM MEDICAL INC., a California corporation ("Company") and the healthcare provider or organization identified in the signup process ("Customer").

**1. PURPOSE AND SCOPE**
Company will provide Customer with access to the OrthoPal AI Pro (Beta) platform ("Software") for evaluation and testing purposes only in a non-production environment.

**2. PILOT TERM**
The pilot period is ninety (90) days from activation unless terminated earlier by either party with five (5) days written notice.

**3. PILOT FEES**
The pilot is provided at no cost. Customer acknowledges that no production use, commercial deployment, or patient care decisions may be based solely on pilot results.

**4. LIMITED LICENSE**
Company grants Customer a limited, non-exclusive, non-transferable, revocable license to use the Software solely for internal evaluation purposes during the pilot term.

**5. DATA AND PHI HANDLING**
a) Customer remains fully responsible for HIPAA compliance
b) Company will execute a separate Business Associate Agreement before any PHI processing
c) All pilot data may be permanently deleted at Company's sole discretion upon pilot termination
d) Customer must obtain appropriate patient consents for any pilot data use

**6. FEEDBACK AND INTELLECTUAL PROPERTY**
Customer agrees to provide reasonable feedback about Software performance. All feedback, suggestions, and improvements become Company's exclusive intellectual property.

**7. MEDICAL DISCLAIMER**
THE SOFTWARE IS FOR EVALUATION ONLY AND NOT FOR CLINICAL DECISION-MAKING. ALL OUTPUTS REQUIRE INDEPENDENT CLINICAL VALIDATION. COMPANY MAKES NO REPRESENTATIONS ABOUT CLINICAL ACCURACY OR PATIENT SAFETY.

**8. WARRANTY DISCLAIMER**
SOFTWARE IS PROVIDED "AS IS" WITHOUT ANY WARRANTY. COMPANY DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR PARTICULAR PURPOSE, AND NON-INFRINGEMENT.

**9. LIMITATION OF LIABILITY**
Company's total liability is limited to $1,000. COMPANY SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING LOSS OF PROFITS OR PATIENT HARM.

**10. TERMINATION**
Either party may terminate immediately with written notice. Upon termination, Customer must cease all use and Company may delete all Customer data.

**11. GOVERNING LAW**
This Agreement is governed by California law. Any disputes shall be resolved in California state or federal courts.

**Contact Information**: drbasem@orthopal.care
      `;

    default:
      return 'Contract content not available.';
  }
};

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

export function ContractDisplay({ 
  contract, 
  isAccepted = false, 
  onAccept, 
  readOnly = false,
  className = "" 
}: ContractDisplayProps) {
  const [hasReadContract, setHasReadContract] = useState(false);
  const [isAcceptanceChecked, setIsAcceptanceChecked] = useState(false);

  const handleScrollToBottom = () => {
    setHasReadContract(true);
  };

  const handleAcceptance = () => {
    if (onAccept && hasReadContract && isAcceptanceChecked) {
      onAccept(contract.id);
    }
  };

  // Get the contract content based on type
  const contractContent = contract.content || getContractContent(contract.type);

  return (
    <Card className={`w-full max-w-4xl mx-auto ${className}`} data-testid={`contract-${contract.type}`}>
      <CardHeader className="border-b bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {getContractIcon(contract.type)}
            <div>
              <CardTitle className="text-xl font-semibold text-slate-800 dark:text-slate-100">
                {contract.name}
              </CardTitle>
              <div className="flex items-center space-x-2 mt-1">
                <Badge className={getContractBadgeColor(contract.type)}>
                  Version {contract.version}
                </Badge>
                <span className="text-sm text-slate-600 dark:text-slate-400">
                  Effective: {new Date(contract.effectiveDate).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
          {isAccepted && (
            <div className="flex items-center space-x-2 text-green-600">
              <CheckCircle2 className="h-5 w-5" />
              <span className="text-sm font-medium">Accepted</span>
            </div>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="p-0">
        <ScrollArea 
          className="h-96 w-full" 
          onScrollCapture={(e) => {
            const target = e.target as HTMLDivElement;
            const isAtBottom = target.scrollHeight - target.scrollTop <= target.clientHeight + 10;
            if (isAtBottom && !hasReadContract) {
              handleScrollToBottom();
            }
          }}
        >
          <div className="p-6 prose prose-sm max-w-none dark:prose-invert">
            <div dangerouslySetInnerHTML={{ 
              __html: contractContent.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br />')
            }} />
          </div>
        </ScrollArea>
        
        {!readOnly && !isAccepted && (
          <div className="border-t bg-slate-50 dark:bg-slate-800/50 p-6 space-y-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id={`read-${contract.id}`}
                checked={hasReadContract}
                disabled={!hasReadContract}
                className="border-2"
                data-testid={`checkbox-read-${contract.type}`}
              />
              <label 
                htmlFor={`read-${contract.id}`} 
                className={`text-sm ${hasReadContract ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500 dark:text-slate-500'}`}
              >
                I have read the entire contract above
                {!hasReadContract && " (scroll to the bottom to enable)"}
              </label>
            </div>
            
            <div className="flex items-center space-x-2">
              <Checkbox
                id={`accept-${contract.id}`}
                checked={isAcceptanceChecked}
                onCheckedChange={(checked) => setIsAcceptanceChecked(checked as boolean)}
                disabled={!hasReadContract}
                className="border-2"
                data-testid={`checkbox-accept-${contract.type}`}
              />
              <label 
                htmlFor={`accept-${contract.id}`} 
                className={`text-sm font-medium ${hasReadContract ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500 dark:text-slate-500'}`}
              >
                I agree to the terms and conditions outlined in this {contract.name}
              </label>
            </div>
            
            <Button
              onClick={handleAcceptance}
              disabled={!hasReadContract || !isAcceptanceChecked}
              className="w-full bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 text-white disabled:from-slate-300 disabled:to-slate-400 disabled:text-slate-500"
              data-testid={`button-accept-${contract.type}`}
            >
              {hasReadContract && isAcceptanceChecked ? (
                <>
                  <CheckCircle2 className="h-4 w-4 mr-2" />
                  Accept Contract
                </>
              ) : (
                <>
                  Please Read and Accept Contract
                </>
              )}
            </Button>
          </div>
        )}
        
        {isAccepted && (
          <div className="border-t bg-green-50 dark:bg-green-900/20 p-6">
            <div className="flex items-center space-x-2 text-green-700 dark:text-green-300">
              <CheckCircle2 className="h-5 w-5" />
              <span className="font-medium">
                You have successfully accepted this contract
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default ContractDisplay;