export const TRACKING_QUERIES = {
  VERIFY_CHILD_OWNERSHIP: `
    SELECT
      s.id,
      s.school_id AS schoolId,
      s.parent_id AS parentId,
      s.route_id AS routeId,
      s.pickup_stop_id AS pickupStopId,
      s.eta_minutes AS etaMinutes
    FROM students s
    WHERE s.id = ?
      AND s.school_id = ?
      AND (
        s.parent_id = ?
        OR (? != '' AND LOWER(s.parent_email) = LOWER(?))
        OR (? != '' AND s.parent_phone = ?)
      )
    LIMIT 1
  `,

  CHILD_TRACKING_SNAPSHOT: `
    SELECT
      s.id AS childId,
      s.route_id AS routeId,
      s.pickup_stop_id AS pickupStopId,
      s.eta_minutes AS etaMinutes,
      t.id AS tripId,
      t.status AS tripStatus,
      t.next_stop_name AS nextStopName,
      t.delay_minutes AS delayMinutes,
      v.id AS vehicleId,
      v.bus_code AS busCode,
      v.registration_number AS registrationNumber,
      v.gps_status AS gpsStatus,
      v.latitude,
      v.longitude,
      v.speed_kmph AS speedKmph,
      v.heading,
      v.last_gps_at AS lastGpsAt,
      TIMESTAMPDIFF(SECOND, v.last_gps_at, NOW()) AS gpsAgeSeconds
    FROM students s
    LEFT JOIN trips t ON t.route_id = s.route_id
    LEFT JOIN vehicles v ON v.id = COALESCE(s.vehicle_id, t.vehicle_id)
    WHERE s.id = ?
      AND s.school_id = ?
      AND (
        s.parent_id = ?
        OR (? != '' AND LOWER(s.parent_email) = LOWER(?))
        OR (? != '' AND s.parent_phone = ?)
      )
    ORDER BY FIELD(t.status, ?, ?, ?, ?), t.id ASC
    LIMIT 1
  `,

  ROUTE_STOPS_WITH_COORDS: `
    SELECT
      id,
      route_id AS routeId,
      stop_order AS stopOrder,
      name,
      landmark,
      latitude,
      longitude,
      scheduled_time AS scheduledTime
    FROM route_stops
    WHERE route_id = ?
    ORDER BY stop_order ASC
  `,

  CHILD_TRIP_DETAILS: `
    SELECT
      t.id AS tripId,
      t.trip_type AS tripType,
      t.status AS tripStatus,
      t.scheduled_start AS scheduledStart,
      t.next_stop_name AS nextStopName,
      t.delay_minutes AS delayMinutes,
      r.id AS routeId,
      r.code AS routeCode,
      r.name AS routeName,
      v.bus_code AS busCode,
      v.registration_number AS registrationNumber,
      drv.full_name AS driverName,
      drv.phone AS driverPhone,
      att.full_name AS attendantName,
      att.phone AS attendantPhone
    FROM students s
    JOIN routes r ON r.id = s.route_id
    JOIN trips t ON t.route_id = r.id
    JOIN vehicles v ON v.id = COALESCE(s.vehicle_id, t.vehicle_id)
    LEFT JOIN users drv ON drv.id = t.driver_id
    LEFT JOIN users att ON att.id = t.attendant_id
    WHERE s.id = ?
      AND s.school_id = ?
      AND (
        s.parent_id = ?
        OR (? != '' AND LOWER(s.parent_email) = LOWER(?))
        OR (? != '' AND s.parent_phone = ?)
      )
      AND (? IS NULL OR t.id = ?)
    ORDER BY FIELD(t.status, ?, ?, ?, ?), t.id ASC
    LIMIT 1
  `,

  TRIP_EVENTS_BY_TRIP: `
    SELECT
      id,
      event_time AS time,
      title,
      description,
      tone
    FROM trip_events
    WHERE trip_id = ?
    ORDER BY id ASC
    LIMIT ?
  `,

  TRIP_WITH_VEHICLE_AND_STOPS: `
    SELECT
      t.id AS tripId,
      t.school_id AS schoolId,
      t.route_id AS routeId,
      t.vehicle_id AS vehicleId,
      t.status AS tripStatus,
      t.next_stop_name AS nextStopName,
      t.delay_minutes AS delayMinutes,
      v.bus_code AS busCode,
      r.name AS routeName,
      (
        SELECT COUNT(*)
        FROM students s
        WHERE s.route_id = t.route_id OR s.vehicle_id = t.vehicle_id
      ) AS studentCount
    FROM trips t
    JOIN vehicles v ON v.id = t.vehicle_id
    JOIN routes r ON r.id = t.route_id
    WHERE t.id = ?
    LIMIT 1
  `,

  UPDATE_VEHICLE_GPS: `
    UPDATE vehicles
    SET
      latitude = ?,
      longitude = ?,
      speed_kmph = ?,
      heading = ?,
      gps_status = ?,
      last_gps_at = NOW()
    WHERE id = ?
  `,

  UPDATE_TRIP_NEXT_STOP: `
    UPDATE trips
    SET next_stop_name = ?
    WHERE id = ?
  `,

  UPDATE_TRIP_STATUS_AND_NEXT_STOP: `
    UPDATE trips
    SET status = ?, next_stop_name = ?
    WHERE id = ?
  `,

  UPDATE_STOP_COORDINATES: `
    UPDATE route_stops
    SET latitude = ?, longitude = ?
    WHERE id = ?
  `,

  INSERT_TRIP_EVENT: `
    INSERT INTO trip_events (trip_id, event_time, title, description, tone)
    VALUES (?, ?, ?, ?, ?)
  `,

  DEFAULT_SIMULATION_TRIP: `
    SELECT t.id
    FROM trips t
    ORDER BY
      EXISTS (
        SELECT 1
        FROM students s
        WHERE s.route_id = t.route_id OR s.vehicle_id = t.vehicle_id
      ) DESC,
      FIELD(t.status, ?, ?, ?, ?),
      t.id DESC
    LIMIT 1
  `,
} as const;
