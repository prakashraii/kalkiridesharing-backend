import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BookOrdersService } from './book-orders.service';
import { UpdateBookOrderDto } from './dto/update-book-order.dto';

@ApiTags('book-orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('book-orders')
export class BookOrdersController {
  constructor(private readonly orders: BookOrdersService) {}

  @Get('stats')
  stats() {
    return this.orders.stats();
  }

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.orders.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.orders.get(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateBookOrderDto) {
    return this.orders.update(id, dto);
  }
}
