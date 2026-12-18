import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../core/api/apiClient';
import { tokenStorage } from '../core/auth/tokenStorage';
import { AuthUser, VerificationInfo } from '../types/navigation.types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  verificationInfo: VerificationInfo | null;
  login: (identifier: string, password: string) => Promise<void>;
  resendFirstChangeCode: () => Promise<VerificationInfo>;
  completeFirstPasswordChange: (code: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [verificationInfo, setVerificationInfo] = useState<VerificationInfo | null>(null);

  const restoreSession = useCallback(async () => {
    try {
      const token = await tokenStorage.getToken();
      if (!token) {
        setUser(null);
        return;
      }
      const res = await apiRequest<{ user: AuthUser }>('/api/auth/me');
      setUser(res.user);
    } catch {
      await tokenStorage.clearToken();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  const login = async (identifier: string, password: string) => {
    const res = await apiRequest<{
      token: string;
      user: AuthUser;
      verification?: VerificationInfo;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    await tokenStorage.setToken(res.token);
    if (res.verification?.devVerificationCode) {
      console.log(
        `[FIRST-LOGIN VERIFICATION CODE] for ${res.verification.codeSentTo}: ${res.verification.devVerificationCode}`
      );
    }
    setUser(res.user);
    setVerificationInfo(res.verification || null);
  };

  const resendFirstChangeCode = async (): Promise<VerificationInfo> => {
    const res = await apiRequest<{
      codeSentTo: string;
      emailSent: boolean;
      emailWarning?: string;
      devVerificationCode?: string;
    }>('/api/auth/send-first-change-code', { method: 'POST' });

    const info: VerificationInfo = {
      codeSentTo: res.codeSentTo,
      emailSent: res.emailSent,
      emailWarning: res.emailWarning,
      devVerificationCode: res.devVerificationCode,
    };
    if (info.devVerificationCode) {
      console.log(
        `[FIRST-LOGIN VERIFICATION CODE] for ${info.codeSentTo}: ${info.devVerificationCode}`
      );
    }
    setVerificationInfo(info);
    return info;
  };

  const completeFirstPasswordChange = async (code: string, newPassword: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>(
      '/api/auth/change-first-password',
      {
        method: 'POST',
        body: JSON.stringify({ code, newPassword }),
      }
    );
    await tokenStorage.setToken(res.token);
    setUser(res.user);
    setVerificationInfo(null);
  };

  const logout = async () => {
    await tokenStorage.clearToken();
    setUser(null);
    setVerificationInfo(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        verificationInfo,
        login,
        resendFirstChangeCode,
        completeFirstPasswordChange,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
