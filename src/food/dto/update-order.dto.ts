import { IsEnum, IsOptional } from 'class-validator';
import { FoodOrderStatus } from '@prisma/client';

export class UpdateOrderDto {
  @IsOptional()
  @IsEnum(FoodOrderStatus)
  status?: FoodOrderStatus;
}
