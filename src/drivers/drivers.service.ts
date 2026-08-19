import { Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus, FoodOrderStatus, Prisma, RideStatus } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertDriverDto } from './dto/upsert-driver.dto';

@Injectable()
export class DriversService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.DriverWhereInput = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { publicId: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search } },
      ];
    }
    if (query.status && query.status in AccountStatus) {
      where.status = query.status as AccountStatus;
    }
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.driver.count({ where }),
      this.prisma.driver.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { rides: true, deliveries: true } },
          rides: { where: { status: RideStatus.COMPLETED }, select: { fareCents: true } },
          deliveries: { where: { status: FoodOrderStatus.DELIVERED }, select: { totalCents: true } },
        },
      }),
    ]);
    return {
      data: rows.map((d, i) => ({
        sn: (page - 1) * limit + i + 1,
        id: d.id,
        name: d.name,
        publicId: d.publicId,
        phone: d.phone,
        vehicleType: d.vehicleType,
        status: d.status,
        totalRides: d._count.rides,
        totalDeliveries: d._count.deliveries,
        earningsCents:
          d.rides.reduce((s, r) => s + r.fareCents, 0) +
          d.deliveries.reduce((s, o) => s + o.totalCents, 0),
      })),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const driver = await this.prisma.driver.findUnique({ where: { id } });
    if (!driver) throw new NotFoundException('Driver not found');
    return driver;
  }

  async create(dto: UpsertDriverDto) {
    const count = await this.prisma.driver.count();
    return this.prisma.driver.create({
      data: { ...dto, publicId: String(290900 + count + 1) },
    });
  }

  async update(id: string, dto: UpsertDriverDto) {
    await this.get(id);
    return this.prisma.driver.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.get(id);
    await this.prisma.driver.delete({ where: { id } });
    return { success: true };
  }
}
