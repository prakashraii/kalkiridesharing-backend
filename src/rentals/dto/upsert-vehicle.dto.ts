import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { VehicleStatus } from '@prisma/client';

export class UpsertVehicleDto {
  @IsString()
  name: string;

  @IsString()
  type: string;

  @IsString()
  ownerName: string;

  @IsString()
  regNumber: string;

  @IsInt()
  @Min(0)
  rateCents: number;

  @IsOptional()
  @IsEnum(VehicleStatus)
  status?: VehicleStatus;
}
