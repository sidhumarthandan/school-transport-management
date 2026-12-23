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

  await migrateLegacyUserRoles(db);
}
