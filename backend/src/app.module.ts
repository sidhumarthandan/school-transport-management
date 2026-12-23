import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { HomeModule } from './home/home.module';
import { MailModule } from './mail/mail.module';
import { TransportModule } from './transport/transport.module';

@Module({
  imports: [DatabaseModule, MailModule, AuthModule, HomeModule, AdminModule, TransportModule],
  controllers: [HealthController],
})
export class AppModule {}
