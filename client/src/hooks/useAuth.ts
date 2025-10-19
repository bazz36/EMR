import { useState, useEffect, createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import React from 'react';

interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  subscriptionStatus: string;
}

interface UserProfile {
  id: number;
  userId: number;
  profileName: string;
  specialty: string;
  licenseNumber?: string;
  npiNumber?: string;
  hospitalAffiliation?: string;
  isDefault: boolean;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
}

interface AuthContextType {
  user: User | null;
  profiles: UserProfile[];
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  signup: (userData: SignupRequest) => Promise<void>;
  logout: () => Promise<void>;
  refreshUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

async function makeApiRequest(url: string, method: string = 'GET', data?: any, headers?: Record<string, string>) {
  const config: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  };

  if (data && method !== 'GET') {
    config.body = JSON.stringify(data);
  }

  const response = await fetch(url, config);
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ message: 'Request failed' }));
    // Create error with additional data for contract acceptance
    const error: any = new Error(errorData.message || `HTTP ${response.status}`);
    error.requiresContractAcceptance = errorData.requiresContractAcceptance;
    error.userId = errorData.userId;
    throw error;
  }

  return response.json();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem('auth_token')
  );
  const queryClient = useQueryClient();

  // Query user data when token exists
  const { data: userData, isLoading } = useQuery({
    queryKey: ['/api/auth/me'],
    enabled: !!token,
    retry: false,
    queryFn: async () => {
      if (!token) return null;
      return makeApiRequest('/api/auth/me', 'GET', undefined, { 
        Authorization: `Bearer ${token}` 
      });
    },
  });

  const user = userData?.user || null;
  const profiles = userData?.profiles || [];

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginRequest) => {
      return makeApiRequest('/api/auth/login', 'POST', credentials);
    },
    onSuccess: async (data: any) => {
      // Clear any existing session data from previous user
      localStorage.removeItem('orthomate_currentSession');
      localStorage.removeItem('orthomate_currentPatient');
      localStorage.removeItem('orthomate_transcriptionContent');
      localStorage.removeItem('orthomate_sessionDuration');
      localStorage.removeItem('orthomate_userId');
      
      setToken(data.token);
      localStorage.setItem('auth_token', data.token);
      // Force immediate user data fetch and wait for it
      const userData = await makeApiRequest('/api/auth/me', 'GET', undefined, { 
        Authorization: `Bearer ${data.token}` 
      });
      // Set the user data in the query cache immediately
      queryClient.setQueryData(['/api/auth/me'], userData);
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (userData: SignupRequest) => {
      // DEPRECATED: Direct signup bypasses contract acceptance
      // All signups must now go through the contract-aware multi-step flow
      throw new Error('Direct signup is no longer supported. Please use the multi-step signup process with contract acceptance.');
    },
    onSuccess: (data: any) => {
      // This will never be called since mutationFn always throws
      console.warn('Signup mutation success callback should not be reached');
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      if (token) {
        await makeApiRequest('/api/auth/logout', 'POST', {}, {
          Authorization: `Bearer ${token}`
        });
      }
    },
    onSettled: () => {
      setToken(null);
      localStorage.removeItem('auth_token');
      // Clear all session-related data on logout
      localStorage.removeItem('orthomate_currentSession');
      localStorage.removeItem('orthomate_currentPatient');
      localStorage.removeItem('orthomate_transcriptionContent');
      localStorage.removeItem('orthomate_sessionDuration');
      localStorage.removeItem('orthomate_userId');
      queryClient.clear();
    },
  });

  const refreshUserData = async (): Promise<void> => {
    if (!token) return;
    
    // Force refetch and wait for completion
    await queryClient.refetchQueries({ 
      queryKey: ['/api/auth/me'],
      type: 'active'
    });
  };

  const value: AuthContextType = {
    user,
    profiles,
    isLoading: isLoading || loginMutation.isPending || signupMutation.isPending,
    isAuthenticated: !!user,
    login: async (credentials: LoginRequest) => {
      await loginMutation.mutateAsync(credentials);
    },
    signup: async (userData: SignupRequest) => {
      await signupMutation.mutateAsync(userData);
    },
    logout: async () => {
      await logoutMutation.mutateAsync();
    },
    refreshUserData,
  };

  return React.createElement(AuthContext.Provider, { value }, children);
}