import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import mysql, { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor(private readonly configService: ConfigService) {
    const databaseUrl = this.configService.get<string>('DATABASE_URL');

    if (databaseUrl) {
      this.pool = mysql.createPool({
        uri: databaseUrl,
        waitForConnections: true,
        connectionLimit: 10,
        multipleStatements: true,
      });
    } else {
      this.pool = mysql.createPool({
        host: this.configService.get<string>('DB_HOST') || 'localhost',
        port: Number(this.configService.get<string>('DB_PORT') || 3306),
        user: this.configService.get<string>('DB_USER') || 'root',
        password: this.configService.get<string>('DB_PASSWORD') || '',
        database: this.configService.get<string>('DB_NAME') || 'school_transport_db',
        waitForConnections: true,
        connectionLimit: 10,
        multipleStatements: true,
      });
    }
  }

  async query<T extends RowDataPacket[] | ResultSetHeader = RowDataPacket[]>(
    sql: string,
    params: unknown[] = []
  ): Promise<T> {
    const [rows] = await this.pool.query<T>(sql, params);
    return rows;
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
