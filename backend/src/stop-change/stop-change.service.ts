import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { createIsoDateFieldSchema } from '../common/utils/date.util';
import { verifyParentChildOwnership } from '../common/utils/parent-access.util';
import { parseZod } from '../common/utils/zod';
import {
  PARENT_API_MESSAGES,
  PARENT_HOME_LIMITS,
} from '../constants/api.constants';
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_SEVERITIES,
  STOP_CHANGE_CONSTRAINTS,
  TRANSPORT_REQUEST_STATUSES,
  TRANSPORT_REQUEST_TYPES,
  TRIPS_AFFECTED_OPTIONS,
} from '../constants/domain.constants';
import { STOP_CHANGE_QUERIES } from '../constants/stopChangeQueries.constants';
import { DatabaseService } from '../database/database.service';
import { NotificationsService } from '../notifications/notifications.service';
import { buildStopChangeReviewedCopy } from '../notifications/notification-templates';

interface StopChangeRow extends RowDataPacket {
  id: number;
  schoolId: number;
  parentId: number;
  childId: number;
  type: string;
  tripsAffected: (typeof TRIPS_AFFECTED_OPTIONS)[number];
  temporaryStop: string | null;
  authorizedReceiver: string | null;
  status: string;
  reason: string;
  adminRemarks: string | null;
  effectiveDate: string;
  reviewedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  childName: string;
  gradeSection: string;
  currentStopName: string | null;
  routeCode: string | null;
  parentName?: string;
  parentPhone?: string;
}

const effectiveDateSchema = createIsoDateFieldSchema();

const createStopChangeSchema = z.object({
  childId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_CHILD_ID),
  tripsAffected: z.enum(TRIPS_AFFECTED_OPTIONS).default(TRIPS_AFFECTED_OPTIONS[0]),
  effectiveDate: effectiveDateSchema,
  temporaryStop: z
    .string()
    .trim()
    .min(
      STOP_CHANGE_CONSTRAINTS.TEMP_STOP_MIN_LENGTH,
      PARENT_API_MESSAGES.INVALID_TEMP_STOP
    )
    .max(STOP_CHANGE_CONSTRAINTS.TEMP_STOP_MAX_LENGTH),
  authorizedReceiver: z
    .string()
    .trim()
    .min(
      STOP_CHANGE_CONSTRAINTS.RECEIVER_MIN_LENGTH,
      PARENT_API_MESSAGES.INVALID_RECEIVER
    )
    .max(STOP_CHANGE_CONSTRAINTS.RECEIVER_MAX_LENGTH),
  reason: z
    .string()
    .trim()
    .min(
      STOP_CHANGE_CONSTRAINTS.REASON_MIN_LENGTH,
      PARENT_API_MESSAGES.INVALID_LEAVE_REASON
    )
    .max(STOP_CHANGE_CONSTRAINTS.REASON_MAX_LENGTH),
});

const reviewStopChangeSchema = z.object({
  decision: z.enum(STOP_CHANGE_CONSTRAINTS.REVIEW_DECISIONS, {
    error: PARENT_API_MESSAGES.INVALID_REVIEW_DECISION,
  }),
  adminRemarks: z
    .string()
    .trim()
    .max(STOP_CHANGE_CONSTRAINTS.REMARKS_MAX_LENGTH)
    .optional(),
});

const ADMIN_STATUS_ORDER = [
  TRANSPORT_REQUEST_STATUSES.PENDING,
  TRANSPORT_REQUEST_STATUSES.APPROVED,
  TRANSPORT_REQUEST_STATUSES.REJECTED,
  TRANSPORT_REQUEST_STATUSES.CANCELLED,
] as const;

@Injectable()
export class StopChangeService {
  constructor(
    private readonly db: DatabaseService,
    private readonly notificationsService: NotificationsService
  ) {}

  private serializeStopChange(row: StopChangeRow) {
    return {
      id: row.id,
      childId: row.childId,
      childName: row.childName,
      gradeSection: row.gradeSection,
      currentStopName: row.currentStopName,
      routeCode: row.routeCode,
      type: row.type,
      tripsAffected: row.tripsAffected,
      temporaryStop: row.temporaryStop || '',
      authorizedReceiver: row.authorizedReceiver || '',
      status: String(row.status).toUpperCase(),
      effectiveDate: row.effectiveDate,
      dateLabel: row.effectiveDate,
      reason: row.reason,
      adminRemarks: row.adminRemarks,
      reviewedAt: row.reviewedAt,
      cancelledAt: row.cancelledAt,
      createdAt: row.createdAt,
      ...(row.parentName ? { parentName: row.parentName } : {}),
      ...(row.parentPhone ? { parentPhone: row.parentPhone } : {}),
    };
  }

  private async findByIdForParent(
    requestId: number,
    schoolId: number,
    parentId: number
  ): Promise<StopChangeRow> {
    const rows = await this.db.query<StopChangeRow[]>(
      STOP_CHANGE_QUERIES.GET_BY_ID_FOR_PARENT,
      [requestId, schoolId, parentId, TRANSPORT_REQUEST_TYPES.PICKUP_CHANGE]
    );
    const row = rows[0];
    if (!row) {
      throw new NotFoundException(PARENT_API_MESSAGES.STOP_CHANGE_NOT_FOUND);
    }
    return row;
  }

  private async findByIdForAdmin(
    requestId: number,
    schoolId: number
  ): Promise<StopChangeRow> {
    const rows = await this.db.query<StopChangeRow[]>(
      STOP_CHANGE_QUERIES.GET_BY_ID_FOR_ADMIN,
      [requestId, schoolId, TRANSPORT_REQUEST_TYPES.PICKUP_CHANGE]
    );
    const row = rows[0];
    if (!row) {
      throw new NotFoundException(PARENT_API_MESSAGES.STOP_CHANGE_NOT_FOUND);
    }
    return row;
  }

  async listForParent(parentId: number, schoolId: number, childId?: number) {
    if (childId !== undefined) {
      await verifyParentChildOwnership(this.db, parentId, schoolId, childId);
    }

    const childFilter = childId ?? null;
    const rows = await this.db.query<StopChangeRow[]>(
      STOP_CHANGE_QUERIES.LIST_BY_PARENT,
      [
        schoolId,
        parentId,
        TRANSPORT_REQUEST_TYPES.PICKUP_CHANGE,
        childFilter,
        childFilter,
        PARENT_HOME_LIMITS.STOP_CHANGE_REQUESTS,
      ]
    );

    return {
      requests: rows.map((row) => this.serializeStopChange(row)),
    };
  }

  async createForParent(parentId: number, schoolId: number, body: unknown) {
    const data = parseZod(
      createStopChangeSchema,
      body,
      PARENT_API_MESSAGES.INVALID_STOP_CHANGE_PAYLOAD
    );

    await verifyParentChildOwnership(this.db, parentId, schoolId, data.childId);

    const overlapping = await this.db.query<RowDataPacket[]>(
      STOP_CHANGE_QUERIES.FIND_OVERLAPPING_ACTIVE_REQUEST,
      [
        schoolId,
        data.childId,
        TRANSPORT_REQUEST_TYPES.PICKUP_CHANGE,
        TRANSPORT_REQUEST_STATUSES.PENDING,
        TRANSPORT_REQUEST_STATUSES.APPROVED,
        data.effectiveDate,
        data.tripsAffected,
        TRIPS_AFFECTED_OPTIONS[0],
        data.tripsAffected,
        TRIPS_AFFECTED_OPTIONS[0],
      ]
    );

    if (overlapping.length > 0) {
      throw new ConflictException(PARENT_API_MESSAGES.STOP_CHANGE_OVERLAP_EXISTS);
    }

    const result = await this.db.execute(
      STOP_CHANGE_QUERIES.INSERT_STOP_CHANGE_REQUEST,
      [
        schoolId,
        parentId,
        data.childId,
        TRANSPORT_REQUEST_TYPES.PICKUP_CHANGE,
        data.tripsAffected,
        data.temporaryStop,
        data.authorizedReceiver,
        TRANSPORT_REQUEST_STATUSES.PENDING,
        data.reason,
        data.effectiveDate,
      ]
    );

    const created = await this.findByIdForParent(result.insertId, schoolId, parentId);
    return {
      request: this.serializeStopChange(created),
    };
  }

  async cancelForParent(parentId: number, schoolId: number, requestId: number) {
    const existing = await this.findByIdForParent(requestId, schoolId, parentId);

    if (existing.status !== TRANSPORT_REQUEST_STATUSES.PENDING) {
      throw new BadRequestException(PARENT_API_MESSAGES.STOP_CHANGE_ALREADY_PROCESSED);
    }

    await this.db.execute(STOP_CHANGE_QUERIES.CANCEL_STOP_CHANGE_REQUEST, [
      TRANSPORT_REQUEST_STATUSES.CANCELLED,
      requestId,
      schoolId,
      parentId,
      TRANSPORT_REQUEST_TYPES.PICKUP_CHANGE,
      TRANSPORT_REQUEST_STATUSES.PENDING,
    ]);

    const updated = await this.findByIdForParent(requestId, schoolId, parentId);
    return {
      request: this.serializeStopChange(updated),
    };
  }

  async listForAdmin(schoolId: number, status?: string) {
    const statusFilter = status ? status.toLowerCase() : null;
    const rows = await this.db.query<StopChangeRow[]>(
      STOP_CHANGE_QUERIES.LIST_BY_SCHOOL_ADMIN,
      [
        schoolId,
        TRANSPORT_REQUEST_TYPES.PICKUP_CHANGE,
        statusFilter,
        statusFilter,
        ...ADMIN_STATUS_ORDER,
        PARENT_HOME_LIMITS.STOP_CHANGE_REQUESTS,
      ]
    );

    return {
      requests: rows.map((row) => this.serializeStopChange(row)),
    };
  }

  async reviewForAdmin(
    adminId: number,
    schoolId: number,
    requestId: number,
    body: unknown
  ) {
    const data = parseZod(
      reviewStopChangeSchema,
      body,
      PARENT_API_MESSAGES.INVALID_REVIEW_DECISION
    );

    const existing = await this.findByIdForAdmin(requestId, schoolId);
    if (existing.status !== TRANSPORT_REQUEST_STATUSES.PENDING) {
      throw new BadRequestException(PARENT_API_MESSAGES.STOP_CHANGE_ALREADY_PROCESSED);
    }

    await this.db.execute(STOP_CHANGE_QUERIES.REVIEW_STOP_CHANGE_REQUEST, [
      data.decision,
      data.adminRemarks || null,
      adminId,
      requestId,
      schoolId,
      TRANSPORT_REQUEST_TYPES.PICKUP_CHANGE,
      TRANSPORT_REQUEST_STATUSES.PENDING,
    ]);

    const updated = await this.findByIdForAdmin(requestId, schoolId);
    const serialized = this.serializeStopChange(updated);

    await this.notificationsService
      .dispatchParentEvent({
        schoolId,
        userIds: [updated.parentId],
        category: NOTIFICATION_CATEGORIES.TRIP,
        severity:
          data.decision === TRANSPORT_REQUEST_STATUSES.APPROVED
            ? NOTIFICATION_SEVERITIES.INFO
            : NOTIFICATION_SEVERITIES.WARNING,
        copy: buildStopChangeReviewedCopy({
          childName: updated.childName,
          decision: data.decision,
          effectiveDate: updated.effectiveDate,
          temporaryStop: updated.temporaryStop || '',
          adminRemarks: data.adminRemarks,
        }),
        studentId: updated.childId,
        eventKey: `stop_change_review:${updated.id}:${data.decision}`,
        data: {
          screen: 'Requests',
          childId: String(updated.childId),
        },
      })
      .catch(() => {});

    return {
      message: PARENT_API_MESSAGES.ADMIN_STOP_CHANGE_REVIEW_SUCCESS,
      request: serialized,
    };
  }
}
