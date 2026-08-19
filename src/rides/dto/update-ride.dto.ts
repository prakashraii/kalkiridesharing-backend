import { IsEnum, IsOptional } from 'class-validator';
import { RideStatus } from '@prisma/client';

export class UpdateRideDto {
  @IsOptional()
  @IsEnum(RideStatus)
  status?: RideStatus;
}
