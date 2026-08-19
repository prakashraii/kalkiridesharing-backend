import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TransactionStatus, TransactionType } from '@prisma/client';
import { PaginationQueryDto, paginateMeta } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const [wallets, credits, debits, pending] = await Promise.all([
      this.prisma.wallet.aggregate({ _sum: { balanceCents: true }, _count: true }),
      this.prisma.walletTransaction.aggregate({
        where: { type: TransactionType.CREDIT, status: TransactionStatus.COMPLETED },
        _sum: { amountCents: true },
      }),
      this.prisma.walletTransaction.aggregate({
        where: { type: TransactionType.DEBIT, status: TransactionStatus.COMPLETED },
        _sum: { amountCents: true },
      }),
      this.prisma.walletTransaction.count({ where: { status: TransactionStatus.PENDING } }),
    ]);
    return {
      totalBalance: { value: wallets._sum.balanceCents ?? 0, changePct: 4 },
      credits: { value: credits._sum.amountCents ?? 0, changePct: 8 },
      debits: { value: debits._sum.amountCents ?? 0, changePct: -3 },
      wallets: { value: wallets._count, changePct: 2 },
      pending: { value: pending, changePct: 0 },
    };
  }

  async list(query: PaginationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const where: Prisma.WalletTransactionWhereInput = {};
    if (query.search) {
      where.OR = [
        { reference: { contains: query.search, mode: 'insensitive' } },
        { wallet: { user: { name: { contains: query.search, mode: 'insensitive' } } } },
        { wallet: { driver: { name: { contains: query.search, mode: 'insensitive' } } } },
        { wallet: { restaurant: { name: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }
    if (query.status && query.status in TransactionStatus) {
      where.status = query.status as TransactionStatus;
    }
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.walletTransaction.count({ where }),
      this.prisma.walletTransaction.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          wallet: { include: { user: true, driver: true, restaurant: true } },
        },
      }),
    ]);
    return {
      data: rows.map((t, i) => {
        const owner =
          t.wallet.user?.name ?? t.wallet.driver?.name ?? t.wallet.restaurant?.name ?? 'Unknown';
        return {
          sn: (page - 1) * limit + i + 1,
          id: t.id,
          owner,
          ownerType: t.wallet.ownerType,
          type: t.type,
          amountCents: t.amountCents,
          reference: t.reference,
          status: t.status,
          createdAt: t.createdAt,
        };
      }),
      meta: paginateMeta(total, page, limit),
    };
  }

  async get(id: string) {
    const tx = await this.prisma.walletTransaction.findUnique({
      where: { id },
      include: { wallet: { include: { user: true, driver: true, restaurant: true } } },
    });
    if (!tx) throw new NotFoundException('Transaction not found');
    return tx;
  }
}
