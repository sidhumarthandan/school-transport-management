import { Module } from '@nestjs/common';
import { AdminStopChangeController } from './admin-stop-change.controller';
import { ParentStopChangeController } from './parent-stop-change.controller';
import { StopChangeService } from './stop-change.service';

@Module({
  controllers: [ParentStopChangeController, AdminStopChangeController],
  providers: [StopChangeService],
  exports: [StopChangeService],
})
export class StopChangeModule {}
