import { IsEnum, IsOptional } from 'class-validator';
import { BookOrderStatus } from '@prisma/client';

export class UpdateBookOrderDto {
  @IsOptional()
  @IsEnum(BookOrderStatus)
  status?: BookOrderStatus;
}
