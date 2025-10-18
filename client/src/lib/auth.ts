import { useState, useEffect } from 'react';

interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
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

interface LoginRequest {
  email: string;
  password: string;
}

interface SignupRequest {
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
}

let currentUser: User | null = null;
let currentProfiles: UserProfile[] = [];
let authToken: string | null = localStorage.getItem('auth_token');

export function useAuth() {
  const [user, setUser] = useState<User | null>(currentUser);
  const [profiles, setProfiles] = useState<UserProfile[]>(currentProfiles);
  const [isLoading, setIsLoading] = useState(false);

  const isAuthenticated = !!user;

  const login = async (credentials: LoginRequest) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Login failed');
      }

      const data = await response.json();
      authToken = data.token;
      currentUser = data.user;
      
      localStorage.setItem('auth_token', data.token);
      setUser(data.user);
      
      // Fetch user profiles
      await refreshUserData();
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (userData: SignupRequest) => {
    // DEPRECATED: This signup function bypasses contract acceptance
    // All signups must now go through the contract-aware multi-step flow
    throw new Error('Direct signup is no longer supported. Please use the multi-step signup process with contract acceptance.');
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      if (authToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      }
    } finally {
      authToken = null;
      currentUser = null;
      currentProfiles = [];
      localStorage.removeItem('auth_token');
      setUser(null);
      setProfiles([]);
      setIsLoading(false);
    }
  };

  const refreshUserData = async () => {
    if (!authToken) return;
    
    try {
      const response = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      
      if (response.ok) {
        const data = await response.json();
        currentUser = data.user;
        currentProfiles = data.profiles;
        setUser(data.user);
        setProfiles(data.profiles);
      }
    } catch (error) {
      console.error('Failed to refresh user data:', error);
    }
  };

  // Check for existing token on mount
  useEffect(() => {
    if (authToken && !user) {
      refreshUserData();
    }
  }, []);

  return {
    user,
    profiles,
    isLoading,
    isAuthenticated,
    login,
    signup,
    logout,
    refreshUserData,
  };
}

export type { User, UserProfile, LoginRequest, SignupRequest };