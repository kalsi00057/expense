import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TransactionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateAccountDto } from './dto/create-account.dto.js';
import { UpdateAccountDto } from './dto/update-account.dto.js';

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateAccountDto) {
    const account = await this.prisma.account.create({
      data: {
        userId,
        accountName: dto.accountName.trim(),
        openingBalance: dto.openingBalance ?? 0,
      },
    });

    return {
      ...account,
      openingBalance: Number(account.openingBalance),
      currentBalance: Number(account.openingBalance),
    };
  }

  async findAll(userId: string) {
    const [accounts, grouped] = await Promise.all([
      this.prisma.account.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.transaction.groupBy({
        by: ['accountId', 'type'],
        where: { userId },
        _sum: { amount: true },
      }),
    ]);

    const balanceDeltas = new Map<string, number>();
    for (const row of grouped) {
      const amount = Number(row._sum.amount ?? 0);
      const prev = balanceDeltas.get(row.accountId) ?? 0;
      const delta = row.type === TransactionType.CREDIT ? amount : -amount;
      balanceDeltas.set(row.accountId, prev + delta);
    }

    return accounts.map((account) => {
      const opening = Number(account.openingBalance);
      const delta = balanceDeltas.get(account.id) ?? 0;
      return {
        ...account,
        openingBalance: opening,
        currentBalance: Number((opening + delta).toFixed(2)),
      };
    });
  }

  async findOne(userId: string, id: string) {
    const account = await this.prisma.account.findFirst({
      where: { id, userId },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    const grouped = await this.prisma.transaction.groupBy({
      by: ['type'],
      where: { userId, accountId: id },
      _sum: { amount: true },
    });

    let delta = 0;
    for (const row of grouped) {
      const amount = Number(row._sum.amount ?? 0);
      delta += row.type === TransactionType.CREDIT ? amount : -amount;
    }

    const opening = Number(account.openingBalance);
    return {
      ...account,
      openingBalance: opening,
      currentBalance: Number((opening + delta).toFixed(2)),
    };
  }

  async update(userId: string, id: string, dto: UpdateAccountDto) {
    await this.ensureOwned(userId, id);

    const updated = await this.prisma.account.update({
      where: { id },
      data: {
        ...(dto.accountName !== undefined && {
          accountName: dto.accountName.trim(),
        }),
        ...(dto.openingBalance !== undefined && {
          openingBalance: dto.openingBalance,
        }),
      },
    });

    return this.findOne(userId, updated.id);
  }

  async remove(userId: string, id: string) {
    await this.ensureOwned(userId, id);

    const txCount = await this.prisma.transaction.count({
      where: { userId, accountId: id },
    });

    if (txCount > 0) {
      throw new BadRequestException(
        'Cannot delete an account that has existing transactions',
      );
    }

    await this.prisma.account.delete({ where: { id } });
    return { deleted: true, id };
  }

  private async ensureOwned(userId: string, id: string) {
    const exists = await this.prisma.account.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!exists) {
      throw new NotFoundException('Account not found');
    }
  }
}
