import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { API_MESSAGES } from '../../../common/constants/api.constants';

export class ChildIdParamDto {
  @Type(() => Number)
  @IsInt({ message: API_MESSAGES.INVALID_CHILD_ID })
  @Min(1, { message: API_MESSAGES.INVALID_CHILD_ID })
  childId!: number;
}

export class TripQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: API_MESSAGES.INVALID_TRIP_ID })
  @Min(1, { message: API_MESSAGES.INVALID_TRIP_ID })
  tripId?: number;
}
