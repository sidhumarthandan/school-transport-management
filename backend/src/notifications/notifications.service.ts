import { Injectable, NotFoundException } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { parseZod } from '../common/utils/zod';
import {
  PARENT_API_MESSAGES,
  PARENT_HOME_LIMITS,
} from '../constants/api.constants';
import {
  ALERT_TARGETS,
  DPDP_CONSENT_CONFIG,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_CHANNELS,
  NOTIFICATION_DELIVERY_STATUSES,
  NOTIFICATION_PLATFORMS,
  NOTIFICATION_SEVERITIES,
  SUPPORTED_LANGUAGES,
} from '../constants/domain.constants';
import { NOTIFICATION_QUERIES } from '../constants/notificationQueries.constants';
import { DatabaseService } from '../database/database.service';
import { FcmPushProvider } from './fcm-push.provider';
import { LocalizedNotificationCopy, pickLocalizedText } from './notification-templates';
import {
  NotificationCategory,
  NotificationSeverity,
  SupportedLanguage,
} from './notifications.types';

interface AlertRow extends RowDataPacket {
  id: number;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  studentId: number | null;
  childName: string | null;
  busCode: string;
  routeCode: string | null;
  createdAt: string;
  isRead: number;
}

interface ConsentAndPrefsRow extends RowDataPacket {
  consentStatus: string | null;
  allowAttendanceAlerts: number | null;
  allowNotifications: number | null;
  approachingStop: number;
  boardingDropoff: number;
  delaysEmergencies: number;
  offlineMorningReminder: number;
  preferredLanguage: SupportedLanguage;
}

interface DeviceRow extends RowDataPacket {
  id: number;
  pushToken: string;
  platform: 'android' | 'ios' | 'web';
  language: SupportedLanguage;
}

export interface DispatchParentEventInput {
  schoolId: number;
  userIds: number[];
  category: NotificationCategory;
  severity: NotificationSeverity;
  copy: LocalizedNotificationCopy;
  studentId?: number | null;
  routeId?: number | null;
  tripId?: number | null;
  createdBy?: number | null;
  eventKey?: string | null;
  sendPush?: boolean;
  data?: Record<string, string>;
}

const updatePreferencesSchema = z.object({
  approachingStop: z.boolean(),
  boardingDropoff: z.boolean(),
  delaysEmergencies: z.boolean(),
  offlineMorningReminder: z.boolean(),
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES).optional(),
});

const registerDeviceSchema = z.object({
  pushToken: z.string().trim().min(8).max(500),
  platform: z.enum(NOTIFICATION_PLATFORMS).default('android'),
  language: z.enum(SUPPORTED_LANGUAGES).default('en'),
});

const unregisterDeviceSchema = z.object({
  pushToken: z.string().trim().min(1).max(500).optional(),
});

const sendAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  message: z.string().trim().min(5).max(255),
  severity: z
    .enum([
      NOTIFICATION_SEVERITIES.INFO,
      NOTIFICATION_SEVERITIES.WARNING,
      NOTIFICATION_SEVERITIES.CRITICAL,
    ])
    .default(NOTIFICATION_SEVERITIES.INFO),
  category: z
    .enum([
      NOTIFICATION_CATEGORIES.TRIP,
      NOTIFICATION_CATEGORIES.DELAY,
      NOTIFICATION_CATEGORIES.EMERGENCY,
    ])
    .default(NOTIFICATION_CATEGORIES.TRIP),
  routeId: z.coerce.number().int().positive().nullable().optional(),
  sendPush: z.boolean().default(true),
});

@Injectable()
export class NotificationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly fcmPushProvider: FcmPushProvider
  ) {}

  private serializeAlert(row: AlertRow) {
    return {
      id: row.id,
      category: row.category || NOTIFICATION_CATEGORIES.TRIP,
      severity: row.severity || NOTIFICATION_SEVERITIES.INFO,
      title: row.title,
      message: row.message,
      studentId: row.studentId ?? null,
      childName: row.childName || null,
      busCode: row.busCode || '',
      routeCode: row.routeCode || null,
      createdAt: row.createdAt,
      isRead: Number(row.isRead) === 1,
    };
  }

  private isPreferenceEnabledForCategory(
    prefs: ConsentAndPrefsRow,
    category: NotificationCategory
  ): boolean {
    if (category === NOTIFICATION_CATEGORIES.EMERGENCY) {
      return true;
    }
    if (category === NOTIFICATION_CATEGORIES.APPROACHING) {
      return Number(prefs.approachingStop) === 1;
    }
    if (category === NOTIFICATION_CATEGORIES.BOARDING) {
      return Number(prefs.boardingDropoff) === 1;
    }
    if (category === NOTIFICATION_CATEGORIES.DELAY) {
      return Number(prefs.delaysEmergencies) === 1;
    }
    return true;
  }

  private isConsentAllowedForCategory(
    prefs: ConsentAndPrefsRow | undefined,
    category: NotificationCategory
  ): boolean {
    if (!prefs || prefs.consentStatus !== DPDP_CONSENT_CONFIG.STATUSES.ACCEPTED) {
      return false;
    }
    if (category === NOTIFICATION_CATEGORIES.EMERGENCY) {
      return true;
    }
    if (category === NOTIFICATION_CATEGORIES.BOARDING) {
      return Number(prefs.allowAttendanceAlerts) === 1;
    }
    return Number(prefs.allowNotifications) === 1;
  }

  async listParentAlerts(
    parentId: number,
    schoolId: number,
    childId?: number,
    limit: number = PARENT_HOME_LIMITS.ALERTS_PAGE
  ) {
    const childFilter = childId ?? null;
    const rows = await this.db.query<AlertRow[]>(
      NOTIFICATION_QUERIES.LIST_PARENT_ALERTS,
      [
        parentId,
        schoolId,
        parentId,
        ALERT_TARGETS.PARENT,
        ALERT_TARGETS.ALL,
        parentId,
        parentId,
        childFilter,
        childFilter,
        limit,
      ]
    );

    const alerts = rows.map((row) => this.serializeAlert(row));
    const unreadCount = alerts.filter((a) => !a.isRead).length;
    return { alerts, unreadCount };
  }

  async markAlertRead(parentId: number, schoolId: number, alertId: number) {
    const found = await this.db.query<RowDataPacket[]>(
      NOTIFICATION_QUERIES.VERIFY_ALERT_FOR_PARENT,
      [parentId, alertId, schoolId, parentId, ALERT_TARGETS.PARENT, ALERT_TARGETS.ALL]
    );
    if (!found[0]) {
      throw new NotFoundException(PARENT_API_MESSAGES.ALERT_NOT_FOUND);
    }

    await this.db.execute(NOTIFICATION_QUERIES.UPSERT_ALERT_READ, [
      schoolId,
      alertId,
      parentId,
    ]);
    return { alertId, isRead: true };
  }

  async markAllAlertsRead(parentId: number, schoolId: number) {
    await this.db.execute(NOTIFICATION_QUERIES.MARK_EXISTING_RECIPIENTS_READ, [
      schoolId,
      parentId,
    ]);
    await this.db.execute(
      NOTIFICATION_QUERIES.INSERT_MISSING_BROADCAST_RECIPIENTS_READ,
      [parentId, schoolId, ALERT_TARGETS.PARENT, ALERT_TARGETS.ALL]
    );
    return { markedAll: true };
  }

  async getPreferences(parentId: number, schoolId: number) {
    const rows = await this.db.query<RowDataPacket[]>(
      NOTIFICATION_QUERIES.GET_PREFERENCES,
      [parentId, schoolId]
    );
    const row = rows[0];
    return {
      approachingStop: row ? Number(row.approachingStop) === 1 : true,
      boardingDropoff: row ? Number(row.boardingDropoff) === 1 : true,
      delaysEmergencies: row ? Number(row.delaysEmergencies) === 1 : true,
      offlineMorningReminder: row ? Number(row.offlineMorningReminder) === 1 : true,
      preferredLanguage: (row?.preferredLanguage || 'en') as SupportedLanguage,
    };
  }

  async updatePreferences(parentId: number, schoolId: number, body: unknown) {
    const data = parseZod(
      updatePreferencesSchema,
      body,
      PARENT_API_MESSAGES.INVALID_NOTIFICATION_PREFS
    );
    const current = await this.getPreferences(parentId, schoolId);
    const preferredLanguage = data.preferredLanguage ?? current.preferredLanguage;

    await this.db.execute(NOTIFICATION_QUERIES.UPSERT_PREFERENCES, [
      parentId,
      schoolId,
      data.approachingStop ? 1 : 0,
      data.boardingDropoff ? 1 : 0,
      data.delaysEmergencies ? 1 : 0,
      data.offlineMorningReminder ? 1 : 0,
      preferredLanguage,
    ]);

    if (data.preferredLanguage) {
      await this.db.execute(NOTIFICATION_QUERIES.SYNC_DEVICE_LANGUAGE_FOR_USER, [
        data.preferredLanguage,
        parentId,
        schoolId,
      ]);
    }

    return this.getPreferences(parentId, schoolId);
  }

  async registerDevice(parentId: number, schoolId: number, body: unknown) {
    const data = parseZod(
      registerDeviceSchema,
      body,
      PARENT_API_MESSAGES.INVALID_DEVICE_PAYLOAD
    );

    await this.db.execute(NOTIFICATION_QUERIES.UPSERT_DEVICE, [
      schoolId,
      parentId,
      data.pushToken,
      data.platform,
      data.language,
    ]);

    return {
      registered: true,
      platform: data.platform,
      language: data.language,
    };
  }

  async unregisterDevice(parentId: number, schoolId: number, body: unknown) {
    const data = parseZod(
      unregisterDeviceSchema,
      body || {},
      PARENT_API_MESSAGES.INVALID_DEVICE_PAYLOAD
    );

    if (data.pushToken) {
      await this.db.execute(NOTIFICATION_QUERIES.DEACTIVATE_DEVICE, [
        parentId,
        schoolId,
        data.pushToken,
      ]);
    } else {
      await this.db.execute(NOTIFICATION_QUERIES.DEACTIVATE_ALL_DEVICES_FOR_USER, [
        parentId,
        schoolId,
      ]);
    }

    return { unregistered: true };
  }

  async dispatchParentEvent(input: DispatchParentEventInput): Promise<{
    alertId: number | null;
    recipientCount: number;
    pushSent: number;
    pushFailed: number;
    skipped: number;
  }> {
    const uniqueUserIds = Array.from(new Set(input.userIds));
    if (uniqueUserIds.length === 0) {
      return { alertId: null, recipientCount: 0, pushSent: 0, pushFailed: 0, skipped: 0 };
    }

    const defaultCopy = input.copy.en;
    const alertResult = await this.db.execute(NOTIFICATION_QUERIES.INSERT_ALERT, [
      input.schoolId,
      ALERT_TARGETS.PARENT,
      input.category,
      input.studentId ?? null,
      input.routeId ?? null,
      input.tripId ?? null,
      input.createdBy ?? null,
      defaultCopy.title.slice(0, 160),
      defaultCopy.message.slice(0, 255),
      input.severity,
    ]);
    const alertId = alertResult.insertId;

    let recipientCount = 0;
    let pushSent = 0;
    let pushFailed = 0;
    let skipped = 0;

    for (const userId of uniqueUserIds) {
      if (input.eventKey) {
        const existingLog = await this.db.query<RowDataPacket[]>(
          NOTIFICATION_QUERIES.CHECK_EVENT_DISPATCHED,
          [input.eventKey, userId]
        );
        if (existingLog.length > 0) {
          skipped += 1;
          continue;
        }
      }

      const [prefs] = await this.db.query<ConsentAndPrefsRow[]>(
        NOTIFICATION_QUERIES.GET_CONSENT_AND_PREFS_FOR_USER,
        [userId, input.schoolId]
      );

      if (!this.isConsentAllowedForCategory(prefs, input.category)) {
        skipped += 1;
        await this.db.execute(NOTIFICATION_QUERIES.INSERT_NOTIFICATION_LOG, [
          input.schoolId,
          userId,
          alertId,
          NOTIFICATION_CHANNELS.PUSH,
          input.category,
          input.eventKey ?? null,
          NOTIFICATION_DELIVERY_STATUSES.SKIPPED_CONSENT,
          null,
          null,
        ]);
        continue;
      }

      if (prefs && !this.isPreferenceEnabledForCategory(prefs, input.category)) {
        skipped += 1;
        await this.db.execute(NOTIFICATION_QUERIES.INSERT_NOTIFICATION_LOG, [
          input.schoolId,
          userId,
          alertId,
          NOTIFICATION_CHANNELS.PUSH,
          input.category,
          input.eventKey ?? null,
          NOTIFICATION_DELIVERY_STATUSES.SKIPPED_PREF,
          null,
          null,
        ]);
        continue;
      }

      await this.db.execute(NOTIFICATION_QUERIES.INSERT_ALERT_RECIPIENT, [
        input.schoolId,
        alertId,
        userId,
      ]);
      recipientCount += 1;

      if (input.sendPush === false) {
        await this.db.execute(NOTIFICATION_QUERIES.INSERT_NOTIFICATION_LOG, [
          input.schoolId,
          userId,
          alertId,
          NOTIFICATION_CHANNELS.IN_APP,
          input.category,
          input.eventKey ?? null,
          NOTIFICATION_DELIVERY_STATUSES.SENT,
          null,
          null,
        ]);
        continue;
      }

      const devices = await this.db.query<DeviceRow[]>(
        NOTIFICATION_QUERIES.GET_ACTIVE_DEVICES_FOR_USER,
        [userId, input.schoolId]
      );

      if (devices.length === 0) {
        skipped += 1;
        await this.db.execute(NOTIFICATION_QUERIES.INSERT_NOTIFICATION_LOG, [
          input.schoolId,
          userId,
          alertId,
          NOTIFICATION_CHANNELS.PUSH,
          input.category,
          input.eventKey ?? null,
          NOTIFICATION_DELIVERY_STATUSES.SKIPPED_NO_TOKEN,
          null,
          null,
        ]);
        continue;
      }

      for (const device of devices) {
        const lang = device.language || prefs?.preferredLanguage || 'en';
        const localized = pickLocalizedText(input.copy, lang);
        const result = await this.fcmPushProvider.sendPush({
          token: device.pushToken,
          title: localized.title,
          body: localized.message,
          category: input.category,
          severity: input.severity,
          data: {
            alertId: String(alertId),
            category: input.category,
            ...(input.data || {}),
          },
        });

        if (result.unregisteredToken) {
          await this.db.execute(NOTIFICATION_QUERIES.DEACTIVATE_DEVICE_BY_TOKEN, [
            device.pushToken,
          ]);
        }

        if (result.status === 'sent') pushSent += 1;
        else if (result.status === 'failed') pushFailed += 1;
        else skipped += 1;

        await this.db.execute(NOTIFICATION_QUERIES.INSERT_NOTIFICATION_LOG, [
          input.schoolId,
          userId,
          alertId,
          NOTIFICATION_CHANNELS.PUSH,
          input.category,
          input.eventKey ?? null,
          result.status,
          result.providerMessageId ?? null,
          result.errorMessage ?? null,
        ]);
      }
    }

    return { alertId, recipientCount, pushSent, pushFailed, skipped };
  }

  async dispatchStopArrivalToRouteParents(params: {
    schoolId: number;
    routeId: number;
    stopId: number;
    tripId: number;
    stopName: string;
    copy: LocalizedNotificationCopy;
  }): Promise<void> {
    const targets = await this.db.query<RowDataPacket[]>(
      NOTIFICATION_QUERIES.LIST_PARENTS_WITH_CHILD_FOR_ROUTE_STOP,
      [params.schoolId, params.routeId, params.stopId]
    );

    if (targets.length === 0) return;

    const eventKey = `stop_arrived:${params.tripId}:${params.stopId}:${new Date()
      .toISOString()
      .slice(0, 10)}`;

    for (const row of targets) {
      await this.dispatchParentEvent({
        schoolId: params.schoolId,
        userIds: [Number(row.userId)],
        category: NOTIFICATION_CATEGORIES.APPROACHING,
        severity: NOTIFICATION_SEVERITIES.INFO,
        copy: params.copy,
        studentId: Number(row.studentId),
        routeId: params.routeId,
        tripId: params.tripId,
        eventKey,
        data: {
          screen: 'TrackBus',
          childId: String(row.studentId),
        },
      });
    }
  }

  async listAdminAnnouncements(schoolId: number) {
    const [announcements, logs] = await Promise.all([
      this.db.query<RowDataPacket[]>(NOTIFICATION_QUERIES.LIST_ADMIN_ANNOUNCEMENTS, [
        schoolId,
        ALERT_TARGETS.PARENT,
        ALERT_TARGETS.ALL,
        PARENT_HOME_LIMITS.ADMIN_ANNOUNCEMENTS,
      ]),
      this.db.query<RowDataPacket[]>(NOTIFICATION_QUERIES.LIST_ADMIN_NOTIFICATION_LOGS, [
        schoolId,
        PARENT_HOME_LIMITS.ADMIN_NOTIFICATION_LOGS,
      ]),
    ]);

    return {
      fcmConfigured: this.fcmPushProvider.isConfigured(),
      announcements: announcements.map((row) => ({
        id: row.id,
        category: row.category,
        severity: row.severity,
        title: row.title,
        message: row.message,
        routeId: row.routeId ?? null,
        routeCode: row.routeCode ?? null,
        routeName: row.routeName ?? null,
        createdAt: row.createdAt,
        recipientCount: Number(row.recipientCount || 0),
        readCount: Number(row.readCount || 0),
      })),
      logs,
    };
  }

  async sendAdminAnnouncement(adminId: number, schoolId: number, body: unknown) {
    const data = parseZod(
      sendAnnouncementSchema,
      body,
      PARENT_API_MESSAGES.INVALID_ANNOUNCEMENT_PAYLOAD
    );

    const routeFilter = data.routeId ?? null;
    const parentRows = await this.db.query<RowDataPacket[]>(
      NOTIFICATION_QUERIES.LIST_CONSENTED_PARENTS_FOR_TARGET,
      [schoolId, routeFilter, routeFilter]
    );
    const parentIds = parentRows.map((row) => Number(row.userId));

    const summary = await this.dispatchParentEvent({
      schoolId,
      userIds: parentIds,
      category: data.category,
      severity: data.severity,
      copy: {
        en: { title: data.title, message: data.message },
        ta: { title: data.title, message: data.message },
      },
      routeId: routeFilter,
      createdBy: adminId,
      sendPush: data.sendPush,
      data: { screen: 'Alerts' },
    });

    return {
      message: PARENT_API_MESSAGES.ADMIN_ANNOUNCEMENT_SENT,
      summary,
    };
  }
}
