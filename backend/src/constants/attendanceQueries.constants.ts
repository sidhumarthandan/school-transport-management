export const ATTENDANCE_QUERIES = {
  LIST_PARENT_ATTENDANCE_LOGS: `
    SELECT
      sal.id,
      sal.student_id AS childId,
      s.full_name AS childName,
      sal.trip_id AS tripId,
      sal.bus_code AS busCode,
      sal.trip_type AS tripType,
      sal.stop_name AS stopName,
      DATE_FORMAT(sal.attendance_date, '%Y-%m-%d') AS attendanceDate,
      sal.status,
      sal.boarded_at AS boardedAt,
      sal.dropped_at AS droppedAt,
      sal.absent_reason AS absentReason
    FROM student_attendance_logs sal
    JOIN students s ON s.id = sal.student_id
    LEFT JOIN users pu ON pu.id = ?
    WHERE sal.school_id = ?
      AND (
        s.parent_id = ?
        OR (pu.email IS NOT NULL AND pu.email != '' AND LOWER(s.parent_email) = LOWER(pu.email))
        OR (pu.phone IS NOT NULL AND pu.phone != '' AND s.parent_phone = pu.phone)
      )
      AND (? IS NULL OR sal.student_id = ?)
      AND (? IS NULL OR sal.trip_type = ?)
    ORDER BY sal.attendance_date DESC, sal.id DESC
    LIMIT ?
  `,

  LIST_TODAY_STUDENT_SNAPSHOTS: `
    SELECT
      s.id AS childId,
      s.full_name AS childName,
      s.boarding_status AS status,
      s.boarded_at AS boardedAt,
      s.dropped_at AS droppedAt,
      s.absent_reason AS absentReason,
      rs.name AS stopName,
      COALESCE(v.bus_code, r.code, '') AS busCode,
      COALESCE(t.id, NULL) AS tripId,
      COALESCE(t.trip_type, ?) AS tripType,
      DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS attendanceDate
    FROM students s
    JOIN route_stops rs ON rs.id = s.pickup_stop_id
    JOIN routes r ON r.id = s.route_id
    LEFT JOIN trips t ON t.id = (
      SELECT t2.id
      FROM trips t2
      WHERE t2.route_id = r.id
      ORDER BY FIELD(t2.status, ?, ?, ?, ?), t2.id ASC
      LIMIT 1
    )
    LEFT JOIN vehicles v ON v.id = COALESCE(s.vehicle_id, t.vehicle_id)
    LEFT JOIN users pu ON pu.id = ?
    WHERE s.school_id = ?
      AND (
        s.parent_id = ?
        OR (pu.email IS NOT NULL AND pu.email != '' AND LOWER(s.parent_email) = LOWER(pu.email))
        OR (pu.phone IS NOT NULL AND pu.phone != '' AND s.parent_phone = pu.phone)
      )
      AND (? IS NULL OR s.id = ?)
    ORDER BY s.id ASC
  `,

  UPSERT_STUDENT_ATTENDANCE_LOG: `
    INSERT INTO student_attendance_logs (
      school_id,
      student_id,
      trip_id,
      route_id,
      bus_code,
      trip_type,
      stop_name,
      attendance_date,
      status,
      boarded_at,
      dropped_at,
      absent_reason,
      marked_by
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE(), ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      trip_id = COALESCE(VALUES(trip_id), trip_id),
      route_id = VALUES(route_id),
      bus_code = VALUES(bus_code),
      stop_name = VALUES(stop_name),
      status = VALUES(status),
      boarded_at = COALESCE(VALUES(boarded_at), boarded_at),
      dropped_at = COALESCE(VALUES(dropped_at), dropped_at),
      absent_reason = VALUES(absent_reason),
      marked_by = VALUES(marked_by)
  `,

  GET_STUDENT_ATTENDANCE_CONTEXT: `
    SELECT
      s.id AS studentId,
      s.school_id AS schoolId,
      s.full_name AS studentName,
      s.route_id AS routeId,
      rs.name AS stopName,
      COALESCE(v.bus_code, r.code, '') AS busCode,
      t.id AS tripId,
      COALESCE(t.trip_type, ?) AS tripType,
      s.boarded_at AS boardedAt,
      s.dropped_at AS droppedAt,
      s.absent_reason AS absentReason,
      u.id AS parentUserId
    FROM students s
    JOIN route_stops rs ON rs.id = s.pickup_stop_id
    JOIN routes r ON r.id = s.route_id
    LEFT JOIN trips t ON t.id = (
      SELECT t2.id
      FROM trips t2
      WHERE t2.route_id = r.id
      ORDER BY FIELD(t2.status, ?, ?, ?, ?), t2.id ASC
      LIMIT 1
    )
    LEFT JOIN vehicles v ON v.id = COALESCE(s.vehicle_id, t.vehicle_id)
    LEFT JOIN users u
      ON u.school_id = s.school_id
      AND u.role = 'parent'
      AND u.is_active = 1
      AND (
        s.parent_id = u.id
        OR (s.parent_email IS NOT NULL AND s.parent_email != '' AND LOWER(u.email) = LOWER(s.parent_email))
        OR (s.parent_phone != '' AND u.phone = s.parent_phone)
      )
    WHERE s.id = ? AND s.school_id = ?
  `,
} as const;
