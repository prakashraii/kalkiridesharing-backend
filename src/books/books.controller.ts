import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BooksService } from './books.service';
import { UpsertBookDto } from './dto/upsert-book.dto';

@ApiTags('books')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('books')
export class BooksController {
  constructor(private readonly books: BooksService) {}

  @Get('stats')
  stats() {
    return this.books.stats();
  }

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.books.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.books.get(id);
  }

  @Post()
  create(@Body() dto: UpsertBookDto) {
    return this.books.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpsertBookDto) {
    return this.books.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.books.remove(id);
  }
}
