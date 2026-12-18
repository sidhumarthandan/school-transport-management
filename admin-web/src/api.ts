const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const TOKEN_KEY = 'school_transport_admin_jwt';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  schoolId: number;
  schoolName: string;
  campusName: string;
  role: string;
  mustChangePassword: boolean;
  isSuperAdmin?: boolean;
}

export interface VerificationInfo {
  codeSentTo: string;
  emailSent: boolean;
  emailWarning?: string;
  devVerificationCode?: string;
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = tokenStore.get();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'Request failed');
  }
  return data as T;
}
