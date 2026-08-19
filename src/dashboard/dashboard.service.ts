import { Injectable } from '@nestjs/common';
import { FoodOrderStatus, RideStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async summary(period = 'today') {
    const cacheKey = `dashboard:summary:${period}`;
    const cached = await this.redis.getJson<Record<string, unknown>>(cacheKey);
    if (cached) return cached;

    const { from, previousFrom } = this.range(period);

    const [
      revenueNow,
      revenuePrev,
      activeDrivers,
      activeDriversPrev,
      activeUsers,
      activeUsersPrev,
      rentalVehicles,
      rentalVehiclesPrev,
      subscriptions,
      subscriptionsPrev,
      rideActivity,
      alerts,
      topRideDrivers,
      topDeliveryDrivers,
      mapPoints,
      revenueSeries,
    ] = await Promise.all([
      this.revenueSince(from),
      this.revenueSince(previousFrom, from),
      this.prisma.driver.count({ where: { status: 'ACTIVE' } }),
      this.prisma.driver.count({ where: { status: 'ACTIVE', createdAt: { lt: from } } }),
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { status: 'ACTIVE', createdAt: { lt: from } } }),
      this.prisma.rentalVehicle.count(),
      this.prisma.rentalVehicle.count({ where: { createdAt: { lt: from } } }),
      this.prisma.subscription.count({ where: { active: true } }),
      this.prisma.subscription.count({ where: { active: true, createdAt: { lt: from } } }),
      this.prisma.ride.groupBy({ by: ['status'], where: { createdAt: { gte: from } }, _count: true }),
      this.prisma.alert.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
      this.topDrivers('rides', from),
      this.topDrivers('delivery', from),
      this.prisma.driverLocation.findMany({
        include: { driver: { select: { id: true, name: true, publicId: true } } },
      }),
      this.hourlyRevenue(from),
    ]);

    const payload = {
      kpis: {
        totalRevenue: {
          value: revenueNow,
          changePct: this.pct(revenueNow, revenuePrev),
        },
        activeRiders: {
          value: activeDrivers,
          changePct: this.pct(activeDrivers, activeDriversPrev),
        },
        activeUsers: {
          value: activeUsers,
          changePct: this.pct(activeUsers, activeUsersPrev),
        },
        rentalVehicles: {
          value: rentalVehicles,
          changePct: this.pct(rentalVehicles, rentalVehiclesPrev),
        },
        subscriptions: {
          value: subscriptions,
          changePct: this.pct(subscriptions, subscriptionsPrev),
        },
      },
      revenueSeries,
      rideActivity: {
        cancelled: this.countStatus(rideActivity, RideStatus.CANCELLED),
        scheduled: this.countStatus(rideActivity, RideStatus.SCHEDULED),
        inProgress: this.countStatus(rideActivity, RideStatus.IN_PROGRESS),
        completed: this.countStatus(rideActivity, RideStatus.COMPLETED),
      },
      alerts,
      topRideDrivers,
      topDeliveryDrivers,
      mapPoints: mapPoints.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        label: p.label,
        activity: p.activity,
        driver: p.driver,
      })),
    };

    await this.redis.setJson(cacheKey, payload, 60);
    return payload;
  }

  private range(period: string) {
    const now = new Date();
    const from = new Date(now);
    if (period === 'week') from.setDate(now.getDate() - 7);
    else if (period === 'month') from.setMonth(now.getMonth() - 1);
    else from.setHours(0, 0, 0, 0);
    const span = now.getTime() - from.getTime();
    return { from, previousFrom: new Date(from.getTime() - span) };
  }

  private async revenueSince(from: Date, to?: Date) {
    const createdAt = to ? { gte: from, lt: to } : { gte: from };
    const [rides, orders, rentals] = await Promise.all([
      this.prisma.ride.aggregate({
        where: { status: RideStatus.COMPLETED, createdAt },
        _sum: { fareCents: true },
      }),
      this.prisma.foodOrder.aggregate({
        where: { status: FoodOrderStatus.DELIVERED, createdAt },
        _sum: { totalCents: true },
      }),
      this.prisma.rentalBooking.aggregate({
        where: { createdAt },
        _sum: { fareCents: true },
      }),
    ]);
    return (rides._sum.fareCents ?? 0) + (orders._sum.totalCents ?? 0) + (rentals._sum.fareCents ?? 0);
  }

  private async hourlyRevenue(from: Date) {
    const rides = await this.prisma.ride.findMany({
      where: { status: RideStatus.COMPLETED, createdAt: { gte: from } },
      select: { fareCents: true, createdAt: true },
    });
    const orders = await this.prisma.foodOrder.findMany({
      where: { status: FoodOrderStatus.DELIVERED, createdAt: { gte: from } },
      select: { totalCents: true, createdAt: true },
    });
    const buckets = new Map<string, number>();
    const hours = ['6:00 AM', '10:00 AM', '2:00 PM', '6:00 PM', '10:00 PM', '2:00 AM'];
    hours.forEach((h) => buckets.set(h, 0));
    const bucketFor = (d: Date) => {
      const h = d.getHours();
      if (h >= 4 && h < 8) return '6:00 AM';
      if (h >= 8 && h < 12) return '10:00 AM';
      if (h >= 12 && h < 16) return '2:00 PM';
      if (h >= 16 && h < 20) return '6:00 PM';
      if (h >= 20 && h < 24) return '10:00 PM';
      return '2:00 AM';
    };
    for (const r of rides) buckets.set(bucketFor(r.createdAt), (buckets.get(bucketFor(r.createdAt)) ?? 0) + r.fareCents);
    for (const o of orders)
      buckets.set(bucketFor(o.createdAt), (buckets.get(bucketFor(o.createdAt)) ?? 0) + o.totalCents);
    return hours.map((label) => ({ label, value: buckets.get(label) ?? 0 }));
  }

  private async topDrivers(kind: 'rides' | 'delivery', from: Date) {
    if (kind === 'rides') {
      const groups = await this.prisma.ride.groupBy({
        by: ['driverId'],
        where: { driverId: { not: null }, createdAt: { gte: from }, status: RideStatus.COMPLETED },
        _count: true,
        _sum: { fareCents: true },
        orderBy: { _count: { driverId: 'desc' } },
        take: 5,
      });
      const ids = groups.map((g) => g.driverId!).filter(Boolean);
      const drivers = await this.prisma.driver.findMany({ where: { id: { in: ids } } });
      const map = new Map(drivers.map((d) => [d.id, d]));
      return groups.map((g) => ({
        id: g.driverId,
        name: map.get(g.driverId!)?.name,
        publicId: map.get(g.driverId!)?.publicId,
        trips: g._count,
        earningsCents: g._sum.fareCents ?? 0,
      }));
    }
    const groups = await this.prisma.foodOrder.groupBy({
      by: ['driverId'],
      where: { driverId: { not: null }, createdAt: { gte: from }, status: FoodOrderStatus.DELIVERED },
      _count: true,
      _sum: { totalCents: true },
      orderBy: { _count: { driverId: 'desc' } },
      take: 5,
    });
    const ids = groups.map((g) => g.driverId!).filter(Boolean);
    const drivers = await this.prisma.driver.findMany({ where: { id: { in: ids } } });
    const map = new Map(drivers.map((d) => [d.id, d]));
    return groups.map((g) => ({
      id: g.driverId,
      name: map.get(g.driverId!)?.name,
      publicId: map.get(g.driverId!)?.publicId,
      trips: g._count,
      earningsCents: g._sum.totalCents ?? 0,
    }));
  }

  private pct(now: number, prev: number) {
    if (!prev) return now ? 100 : 0;
    return Math.round(((now - prev) / prev) * 100);
  }

  private countStatus(rows: { status: RideStatus; _count: number }[], status: RideStatus) {
    return rows.find((r) => r.status === status)?._count ?? 0;
  }
}
