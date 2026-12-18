import { Controller, Get, InternalServerErrorException } from '@nestjs/common';
import { DatabaseService } from './database/database.service';

@Controller('health')
export class HealthController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async check() {
    try {
      await this.db.query('SELECT 1');
      return { status: 'ok', database: 'connected' };
    } catch (error) {
      throw new InternalServerErrorException({
        status: 'error',
        database: 'disconnected',
        detail: String(error),
      });
    }
  }
}
