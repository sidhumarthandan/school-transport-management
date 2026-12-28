import { Injectable } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { verifyParentChildOwnership } from '../common/utils/parent-access.util';
import { parseZod } from '../common/utils/zod';
import {
  PARENT_API_MESSAGES,
  PARENT_HOME_LIMITS,
} from '../constants/api.constants';
import { ATTENDANCE_QUERIES } from '../constants/attendanceQueries.constants';
import {
  ATTENDANCE_FILTER_DIRECTIONS,
  ATTENDANCE_TRIP_TYPES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_SEVERITIES,
  TRIP_DIRECTION_LABELS,
  TRIP_PRIORITY_ORDER,
} from '../constants/domain.constants';
import { DatabaseService } from '../database/database.service';
import { NotificationsService } from '../notifications/notifications.service';
import { buildBoardingStatusCopy } from '../notifications/notification-templates';

interface AttendanceLogRow extends RowDataPacket {
  id: number;
  childId: number;
  childName: string;
  tripId: number | null;
  busCode: string;
  tripType: keyof typeof TRIP_DIRECTION_LABELS;
  stopName: string;
  attendanceDate: string;
  status: 'pending' | 'boarded' | 'dropped' | 'absent';
  boardedAt: string | null;
  droppedAt: string | null;
  absentReason: string | null;
}

interface TodaySnapshotRow extends RowDataPacket {
  childId: number;
  childName: string;
  status: 'pending' | 'boarded' | 'dropped' | 'absent';
  boardedAt: string | null;
  droppedAt: string | null;
  absentReason: string | null;
  stopName: string;
  busCode: string;
  tripId: number | null;
  tripType: keyof typeof TRIP_DIRECTION_LABELS;
  attendanceDate: string;
}

interface StudentAttendanceContextRow extends RowDataPacket {
  studentId: number;
  schoolId: number;
  studentName: string;
  routeId: number;
  stopName: string;
  busCode: string;
  tripId: number | null;
  tripType: keyof typeof TRIP_DIRECTION_LABELS;
  boardedAt: string | null;
  droppedAt: string | null;
  absentReason: string | null;
  parentUserId: number | null;
}

const listQuerySchema = z.object({
  childId: z.coerce.number().int().positive().optional(),
  direction: z.enum(ATTENDANCE_FILTER_DIRECTIONS).default('all'),
  limit: z.coerce
    .number()
    .int()
    .positive()
    .max(100)
    .default(PARENT_HOME_LIMITS.ATTENDANCE_HISTORY),
});

function formatTimeLabel(value: string | Date | null): string {
  if (!value) return '--';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(isoDate: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const todayIso = `${y}-${m}-${d}`;
  if (isoDate === todayIso) return 'Today';

  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

@Injectable()
export class AttendanceService {
  constructor(
    private readonly db: DatabaseService,
    private readonly notificationsService: NotificationsService
  ) {}

  private serializeRecord(input: {
    id: string;
    childId: number;
    childName: string;
    attendanceDate: string;
    busCode: string;
    tripType: keyof typeof TRIP_DIRECTION_LABELS;
    stopName: string;
    status: 'pending' | 'boarded' | 'dropped' | 'absent';
    boardedAt: string | null;
    droppedAt: string | null;
    absentReason: string | null;
  }) {
    const boardingStatus: 'Boarded' | 'Pending' | 'Absent' =
      input.status === 'boarded' || input.status === 'dropped'
        ? 'Boarded'
        : input.status === 'absent'
          ? 'Absent'
          : 'Pending';

    const deboardingStatus: 'Dropped' | 'Pending' | 'N/A' =
      input.status === 'absent'
        ? 'N/A'
        : input.status === 'dropped'
          ? 'Dropped'
          : 'Pending';

    return {
      id: input.id,
      childId: input.childId,
      childName: input.childName,
      attendanceDate: input.attendanceDate,
      dateLabel: formatDateLabel(input.attendanceDate),
      busCode: input.busCode || 'Unassigned',
      direction:
        TRIP_DIRECTION_LABELS[input.tripType] ||
        TRIP_DIRECTION_LABELS.morning_pickup,
      stopName: input.stopName,
      boardingStatus,
      boardingTime:
        boardingStatus === 'Boarded' ? formatTimeLabel(input.boardedAt) : '--',
      deboardingStatus,
      deboardingTime:
        deboardingStatus === 'Dropped' ? formatTimeLabel(input.droppedAt) : '--',
      absentReason: input.absentReason || null,
    };
  }

  async getParentAttendanceHistory(
    parentId: number,
    schoolId: number,
    rawQuery: unknown
  ) {
    const query = parseZod(
      listQuerySchema,
      rawQuery || {},
      PARENT_API_MESSAGES.INVALID_ATTENDANCE_QUERY
    );

    if (query.childId !== undefined) {
      await verifyParentChildOwnership(this.db, parentId, schoolId, query.childId);
    }

    const tripTypeFilter =
      query.direction === 'pickup'
        ? ATTENDANCE_TRIP_TYPES.MORNING_PICKUP
        : query.direction === 'dropoff'
          ? ATTENDANCE_TRIP_TYPES.AFTERNOON_DROP
          : null;

    const childFilter = query.childId ?? null;

    const [logRows, todaySnapshots] = await Promise.all([
      this.db.query<AttendanceLogRow[]>(
        ATTENDANCE_QUERIES.LIST_PARENT_ATTENDANCE_LOGS,
        [
          parentId,
          schoolId,
          parentId,
          childFilter,
          childFilter,
          tripTypeFilter,
          tripTypeFilter,
          query.limit,
        ]
      ),
      this.db.query<TodaySnapshotRow[]>(
        ATTENDANCE_QUERIES.LIST_TODAY_STUDENT_SNAPSHOTS,
        [
          ATTENDANCE_TRIP_TYPES.MORNING_PICKUP,
          ...TRIP_PRIORITY_ORDER,
          parentId,
          schoolId,
          parentId,
          childFilter,
          childFilter,
        ]
      ),
    ]);

    const seenDayTripKeys = new Set(
      logRows.map((row) => `${row.childId}:${row.attendanceDate}:${row.tripType}`)
    );

    const liveTodayEntries = todaySnapshots
      .filter((snap) => {
        if (tripTypeFilter && snap.tripType !== tripTypeFilter) return false;
        const key = `${snap.childId}:${snap.attendanceDate}:${snap.tripType}`;
        return !seenDayTripKeys.has(key);
      })
      .map((snap) =>
        this.serializeRecord({
          id: `today-${snap.childId}-${snap.tripType}`,
          childId: snap.childId,
          childName: snap.childName,
          attendanceDate: snap.attendanceDate,
          busCode: snap.busCode,
          tripType: snap.tripType,
          stopName: snap.stopName,
          status: snap.status,
          boardedAt: snap.boardedAt,
          droppedAt: snap.droppedAt,
          absentReason: snap.absentReason,
        })
      );

    const historicalEntries = logRows.map((row) =>
      this.serializeRecord({
        id: `log-${row.id}`,
        childId: row.childId,
        childName: row.childName,
        attendanceDate: row.attendanceDate,
        busCode: row.busCode,
        tripType: row.tripType,
        stopName: row.stopName,
        status: row.status,
        boardedAt: row.boardedAt,
        droppedAt: row.droppedAt,
        absentReason: row.absentReason,
      })
    );

    const records = [...liveTodayEntries, ...historicalEntries].slice(0, query.limit);

    const summary = records.reduce(
      (acc, rec) => {
        acc.total += 1;
        if (rec.deboardingStatus === 'Dropped') acc.dropped += 1;
        else if (rec.boardingStatus === 'Boarded') acc.boarded += 1;
        else if (rec.boardingStatus === 'Absent') acc.absent += 1;
        else acc.pending += 1;
        return acc;
      },
      { total: 0, boarded: 0, dropped: 0, absent: 0, pending: 0 }
    );

    return { records, summary };
  }

  async recordAttendanceUpdate(params: {
    schoolId: number;
    studentId: number;
    status: 'pending' | 'boarded' | 'dropped' | 'absent';
    markedBy?: number | null;
  }): Promise<void> {
    const rows = await this.db.query<StudentAttendanceContextRow[]>(
      ATTENDANCE_QUERIES.GET_STUDENT_ATTENDANCE_CONTEXT,
      [
        ATTENDANCE_TRIP_TYPES.MORNING_PICKUP,
        ...TRIP_PRIORITY_ORDER,
        params.studentId,
        params.schoolId,
      ]
    );
    const ctx = rows[0];
    if (!ctx) return;

    await this.db.execute(ATTENDANCE_QUERIES.UPSERT_STUDENT_ATTENDANCE_LOG, [
      params.schoolId,
      ctx.studentId,
      ctx.tripId ?? null,
      ctx.routeId,
      ctx.busCode || '',
      ctx.tripType || ATTENDANCE_TRIP_TYPES.MORNING_PICKUP,
      ctx.stopName || '',
      params.status,
      ctx.boardedAt ?? null,
      ctx.droppedAt ?? null,
      ctx.absentReason ?? null,
      params.markedBy ?? null,
    ]);

    if (params.status !== 'boarded' && params.status !== 'dropped') {
      return;
    }

    const parentIds = Array.from(
      new Set(
        rows
          .map((row) => (row.parentUserId ? Number(row.parentUserId) : 0))
          .filter((id) => id > 0)
      )
    );
    if (parentIds.length === 0) return;

    const todayIso = new Date().toISOString().slice(0, 10);
    await this.notificationsService
      .dispatchParentEvent({
        schoolId: params.schoolId,
        userIds: parentIds,
        category: NOTIFICATION_CATEGORIES.BOARDING,
        severity: NOTIFICATION_SEVERITIES.INFO,
        copy: buildBoardingStatusCopy({
          studentName: ctx.studentName,
          status: params.status,
          stopName: ctx.stopName,
          busCode: ctx.busCode,
        }),
        studentId: ctx.studentId,
        routeId: ctx.routeId,
        tripId: ctx.tripId ?? null,
        eventKey: `attendance:${ctx.studentId}:${params.status}:${todayIso}`,
        data: {
          screen: 'AttendanceHistory',
          childId: String(ctx.studentId),
        },
      })
      .catch(() => {});
  }
}
