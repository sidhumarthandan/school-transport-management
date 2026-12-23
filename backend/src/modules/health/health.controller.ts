import { Controller, Get, HttpException, HttpStatus } from '@nestjs/common';
import { API_MESSAGES, API_ROUTES } from '../../common/constants/api.constants';
import { Public } from '../../common/decorators/public.decorator';
import { SkipResponseWrap } from '../../common/decorators/skip-response-wrap.decorator';
import { DatabaseService } from '../../database/database.service';

@Controller(API_ROUTES.HEALTH)
export class HealthController {
  constructor(private readonly db: DatabaseService) {}

  @Public()
  @SkipResponseWrap()
  @Get()
  async checkHealth() {
    try {
      await this.db.query('SELECT 1');
      return {
        status: API_MESSAGES.HEALTH_OK,
        database: API_MESSAGES.DB_CONNECTED,
      };
    } catch (error) {
      throw new HttpException(
        {
          preserveRawBody: true,
          status: API_MESSAGES.HEALTH_ERROR,
          database: API_MESSAGES.DB_DISCONNECTED,
          detail: String(error),
        },
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}
