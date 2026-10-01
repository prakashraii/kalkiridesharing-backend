import { Injectable, NotFoundException } from '@nestjs/common';
import { BookOrderStatus, Prisma } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateBookOrderDto } from './dto/update-book-order.dto';

@Injectable()
export class BookOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const count = (from: Date, to?: Date, status?: BookOrderStatus) =>
      this.prisma.bookOrder.count({
        where: {
          createdAt: to ? { gte: from, lt: to } : { gte: from },
          ...(status ? { status } : {}),
        },
      });
    const revenue = (from: Date) =>
      this.prisma.bookOrder.aggregate({
        where: { status: BookOrderStatus.DELIVERED, createdAt: { gte: from } },
        _sum: { totalCents: true },
      });
    const [total, inProgress, delivered, cancelled, prevTotal, prevInProgress, prevDelivered, prevCancelled, todayRev, prevRev] =
      await Promise.all([
        count(today),
        count(today, undefined, BookOrderStatus.IN_PROGRESS),
        count(today, undefined, BookOrderStatus.DELIVERED),
        count(today, undefined, BookOrderStatus.CANCELLED),
        count(yesterday, today),
        count(yesterday, today, BookOrderStatus.IN_PROGRESS),
        count(yesterday, today, BookOrderStatus.DELIVERED),
        count(yesterday, today, BookOrderStatus.CANCELLED),
        revenue(today),
        revenue(yesterday),
      ]);
    const pct = (n: number, p: number) => (!p ? (n ? 100 : 0) : Math.round(((n - p) / p) * 100));
    return {
      totalOrdersToday: { value: total, changePct: pct(total, prevTotal) },
      inProgress: { value: inProgress, changePct: pct(inProgress, prevInProgress) },
      delivered: { value: delivered, changePct: pct(delivered, prevDelivered) },
      cancelled: { value: cancelled, changePct: pct(cancelled, prevCancelled) },
      revenue: {
        value: todayRev._sum.totalCents ?? 0,
        changePct: pct(todayRev._sum.totalCents ?? 0, prevRev._sum.totalCents ?? 0),
      },
    };
  }

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.BookOrderWhereInput = {};
    if (query.search) {
      where.OR = [
        { publicId: { contains: query.search, mode: 'insensitive' } },
        { customer: { name: { contains: query.search, mode: 'insensitive' } } },
        { book: { title: { contains: query.search, mode: 'insensitive' } } },
      ];
    }
    if (query.status && query.status in BookOrderStatus) where.status = query.status as BookOrderStatus;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.bookOrder.count({ where }),
      this.prisma.bookOrder.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { customer: true, book: true },
      }),
    ]);
    return {
      data: rows.map((o, i) => ({
        sn: (page - 1) * limit + i + 1,
        id: o.id,
        publicId: o.publicId,
        customer: o.customer.name,
        book: o.book.title,
        quantity: o.quantity,
        totalCents: o.totalCents,
        paymentMethod: o.paymentMethod,
        status: o.status,
        createdAt: o.createdAt,
      })),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const order = await this.prisma.bookOrder.findUnique({
      where: { id },
      include: { customer: true, book: true, driver: true },
    });
    if (!order) throw new NotFoundException('Book order not found');
    return order;
  }

  async update(id: string, dto: UpdateBookOrderDto) {
    await this.get(id);
    return this.prisma.bookOrder.update({ where: { id }, data: dto });
  }
}
