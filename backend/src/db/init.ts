import fs from 'fs';
import path from 'path';
import mysql, { RowDataPacket } from 'mysql2/promise';
import dotenv from 'dotenv';
import { ensureSchemaUpgrades } from './migrations';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function ensureColumn(
  connection: mysql.Connection,
  dbName: string,
  tableName: string,
  columnName: string,
  columnDefinition: string
): Promise<void> {
  const [rows] = await connection.query<mysql.RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [dbName, tableName, columnName]
  );

  const exists = Number(rows[0]?.cnt || 0) > 0;
  if (!exists) {
    await connection.query(
      `ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDefinition};`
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
async function migrateUserRolesToSingleRole(
  connection: mysql.Connection,
  dbName: string
): Promise<void> {
  const [tables] = await connection.query<mysql.RowDataPacket[]>(
    `SELECT COUNT(*) AS cnt
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'user_roles'`,
    [dbName]
  );

  if (Number(tables[0]?.cnt || 0) > 0) {
    await connection.query(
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
    await connection.query('DROP TABLE IF EXISTS user_roles');
  }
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
  await ensureColumn(
    connection,
    dbName,
    'users',
    'role',
    "ENUM('admin', 'driver', 'attendant', 'parent') NOT NULL DEFAULT 'parent' AFTER `phone`"
  );
  await ensureColumn(
    connection,
    dbName,
    'users',
    'must_change_password',
    'TINYINT(1) NOT NULL DEFAULT 0 AFTER `password_hash`'
  );
  await ensureColumn(
    connection,
    dbName,
    'users',
    'is_super_admin',
    'TINYINT(1) NOT NULL DEFAULT 0 AFTER `must_change_password`'
  );
  await ensureColumn(
    connection,
    dbName,
    'users',
    'created_by',
    'INT NULL AFTER `is_super_admin`'
  );
  await ensureColumn(
    connection,
    dbName,
    'password_resets',
    'purpose',
    "ENUM('password_reset', 'first_login') NOT NULL DEFAULT 'password_reset' AFTER `reset_code`"
  );

  await migrateUserRolesToSingleRole(connection, dbName);
  await ensureSchemaUpgrades(connection);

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
