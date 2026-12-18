import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TransactionType } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateCategoryDto) {
    try {
      return await this.prisma.category.create({
        data: {
          userId,
          name: dto.name.trim(),
          type: dto.type,
          color: dto.color,
          icon: dto.icon,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A category with this name and type already exists',
        );
      }
      throw error;
    }
  }

  findAll(userId: string, type?: TransactionType, activeOnly = false) {
    return this.prisma.category.findMany({
      where: {
        userId,
        ...(type ? { type } : {}),
        ...(activeOnly ? { isActive: true } : {}),
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
  }

  async update(userId: string, id: string, dto: UpdateCategoryDto) {
    await this.ensureOwned(userId, id);

    try {
      return await this.prisma.category.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          ...(dto.color !== undefined && { color: dto.color }),
          ...(dto.icon !== undefined && { icon: dto.icon }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A category with this name and type already exists',
        );
      }
      throw error;
    }
  }

  async remove(userId: string, id: string) {
    await this.ensureOwned(userId, id);

    const txCount = await this.prisma.transaction.count({
      where: { userId, categoryId: id },
    });

    if (txCount > 0) {
      // Soft-deactivate categories that are already referenced by transactions
      return this.prisma.category.update({
        where: { id },
        data: { isActive: false },
      });
    }

    await this.prisma.category.delete({ where: { id } });
    return { deleted: true, id };
  }

  private async ensureOwned(userId: string, id: string) {
    const exists = await this.prisma.category.findFirst({
      where: { id, userId },
      select: { id: true },
    });

    if (!exists) {
      throw new NotFoundException('Category not found');
    }
  }
}
