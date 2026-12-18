import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import mysql, { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool = pool;

  private async ensureColumn(
    tableName: string,
    columnName: string,
    columnDefinition: string
  ): Promise<void> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
      [tableName, columnName]
    );
    const exists = Number(rows[0]?.cnt || 0) > 0;
    if (!exists) {
      await this.pool.query(
        `ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${columnDefinition};`
      );
    }
  }

  private async migrateUserRolesToSingleRole(): Promise<void> {
    const [tables] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'user_roles'`
    );

    if (Number(tables[0]?.cnt || 0) > 0) {
      await this.pool.query(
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
      await this.pool.query('DROP TABLE IF EXISTS user_roles');
    }
  }

  async onModuleInit(): Promise<void> {
    await this.ensureColumn(
      'users',
      'role',
      "ENUM('admin', 'driver', 'attendant', 'parent') NOT NULL DEFAULT 'parent' AFTER `phone`"
    );
    await this.ensureColumn(
      'users',
      'must_change_password',
      'TINYINT(1) NOT NULL DEFAULT 0 AFTER `password_hash`'
    );
    await this.ensureColumn(
      'users',
      'is_super_admin',
      'TINYINT(1) NOT NULL DEFAULT 0 AFTER `must_change_password`'
    );
    await this.ensureColumn('users', 'created_by', 'INT NULL AFTER `is_super_admin`');
    await this.ensureColumn(
      'password_resets',
      'purpose',
      "ENUM('password_reset', 'first_login') NOT NULL DEFAULT 'password_reset' AFTER `reset_code`"
    );
    await this.migrateUserRolesToSingleRole();
  }

  async query<T extends RowDataPacket[]>(sql: string, params?: unknown[]): Promise<T> {
    const [rows] = await this.pool.query<T>(sql, params);
    return rows;
  }

  async execute(sql: string, params?: unknown[]): Promise<mysql.ResultSetHeader> {
    const [result] = await this.pool.query<mysql.ResultSetHeader>(sql, params);
    return result;
  }

  async getConnection(): Promise<PoolConnection> {
    return this.pool.getConnection();
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
