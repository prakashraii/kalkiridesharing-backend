import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpsertVehicleDto } from './dto/upsert-vehicle.dto';
import { RentalsService } from './rentals.service';

@ApiTags('rentals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('rentals')
export class RentalsController {
  constructor(private readonly rentals: RentalsService) {}

  @Get('stats')
  stats() {
    return this.rentals.stats();
  }

  @Get('vehicles')
  list(@Query() query: PaginationQueryDto) {
    return this.rentals.list(query);
  }

  @Get('vehicles/:id')
  get(@Param('id') id: string) {
    return this.rentals.get(id);
  }

  @Post('vehicles')
  create(@Body() dto: UpsertVehicleDto) {
    return this.rentals.create(dto);
  }

  @Patch('vehicles/:id')
  update(@Param('id') id: string, @Body() dto: UpsertVehicleDto) {
    return this.rentals.update(id, dto);
  }

  @Delete('vehicles/:id')
  remove(@Param('id') id: string) {
    return this.rentals.remove(id);
  }
}
