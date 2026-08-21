import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { BookStatus } from '@prisma/client';

export class UpsertBookDto {
  @IsString()
  title: string;

  @IsString()
  author: string;

  @IsString()
  category: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceCents: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  stock: number;

  @IsOptional()
  @IsEnum(BookStatus)
  status?: BookStatus;
}
