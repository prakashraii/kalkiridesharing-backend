import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpsertRestaurantDto } from './dto/upsert-restaurant.dto';
import { RestaurantsService } from './restaurants.service';

@ApiTags('restaurants')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurants: RestaurantsService) {}

  @Get('stats')
  stats() {
    return this.restaurants.stats();
  }

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.restaurants.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.restaurants.get(id);
  }

  @Post()
  create(@Body() dto: UpsertRestaurantDto) {
    return this.restaurants.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpsertRestaurantDto) {
    return this.restaurants.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.restaurants.remove(id);
  }
}
