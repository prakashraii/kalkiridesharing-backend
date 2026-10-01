import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { UpdateRideDto } from './dto/update-ride.dto';
import { RidesService } from './rides.service';

@ApiTags('rides')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('rides')
export class RidesController {
  constructor(private readonly rides: RidesService) {}

  @Get('stats')
  stats() {
    return this.rides.stats();
  }

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.rides.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.rides.get(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateRideDto) {
    return this.rides.update(id, dto);
  }
}
