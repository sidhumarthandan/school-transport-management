import { Router, Response } from 'express';
import { RowDataPacket } from 'mysql2';
import { pool } from '../db/pool';
import { AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth';

export const homeRouter = Router();

homeRouter.use(requireAuth);

homeRouter.get('/admin', requireRole('admin'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const schoolId = req.user!.schoolId;

    const [[tripStats]] = await pool.query<RowDataPacket[]>(
      `SELECT
        SUM(CASE WHEN status IN ('in_progress', 'delayed') THEN 1 ELSE 0 END) AS activeTrips,
        SUM(CASE WHEN status = 'delayed' THEN 1 ELSE 0 END) AS delayedTrips
       FROM trips WHERE school_id = ?`,
      [schoolId]
    );

    const [[vehicleStats]] = await pool.query<RowDataPacket[]>(
      `SELECT
        SUM(CASE WHEN status = 'on_road' THEN 1 ELSE 0 END) AS busesOnRoad,
        SUM(CASE WHEN gps_status != 'live' THEN 1 ELSE 0 END) AS gpsIssues
       FROM vehicles WHERE school_id = ?`,
      [schoolId]
    );

    const [[requestStats]] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS pendingRequests FROM transport_requests WHERE school_id = ? AND status = 'pending'`,
      [schoolId]
    );

    const [[incidentStats]] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS openIncidents FROM incidents WHERE school_id = ? AND status = 'open'`,
      [schoolId]
    );

    const [fleet] = await pool.query<RowDataPacket[]>(
      `SELECT v.id, v.bus_code AS busCode, v.registration_number AS registrationNumber,
              v.status, v.gps_status AS gpsStatus, r.name AS routeName,
              t.status AS tripStatus, t.delay_minutes AS delayMinutes
       FROM vehicles v
       LEFT JOIN trips t ON t.vehicle_id = v.id
       LEFT JOIN routes r ON r.id = t.route_id
       WHERE v.school_id = ?
       ORDER BY v.id ASC`,
      [schoolId]
    );

    const [incidents] = await pool.query<RowDataPacket[]>(
      `SELECT id, severity, title, status, created_at AS createdAt
       FROM incidents WHERE school_id = ? ORDER BY id DESC LIMIT 5`,
      [schoolId]
    );

    res.json({
      role: 'admin',
      metrics: {
        activeTrips: Number(tripStats?.activeTrips || 0),
        busesOnRoad: Number(vehicleStats?.busesOnRoad || 0),
        delayedTrips: Number(tripStats?.delayedTrips || 0),
        gpsDisconnected: Number(vehicleStats?.gpsIssues || 0),
        pendingRequests: Number(requestStats?.pendingRequests || 0),
        openIncidents: Number(incidentStats?.openIncidents || 0),
      },
      fleet,
      incidents,
    });
  } catch (error) {
    console.error('Admin home error:', error);
    res.status(500).json({ message: 'Failed to load admin overview' });
  }
});

homeRouter.get('/driver', requireRole('driver'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const driverId = req.user!.userId;

    const [trips] = await pool.query<RowDataPacket[]>(
      `SELECT t.id, t.trip_type AS tripType, t.status, t.scheduled_start AS scheduledStart,
              t.next_stop_name AS nextStopName, t.delay_minutes AS delayMinutes,
              t.checklist_done AS checklistDone,
              r.id AS routeId, r.code AS routeCode, r.name AS routeName,
              v.bus_code AS busCode, v.registration_number AS registrationNumber,
              att.full_name AS attendantName, att.phone AS attendantPhone
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN vehicles v ON v.id = t.vehicle_id
       LEFT JOIN users att ON att.id = t.attendant_id
       WHERE t.driver_id = ?
       ORDER BY FIELD(t.status, 'in_progress', 'delayed', 'scheduled', 'completed'), t.id ASC`,
      [driverId]
    );

    const activeTrip = trips[0] || null;
    let stops: RowDataPacket[] = [];
    let passengerCount = 0;

    if (activeTrip) {
      const [stopRows] = await pool.query<RowDataPacket[]>(
        'SELECT id, stop_order AS stopOrder, name, scheduled_time AS scheduledTime FROM route_stops WHERE route_id = ? ORDER BY stop_order ASC',
        [activeTrip.routeId]
      );
      stops = stopRows;

      const [[countRow]] = await pool.query<RowDataPacket[]>(
        'SELECT COUNT(*) AS totalStudents FROM students WHERE route_id = ?',
        [activeTrip.routeId]
      );
      passengerCount = Number(countRow?.totalStudents || 0);
    }

    res.json({
      role: 'driver',
      activeTrip,
      passengerCount,
      stops,
      allTrips: trips,
    });
  } catch (error) {
    console.error('Driver home error:', error);
    res.status(500).json({ message: 'Failed to load driver home' });
  }
});

homeRouter.get('/attendant', requireRole('attendant'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const attendantId = req.user!.userId;

    const [trips] = await pool.query<RowDataPacket[]>(
      `SELECT t.id, t.trip_type AS tripType, t.status, t.scheduled_start AS scheduledStart,
              t.next_stop_name AS nextStopName,
              r.id AS routeId, r.code AS routeCode, r.name AS routeName,
              v.bus_code AS busCode, v.registration_number AS registrationNumber,
              drv.full_name AS driverName, drv.phone AS driverPhone
       FROM trips t
       JOIN routes r ON r.id = t.route_id
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN users drv ON drv.id = t.driver_id
       WHERE t.attendant_id = ?
       ORDER BY FIELD(t.status, 'in_progress', 'delayed', 'scheduled', 'completed'), t.id ASC
       LIMIT 1`,
      [attendantId]
    );

    const assignedTrip = trips[0] || null;
    let students: RowDataPacket[] = [];
    let summary = { total: 0, boarded: 0, pending: 0, dropped: 0, absent: 0 };

    if (assignedTrip) {
      const [studentRows] = await pool.query<RowDataPacket[]>(
        `SELECT s.id, s.full_name AS fullName, s.grade_section AS gradeSection,
                s.boarding_status AS boardingStatus, rs.name AS stopName, rs.scheduled_time AS stopTime
         FROM students s
         JOIN route_stops rs ON rs.id = s.pickup_stop_id
         WHERE s.route_id = ?
         ORDER BY rs.stop_order ASC, s.full_name ASC`,
        [assignedTrip.routeId]
      );
      students = studentRows;

      summary = studentRows.reduce(
        (acc, st) => {
          acc.total += 1;
          if (st.boardingStatus === 'boarded') acc.boarded += 1;
          else if (st.boardingStatus === 'dropped') acc.dropped += 1;
          else if (st.boardingStatus === 'absent') acc.absent += 1;
          else acc.pending += 1;
          return acc;
        },
        { total: 0, boarded: 0, pending: 0, dropped: 0, absent: 0 }
      );
    }

    res.json({
      role: 'attendant',
      assignedTrip,
      summary,
      students,
    });
  } catch (error) {
    console.error('Attendant home error:', error);
    res.status(500).json({ message: 'Failed to load attendant home' });
  }
});

homeRouter.get('/parent', requireRole('parent'), async (req: AuthenticatedRequest, res: Response) => {
  try {
    const parentId = req.user!.userId;
    const schoolId = req.user!.schoolId;

    const [children] = await pool.query<RowDataPacket[]>(
      `SELECT s.id, s.full_name AS fullName, s.grade_section AS gradeSection,
              s.boarding_status AS boardingStatus, s.eta_minutes AS etaMinutes,
              rs.name AS pickupStopName, rs.scheduled_time AS pickupTime,
              r.code AS routeCode, r.name AS routeName,
              v.bus_code AS busCode, v.registration_number AS registrationNumber,
              v.gps_status AS gpsStatus, v.last_gps_at AS lastGpsAt,
              t.status AS tripStatus, t.next_stop_name AS nextStopName, t.delay_minutes AS delayMinutes
       FROM students s
       JOIN route_stops rs ON rs.id = s.pickup_stop_id
       JOIN routes r ON r.id = s.route_id
       LEFT JOIN trips t ON t.route_id = r.id
       LEFT JOIN vehicles v ON v.id = t.vehicle_id
       WHERE s.parent_id = ?
       ORDER BY s.id ASC`,
      [parentId]
    );

    const [alerts] = await pool.query<RowDataPacket[]>(
      `SELECT id, title, message, severity, created_at AS createdAt
       FROM alerts
       WHERE school_id = ? AND role_target IN ('parent', 'all')
       ORDER BY id DESC LIMIT 5`,
      [schoolId]
    );

    const [[school]] = await pool.query<RowDataPacket[]>(
      'SELECT emergency_phone AS emergencyPhone FROM schools WHERE id = ? LIMIT 1',
      [schoolId]
    );

    res.json({
      role: 'parent',
      children,
      alerts,
      emergencyPhone: school?.emergencyPhone || '',
    });
  } catch (error) {
    console.error('Parent home error:', error);
    res.status(500).json({ message: 'Failed to load parent home' });
  }
});
