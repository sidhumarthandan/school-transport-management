export type AnnouncementSeverity = 'info' | 'warning' | 'critical';
export type AnnouncementCategory = 'trip' | 'delay' | 'emergency';

export interface AdminAnnouncementItem {
  id: number;
  category: string;
  severity: AnnouncementSeverity;
  title: string;
  message: string;
  routeId: number | null;
  routeCode: string | null;
  routeName: string | null;
  createdAt: string;
  recipientCount: number;
  readCount: number;
}

export interface AdminNotificationLogItem {
  id: number;
  channel: string;
  category: string;
  status: string;
  providerMessageId: string | null;
  errorMessage: string | null;
  createdAt: string;
  parentName: string;
  alertTitle: string | null;
}

export interface AdminRouteOption {
  routeId: number;
  routeCode: string;
  routeName: string;
}

export const ANNOUNCEMENTS_API_ENDPOINTS = {
  LIST_AND_SEND: '/api/admin/announcements',
  ROUTES_SOURCE: '/api/admin/buses',
} as const;
