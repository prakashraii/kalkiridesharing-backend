import { Module } from '@nestjs/common';
import { BookOrdersController } from './book-orders.controller';
import { BookOrdersService } from './book-orders.service';
import { BooksController } from './books.controller';
import { BooksService } from './books.service';

@Module({
  controllers: [BooksController, BookOrdersController],
  providers: [BooksService, BookOrdersService],
})
export class BooksModule {}
