import { apiRequest } from '../../../core/api/apiClient';
import { ApiSuccessEnvelope, unwrapApiEnvelope } from '../../../core/api/unwrapApiEnvelope';
import { API_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import {
  AlertCategory,
  NotificationPreferences,
  ParentLanguage,
} from '../types/parent.types';

export interface BackendAlertRecord {
  id: number;
  category: AlertCategory;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  studentId: number | null;
  childName: string | null;
  busCode: string;
  routeCode: string | null;
  createdAt: string;
  isRead: boolean;
}

export interface BackendNotificationPrefsPayload extends NotificationPreferences {
  preferredLanguage: ParentLanguage;
}

export const parentNotificationsApi = {
  async listAlerts(childId?: number): Promise<{
    alerts: BackendAlertRecord[];
    unreadCount: number;
  }> {
    const base = API_ENDPOINTS.PARENT.NOTIFICATIONS_ALERTS;
    const path = childId ? `${base}?childId=${encodeURIComponent(String(childId))}` : base;
    const res = await apiRequest<
      | ApiSuccessEnvelope<{ alerts: BackendAlertRecord[]; unreadCount: number }>
      | { alerts: BackendAlertRecord[]; unreadCount: number }
    >(path);
    return unwrapApiEnvelope(res);
  },

  async markAlertRead(alertId: number): Promise<{ alertId: number; isRead: boolean }> {
    const res = await apiRequest<
      | ApiSuccessEnvelope<{ alertId: number; isRead: boolean }>
      | { alertId: number; isRead: boolean }
    >(API_ENDPOINTS.PARENT.NOTIFICATIONS_ALERT_READ(alertId), {
      method: 'PATCH',
    });
    return unwrapApiEnvelope(res);
  },

  async markAllAlertsRead(): Promise<{ markedAll: boolean }> {
    const res = await apiRequest<
      ApiSuccessEnvelope<{ markedAll: boolean }> | { markedAll: boolean }
    >(API_ENDPOINTS.PARENT.NOTIFICATIONS_ALERTS_READ_ALL, {
      method: 'PATCH',
    });
    return unwrapApiEnvelope(res);
  },

  async getPreferences(): Promise<BackendNotificationPrefsPayload> {
    const res = await apiRequest<
      | ApiSuccessEnvelope<BackendNotificationPrefsPayload>
      | BackendNotificationPrefsPayload
    >(API_ENDPOINTS.PARENT.NOTIFICATIONS_PREFERENCES);
    return unwrapApiEnvelope(res);
  },

  async updatePreferences(
    payload: Partial<BackendNotificationPrefsPayload> & NotificationPreferences
  ): Promise<BackendNotificationPrefsPayload> {
    const res = await apiRequest<
      | ApiSuccessEnvelope<BackendNotificationPrefsPayload>
      | BackendNotificationPrefsPayload
    >(API_ENDPOINTS.PARENT.NOTIFICATIONS_PREFERENCES, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return unwrapApiEnvelope(res);
  },

  async registerDevice(payload: {
    pushToken: string;
    platform: 'android' | 'ios' | 'web';
    language: ParentLanguage;
  }): Promise<{ registered: boolean }> {
    const res = await apiRequest<
      ApiSuccessEnvelope<{ registered: boolean }> | { registered: boolean }
    >(API_ENDPOINTS.PARENT.NOTIFICATIONS_DEVICE, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return unwrapApiEnvelope(res);
  },

  async unregisterDevice(pushToken?: string): Promise<{ unregistered: boolean }> {
    const res = await apiRequest<
      ApiSuccessEnvelope<{ unregistered: boolean }> | { unregistered: boolean }
    >(API_ENDPOINTS.PARENT.NOTIFICATIONS_DEVICE, {
      method: 'DELETE',
      body: JSON.stringify(pushToken ? { pushToken } : {}),
    });
    return unwrapApiEnvelope(res);
  },
};
