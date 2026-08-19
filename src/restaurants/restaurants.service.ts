import { Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus, FoodOrderStatus, Prisma } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertRestaurantDto } from './dto/upsert-restaurant.dto';

@Injectable()
export class RestaurantsService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const [total, active, inactive, suspended, revenue] = await Promise.all([
      this.prisma.restaurant.count(),
      this.prisma.restaurant.count({ where: { status: AccountStatus.ACTIVE } }),
      this.prisma.restaurant.count({ where: { status: AccountStatus.INACTIVE } }),
      this.prisma.restaurant.count({ where: { status: AccountStatus.SUSPENDED } }),
      this.prisma.foodOrder.aggregate({
        where: { status: FoodOrderStatus.DELIVERED },
        _sum: { totalCents: true },
      }),
    ]);
    return {
      totalRestaurants: { value: total, changePct: -10 },
      active: { value: active, changePct: -10 },
      inactive: { value: inactive, changePct: -10 },
      suspended: { value: suspended, changePct: -10 },
      earnings: { value: revenue._sum.totalCents ?? 0, changePct: -10 },
    };
  }

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.RestaurantWhereInput = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { location: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.status && query.status in AccountStatus) where.status = query.status as AccountStatus;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.restaurant.count({ where }),
      this.prisma.restaurant.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { orders: true } },
          orders: { where: { status: FoodOrderStatus.DELIVERED }, select: { totalCents: true } },
        },
      }),
    ]);
    return {
      data: rows.map((r, i) => ({
        sn: (page - 1) * limit + i + 1,
        id: r.id,
        name: r.name,
        location: r.location,
        menuItemCount: r.menuItemCount,
        orderCount: r._count.orders,
        earningCents: r.orders.reduce((s, o) => s + o.totalCents, 0),
        joinedAt: r.joinedAt,
        status: r.status,
      })),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const restaurant = await this.prisma.restaurant.findUnique({ where: { id } });
    if (!restaurant) throw new NotFoundException('Restaurant not found');
    return restaurant;
  }

  async create(dto: UpsertRestaurantDto) {
    return this.prisma.restaurant.create({ data: dto });
  }

  async update(id: string, dto: UpsertRestaurantDto) {
    await this.get(id);
    return this.prisma.restaurant.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.get(id);
    await this.prisma.restaurant.delete({ where: { id } });
    return { success: true };
  }
}
