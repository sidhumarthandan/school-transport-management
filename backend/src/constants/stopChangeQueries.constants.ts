export const STOP_CHANGE_QUERIES = {
  LIST_BY_PARENT: `
    SELECT
      tr.id,
      tr.school_id AS schoolId,
      tr.parent_id AS parentId,
      tr.student_id AS childId,
      tr.request_type AS type,
      tr.trips_affected AS tripsAffected,
      tr.temporary_stop AS temporaryStop,
      tr.authorized_receiver AS authorizedReceiver,
      tr.status,
      tr.reason,
      tr.admin_remarks AS adminRemarks,
      DATE_FORMAT(tr.effective_date, '%Y-%m-%d') AS effectiveDate,
      tr.reviewed_at AS reviewedAt,
      tr.cancelled_at AS cancelledAt,
      tr.created_at AS createdAt,
      s.full_name AS childName,
      s.grade_section AS gradeSection,
      rs.name AS currentStopName,
      r.code AS routeCode
    FROM transport_requests tr
    JOIN students s ON s.id = tr.student_id
    LEFT JOIN route_stops rs ON rs.id = s.pickup_stop_id
    LEFT JOIN routes r ON r.id = s.route_id
    WHERE tr.school_id = ?
      AND tr.parent_id = ?
      AND tr.request_type = ?
      AND (? IS NULL OR tr.student_id = ?)
    ORDER BY tr.id DESC
    LIMIT ?
  `,

  LIST_BY_SCHOOL_ADMIN: `
    SELECT
      tr.id,
      tr.school_id AS schoolId,
      tr.parent_id AS parentId,
      tr.student_id AS childId,
      tr.request_type AS type,
      tr.trips_affected AS tripsAffected,
      tr.temporary_stop AS temporaryStop,
      tr.authorized_receiver AS authorizedReceiver,
      tr.status,
      tr.reason,
      tr.admin_remarks AS adminRemarks,
      DATE_FORMAT(tr.effective_date, '%Y-%m-%d') AS effectiveDate,
      tr.reviewed_at AS reviewedAt,
      tr.cancelled_at AS cancelledAt,
      tr.created_at AS createdAt,
      s.full_name AS childName,
      s.grade_section AS gradeSection,
      rs.name AS currentStopName,
      r.code AS routeCode,
      u.full_name AS parentName,
      u.phone AS parentPhone
    FROM transport_requests tr
    JOIN students s ON s.id = tr.student_id
    JOIN users u ON u.id = tr.parent_id
    LEFT JOIN route_stops rs ON rs.id = s.pickup_stop_id
    LEFT JOIN routes r ON r.id = s.route_id
    WHERE tr.school_id = ?
      AND tr.request_type = ?
      AND (? IS NULL OR tr.status = ?)
    ORDER BY FIELD(tr.status, ?, ?, ?, ?), tr.id DESC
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
      tr.temporary_stop AS temporaryStop,
      tr.authorized_receiver AS authorizedReceiver,
      tr.status,
      tr.reason,
      tr.admin_remarks AS adminRemarks,
      DATE_FORMAT(tr.effective_date, '%Y-%m-%d') AS effectiveDate,
      tr.reviewed_at AS reviewedAt,
      tr.cancelled_at AS cancelledAt,
      tr.created_at AS createdAt,
      s.full_name AS childName,
      s.grade_section AS gradeSection,
      rs.name AS currentStopName,
      r.code AS routeCode
    FROM transport_requests tr
    JOIN students s ON s.id = tr.student_id
    LEFT JOIN route_stops rs ON rs.id = s.pickup_stop_id
    LEFT JOIN routes r ON r.id = s.route_id
    WHERE tr.id = ?
      AND tr.school_id = ?
      AND tr.parent_id = ?
      AND tr.request_type = ?
    LIMIT 1
  `,

  GET_BY_ID_FOR_ADMIN: `
    SELECT
      tr.id,
      tr.school_id AS schoolId,
      tr.parent_id AS parentId,
      tr.student_id AS childId,
      tr.request_type AS type,
      tr.trips_affected AS tripsAffected,
      tr.temporary_stop AS temporaryStop,
      tr.authorized_receiver AS authorizedReceiver,
      tr.status,
      tr.reason,
      tr.admin_remarks AS adminRemarks,
      DATE_FORMAT(tr.effective_date, '%Y-%m-%d') AS effectiveDate,
      tr.reviewed_at AS reviewedAt,
      tr.cancelled_at AS cancelledAt,
      tr.created_at AS createdAt,
      s.full_name AS childName,
      s.grade_section AS gradeSection,
      rs.name AS currentStopName,
      r.code AS routeCode,
      u.full_name AS parentName,
      u.phone AS parentPhone
    FROM transport_requests tr
    JOIN students s ON s.id = tr.student_id
    JOIN users u ON u.id = tr.parent_id
    LEFT JOIN route_stops rs ON rs.id = s.pickup_stop_id
    LEFT JOIN routes r ON r.id = s.route_id
    WHERE tr.id = ?
      AND tr.school_id = ?
      AND tr.request_type = ?
    LIMIT 1
  `,

  FIND_OVERLAPPING_ACTIVE_REQUEST: `
    SELECT id
    FROM transport_requests
    WHERE school_id = ?
      AND student_id = ?
      AND request_type = ?
      AND status IN (?, ?)
      AND effective_date = ?
      AND (trips_affected = ? OR trips_affected = ? OR ? = ?)
    LIMIT 1
  `,

  INSERT_STOP_CHANGE_REQUEST: `
    INSERT INTO transport_requests
      (school_id, parent_id, student_id, request_type, trips_affected, temporary_stop, authorized_receiver, status, reason, effective_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,

  CANCEL_STOP_CHANGE_REQUEST: `
    UPDATE transport_requests
    SET status = ?, cancelled_at = NOW()
    WHERE id = ?
      AND school_id = ?
      AND parent_id = ?
      AND request_type = ?
      AND status = ?
  `,

  REVIEW_STOP_CHANGE_REQUEST: `
    UPDATE transport_requests
    SET status = ?, admin_remarks = ?, reviewed_by = ?, reviewed_at = NOW()
    WHERE id = ?
      AND school_id = ?
      AND request_type = ?
      AND status = ?
  `,
} as const;
