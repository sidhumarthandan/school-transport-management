CREATE TABLE IF NOT EXISTS schools (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  campus_name VARCHAR(160) NOT NULL,
  emergency_phone VARCHAR(30) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(30) NOT NULL UNIQUE,
  role ENUM('admin', 'driver', 'attendant', 'parent') NOT NULL DEFAULT 'parent',
  password_hash VARCHAR(255) NOT NULL,
  must_change_password TINYINT(1) NOT NULL DEFAULT 0,
  is_super_admin TINYINT(1) NOT NULL DEFAULT 0,
  created_by INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS password_resets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  reset_code VARCHAR(12) NOT NULL,
  purpose ENUM('password_reset', 'first_login') NOT NULL DEFAULT 'password_reset',
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_password_resets_user (user_id),
  CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS vehicles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  bus_code VARCHAR(32) NOT NULL,
  registration_number VARCHAR(40) NOT NULL UNIQUE,
  capacity INT NOT NULL DEFAULT 40,
  status ENUM('on_road', 'idle', 'maintenance') NOT NULL DEFAULT 'on_road',
  gps_status ENUM('live', 'stale', 'offline') NOT NULL DEFAULT 'live',
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  speed_kmph DECIMAL(5, 2) NOT NULL DEFAULT 0,
  heading DECIMAL(5, 2) NOT NULL DEFAULT 0,
  last_gps_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_vehicles_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS routes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  vehicle_id INT NULL,
  code VARCHAR(32) NOT NULL,
  name VARCHAR(160) NOT NULL,
  CONSTRAINT fk_routes_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  CONSTRAINT fk_routes_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS route_stops (
  id INT AUTO_INCREMENT PRIMARY KEY,
  route_id INT NOT NULL,
  stop_order INT NOT NULL,
  name VARCHAR(160) NOT NULL,
  landmark VARCHAR(160) NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  scheduled_time VARCHAR(20) NOT NULL,
  CONSTRAINT fk_route_stops_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS trips (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  route_id INT NOT NULL,
  vehicle_id INT NOT NULL,
  driver_id INT NULL,
  attendant_id INT NULL,
  trip_type ENUM('morning_pickup', 'afternoon_drop') NOT NULL DEFAULT 'morning_pickup',
  status ENUM('scheduled', 'in_progress', 'delayed', 'completed') NOT NULL DEFAULT 'scheduled',
  scheduled_start VARCHAR(20) NOT NULL,
  next_stop_name VARCHAR(160) NOT NULL,
  delay_minutes INT NOT NULL DEFAULT 0,
  checklist_done TINYINT(1) NOT NULL DEFAULT 0,
  CONSTRAINT fk_trips_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  CONSTRAINT fk_trips_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
  CONSTRAINT fk_trips_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
  CONSTRAINT fk_trips_driver FOREIGN KEY (driver_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_trips_attendant FOREIGN KEY (attendant_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  vehicle_id INT NULL,
  parent_id INT NULL,
  parent_name VARCHAR(120) NOT NULL DEFAULT '',
  parent_phone VARCHAR(30) NOT NULL DEFAULT '',
  parent_email VARCHAR(160) NULL,
  full_name VARCHAR(120) NOT NULL,
  grade_section VARCHAR(40) NOT NULL,
  route_id INT NOT NULL,
  pickup_stop_id INT NOT NULL,
  boarding_status ENUM('pending', 'boarded', 'dropped', 'absent') NOT NULL DEFAULT 'pending',
  eta_minutes INT NOT NULL DEFAULT 8,
  boarded_at DATETIME NULL,
  dropped_at DATETIME NULL,
  absent_reason VARCHAR(255) NULL,
  CONSTRAINT fk_students_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  CONSTRAINT fk_students_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id) ON DELETE SET NULL,
  CONSTRAINT fk_students_parent FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_students_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
  CONSTRAINT fk_students_stop FOREIGN KEY (pickup_stop_id) REFERENCES route_stops(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS transport_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  parent_id INT NOT NULL,
  student_id INT NOT NULL,
  request_type ENUM('leave', 'pickup_change') NOT NULL,
  trips_affected ENUM('Both', 'Morning Only', 'Afternoon Only') NOT NULL DEFAULT 'Both',
  temporary_stop VARCHAR(160) NULL,
  authorized_receiver VARCHAR(160) NULL,
  status ENUM('pending', 'confirmed', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  reason VARCHAR(255) NOT NULL,
  admin_remarks VARCHAR(255) NULL,
  reviewed_by INT NULL,
  reviewed_at DATETIME NULL,
  effective_date DATE NOT NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  cancelled_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_transport_requests_lookup (school_id, parent_id, request_type, student_id),
  CONSTRAINT fk_requests_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  CONSTRAINT fk_requests_parent FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_requests_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS incidents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  trip_id INT NULL,
  bus_code VARCHAR(32) NULL,
  reported_by INT NOT NULL,
  severity ENUM('sos', 'high', 'medium') NOT NULL DEFAULT 'medium',
  title VARCHAR(180) NOT NULL,
  description VARCHAR(500) NULL,
  status ENUM('open', 'resolved') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_incidents_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  CONSTRAINT fk_incidents_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE SET NULL,
  CONSTRAINT fk_incidents_user FOREIGN KEY (reported_by) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS alerts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  role_target ENUM('admin', 'driver', 'attendant', 'parent', 'all') NOT NULL DEFAULT 'all',
  title VARCHAR(160) NOT NULL,
  message VARCHAR(255) NOT NULL,
  severity ENUM('info', 'warning', 'critical') NOT NULL DEFAULT 'info',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alerts_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS trip_events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  trip_id INT NOT NULL,
  event_time VARCHAR(20) NOT NULL,
  title VARCHAR(160) NOT NULL,
  description VARCHAR(255) NOT NULL,
  tone ENUM('info', 'success', 'warning') NOT NULL DEFAULT 'info',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_trip_events_trip (trip_id),
  CONSTRAINT fk_trip_events_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS driver_profiles (
  user_id INT PRIMARY KEY,
  school_id INT NOT NULL,
  license_number VARCHAR(60) NULL,
  license_expiry DATE NULL,
  badge_number VARCHAR(40) NULL,
  emergency_contact VARCHAR(30) NULL,
  notes VARCHAR(255) NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_driver_profiles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_driver_profiles_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS parental_consents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  parent_id INT NOT NULL UNIQUE,
  consent_version VARCHAR(32) NOT NULL DEFAULT '2025.1',
  status ENUM('pending', 'accepted', 'withdrawn') NOT NULL DEFAULT 'pending',
  allow_live_tracking TINYINT(1) NOT NULL DEFAULT 1,
  allow_attendance_alerts TINYINT(1) NOT NULL DEFAULT 1,
  allow_notifications TINYINT(1) NOT NULL DEFAULT 1,
  accepted_at DATETIME NULL,
  withdrawn_at DATETIME NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_consents_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  CONSTRAINT fk_consents_parent FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS parental_consent_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  school_id INT NOT NULL,
  parent_id INT NOT NULL,
  action ENUM('accepted', 'withdrawn') NOT NULL,
  consent_version VARCHAR(32) NOT NULL,
  details VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_consent_logs_parent (parent_id),
  CONSTRAINT fk_consent_logs_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
  CONSTRAINT fk_consent_logs_parent FOREIGN KEY (parent_id) REFERENCES users(id) ON DELETE CASCADE
);
