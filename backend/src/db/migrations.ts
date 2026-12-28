import { Connection, Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';

type Queryable = Connection | Pool | PoolConnection;

async function columnExists(
  db: Queryable,
  tableName: string,
  columnName: string
): Promise<{ exists: boolean; isNullable: boolean }> {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT IS_NULLABLE AS isNullable
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [tableName, columnName]
  );

  if (rows.length === 0) {
    return { exists: false, isNullable: false };
  }
  return {
    exists: true,
    isNullable: String(rows[0].isNullable).toUpperCase() === 'YES',
  };
}

async function ensureColumn(
  db: Queryable,
  tableName: string,
  columnName: string,
  columnDefinition: string
): Promise<void> {
  const info = await columnExists(db, tableName, columnName);
  if (!info.exists) {
    await db.query(
      `ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDefinition};`
    );
  }
}

async function migrateLegacyUserRoles(db: Queryable): Promise<void> {
  const [tables] = await db.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_roles'`
  );

  if (Number(tables[0]?.cnt || 0) > 0) {
    await db.query(
      `UPDATE users u
       JOIN (
         SELECT user_id,
                SUBSTRING_INDEX(
                  GROUP_CONCAT(role ORDER BY is_primary DESC, id ASC SEPARATOR ','),
                  ',',
                  1
                ) AS primary_role
         FROM user_roles
         GROUP BY user_id
       ) ur ON ur.user_id = u.id
       SET u.role = ur.primary_role`
    );
    await db.query('DROP TABLE IF EXISTS user_roles');
  }
}

export async function ensureSchemaUpgrades(db: Queryable): Promise<void> {
  await ensureColumn(
    db,
    'users',
    'role',
    "ENUM('admin', 'driver', 'attendant', 'parent') NOT NULL DEFAULT 'parent' AFTER `phone`"
  );
  await ensureColumn(
    db,
    'users',
    'must_change_password',
    'TINYINT(1) NOT NULL DEFAULT 0 AFTER `password_hash`'
  );
  await ensureColumn(
    db,
    'users',
    'is_super_admin',
    'TINYINT(1) NOT NULL DEFAULT 0 AFTER `must_change_password`'
  );
  await ensureColumn(db, 'users', 'created_by', 'INT NULL AFTER `is_super_admin`');
  await ensureColumn(
    db,
    'password_resets',
    'purpose',
    "ENUM('password_reset', 'first_login') NOT NULL DEFAULT 'password_reset' AFTER `reset_code`"
  );

  await ensureColumn(db, 'routes', 'vehicle_id', 'INT NULL AFTER `school_id`');

  const parentIdCol = await columnExists(db, 'students', 'parent_id');
  if (parentIdCol.exists && !parentIdCol.isNullable) {
    await db.query('ALTER TABLE `students` MODIFY COLUMN `parent_id` INT NULL;');
  }

  const tripDriverCol = await columnExists(db, 'trips', 'driver_id');
  if (tripDriverCol.exists && !tripDriverCol.isNullable) {
    await db.query('ALTER TABLE `trips` MODIFY COLUMN `driver_id` INT NULL;');
  }

  await ensureColumn(db, 'students', 'vehicle_id', 'INT NULL AFTER `school_id`');
  await ensureColumn(
    db,
    'students',
    'parent_name',
    "VARCHAR(120) NOT NULL DEFAULT '' AFTER `parent_id`"
  );
  await ensureColumn(
    db,
    'students',
    'parent_phone',
    "VARCHAR(30) NOT NULL DEFAULT '' AFTER `parent_name`"
  );
  await ensureColumn(db, 'students', 'parent_email', 'VARCHAR(160) NULL AFTER `parent_phone`');
  await ensureColumn(db, 'students', 'boarded_at', 'DATETIME NULL AFTER `eta_minutes`');
  await ensureColumn(db, 'students', 'dropped_at', 'DATETIME NULL AFTER `boarded_at`');
  await ensureColumn(db, 'students', 'absent_reason', 'VARCHAR(255) NULL AFTER `dropped_at`');

  await ensureColumn(db, 'incidents', 'bus_code', 'VARCHAR(32) NULL AFTER `trip_id`');
  await ensureColumn(db, 'incidents', 'description', 'VARCHAR(500) NULL AFTER `title`');

  await ensureColumn(
    db,
    'transport_requests',
    'trips_affected',
    "ENUM('Both', 'Morning Only', 'Afternoon Only') NOT NULL DEFAULT 'Both' AFTER `request_type`"
  );
  await ensureColumn(
    db,
    'transport_requests',
    'temporary_stop',
    'VARCHAR(160) NULL AFTER `trips_affected`'
  );
  await ensureColumn(
    db,
    'transport_requests',
    'authorized_receiver',
    'VARCHAR(160) NULL AFTER `temporary_stop`'
  );
  await ensureColumn(db, 'transport_requests', 'admin_remarks', 'VARCHAR(255) NULL AFTER `reason`');
  await ensureColumn(db, 'transport_requests', 'reviewed_by', 'INT NULL AFTER `admin_remarks`');
  await ensureColumn(db, 'transport_requests', 'reviewed_at', 'DATETIME NULL AFTER `reviewed_by`');
  await ensureColumn(db, 'transport_requests', 'start_date', 'DATE NULL AFTER `effective_date`');
  await ensureColumn(db, 'transport_requests', 'end_date', 'DATE NULL AFTER `start_date`');
  await ensureColumn(db, 'transport_requests', 'cancelled_at', 'DATETIME NULL AFTER `end_date`');

  const [requestStatusRows] = await db.query<RowDataPacket[]>(
    `SELECT COLUMN_TYPE AS columnType
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transport_requests' AND COLUMN_NAME = 'status'
     LIMIT 1`
  );
  const statusColumnType = String(requestStatusRows[0]?.columnType || '');
  if (
    requestStatusRows.length > 0 &&
    (!statusColumnType.includes("'cancelled'") || !statusColumnType.includes("'confirmed'"))
  ) {
    await db.query(
      "ALTER TABLE `transport_requests` MODIFY COLUMN `status` ENUM('pending', 'confirmed', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending';"
    );
  }

  await ensureColumn(db, 'vehicles', 'latitude', 'DECIMAL(10, 7) NULL');
  await ensureColumn(db, 'vehicles', 'longitude', 'DECIMAL(10, 7) NULL');
  await ensureColumn(db, 'vehicles', 'speed_kmph', 'DECIMAL(5, 2) NOT NULL DEFAULT 0');
  await ensureColumn(db, 'vehicles', 'heading', 'DECIMAL(5, 2) NOT NULL DEFAULT 0');

  await ensureColumn(db, 'route_stops', 'landmark', 'VARCHAR(160) NULL');
  await ensureColumn(db, 'route_stops', 'latitude', 'DECIMAL(10, 7) NULL');
  await ensureColumn(db, 'route_stops', 'longitude', 'DECIMAL(10, 7) NULL');

  await db.query(
    `CREATE TABLE IF NOT EXISTS trip_events (
      id INT AUTO_INCREMENT PRIMARY KEY,
      trip_id INT NOT NULL,
      event_time VARCHAR(20) NOT NULL,
      title VARCHAR(160) NOT NULL,
      description VARCHAR(255) NOT NULL,
      tone ENUM('info', 'success', 'warning') NOT NULL DEFAULT 'info',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_trip_events_trip (trip_id),
      CONSTRAINT fk_trip_events_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
    );`
  );

  await db.query(
    `CREATE TABLE IF NOT EXISTS driver_profiles (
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
    );`
  );

  await db.query(
    `CREATE TABLE IF NOT EXISTS parental_consents (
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
    );`
  );

  await db.query(
    `CREATE TABLE IF NOT EXISTS parental_consent_logs (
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
    );`
  );

  await ensureColumn(
    db,
    'alerts',
    'category',
    "VARCHAR(32) NOT NULL DEFAULT 'trip' AFTER `role_target`"
  );
  await ensureColumn(db, 'alerts', 'student_id', 'INT NULL AFTER `category`');
  await ensureColumn(db, 'alerts', 'route_id', 'INT NULL AFTER `student_id`');
  await ensureColumn(db, 'alerts', 'trip_id', 'INT NULL AFTER `route_id`');
  await ensureColumn(db, 'alerts', 'created_by', 'INT NULL AFTER `trip_id`');

  await db.query(
    `CREATE TABLE IF NOT EXISTS alert_recipients (
      id INT AUTO_INCREMENT PRIMARY KEY,
      school_id INT NOT NULL,
      alert_id INT NOT NULL,
      user_id INT NOT NULL,
      is_read TINYINT(1) NOT NULL DEFAULT 0,
      read_at DATETIME NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_alert_recipient (alert_id, user_id),
      INDEX idx_alert_recipients_user (user_id, is_read),
      CONSTRAINT fk_alert_recipients_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_alert_recipients_alert FOREIGN KEY (alert_id) REFERENCES alerts(id) ON DELETE CASCADE,
      CONSTRAINT fk_alert_recipients_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );`
  );

  await db.query(
    `CREATE TABLE IF NOT EXISTS user_devices (
      id INT AUTO_INCREMENT PRIMARY KEY,
      school_id INT NOT NULL,
      user_id INT NOT NULL,
      push_token VARCHAR(512) NOT NULL,
      platform ENUM('android', 'ios', 'web') NOT NULL DEFAULT 'android',
      language ENUM('en', 'ta') NOT NULL DEFAULT 'en',
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_user_device_token (user_id, push_token(191)),
      INDEX idx_user_devices_user (user_id, is_active),
      CONSTRAINT fk_user_devices_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_user_devices_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );`
  );

  await db.query(
    `CREATE TABLE IF NOT EXISTS parent_notification_preferences (
      user_id INT PRIMARY KEY,
      school_id INT NOT NULL,
      approaching_stop TINYINT(1) NOT NULL DEFAULT 1,
      boarding_dropoff TINYINT(1) NOT NULL DEFAULT 1,
      delays_emergencies TINYINT(1) NOT NULL DEFAULT 1,
      offline_morning_reminder TINYINT(1) NOT NULL DEFAULT 1,
      preferred_language ENUM('en', 'ta') NOT NULL DEFAULT 'en',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT fk_parent_notif_prefs_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_parent_notif_prefs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );`
  );

  await db.query(
    `CREATE TABLE IF NOT EXISTS notification_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      school_id INT NOT NULL,
      user_id INT NOT NULL,
      alert_id INT NULL,
      channel ENUM('push', 'in_app') NOT NULL DEFAULT 'push',
      category VARCHAR(32) NOT NULL,
      event_key VARCHAR(160) NULL,
      status ENUM('sent', 'failed', 'skipped_consent', 'skipped_pref', 'skipped_no_token', 'skipped_unconfigured') NOT NULL,
      provider_message_id VARCHAR(190) NULL,
      error_message VARCHAR(255) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uq_notification_event_user (event_key, user_id),
      INDEX idx_notification_logs_school (school_id, id),
      CONSTRAINT fk_notification_logs_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_notification_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      CONSTRAINT fk_notification_logs_alert FOREIGN KEY (alert_id) REFERENCES alerts(id) ON DELETE SET NULL
    );`
  );

  await db.query(
    `CREATE TABLE IF NOT EXISTS student_attendance_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      school_id INT NOT NULL,
      student_id INT NOT NULL,
      trip_id INT NULL,
      route_id INT NOT NULL,
      bus_code VARCHAR(32) NOT NULL DEFAULT '',
      trip_type ENUM('morning_pickup', 'afternoon_drop') NOT NULL DEFAULT 'morning_pickup',
      stop_name VARCHAR(160) NOT NULL DEFAULT '',
      attendance_date DATE NOT NULL,
      status ENUM('pending', 'boarded', 'dropped', 'absent') NOT NULL DEFAULT 'pending',
      boarded_at DATETIME NULL,
      dropped_at DATETIME NULL,
      absent_reason VARCHAR(255) NULL,
      marked_by INT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_student_attendance_day_trip (student_id, attendance_date, trip_type),
      INDEX idx_attendance_student_date (student_id, attendance_date),
      CONSTRAINT fk_attendance_logs_school FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE,
      CONSTRAINT fk_attendance_logs_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );`
  );

  await migrateLegacyUserRoles(db);
}
