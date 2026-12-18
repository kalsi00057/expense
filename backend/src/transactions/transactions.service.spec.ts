import { BadRequestException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { TransactionType } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TransactionsService } from './transactions.service.js';

function createMockPrisma() {
  return {
    account: {
      findFirst: vi.fn(),
    },
    category: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    transaction: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      groupBy: vi.fn(),
    },
  };
}

describe('TransactionsService', () => {
  it('creates a CREDIT transaction when account and category match', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.account.findFirst.mockResolvedValue({ id: 'acc-1' });
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 'cat-1',
      type: TransactionType.CREDIT,
    });
    mockPrisma.transaction.create.mockResolvedValue({
      id: 'tx-1',
      userId: 'user-1',
      accountId: 'acc-1',
      categoryId: 'cat-1',
      type: TransactionType.CREDIT,
      amount: 2500.5,
      source: 'Employer',
      remarks: 'Monthly salary',
      transactionDate: new Date('2026-12-01T00:00:00.000Z'),
      createdAt: new Date(),
      updatedAt: new Date(),
      account: { id: 'acc-1', accountName: 'Main Bank' },
      category: {
        id: 'cat-1',
        name: 'Salary',
        type: TransactionType.CREDIT,
        color: '#16a34a',
        icon: 'wallet',
      },
    });

    const service = new TransactionsService(
      mockPrisma as unknown as PrismaService,
    );

    const result = await service.create('user-1', {
      accountId: 'acc-1',
      categoryId: 'cat-1',
      type: TransactionType.CREDIT,
      amount: 2500.5,
      source: 'Employer',
      remarks: 'Monthly salary',
      transactionDate: '2026-12-01T00:00:00.000Z',
    });

    expect(result.amount).toBe(2500.5);
    expect(result.type).toBe(TransactionType.CREDIT);
    expect(mockPrisma.transaction.create).toHaveBeenCalledOnce();
  });

  it('rejects a transaction when category type mismatches transaction type', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.account.findFirst.mockResolvedValue({ id: 'acc-1' });
    mockPrisma.category.findFirst.mockResolvedValue({
      id: 'cat-1',
      type: TransactionType.CREDIT,
    });

    const service = new TransactionsService(
      mockPrisma as unknown as PrismaService,
    );

    await expect(
      service.create('user-1', {
        accountId: 'acc-1',
        categoryId: 'cat-1',
        type: TransactionType.DEBIT,
        amount: 40,
        transactionDate: '2026-12-01T00:00:00.000Z',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when account does not belong to user', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.account.findFirst.mockResolvedValue(null);

    const service = new TransactionsService(
      mockPrisma as unknown as PrismaService,
    );

    await expect(
      service.create('user-1', {
        accountId: 'missing-acc',
        type: TransactionType.DEBIT,
        amount: 25,
        transactionDate: '2026-12-01T00:00:00.000Z',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('computes credit, debit, and net balance summary', async () => {
    const mockPrisma = createMockPrisma();
    mockPrisma.transaction.groupBy
      .mockResolvedValueOnce([
        {
          type: TransactionType.CREDIT,
          _sum: { amount: 5000 },
          _count: { _all: 2 },
        },
        {
          type: TransactionType.DEBIT,
          _sum: { amount: 1250.75 },
          _count: { _all: 3 },
        },
      ])
      .mockResolvedValueOnce([
        {
          categoryId: 'cat-food',
          type: TransactionType.DEBIT,
          _sum: { amount: 1250.75 },
          _count: { _all: 3 },
        },
      ]);
    mockPrisma.category.findMany.mockResolvedValue([
      { id: 'cat-food', name: 'Food', color: '#ef4444', icon: 'utensils' },
    ]);

    const service = new TransactionsService(
      mockPrisma as unknown as PrismaService,
    );

    const summary = await service.getSummary('user-1', {});

    expect(summary.totalCredit).toBe(5000);
    expect(summary.totalDebit).toBe(1250.75);
    expect(summary.netBalance).toBe(3749.25);
    expect(summary.byCategory).toHaveLength(1);
    expect(summary.byCategory[0]?.categoryName).toBe('Food');
  });
});
