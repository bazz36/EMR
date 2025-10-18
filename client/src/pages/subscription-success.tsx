import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useAuth } from '@/hooks/useAuth';

export default function SubscriptionSuccessPage() {
  const [, setLocation] = useLocation();
  const { refreshUserData, user, isLoading } = useAuth();
  const [countdown, setCountdown] = useState(5);
  const [isRefreshing, setIsRefreshing] = useState(true);
  const [retryAttempts, setRetryAttempts] = useState(0);
  const maxRetryAttempts = 10; // Wait up to ~30 seconds for webhook to process

  useEffect(() => {
    const pollForProStatus = async () => {
      try {
        console.log(`🔄 Checking subscription status (attempt ${retryAttempts + 1}/${maxRetryAttempts})...`);
        await refreshUserData();
        
        // Check if user is now 'pro'
        if (user?.subscriptionStatus === 'pro') {
          console.log('✅ Pro subscription confirmed!');
          setIsRefreshing(false);
          return;
        }
        
        // If not pro yet and we have retries left, try again
        if (retryAttempts < maxRetryAttempts) {
          console.log(`⏳ Status still '${user?.subscriptionStatus || 'loading'}', retrying in 3 seconds...`);
          setTimeout(() => {
            setRetryAttempts(prev => prev + 1);
          }, 3000);
        } else {
          console.log('⚠️ Max retry attempts reached, allowing manual continue');
          setIsRefreshing(false);
        }
      } catch (error) {
        console.error('❌ Failed to refresh auth state:', error);
        if (retryAttempts < maxRetryAttempts) {
          setTimeout(() => {
            setRetryAttempts(prev => prev + 1);
          }, 3000);
        } else {
          setIsRefreshing(false);
        }
      }
    };

    pollForProStatus();
  }, [refreshUserData, retryAttempts, user?.subscriptionStatus, maxRetryAttempts]);

  useEffect(() => {
    // Only start countdown when user is confirmed 'pro' and we're done refreshing
    if (!isRefreshing && !isLoading && user?.subscriptionStatus === 'pro') {
      const interval = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            setLocation('/');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [isRefreshing, isLoading, user?.subscriptionStatus, setLocation]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
      <div className="w-full max-w-md p-8 space-y-8 bg-white rounded-lg shadow-md">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-green-600">🎉 Payment Successful!</h1>
          {isRefreshing || isLoading ? (
            <div className="mt-4">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-lg text-gray-600">Activating your subscription...</p>
              <p className="mt-1 text-sm text-gray-500">Waiting for payment confirmation (attempt {retryAttempts + 1}/{maxRetryAttempts})</p>
              {retryAttempts > 5 && (
                <button 
                  onClick={() => {
                    setRetryAttempts(0);
                    setIsRefreshing(true);
                  }}
                  className="mt-2 px-4 py-1 bg-gray-500 text-white rounded hover:bg-gray-600 text-sm"
                  data-testid="button-retry-activation"
                >
                  Retry Now 🔄
                </button>
              )}
            </div>
          ) : user?.subscriptionStatus === 'pro' ? (
            <div className="mt-4">
              <p className="text-lg text-green-600 font-semibold">✓ Subscription Status: Active (Pro)</p>
              <p className="mt-2 text-lg text-gray-600">Redirecting to OrthoPal in {countdown} seconds...</p>
              <button 
                onClick={() => setLocation('/')}
                className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                data-testid="button-continue-to-app"
              >
                Continue to OrthoPal →
              </button>
            </div>
          ) : (
            <div className="mt-4">
              <p className="text-lg text-orange-600 font-semibold">⚠️ Subscription Status: {user?.subscriptionStatus || 'Processing...'}</p>
              <p className="mt-2 text-lg text-gray-600">Your payment was successful but activation is taking longer than expected.</p>
              <div className="mt-4 space-y-2">
                <button 
                  onClick={() => {
                    setRetryAttempts(0);
                    setIsRefreshing(true);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors mr-2"
                  data-testid="button-retry-activation"
                >
                  Check Again 🔄
                </button>
                <button 
                  onClick={() => setLocation('/')}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  data-testid="button-continue-anyway"
                >
                  Continue Anyway →
                </button>
              </div>
              <p className="mt-2 text-sm text-gray-500">If issues persist, your subscription will be active within a few minutes.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
