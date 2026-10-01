import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, VehicleStatus } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertVehicleDto } from './dto/upsert-vehicle.dto';

@Injectable()
export class RentalsService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const [total, available, rented, maintenance, monthlyRevenue] = await Promise.all([
      this.prisma.rentalVehicle.count(),
      this.prisma.rentalVehicle.count({ where: { status: VehicleStatus.AVAILABLE } }),
      this.prisma.rentalVehicle.count({ where: { status: VehicleStatus.RENTED } }),
      this.prisma.rentalVehicle.count({ where: { status: VehicleStatus.MAINTENANCE } }),
      this.prisma.rentalBooking.aggregate({
        where: { createdAt: { gte: monthStart } },
        _sum: { fareCents: true },
      }),
    ]);
    return {
      totalVehicles: { value: total, changePct: -10 },
      availableNow: { value: available, changePct: -10 },
      activeRentals: { value: rented, changePct: -10 },
      underMaintenance: { value: maintenance, changePct: -10 },
      monthlyRevenue: { value: monthlyRevenue._sum.fareCents ?? 0, changePct: -10 },
    };
  }

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.RentalVehicleWhereInput = {};
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { publicId: { contains: query.search, mode: 'insensitive' } },
        { ownerName: { contains: query.search, mode: 'insensitive' } },
        { regNumber: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.status && query.status in VehicleStatus) where.status = query.status as VehicleStatus;
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.rentalVehicle.count({ where }),
      this.prisma.rentalVehicle.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      data: rows.map((v, i) => ({
        sn: (page - 1) * limit + i + 1,
        ...v,
      })),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const vehicle = await this.prisma.rentalVehicle.findUnique({ where: { id } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    return vehicle;
  }

  async create(dto: UpsertVehicleDto) {
    const count = await this.prisma.rentalVehicle.count();
    return this.prisma.rentalVehicle.create({
      data: { ...dto, publicId: `V-${1000 + count + 1}` },
    });
  }

  async update(id: string, dto: UpsertVehicleDto) {
    await this.get(id);
    return this.prisma.rentalVehicle.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.get(id);
    await this.prisma.rentalVehicle.delete({ where: { id } });
    return { success: true };
  }
}
