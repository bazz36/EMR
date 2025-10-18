import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';

export default function SubscriptionCanceledPage() {
  const [, setLocation] = useLocation();
  const [countdown, setCountdown] = useState(10);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          setLocation('/pricing');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [setLocation]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
      <div className="w-full max-w-md p-8 space-y-8 bg-white rounded-lg shadow-md">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-orange-600">⚠️ Payment Canceled</h1>
          <p className="mt-4 text-lg text-gray-600">
            Your payment was canceled. No charges were made to your account.
          </p>
          
          <div className="mt-6 p-4 bg-orange-50 rounded-lg border border-orange-200">
            <p className="text-sm text-orange-800">
              You'll be redirected to our pricing page in <strong>{countdown}</strong> seconds.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            <Button 
              onClick={() => setLocation('/pricing')}
              className="w-full bg-blue-600 hover:bg-blue-700"
              data-testid="button-back-to-pricing"
            >
              Try Again - View Pricing
            </Button>
            
            <Button 
              onClick={() => setLocation('/')}
              variant="outline" 
              className="w-full"
              data-testid="button-go-home"
            >
              Continue to Dashboard
            </Button>
          </div>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              Need help? Contact our support team for assistance.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}