export const PARENT_HOME_QUERIES = {
  PARENT_CHILDREN_OVERVIEW: `
    SELECT
      s.id,
      s.full_name AS fullName,
      s.grade_section AS gradeSection,
      s.boarding_status AS boardingStatus,
      s.eta_minutes AS etaMinutes,
      s.pickup_stop_id AS pickupStopId,
      rs.name AS pickupStopName,
      rs.scheduled_time AS pickupTime,
      r.id AS routeId,
      r.code AS routeCode,
      r.name AS routeName,
      v.bus_code AS busCode,
      v.registration_number AS registrationNumber,
      v.gps_status AS gpsStatus,
      v.last_gps_at AS lastGpsAt,
      t.id AS tripId,
      t.trip_type AS tripType,
      t.status AS tripStatus,
      t.scheduled_start AS scheduledStart,
      t.next_stop_name AS nextStopName,
      t.delay_minutes AS delayMinutes,
      drv.full_name AS driverName,
      drv.phone AS driverPhone,
      att.full_name AS attendantName,
      att.phone AS attendantPhone
    FROM students s
    JOIN route_stops rs ON rs.id = s.pickup_stop_id
    JOIN routes r ON r.id = s.route_id
    LEFT JOIN trips t ON t.route_id = r.id
    LEFT JOIN vehicles v ON v.id = t.vehicle_id
    LEFT JOIN users drv ON drv.id = t.driver_id
    LEFT JOIN users att ON att.id = t.attendant_id
    WHERE s.parent_id = ?
    ORDER BY s.id ASC
  `,

  ROUTE_STOPS_BY_ROUTE: `
    SELECT
      id,
      route_id AS routeId,
      stop_order AS stopOrder,
      name,
      scheduled_time AS scheduledTime
    FROM route_stops
    WHERE route_id = ?
    ORDER BY stop_order ASC
  `,

  PARENT_ALERTS: `
    SELECT id, title, message, severity, created_at AS createdAt
    FROM alerts
    WHERE school_id = ? AND role_target IN (?, ?)
    ORDER BY id DESC
    LIMIT ?
  `,

  SCHOOL_EMERGENCY_PHONE: `
    SELECT emergency_phone AS emergencyPhone
    FROM schools
    WHERE id = ?
    LIMIT 1
  `,
} as const;
