import { IsEnum, IsOptional, IsString } from 'class-validator';
import { AccountStatus } from '@prisma/client';

export class UpsertDriverDto {
  @IsString()
  name: string;

  @IsString()
  phone: string;

  @IsString()
  vehicleType: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;
}
