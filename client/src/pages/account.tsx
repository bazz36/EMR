import { Link } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Crown, CheckCircle, Calendar, CreditCard, Mail, User, AlertTriangle, RotateCcw, FileText, ExternalLink } from "lucide-react";
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { useState } from 'react';

export default function AccountPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [cancelLoading, setCancelLoading] = useState(false);
  const [reactivateLoading, setReactivateLoading] = useState(false);

  const isPro = user?.subscriptionStatus === 'pro';

  // Fetch subscription details
  const { data: subscriptionData, isLoading: subscriptionLoading } = useQuery({
    queryKey: ['subscription'],
    queryFn: async () => {
      const response = await fetch('/api/stripe/subscription', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (!response.ok) throw new Error('Failed to fetch subscription');
      return response.json();
    },
    enabled: isPro,
    retry: false
  });

  // Cancel subscription mutation
  const cancelMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/stripe/cancel-subscription', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (!response.ok) throw new Error('Failed to cancel subscription');
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Subscription Update",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel subscription",
        variant: "destructive"
      });
    }
  });

  // Reactivate subscription mutation
  const reactivateMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/stripe/reactivate-subscription', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (!response.ok) throw new Error('Failed to reactivate subscription');
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Subscription Reactivated",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ['subscription'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to reactivate subscription",
        variant: "destructive"
      });
    }
  });

  const handleCancelSubscription = async () => {
    if (confirm('Are you sure you want to cancel your subscription? You will continue to have access until the end of your current billing period.')) {
      setCancelLoading(true);
      try {
        await cancelMutation.mutateAsync();
      } finally {
        setCancelLoading(false);
      }
    }
  };

  const handleReactivateSubscription = async () => {
    setReactivateLoading(true);
    try {
      await reactivateMutation.mutateAsync();
    } finally {
      setReactivateLoading(false);
    }
  };

  return (
    <div className="min-h-screen dark:bg-slate-900">
      {/* Navigation Header */}
      <div className="sticky top-0 z-50 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200 dark:border-slate-700 shadow-sm">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center space-x-4">
            <Link href="/">
              <Button variant="ghost" size="sm" className="text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to App
              </Button>
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Account</h1>
          </div>
          {isPro && (
            <Badge className="bg-gradient-to-r from-teal-500 to-emerald-600 text-white">
              <Crown className="w-4 h-4 mr-1" />
              Pro Member
            </Badge>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Account Overview */}
        <Card className="border-0 shadow-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-xl flex items-center">
              <User className="w-5 h-5 mr-2 text-teal-600" />
              Account Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <Mail className="w-4 h-4 text-slate-500" />
                  <div>
                    <p className="text-sm text-slate-500">Email</p>
                    <p className="font-medium">{user?.email}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <User className="w-4 h-4 text-slate-500" />
                  <div>
                    <p className="text-sm text-slate-500">Name</p>
                    <p className="font-medium">{user?.firstName} {user?.lastName}</p>
                  </div>
                </div>
              </div>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <Crown className="w-4 h-4 text-slate-500" />
                  <div>
                    <p className="text-sm text-slate-500">Subscription Status</p>
                    <div className="flex items-center space-x-2">
                      <Badge variant={isPro ? "default" : "secondary"} className={isPro ? "bg-teal-600" : ""}>
                        {isPro ? "Pro" : "Free"}
                      </Badge>
                      {isPro && <CheckCircle className="w-4 h-4 text-green-600" />}
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  <Calendar className="w-4 h-4 text-slate-500" />
                  <div>
                    <p className="text-sm text-slate-500">Plan</p>
                    <p className="font-medium">Monthly Professional</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="border-0 shadow-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-xl flex items-center">
              <FileText className="w-5 h-5 mr-2 text-teal-600" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Link href="/contracts">
                <Button 
                  variant="outline" 
                  className="w-full h-auto p-4 flex items-center justify-start space-x-3 hover:bg-teal-50 hover:border-teal-200 dark:hover:bg-teal-900/20 transition-colors"
                  data-testid="link-contract-management"
                >
                  <FileText className="w-5 h-5 text-teal-600" />
                  <div className="text-left">
                    <div className="font-medium text-slate-800 dark:text-slate-100">Contract Management</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">View your legal agreements</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 ml-auto" />
                </Button>
              </Link>
              <Link href="/settings">
                <Button 
                  variant="outline" 
                  className="w-full h-auto p-4 flex items-center justify-start space-x-3 hover:bg-slate-50 hover:border-slate-200 dark:hover:bg-slate-800 transition-colors"
                  data-testid="link-settings"
                >
                  <User className="w-5 h-5 text-slate-600" />
                  <div className="text-left">
                    <div className="font-medium text-slate-800 dark:text-slate-100">Account Settings</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">Manage your preferences</div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 ml-auto" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Subscription Details */}
        <Card className="border-0 shadow-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-xl flex items-center">
              <CreditCard className="w-5 h-5 mr-2 text-teal-600" />
              Subscription Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isPro ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gradient-to-r from-teal-50 to-emerald-50 dark:from-teal-900/20 dark:to-emerald-900/20 rounded-lg border border-teal-200 dark:border-teal-800">
                  <div className="flex items-center space-x-3">
                    <CheckCircle className="w-6 h-6 text-teal-600" />
                    <div>
                      <h3 className="font-semibold text-teal-800 dark:text-teal-200">OrthoPal AI Pro</h3>
                      <p className="text-sm text-teal-600 dark:text-teal-400">All features unlocked</p>
                    </div>
                  </div>
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                    Active
                  </Badge>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                  <div className="text-center p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <div className="text-2xl font-bold text-teal-600">∞</div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">Transcriptions</p>
                  </div>
                  <div className="text-center p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <div className="text-2xl font-bold text-teal-600">✓</div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">AI SOAP Notes</p>
                  </div>
                  <div className="text-center p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <div className="text-2xl font-bold text-teal-600">✓</div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">Billing Analytics</p>
                  </div>
                </div>

                {/* Subscription Management */}
                {subscriptionLoading ? (
                  <div className="mt-6 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
                    <p className="text-center text-slate-600 dark:text-slate-400">Loading subscription details...</p>
                  </div>
                ) : (subscriptionData?.subscription || isPro) ? (
                  <div className="mt-6 space-y-4">
                    <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                      <h4 className="font-semibold text-slate-800 dark:text-slate-200 mb-3">Billing Information</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                          <p className="text-sm text-slate-500 dark:text-slate-400">Monthly Cost</p>
                          <p className="font-semibold text-lg">${subscriptionData?.subscription ? (subscriptionData.subscription.amount / 100).toFixed(2) : '150.00'}</p>
                        </div>
                        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                          <p className="text-sm text-slate-500 dark:text-slate-400">Next Billing</p>
                          <p className="font-semibold">
                            {subscriptionData?.subscription 
                              ? new Date(subscriptionData.subscription.currentPeriodEnd * 1000).toLocaleDateString()
                              : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString()
                            }
                          </p>
                        </div>
                      </div>
                      
                      {/* Customer Support Note */}
                      <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                        <p className="text-sm text-blue-800 dark:text-blue-200">
                          <Mail className="w-4 h-4 inline mr-2" />
                          To cancel or update your membership, please email us at{' '}
                          <a 
                            href="mailto:CustomerSupport@orthopal.care" 
                            className="font-semibold underline hover:text-blue-600 dark:hover:text-blue-300"
                          >
                            CustomerSupport@orthopal.care
                          </a>
                        </p>
                      </div>
                    </div>

                    {/* Subscription Status & Actions */}
                    <div className="border-t border-slate-200 dark:border-slate-700 pt-4">
                      {subscriptionData?.subscription?.cancelAtPeriodEnd ? (
                        <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
                          <div className="flex items-start space-x-3">
                            <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0" />
                            <div className="flex-1">
                              <h4 className="font-medium text-yellow-800 dark:text-yellow-200">Subscription Scheduled for Cancellation</h4>
                              <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
                                Your subscription will end on {subscriptionData?.subscription ? new Date(subscriptionData.subscription.currentPeriodEnd * 1000).toLocaleDateString() : 'the end of your billing period'}. 
                                You'll continue to have access until then.
                              </p>
                              <Button
                                onClick={handleReactivateSubscription}
                                disabled={reactivateLoading}
                                variant="outline"
                                className="mt-3 border-yellow-300 text-yellow-700 hover:bg-yellow-100 dark:border-yellow-600 dark:text-yellow-300 dark:hover:bg-yellow-900/30"
                                data-testid="reactivate-subscription-button"
                              >
                                {reactivateLoading ? (
                                  <div className="flex items-center">
                                    <div className="w-4 h-4 border-2 border-yellow-600 border-t-transparent rounded-full animate-spin mr-2"></div>
                                    Reactivating...
                                  </div>
                                ) : (
                                  <>
                                    <RotateCcw className="w-4 h-4 mr-2" />
                                    Reactivate Subscription
                                  </>
                                )}
                              </Button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <h4 className="font-semibold text-slate-800 dark:text-slate-200">Subscription Management</h4>
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {subscriptionData?.subscription 
                              ? "You can cancel your subscription at any time. You'll continue to have access until the end of your current billing period."
                              : "Demo accounts have full access to all features. In a real subscription, you would be able to cancel your subscription here."
                            }
                          </p>
                          {subscriptionData?.subscription ? (
                            <Button
                              onClick={handleCancelSubscription}
                              disabled={cancelLoading}
                              variant="outline"
                              className="text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-600 dark:hover:bg-red-900/20"
                              data-testid="cancel-subscription-button"
                            >
                              {cancelLoading ? (
                                <div className="flex items-center">
                                  <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin mr-2"></div>
                                  Cancelling...
                                </div>
                              ) : (
                                <>
                                  <AlertTriangle className="w-4 h-4 mr-2" />
                                  Cancel Subscription
                                </>
                              )}
                            </Button>
                          ) : (
                            <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                              <p className="text-sm text-blue-700 dark:text-blue-300">
                                🎉 Demo Account - Full Access Enabled
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-center p-6 bg-slate-50 dark:bg-slate-800 rounded-lg">
                  <p className="text-slate-600 dark:text-slate-400">You have access to all pro features</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="border-0 shadow-xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-xl">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Link href="/clinic-settings">
                <Button variant="outline" className="w-full justify-start">
                  <i className="fas fa-building w-4 h-4 mr-2"></i>
                  Clinic Settings
                </Button>
              </Link>
              <Link href="/settings">
                <Button variant="outline" className="w-full justify-start">
                  <i className="fas fa-cog w-4 h-4 mr-2"></i>
                  User Settings
                </Button>
              </Link>
              {isPro && (
                <>
                  <Link href="/billing">
                    <Button variant="outline" className="w-full justify-start">
                      <i className="fas fa-chart-line w-4 h-4 mr-2"></i>
                      Billing Dashboard
                    </Button>
                  </Link>
                  <Link href="/export">
                    <Button variant="outline" className="w-full justify-start">
                      <i className="fas fa-download w-4 h-4 mr-2"></i>
                      Export Data
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}