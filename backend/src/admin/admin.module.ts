import { Module } from '@nestjs/common';
import { AdminDriversController } from './admin-drivers.controller';
import { AdminDriversService } from './admin-drivers.service';
import { AdminTransportController } from './admin-transport.controller';
import { AdminTransportService } from './admin-transport.service';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  controllers: [AdminController, AdminTransportController, AdminDriversController],
  providers: [AdminService, AdminTransportService, AdminDriversService],
})
export class AdminModule {}
