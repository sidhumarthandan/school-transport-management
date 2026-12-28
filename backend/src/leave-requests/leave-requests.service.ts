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
  LEAVE_REQUEST_CONSTRAINTS,
  TRANSPORT_REQUEST_STATUSES,
  TRANSPORT_REQUEST_TYPES,
  TRIPS_AFFECTED_OPTIONS,
} from '../constants/domain.constants';
import { LEAVE_REQUEST_QUERIES } from '../constants/leaveRequestQueries.constants';
import { DatabaseService } from '../database/database.service';

interface LeaveRequestRow extends RowDataPacket {
  id: number;
  schoolId: number;
  parentId: number;
  childId: number;
  type: string;
  tripsAffected: (typeof TRIPS_AFFECTED_OPTIONS)[number];
  status: string;
  reason: string;
  adminRemarks: string | null;
  startDate: string;
  endDate: string;
  cancelledAt: string | null;
  createdAt: string;
  childName: string;
  gradeSection: string;
}

const dateFieldSchema = createIsoDateFieldSchema();

const createLeaveSchema = z.object({
  childId: z.coerce.number().int().positive(PARENT_API_MESSAGES.INVALID_CHILD_ID),
  tripsAffected: z.enum(TRIPS_AFFECTED_OPTIONS).default(TRIPS_AFFECTED_OPTIONS[0]),
  startDate: dateFieldSchema,
  endDate: dateFieldSchema,
  reason: z
    .string()
    .trim()
    .min(
      LEAVE_REQUEST_CONSTRAINTS.REASON_MIN_LENGTH,
      PARENT_API_MESSAGES.INVALID_LEAVE_REASON
    )
    .max(LEAVE_REQUEST_CONSTRAINTS.REASON_MAX_LENGTH),
});

@Injectable()
export class LeaveRequestsService {
  constructor(private readonly db: DatabaseService) {}

  private serializeLeaveRequest(row: LeaveRequestRow) {
    const dateLabel =
      row.endDate && row.endDate !== row.startDate
        ? `${row.startDate} → ${row.endDate}`
        : row.startDate;

    return {
      id: row.id,
      childId: row.childId,
      childName: row.childName,
      gradeSection: row.gradeSection,
      type: row.type,
      tripsAffected: row.tripsAffected,
      status: String(row.status).toUpperCase(),
      startDate: row.startDate,
      endDate: row.endDate,
      dateLabel,
      reason: row.reason,
      adminRemarks: row.adminRemarks,
      cancelledAt: row.cancelledAt,
      createdAt: row.createdAt,
    };
  }

  private async findLeaveRequestById(
    requestId: number,
    schoolId: number,
    parentId: number
  ): Promise<LeaveRequestRow> {
    const rows = await this.db.query<LeaveRequestRow[]>(
      LEAVE_REQUEST_QUERIES.GET_BY_ID_FOR_PARENT,
      [requestId, schoolId, parentId, TRANSPORT_REQUEST_TYPES.LEAVE]
    );
    const row = rows[0];
    if (!row) {
      throw new NotFoundException(PARENT_API_MESSAGES.LEAVE_NOT_FOUND);
    }
    return row;
  }

  async listLeaveRequests(parentId: number, schoolId: number, childId?: number) {
    if (childId !== undefined) {
      await verifyParentChildOwnership(this.db, parentId, schoolId, childId);
    }

    const childFilter = childId ?? null;
    const rows = await this.db.query<LeaveRequestRow[]>(
      LEAVE_REQUEST_QUERIES.LIST_BY_PARENT,
      [
        schoolId,
        parentId,
        TRANSPORT_REQUEST_TYPES.LEAVE,
        childFilter,
        childFilter,
        PARENT_HOME_LIMITS.LEAVE_REQUESTS,
      ]
    );

    return {
      requests: rows.map((row) => this.serializeLeaveRequest(row)),
    };
  }

  async createLeaveRequest(parentId: number, schoolId: number, body: unknown) {
    const data = parseZod(
      createLeaveSchema,
      body,
      PARENT_API_MESSAGES.INVALID_LEAVE_PAYLOAD
    );

    if (data.endDate < data.startDate) {
      throw new BadRequestException(PARENT_API_MESSAGES.INVALID_LEAVE_DATE_RANGE);
    }

    await verifyParentChildOwnership(this.db, parentId, schoolId, data.childId);

    const overlapping = await this.db.query<RowDataPacket[]>(
      LEAVE_REQUEST_QUERIES.FIND_OVERLAPPING_ACTIVE_LEAVE,
      [
        schoolId,
        data.childId,
        TRANSPORT_REQUEST_TYPES.LEAVE,
        TRANSPORT_REQUEST_STATUSES.PENDING,
        TRANSPORT_REQUEST_STATUSES.CONFIRMED,
        TRANSPORT_REQUEST_STATUSES.APPROVED,
        data.endDate,
        data.startDate,
        data.tripsAffected,
        TRIPS_AFFECTED_OPTIONS[0],
        data.tripsAffected,
        TRIPS_AFFECTED_OPTIONS[0],
      ]
    );

    if (overlapping.length > 0) {
      throw new ConflictException(PARENT_API_MESSAGES.LEAVE_OVERLAP_EXISTS);
    }

    const result = await this.db.execute(LEAVE_REQUEST_QUERIES.INSERT_LEAVE_REQUEST, [
      schoolId,
      parentId,
      data.childId,
      TRANSPORT_REQUEST_TYPES.LEAVE,
      data.tripsAffected,
      TRANSPORT_REQUEST_STATUSES.CONFIRMED,
      data.reason,
      data.startDate,
      data.startDate,
      data.endDate,
    ]);

    const created = await this.findLeaveRequestById(result.insertId, schoolId, parentId);
    return {
      request: this.serializeLeaveRequest(created),
    };
  }

  async cancelLeaveRequest(parentId: number, schoolId: number, requestId: number) {
    const existing = await this.findLeaveRequestById(requestId, schoolId, parentId);

    if (
      existing.status !== TRANSPORT_REQUEST_STATUSES.CONFIRMED &&
      existing.status !== TRANSPORT_REQUEST_STATUSES.PENDING
    ) {
      throw new BadRequestException(PARENT_API_MESSAGES.LEAVE_ALREADY_PROCESSED);
    }

    await this.db.execute(LEAVE_REQUEST_QUERIES.CANCEL_LEAVE_REQUEST, [
      TRANSPORT_REQUEST_STATUSES.CANCELLED,
      requestId,
      schoolId,
      parentId,
      TRANSPORT_REQUEST_TYPES.LEAVE,
      TRANSPORT_REQUEST_STATUSES.CONFIRMED,
      TRANSPORT_REQUEST_STATUSES.PENDING,
    ]);

    const updated = await this.findLeaveRequestById(requestId, schoolId, parentId);
    return {
      request: this.serializeLeaveRequest(updated),
    };
  }
}
