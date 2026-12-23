export const HOME_QUERIES = {
  ADMIN_TRIP_STATS: `
    SELECT
      SUM(CASE WHEN status IN (?, ?) THEN 1 ELSE 0 END) AS activeTrips,
      SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) AS delayedTrips
    FROM trips
    WHERE school_id = ?
  `,

  ADMIN_VEHICLE_STATS: `
    SELECT
      SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) AS busesOnRoad,
      SUM(CASE WHEN gps_status != ? THEN 1 ELSE 0 END) AS gpsIssues
    FROM vehicles
    WHERE school_id = ?
  `,

  ADMIN_PENDING_REQUESTS_COUNT: `
    SELECT COUNT(*) AS pendingRequests
    FROM transport_requests
    WHERE school_id = ? AND status = ?
  `,

  ADMIN_OPEN_INCIDENTS_COUNT: `
    SELECT COUNT(*) AS openIncidents
    FROM incidents
    WHERE school_id = ? AND status = ?
  `,

  ADMIN_FLEET_LIST: `
    SELECT
      v.id,
      v.bus_code AS busCode,
      v.registration_number AS registrationNumber,
      v.status,
      v.gps_status AS gpsStatus,
      r.name AS routeName,
      t.status AS tripStatus,
      t.delay_minutes AS delayMinutes
    FROM vehicles v
    LEFT JOIN trips t ON t.vehicle_id = v.id
    LEFT JOIN routes r ON r.id = t.route_id
    WHERE v.school_id = ?
    ORDER BY v.id ASC
  `,

  ADMIN_RECENT_INCIDENTS: `
    SELECT id, severity, title, status, created_at AS createdAt
    FROM incidents
    WHERE school_id = ?
    ORDER BY id DESC
    LIMIT ?
  `,

  DRIVER_TRIPS: `
    SELECT
      t.id,
      t.trip_type AS tripType,
      t.status,
      t.scheduled_start AS scheduledStart,
      t.next_stop_name AS nextStopName,
      t.delay_minutes AS delayMinutes,
      t.checklist_done AS checklistDone,
      r.id AS routeId,
      r.code AS routeCode,
      r.name AS routeName,
      v.bus_code AS busCode,
      v.registration_number AS registrationNumber,
      att.full_name AS attendantName,
      att.phone AS attendantPhone
    FROM trips t
    JOIN routes r ON r.id = t.route_id
    JOIN vehicles v ON v.id = t.vehicle_id
    LEFT JOIN users att ON att.id = t.attendant_id
    WHERE t.driver_id = ?
    ORDER BY FIELD(t.status, ?, ?, ?, ?), t.id ASC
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

  ROUTE_STUDENT_COUNT: `
    SELECT COUNT(*) AS totalStudents
    FROM students
    WHERE route_id = ?
  `,

  ATTENDANT_ASSIGNED_TRIP: `
    SELECT
      t.id,
      t.trip_type AS tripType,
      t.status,
      t.scheduled_start AS scheduledStart,
      t.next_stop_name AS nextStopName,
      r.id AS routeId,
      r.code AS routeCode,
      r.name AS routeName,
      v.bus_code AS busCode,
      v.registration_number AS registrationNumber,
      drv.full_name AS driverName,
      drv.phone AS driverPhone
    FROM trips t
    JOIN routes r ON r.id = t.route_id
    JOIN vehicles v ON v.id = t.vehicle_id
    JOIN users drv ON drv.id = t.driver_id
    WHERE t.attendant_id = ?
    ORDER BY FIELD(t.status, ?, ?, ?, ?), t.id ASC
    LIMIT 1
  `,

  ATTENDANT_ROUTE_STUDENTS: `
    SELECT
      s.id,
      s.full_name AS fullName,
      s.grade_section AS gradeSection,
      s.boarding_status AS boardingStatus,
      rs.name AS stopName,
      rs.scheduled_time AS stopTime
    FROM students s
    JOIN route_stops rs ON rs.id = s.pickup_stop_id
    WHERE s.route_id = ?
    ORDER BY rs.stop_order ASC, s.full_name ASC
  `,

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
