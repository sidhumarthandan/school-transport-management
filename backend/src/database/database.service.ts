import { Injectable, OnModuleDestroy } from '@nestjs/common';
import mysql, { Pool, PoolConnection, RowDataPacket } from 'mysql2/promise';
import { pool } from '../db/pool';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool = pool;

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
