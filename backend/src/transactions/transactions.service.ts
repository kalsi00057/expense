import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TransactionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { QueryTransactionsDto } from './dto/query-transactions.dto.js';
import { UpdateTransactionDto } from './dto/update-transaction.dto.js';

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateTransactionDto) {
    await this.validateOwnership(userId, dto.accountId, dto.categoryId, dto.type);

    const created = await this.prisma.transaction.create({
      data: {
        userId,
        accountId: dto.accountId,
        categoryId: dto.categoryId ?? null,
        type: dto.type,
        amount: dto.amount,
        source: dto.source?.trim(),
        remarks: dto.remarks?.trim(),
        transactionDate: new Date(dto.transactionDate),
      },
      include: {
        account: { select: { id: true, accountName: true } },
        category: { select: { id: true, name: true, type: true, color: true, icon: true } },
      },
    });

    return this.formatTransaction(created);
  }

  async findAll(userId: string, query: QueryTransactionsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where = this.buildWhere(userId, query);

    const [items, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: {
          account: { select: { id: true, accountName: true } },
          category: { select: { id: true, name: true, type: true, color: true, icon: true } },
        },
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.transaction.count({ where }),
    ]);

    return {
      items: items.map((item) => this.formatTransaction(item)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(userId: string, id: string) {
    const tx = await this.prisma.transaction.findFirst({
      where: { id, userId },
      include: {
        account: { select: { id: true, accountName: true } },
        category: { select: { id: true, name: true, type: true, color: true, icon: true } },
      },
    });

    if (!tx) {
      throw new NotFoundException('Transaction not found');
    }

    return this.formatTransaction(tx);
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto) {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId },
    });

    if (!existing) {
      throw new NotFoundException('Transaction not found');
    }

    const nextAccountId = dto.accountId ?? existing.accountId;
    const nextCategoryId =
      dto.categoryId === undefined ? existing.categoryId : dto.categoryId;
    const nextType = dto.type ?? existing.type;

    await this.validateOwnership(
      userId,
      nextAccountId,
      nextCategoryId ?? undefined,
      nextType,
    );

    const updated = await this.prisma.transaction.update({
      where: { id },
      data: {
        ...(dto.accountId !== undefined && { accountId: dto.accountId }),
        ...(dto.categoryId !== undefined && { categoryId: dto.categoryId }),
        ...(dto.type !== undefined && { type: dto.type }),
        ...(dto.amount !== undefined && { amount: dto.amount }),
        ...(dto.source !== undefined && { source: dto.source.trim() }),
        ...(dto.remarks !== undefined && { remarks: dto.remarks.trim() }),
        ...(dto.transactionDate !== undefined && {
          transactionDate: new Date(dto.transactionDate),
        }),
      },
      include: {
        account: { select: { id: true, accountName: true } },
        category: { select: { id: true, name: true, type: true, color: true, icon: true } },
      },
    });

    return this.formatTransaction(updated);
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.transaction.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Transaction not found');
    }

    await this.prisma.transaction.delete({ where: { id } });
    return { deleted: true, id };
  }

  async getSummary(
    userId: string,
    filters: Pick<QueryTransactionsDto, 'accountId' | 'from' | 'to'>,
  ) {
    const where = this.buildWhere(userId, filters);

    const [byType, byCategory, categories] = await Promise.all([
      this.prisma.transaction.groupBy({
        by: ['type'],
        where,
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.prisma.transaction.groupBy({
        by: ['categoryId', 'type'],
        where,
        _sum: { amount: true },
        _count: { _all: true },
      }),
      this.prisma.category.findMany({
        where: { userId },
        select: { id: true, name: true, color: true, icon: true },
      }),
    ]);

    let totalCredit = 0;
    let totalDebit = 0;
    let creditCount = 0;
    let debitCount = 0;

    for (const row of byType) {
      const amount = Number(row._sum.amount ?? 0);
      if (row.type === TransactionType.CREDIT) {
        totalCredit = amount;
        creditCount = row._count._all;
      } else {
        totalDebit = amount;
        debitCount = row._count._all;
      }
    }

    const categoryMap = new Map(categories.map((c) => [c.id, c]));

    const categoryBreakdown = byCategory.map((row) => {
      const cat = row.categoryId ? categoryMap.get(row.categoryId) : null;
      return {
        categoryId: row.categoryId,
        categoryName: cat?.name ?? 'Uncategorized',
        color: cat?.color ?? null,
        icon: cat?.icon ?? null,
        type: row.type,
        total: Number(row._sum.amount ?? 0),
        count: row._count._all,
      };
    });

    return {
      totalCredit: Number(totalCredit.toFixed(2)),
      totalDebit: Number(totalDebit.toFixed(2)),
      netBalance: Number((totalCredit - totalDebit).toFixed(2)),
      creditCount,
      debitCount,
      byCategory: categoryBreakdown,
    };
  }

  private buildWhere(
    userId: string,
    query: Pick<
      QueryTransactionsDto,
      'accountId' | 'categoryId' | 'type' | 'from' | 'to'
    >,
  ): Prisma.TransactionWhereInput {
    const dateFilter: Prisma.DateTimeFilter = {};
    if (query.from) {
      dateFilter.gte = new Date(query.from);
    }
    if (query.to) {
      dateFilter.lte = new Date(query.to);
    }

    return {
      userId,
      ...(query.accountId && { accountId: query.accountId }),
      ...(query.categoryId && { categoryId: query.categoryId }),
      ...(query.type && { type: query.type }),
      ...((query.from || query.to) && { transactionDate: dateFilter }),
    };
  }

  private async validateOwnership(
    userId: string,
    accountId: string,
    categoryId: string | undefined,
    type: TransactionType,
  ) {
    const account = await this.prisma.account.findFirst({
      where: { id: accountId, userId },
      select: { id: true },
    });

    if (!account) {
      throw new NotFoundException('Account not found');
    }

    if (categoryId) {
      const category = await this.prisma.category.findFirst({
        where: { id: categoryId, userId },
        select: { id: true, type: true },
      });

      if (!category) {
        throw new NotFoundException('Category not found');
      }

      if (category.type !== type) {
        throw new BadRequestException(
          `Category type (${category.type}) does not match transaction type (${type})`,
        );
      }
    }
  }

  private formatTransaction<T extends { amount: Prisma.Decimal }>(tx: T) {
    return {
      ...tx,
      amount: Number(tx.amount),
    };
  }
}
