import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RideStatus } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateRideDto } from './dto/update-ride.dto';

@Injectable()
export class RidesService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const count = (from: Date, to?: Date, status?: RideStatus) =>
      this.prisma.ride.count({
        where: {
          createdAt: to ? { gte: from, lt: to } : { gte: from },
          ...(status ? { status } : {}),
        },
      });

    const [total, completed, ongoing, scheduled, cancelled, prevTotal, prevCompleted, prevOngoing, prevScheduled, prevCancelled] =
      await Promise.all([
        count(today),
        count(today, undefined, RideStatus.COMPLETED),
        count(today, undefined, RideStatus.IN_PROGRESS),
        count(today, undefined, RideStatus.SCHEDULED),
        count(today, undefined, RideStatus.CANCELLED),
        count(yesterday, today),
        count(yesterday, today, RideStatus.COMPLETED),
        count(yesterday, today, RideStatus.IN_PROGRESS),
        count(yesterday, today, RideStatus.SCHEDULED),
        count(yesterday, today, RideStatus.CANCELLED),
      ]);

    const pct = (n: number, p: number) => (!p ? (n ? 100 : 0) : Math.round(((n - p) / p) * 100));
    return {
      totalRidesToday: { value: total, changePct: pct(total, prevTotal) },
      completed: { value: completed, changePct: pct(completed, prevCompleted) },
      ongoing: { value: ongoing, changePct: pct(ongoing, prevOngoing) },
      scheduled: { value: scheduled, changePct: pct(scheduled, prevScheduled) },
      cancelled: { value: cancelled, changePct: pct(cancelled, prevCancelled) },
    };
  }

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.RideWhereInput = {};
    if (query.search) {
      where.OR = [
        { publicId: { contains: query.search, mode: 'insensitive' } },
        { pickup: { contains: query.search, mode: 'insensitive' } },
        { dropoff: { contains: query.search, mode: 'insensitive' } },
        { driver: { name: { contains: query.search, mode: 'insensitive' } } },
        { rider: { name: { contains: query.search, mode: 'insensitive' } } },
      ];
    }
    if (query.status && query.status in RideStatus) where.status = query.status as RideStatus;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.ride.count({ where }),
      this.prisma.ride.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { driver: true, rider: true },
      }),
    ]);
    return {
      data: rows.map((r, i) => ({
        sn: (page - 1) * limit + i + 1,
        id: r.id,
        publicId: r.publicId,
        driverId: r.driver?.publicId,
        driver: r.driver?.name,
        rider: r.rider.name,
        route: `${r.pickup} → ${r.dropoff}`,
        pickup: r.pickup,
        dropoff: r.dropoff,
        fareCents: r.fareCents,
        status: r.status,
        time: r.startedAt ?? r.createdAt,
      })),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const ride = await this.prisma.ride.findUnique({
      where: { id },
      include: { driver: true, rider: true },
    });
    if (!ride) throw new NotFoundException('Ride not found');
    return ride;
  }

  async update(id: string, dto: UpdateRideDto) {
    await this.get(id);
    return this.prisma.ride.update({ where: { id }, data: dto });
  }
}
