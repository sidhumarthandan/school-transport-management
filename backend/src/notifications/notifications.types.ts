export type SupportedLanguage = 'en' | 'ta';
export type NotificationCategory = 'approaching' | 'boarding' | 'trip' | 'delay' | 'emergency';
export type NotificationSeverity = 'info' | 'warning' | 'critical';
export type NotificationPlatform = 'android' | 'ios' | 'web';

export interface PushDispatchPayload {
  token: string;
  title: string;
  body: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  data?: Record<string, string>;
}

export interface PushDispatchResult {
  status: 'sent' | 'failed' | 'skipped_unconfigured';
  providerMessageId?: string;
  errorMessage?: string;
  unregisteredToken?: boolean;
}
