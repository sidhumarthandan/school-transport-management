import bcrypt from 'bcryptjs';
import { pool } from './pool';
import { initializeDatabase } from './init';

export async function seedDatabase(): Promise<void> {
  await initializeDatabase();

  const [existingSchools] = await pool.query('SELECT id FROM schools LIMIT 1');
  if (Array.isArray(existingSchools) && existingSchools.length > 0) {
    console.log('Database already seeded. Skipping duplicate seed.');
    return;
  }

  const [schoolResult] = await pool.query(
    'INSERT INTO schools (name, campus_name, emergency_phone) VALUES (?, ?, ?)',
    ['Greenfield Public School', 'Main Campus - Anna Nagar', '+91-44-2621-4400']
  );
  const schoolId = (schoolResult as { insertId: number }).insertId;

  const defaultPasswordHash = await bcrypt.hash('Password@123', 10);

  const usersToInsert = [
    {
      fullName: 'Priya Sundaram',
      email: 'admin@schoolbus.edu',
      phone: '9876543210',
      roles: ['admin'],
    },
    {
      fullName: 'Karthik Raj',
      email: 'driver@schoolbus.edu',
      phone: '9876543211',
      roles: ['driver'],
    },
    {
      fullName: 'Meena Kumari',
      email: 'attendant@schoolbus.edu',
      phone: '9876543212',
      roles: ['attendant'],
    },
    {
      fullName: 'Arvind Krishnan',
      email: 'parent@schoolbus.edu',
      phone: '9876543213',
      roles: ['parent'],
    },
  ];

  const userIdsByRole: Record<string, number> = {};

  for (const user of usersToInsert) {
    const [result] = await pool.query(
      'INSERT INTO users (school_id, full_name, email, phone, password_hash) VALUES (?, ?, ?, ?, ?)',
      [schoolId, user.fullName, user.email, user.phone, defaultPasswordHash]
    );
    const userId = (result as { insertId: number }).insertId;

    for (let i = 0; i < user.roles.length; i += 1) {
      const role = user.roles[i];
      await pool.query(
        'INSERT INTO user_roles (user_id, role, is_primary) VALUES (?, ?, ?)',
        [userId, role, i === 0 ? 1 : 0]
      );
      userIdsByRole[role] = userId;
    }
  }

  const [bus1Result] = await pool.query(
    `INSERT INTO vehicles (school_id, bus_code, registration_number, capacity, status, gps_status, latitude, longitude, speed_kmph, heading)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [schoolId, 'BUS-04', 'TN-09-AB-4410', 42, 'on_road', 'live', 13.0865, 80.2072, 28, 118]
  );
  const bus1Id = (bus1Result as { insertId: number }).insertId;

  const [bus2Result] = await pool.query(
    `INSERT INTO vehicles (school_id, bus_code, registration_number, capacity, status, gps_status, latitude, longitude, speed_kmph, heading)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [schoolId, 'BUS-07', 'TN-09-AC-7712', 36, 'on_road', 'stale', 13.0812, 80.2395, 18, 95]
  );
  const bus2Id = (bus2Result as { insertId: number }).insertId;

  const [route1Result] = await pool.query(
    'INSERT INTO routes (school_id, code, name) VALUES (?, ?, ?)',
    [schoolId, 'R-12', 'Anna Nagar West - Main Campus']
  );
  const route1Id = (route1Result as { insertId: number }).insertId;

  const [route2Result] = await pool.query(
    'INSERT INTO routes (school_id, code, name) VALUES (?, ?, ?)',
    [schoolId, 'R-05', 'Kilpauk - Main Campus']
  );
  const route2Id = (route2Result as { insertId: number }).insertId;

  const stops = [
    {
      routeId: route1Id,
      order: 1,
      name: 'Thirumangalam Metro Stop',
      landmark: 'Near Metro Gate B',
      lat: 13.0853,
      lng: 80.2016,
      time: '07:15 AM',
    },
    {
      routeId: route1Id,
      order: 2,
      name: 'Anna Nagar Tower Park',
      landmark: 'Opposite Main Park Gate',
      lat: 13.0869,
      lng: 80.2102,
      time: '07:25 AM',
    },
    {
      routeId: route1Id,
      order: 3,
      name: 'Shanthi Colony Gate',
      landmark: 'Signal Junction',
      lat: 13.0836,
      lng: 80.2179,
      time: '07:35 AM',
    },
    {
      routeId: route1Id,
      order: 4,
      name: 'Greenfield Main Campus',
      landmark: 'School Gate 2',
      lat: 13.0815,
      lng: 80.2264,
      time: '07:55 AM',
    },
    {
      routeId: route2Id,
      order: 1,
      name: 'Kilpauk Garden Road',
      landmark: 'Near Signal Arch',
      lat: 13.0812,
      lng: 80.2395,
      time: '07:20 AM',
    },
  ];

  const stopIds: number[] = [];
  for (const stop of stops) {
    const [stopRes] = await pool.query(
      'INSERT INTO route_stops (route_id, stop_order, name, landmark, latitude, longitude, scheduled_time) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [stop.routeId, stop.order, stop.name, stop.landmark, stop.lat, stop.lng, stop.time]
    );
    stopIds.push((stopRes as { insertId: number }).insertId);
  }

  const [trip1Result] = await pool.query(
    `INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, attendant_id, trip_type, status, scheduled_start, next_stop_name, delay_minutes, checklist_done)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      schoolId,
      route1Id,
      bus1Id,
      userIdsByRole.driver,
      userIdsByRole.attendant,
      'morning_pickup',
      'in_progress',
      '07:10 AM',
      'Anna Nagar Tower Park',
      0,
      1,
    ]
  );
  const trip1Id = (trip1Result as { insertId: number }).insertId;

  await pool.query(
    `INSERT INTO trips (school_id, route_id, vehicle_id, driver_id, attendant_id, trip_type, status, scheduled_start, next_stop_name, delay_minutes, checklist_done)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      schoolId,
      route2Id,
      bus2Id,
      userIdsByRole.driver,
      null,
      'morning_pickup',
      'delayed',
      '07:15 AM',
      'Kilpauk Garden Road',
      9,
      1,
    ]
  );

  const [student1Result] = await pool.query(
    `INSERT INTO students (school_id, parent_id, full_name, grade_section, route_id, pickup_stop_id, boarding_status, eta_minutes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [schoolId, userIdsByRole.parent, 'Aarav Krishnan', 'Grade 5 - B', route1Id, stopIds[1], 'boarded', 6]
  );
  const student1Id = (student1Result as { insertId: number }).insertId;

  await pool.query(
    `INSERT INTO students (school_id, parent_id, full_name, grade_section, route_id, pickup_stop_id, boarding_status, eta_minutes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [schoolId, userIdsByRole.parent, 'Diya Krishnan', 'Grade 2 - A', route1Id, stopIds[1], 'pending', 6]
  );

  await pool.query(
    `INSERT INTO students (school_id, parent_id, full_name, grade_section, route_id, pickup_stop_id, boarding_status, eta_minutes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [schoolId, userIdsByRole.parent, 'Rohan Mehta', 'Grade 6 - C', route1Id, stopIds[2], 'pending', 12]
  );

  await pool.query(
    `INSERT INTO transport_requests (school_id, parent_id, student_id, request_type, status, reason, effective_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [schoolId, userIdsByRole.parent, student1Id, 'pickup_change', 'pending', 'Temporary pickup from Shanthi Colony Gate', '2026-12-17']
  );

  await pool.query(
    `INSERT INTO incidents (school_id, trip_id, reported_by, severity, title, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [schoolId, trip1Id, userIdsByRole.driver, 'medium', 'Minor roadblock near Kilpauk junction', 'open']
  );

  await pool.query(
    `INSERT INTO alerts (school_id, role_target, title, message, severity) VALUES
     (?, 'parent', 'Bus BUS-04 Departed', 'Morning pickup trip started on Route R-12.', 'info'),
     (?, 'parent', 'Aarav Boarded', 'Aarav Krishnan boarded BUS-04 at Anna Nagar Tower Park.', 'info'),
     (?, 'admin', 'GPS Signal Stale on BUS-07', 'Last GPS ping received 6 minutes ago near Kilpauk.', 'warning')`,
    [schoolId, schoolId, schoolId]
  );

  await pool.query(
    `INSERT INTO trip_events (trip_id, event_time, title, description, tone) VALUES
     (?, '07:10 AM', 'Trip Started', 'BUS-04 departed from depot on Route R-12.', 'info'),
     (?, '07:16 AM', 'Stop 1 Cleared', 'Thirumangalam Metro Stop pickup completed on schedule.', 'success'),
     (?, '07:25 AM', 'Approaching Assigned Stop', 'BUS-04 approaching Anna Nagar Tower Park.', 'warning')`,
    [trip1Id, trip1Id, trip1Id]
  );

  console.log('Seed completed! Default password for all demo users: Password@123');
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Database seed failed:', error);
      process.exit(1);
    });
}
