import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../core/api/apiClient';
import { tokenStorage } from '../core/auth/tokenStorage';
import { AuthUser, UserRole, VerificationInfo } from '../types/navigation.types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  needsRoleSelection: boolean;
  verificationInfo: VerificationInfo | null;
  login: (identifier: string, password: string) => Promise<void>;
  resendFirstChangeCode: () => Promise<VerificationInfo>;
  completeFirstPasswordChange: (code: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  selectRole: (role: UserRole) => Promise<void>;
  requestRoleSwitch: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [needsRoleSelection, setNeedsRoleSelection] = useState(false);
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
      setNeedsRoleSelection(false);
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
    setUser(res.user);
    setVerificationInfo(res.verification || null);
    setNeedsRoleSelection(!res.user.mustChangePassword && res.user.roles.length > 1);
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
    setNeedsRoleSelection(res.user.roles.length > 1);
  };

  const logout = async () => {
    await tokenStorage.clearToken();
    setUser(null);
    setVerificationInfo(null);
    setNeedsRoleSelection(false);
  };

  const selectRole = async (role: UserRole) => {
    const res = await apiRequest<{ token: string; activeRole: UserRole }>('/api/auth/switch-role', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    await tokenStorage.setToken(res.token);
    setUser((prev) => (prev ? { ...prev, activeRole: res.activeRole } : prev));
    setNeedsRoleSelection(false);
  };

  const requestRoleSwitch = () => {
    setNeedsRoleSelection(true);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        needsRoleSelection,
        verificationInfo,
        login,
        resendFirstChangeCode,
        completeFirstPasswordChange,
        logout,
        selectRole,
        requestRoleSwitch,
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
