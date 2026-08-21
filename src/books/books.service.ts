import { Injectable, NotFoundException } from '@nestjs/common';
import { BookStatus, Prisma } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertBookDto } from './dto/upsert-book.dto';

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const rows = await this.prisma.book.findMany({ select: { priceCents: true, stock: true, status: true } });
    const total = rows.length;
    const available = rows.filter((b) => b.status === BookStatus.AVAILABLE).length;
    const outOfStock = rows.filter((b) => b.status === BookStatus.OUT_OF_STOCK).length;
    const inactive = rows.filter((b) => b.status === BookStatus.INACTIVE).length;
    const catalogValue = rows.reduce((sum, b) => sum + b.priceCents * b.stock, 0);
    return {
      totalBooks: { value: total, changePct: 0 },
      available: { value: available, changePct: 0 },
      outOfStock: { value: outOfStock, changePct: 0 },
      inactive: { value: inactive, changePct: 0 },
      catalogValue: { value: catalogValue, changePct: 0 },
    };
  }

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.BookWhereInput = {};
    if (query.search) {
      where.OR = [
        { publicId: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
        { author: { contains: query.search, mode: 'insensitive' } },
        { category: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.status && query.status in BookStatus) where.status = query.status as BookStatus;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.book.count({ where }),
      this.prisma.book.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      data: rows.map((b, i) => ({
        sn: (page - 1) * limit + i + 1,
        id: b.id,
        publicId: b.publicId,
        title: b.title,
        author: b.author,
        category: b.category,
        priceCents: b.priceCents,
        stock: b.stock,
        status: b.status,
        createdAt: b.createdAt,
      })),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const book = await this.prisma.book.findUnique({ where: { id } });
    if (!book) throw new NotFoundException('Book not found');
    return book;
  }

  async create(dto: UpsertBookDto) {
    const count = await this.prisma.book.count();
    return this.prisma.book.create({
      data: {
        ...dto,
        publicId: `B-${1001 + count}`,
        status: this.resolveStatus(dto.stock, dto.status),
      },
    });
  }

  async update(id: string, dto: UpsertBookDto) {
    await this.get(id);
    return this.prisma.book.update({
      where: { id },
      data: {
        ...dto,
        status: this.resolveStatus(dto.stock, dto.status),
      },
    });
  }

  async remove(id: string) {
    await this.get(id);
    await this.prisma.book.delete({ where: { id } });
    return { success: true };
  }

  private resolveStatus(stock: number, status?: BookStatus): BookStatus {
    if (status === BookStatus.INACTIVE) return BookStatus.INACTIVE;
    if (stock <= 0) return BookStatus.OUT_OF_STOCK;
    if (status === BookStatus.OUT_OF_STOCK) return BookStatus.AVAILABLE;
    return status ?? BookStatus.AVAILABLE;
  }
}
