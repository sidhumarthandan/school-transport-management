export const LEAVE_REQUEST_QUERIES = {
  LIST_BY_PARENT: `
    SELECT
      tr.id,
      tr.school_id AS schoolId,
      tr.parent_id AS parentId,
      tr.student_id AS childId,
      tr.request_type AS type,
      tr.trips_affected AS tripsAffected,
      tr.status,
      tr.reason,
      tr.admin_remarks AS adminRemarks,
      DATE_FORMAT(COALESCE(tr.start_date, tr.effective_date), '%Y-%m-%d') AS startDate,
      DATE_FORMAT(COALESCE(tr.end_date, tr.effective_date), '%Y-%m-%d') AS endDate,
      tr.cancelled_at AS cancelledAt,
      tr.created_at AS createdAt,
      s.full_name AS childName,
      s.grade_section AS gradeSection
    FROM transport_requests tr
    JOIN students s ON s.id = tr.student_id
    WHERE tr.school_id = ?
      AND tr.parent_id = ?
      AND tr.request_type = ?
      AND (? IS NULL OR tr.student_id = ?)
    ORDER BY tr.id DESC
    LIMIT ?
  `,

  GET_BY_ID_FOR_PARENT: `
    SELECT
      tr.id,
      tr.school_id AS schoolId,
      tr.parent_id AS parentId,
      tr.student_id AS childId,
      tr.request_type AS type,
      tr.trips_affected AS tripsAffected,
      tr.status,
      tr.reason,
      tr.admin_remarks AS adminRemarks,
      DATE_FORMAT(COALESCE(tr.start_date, tr.effective_date), '%Y-%m-%d') AS startDate,
      DATE_FORMAT(COALESCE(tr.end_date, tr.effective_date), '%Y-%m-%d') AS endDate,
      tr.cancelled_at AS cancelledAt,
      tr.created_at AS createdAt,
      s.full_name AS childName,
      s.grade_section AS gradeSection
    FROM transport_requests tr
    JOIN students s ON s.id = tr.student_id
    WHERE tr.id = ?
      AND tr.school_id = ?
      AND tr.parent_id = ?
      AND tr.request_type = ?
    LIMIT 1
  `,

  FIND_OVERLAPPING_ACTIVE_LEAVE: `
    SELECT id
    FROM transport_requests
    WHERE school_id = ?
      AND student_id = ?
      AND request_type = ?
      AND status IN (?, ?, ?)
      AND COALESCE(start_date, effective_date) <= ?
      AND COALESCE(end_date, effective_date) >= ?
      AND (trips_affected = ? OR trips_affected = ? OR ? = ?)
    LIMIT 1
  `,

  INSERT_LEAVE_REQUEST: `
    INSERT INTO transport_requests
      (school_id, parent_id, student_id, request_type, trips_affected, status, reason, effective_date, start_date, end_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,

  CANCEL_LEAVE_REQUEST: `
    UPDATE transport_requests
    SET status = ?, cancelled_at = NOW()
    WHERE id = ?
      AND school_id = ?
      AND parent_id = ?
      AND request_type = ?
      AND status IN (?, ?)
  `,
} as const;
