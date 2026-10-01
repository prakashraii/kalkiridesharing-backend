import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { AccountStatus } from '@prisma/client';

export class UpsertRestaurantDto {
  @IsString()
  name: string;

  @IsString()
  location: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  menuItemCount?: number;

  @IsOptional()
  @IsEnum(AccountStatus)
  status?: AccountStatus;
}
