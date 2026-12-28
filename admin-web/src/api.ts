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

export interface SosIncident {
  id: number;
  severity: 'sos' | 'high' | 'medium';
  title: string;
  description: string | null;
  busCode: string | null;
  status: 'open' | 'resolved';
  createdAt: string;
  resolvedAt: string | null;
  resolutionNote: string | null;
  reporterName: string;
  reporterPhone: string | null;
  reporterEmail: string | null;
  reporterRole: string | null;
  registrationNumber: string | null;
  routeCode: string | null;
  routeName: string | null;
  currentLat: number | null;
  currentLng: number | null;
  nextStopName: string | null;
  tripType: string | null;
  driverName: string | null;
  driverPhone: string | null;
  attendantName: string | null;
  attendantPhone: string | null;
  boardedCount: number | null;
}

export interface SosListResponse {
  incidents: SosIncident[];
  emergencyPhone: string;
}

export function fetchSosIncidents() {
  return apiFetch<SosListResponse>('/api/transport/sos');
}

export function resolveSosIncident(id: number, note?: string) {
  return apiFetch<{ message: string }>(`/api/transport/sos/${id}/resolve`, {
    method: 'PATCH',
    body: JSON.stringify(note ? { note } : {}),
  });
}

export function deleteSosIncident(id: number) {
  return apiFetch<{ message: string }>(`/api/transport/sos/${id}`, {
    method: 'DELETE',
  });
}

export function notifyParentsForSos(id: number) {
  return apiFetch<{ message: string }>(`/api/transport/sos/${id}/notify-parents`, {
    method: 'POST',
  });
}

export interface EmergencyContact {
  id: number;
  label: string;
  phone: string;
}

export function fetchEmergencyContacts() {
  return apiFetch<{ contacts: EmergencyContact[] }>('/api/transport/emergency-contacts');
}

export function createEmergencyContact(payload: { label: string; phone: string }) {
  return apiFetch<{ message: string; contact: EmergencyContact }>(
    '/api/transport/emergency-contacts',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export function deleteEmergencyContact(id: number) {
  return apiFetch<{ message: string }>(`/api/transport/emergency-contacts/${id}`, {
    method: 'DELETE',
  });
}
