import fs from 'fs';
import path from 'path';
import mysql, { RowDataPacket } from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

interface ColumnMigration {
  table: string;
  column: string;
  definition: string;
}

const TRACKING_COLUMN_MIGRATIONS: ColumnMigration[] = [
  { table: 'vehicles', column: 'latitude', definition: 'DECIMAL(10, 7) NULL' },
  { table: 'vehicles', column: 'longitude', definition: 'DECIMAL(10, 7) NULL' },
  { table: 'vehicles', column: 'speed_kmph', definition: 'DECIMAL(5, 2) NOT NULL DEFAULT 0' },
  { table: 'vehicles', column: 'heading', definition: 'DECIMAL(5, 2) NOT NULL DEFAULT 0' },
  { table: 'route_stops', column: 'landmark', definition: 'VARCHAR(160) NULL' },
  { table: 'route_stops', column: 'latitude', definition: 'DECIMAL(10, 7) NULL' },
  { table: 'route_stops', column: 'longitude', definition: 'DECIMAL(10, 7) NULL' },
];

const SEED_STOP_COORDINATES = [
  { name: 'Thirumangalam Metro Stop', landmark: 'Near Metro Gate B', lat: 13.0853, lng: 80.2016 },
  { name: 'Anna Nagar Tower Park', landmark: 'Opposite Main Park Gate', lat: 13.0869, lng: 80.2102 },
  { name: 'Shanthi Colony Gate', landmark: 'Signal Junction', lat: 13.0836, lng: 80.2179 },
  { name: 'Greenfield Main Campus', landmark: 'School Gate 2', lat: 13.0815, lng: 80.2264 },
  { name: 'Kilpauk Garden Road', landmark: 'Near Signal Arch', lat: 13.0812, lng: 80.2395 },
];

async function ensureColumnsExist(
  connection: mysql.Connection,
  dbName: string,
  migrations: ColumnMigration[]
): Promise<void> {
  for (const m of migrations) {
    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
      [dbName, m.table, m.column]
    );
    if (rows.length === 0) {
      await connection.query(
        `ALTER TABLE \`${m.table}\` ADD COLUMN \`${m.column}\` ${m.definition};`
      );
    }
  }
}

async function backfillStopCoordinates(connection: mysql.Connection): Promise<void> {
  for (const stop of SEED_STOP_COORDINATES) {
    await connection.query(
      `UPDATE route_stops
       SET landmark = COALESCE(landmark, ?),
           latitude = COALESCE(latitude, ?),
           longitude = COALESCE(longitude, ?)
       WHERE name = ?`,
      [stop.landmark, stop.lat, stop.lng, stop.name]
    );
  }
}

function resolveDbConfig() {
  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl) {
    const parsed = new URL(databaseUrl);
    return {
      host: parsed.hostname || 'localhost',
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username || 'root'),
      password: decodeURIComponent(parsed.password || ''),
      dbName: parsed.pathname.replace(/^\//, '') || 'school_transport_db',
    };
  }

  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    dbName: process.env.DB_NAME || 'school_transport_db',
  };
}

export async function initializeDatabase(): Promise<void> {
  const { host, port, user, password, dbName } = resolveDbConfig();

  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true,
  });

  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
  );
  await connection.query(`USE \`${dbName}\`;`);

  const schemaSql = fs.readFileSync(path.resolve(__dirname, 'schema.sql'), 'utf8');
  await connection.query(schemaSql);
  await ensureColumnsExist(connection, dbName, TRACKING_COLUMN_MIGRATIONS);
  await backfillStopCoordinates(connection);
  await connection.query(
    `ALTER TABLE users
       ADD COLUMN IF NOT EXISTS must_change_password TINYINT(1) NOT NULL DEFAULT 0 AFTER password_hash,
       ADD COLUMN IF NOT EXISTS created_by INT NULL AFTER must_change_password;`
  );
  await connection.query(
    `ALTER TABLE password_resets
       ADD COLUMN IF NOT EXISTS purpose ENUM('password_reset', 'first_login') NOT NULL DEFAULT 'password_reset' AFTER reset_code;`
  );
  await connection.end();

  console.log(`Database "${dbName}" and tables initialized successfully.`);
}

if (require.main === module) {
  initializeDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Database initialization failed:', error);
      process.exit(1);
    });
}
