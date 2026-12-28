import { Injectable } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { parseZod } from '../common/utils/zod';
import { PARENT_API_MESSAGES } from '../constants/api.constants';
import { CONSENT_QUERIES } from '../constants/consentQueries.constants';
import { DPDP_CONSENT_CONFIG } from '../constants/domain.constants';
import { DatabaseService } from '../database/database.service';

interface ConsentRow extends RowDataPacket {
  id: number;
  schoolId: number;
  parentId: number;
  consentVersion: string;
  status: 'pending' | 'accepted' | 'withdrawn';
  allowLiveTracking: number;
  allowAttendanceAlerts: number;
  allowNotifications: number;
  acceptedAt: string | null;
  withdrawnAt: string | null;
  updatedAt: string | null;
}

const acceptConsentSchema = z.object({
  allowLiveTracking: z.literal(true, {
    error: PARENT_API_MESSAGES.CONSENT_INVALID,
  }),
  allowAttendanceAlerts: z.boolean().default(true),
  allowNotifications: z.boolean().default(true),
  consentVersion: z.string().trim().min(1).max(32).optional(),
});

const withdrawConsentSchema = z.object({
  reason: z.string().trim().max(240).optional(),
});

@Injectable()
export class ConsentService {
  constructor(private readonly db: DatabaseService) {}

  async getParentConsent(parentId: number, schoolId: number) {
    const [consentRows, schoolRows, historyRows] = await Promise.all([
      this.db.query<ConsentRow[]>(CONSENT_QUERIES.GET_CONSENT_BY_PARENT, [
        parentId,
        schoolId,
      ]),
      this.db.query<RowDataPacket[]>(CONSENT_QUERIES.SCHOOL_CONTACT_FOR_CONSENT, [
        schoolId,
      ]),
      this.db.query<RowDataPacket[]>(CONSENT_QUERIES.GET_CONSENT_HISTORY, [
        parentId,
        schoolId,
        DPDP_CONSENT_CONFIG.AUDIT_LOG_LIMIT,
      ]),
    ]);

    const record = consentRows[0] ?? null;
    const school = schoolRows[0] ?? null;
    const status = record?.status ?? DPDP_CONSENT_CONFIG.STATUSES.PENDING;
    const consentVersion = record?.consentVersion ?? DPDP_CONSENT_CONFIG.CURRENT_VERSION;
    const requiresConsent =
      !record ||
      status !== DPDP_CONSENT_CONFIG.STATUSES.ACCEPTED ||
      consentVersion !== DPDP_CONSENT_CONFIG.CURRENT_VERSION;

    return {
      status,
      consentVersion,
      currentVersion: DPDP_CONSENT_CONFIG.CURRENT_VERSION,
      requiresConsent,
      allowLiveTracking: record ? Boolean(record.allowLiveTracking) : false,
      allowAttendanceAlerts: record ? Boolean(record.allowAttendanceAlerts) : true,
      allowNotifications: record ? Boolean(record.allowNotifications) : true,
      acceptedAt: record?.acceptedAt ?? null,
      withdrawnAt: record?.withdrawnAt ?? null,
      schoolName: school?.schoolName || '',
      campusName: school?.campusName || '',
      grievancePhone: school?.grievancePhone || '',
      history: historyRows.map((row) => ({
        id: row.id,
        action: row.action,
        consentVersion: row.consentVersion,
        details: row.details || '',
        createdAt: row.createdAt,
      })),
    };
  }

  async acceptParentConsent(parentId: number, schoolId: number, body: unknown) {
    const data = parseZod(
      acceptConsentSchema,
      body,
      PARENT_API_MESSAGES.CONSENT_INVALID
    );
    const version = data.consentVersion || DPDP_CONSENT_CONFIG.CURRENT_VERSION;

    await this.db.execute(CONSENT_QUERIES.UPSERT_CONSENT_ACCEPTED, [
      schoolId,
      parentId,
      version,
      data.allowLiveTracking ? 1 : 0,
      data.allowAttendanceAlerts ? 1 : 0,
      data.allowNotifications ? 1 : 0,
    ]);

    const details = `Live tracking: yes; Attendance alerts: ${
      data.allowAttendanceAlerts ? 'yes' : 'no'
    }; Delay/Emergency alerts: ${data.allowNotifications ? 'yes' : 'no'}`;

    await this.db.execute(CONSENT_QUERIES.INSERT_CONSENT_LOG, [
      schoolId,
      parentId,
      DPDP_CONSENT_CONFIG.ACTIONS.ACCEPTED,
      version,
      details,
    ]);

    return this.getParentConsent(parentId, schoolId);
  }

  async withdrawParentConsent(parentId: number, schoolId: number, body: unknown) {
    const data = parseZod(
      withdrawConsentSchema,
      body || {},
      PARENT_API_MESSAGES.INVALID_WITHDRAW_REQUEST
    );

    await this.db.execute(CONSENT_QUERIES.UPSERT_CONSENT_WITHDRAWN, [
      schoolId,
      parentId,
      DPDP_CONSENT_CONFIG.CURRENT_VERSION,
    ]);

    await this.db.execute(CONSENT_QUERIES.INSERT_CONSENT_LOG, [
      schoolId,
      parentId,
      DPDP_CONSENT_CONFIG.ACTIONS.WITHDRAWN,
      DPDP_CONSENT_CONFIG.CURRENT_VERSION,
      data.reason || DPDP_CONSENT_CONFIG.DEFAULT_WITHDRAW_REASON,
    ]);

    return this.getParentConsent(parentId, schoolId);
  }
}
