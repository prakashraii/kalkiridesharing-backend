import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WalletService } from './wallet.service';

@ApiTags('wallet')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletController {
  constructor(private readonly wallet: WalletService) {}

  @Get('stats')
  stats() {
    return this.wallet.stats();
  }

  @Get('transactions')
  list(@Query() query: PaginationQueryDto) {
    return this.wallet.list(query);
  }

  @Get('transactions/:id')
  get(@Param('id') id: string) {
    return this.wallet.get(id);
  }
}
