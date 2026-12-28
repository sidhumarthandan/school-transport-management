import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AdminModule } from './admin/admin.module';
import { AttendanceModule } from './attendance/attendance.module';
import { AuthModule } from './auth/auth.module';
import { ConsentModule } from './consent/consent.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { HomeModule } from './home/home.module';
import { LeaveRequestsModule } from './leave-requests/leave-requests.module';
import { MailModule } from './mail/mail.module';
import { NotificationsModule } from './notifications/notifications.module';
import { StopChangeModule } from './stop-change/stop-change.module';
import { TrackingModule } from './tracking/tracking.module';
import { TransportModule } from './transport/transport.module';

@Module({
  imports: [
    DatabaseModule,
    MailModule,
    AuthModule,
    HomeModule,
    AdminModule,
    TransportModule,
    TrackingModule,
    ConsentModule,
    LeaveRequestsModule,
    StopChangeModule,
    NotificationsModule,
    AttendanceModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule {}
