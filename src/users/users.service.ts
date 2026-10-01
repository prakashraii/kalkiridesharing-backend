import { Injectable, NotFoundException } from '@nestjs/common';
import { AccountStatus, Prisma } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertUserDto } from './dto/upsert-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.UserWhereInput = {};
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
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { rides: true, foodOrders: true } } },
      }),
    ]);
    return {
      data: rows.map((u, i) => ({
        sn: (page - 1) * limit + i + 1,
        id: u.id,
        name: u.name,
        publicId: u.publicId,
        phone: u.phone,
        email: u.email,
        status: u.status,
        totalRides: u._count.rides,
        totalOrders: u._count.foodOrders,
        createdAt: u.createdAt,
      })),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { _count: { select: { rides: true, foodOrders: true } } },
    });
    if (!user) throw new NotFoundException('Customer not found');
    return user;
  }

  async create(dto: UpsertUserDto) {
    const count = await this.prisma.user.count();
    return this.prisma.user.create({
      data: {
        ...dto,
        publicId: String(156415 + count + 1),
      },
    });
  }

  async update(id: string, dto: UpsertUserDto) {
    await this.get(id);
    return this.prisma.user.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.get(id);
    await this.prisma.user.delete({ where: { id } });
    return { success: true };
  }
}
