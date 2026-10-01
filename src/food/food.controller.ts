import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpdateOrderDto } from './dto/update-order.dto';
import { FoodService } from './food.service';

@ApiTags('food')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('food')
export class FoodController {
  constructor(private readonly food: FoodService) {}

  @Get('stats')
  stats() {
    return this.food.stats();
  }

  @Get('orders')
  list(@Query() query: PaginationQueryDto) {
    return this.food.list(query);
  }

  @Get('orders/:id')
  get(@Param('id') id: string) {
    return this.food.get(id);
  }

  @Patch('orders/:id')
  update(@Param('id') id: string, @Body() dto: UpdateOrderDto) {
    return this.food.update(id, dto);
  }
}
