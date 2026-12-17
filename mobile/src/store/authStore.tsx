import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../core/api/apiClient';
import { tokenStorage } from '../core/auth/tokenStorage';
import { AuthUser, UserRole } from '../types/navigation.types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  needsRoleSelection: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  selectRole: (role: UserRole) => Promise<void>;
  requestRoleSwitch: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [needsRoleSelection, setNeedsRoleSelection] = useState(false);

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
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    await tokenStorage.setToken(res.token);
    setUser(res.user);
    setNeedsRoleSelection(res.user.roles.length > 1);
  };

  const logout = async () => {
    await tokenStorage.clearToken();
    setUser(null);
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
        login,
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
