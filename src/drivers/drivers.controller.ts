import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpsertDriverDto } from './dto/upsert-driver.dto';
import { DriversService } from './drivers.service';

@ApiTags('drivers')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('drivers')
export class DriversController {
  constructor(private readonly drivers: DriversService) {}

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.drivers.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.drivers.get(id);
  }

  @Post()
  create(@Body() dto: UpsertDriverDto) {
    return this.drivers.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpsertDriverDto) {
    return this.drivers.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.drivers.remove(id);
  }
}
