import { Injectable, NotFoundException } from '@nestjs/common';
import { FoodOrderStatus, Prisma } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateOrderDto } from './dto/update-order.dto';

@Injectable()
export class FoodService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    const count = (from: Date, to?: Date, status?: FoodOrderStatus) =>
      this.prisma.foodOrder.count({
        where: {
          createdAt: to ? { gte: from, lt: to } : { gte: from },
          ...(status ? { status } : {}),
        },
      });
    const revenue = (from: Date) =>
      this.prisma.foodOrder.aggregate({
        where: { status: FoodOrderStatus.DELIVERED, createdAt: { gte: from } },
        _sum: { totalCents: true },
      });
    const [total, inProgress, delivered, cancelled, prevTotal, prevInProgress, prevDelivered, prevCancelled, todayRev, prevRev] =
      await Promise.all([
        count(today),
        count(today, undefined, FoodOrderStatus.IN_PROGRESS),
        count(today, undefined, FoodOrderStatus.DELIVERED),
        count(today, undefined, FoodOrderStatus.CANCELLED),
        count(yesterday, today),
        count(yesterday, today, FoodOrderStatus.IN_PROGRESS),
        count(yesterday, today, FoodOrderStatus.DELIVERED),
        count(yesterday, today, FoodOrderStatus.CANCELLED),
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
    const where: Prisma.FoodOrderWhereInput = {};
    if (query.search) {
      where.OR = [
        { publicId: { contains: query.search, mode: 'insensitive' } },
        { customer: { name: { contains: query.search, mode: 'insensitive' } } },
        { restaurant: { name: { contains: query.search, mode: 'insensitive' } } },
      ];
    }
    if (query.status && query.status in FoodOrderStatus) where.status = query.status as FoodOrderStatus;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.foodOrder.count({ where }),
      this.prisma.foodOrder.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { customer: true, restaurant: true },
      }),
    ]);
    return {
      data: rows.map((o, i) => ({
        sn: (page - 1) * limit + i + 1,
        id: o.id,
        publicId: o.publicId,
        customer: o.customer.name,
        restaurant: o.restaurant.name,
        itemCount: o.itemCount,
        totalCents: o.totalCents,
        paymentMethod: o.paymentMethod,
        status: o.status,
        createdAt: o.createdAt,
      })),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const order = await this.prisma.foodOrder.findUnique({
      where: { id },
      include: { customer: true, restaurant: true, driver: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async update(id: string, dto: UpdateOrderDto) {
    await this.get(id);
    return this.prisma.foodOrder.update({ where: { id }, data: dto });
  }
}
