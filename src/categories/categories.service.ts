import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessAccessService } from '../businesses/business-access.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CategoryResponseDto } from './category-response.dto';
import { CreateCategoryDto } from './create-category.dto';
import { UpdateCategoryDto } from './update-category.dto';

const categorySelect = {
  id: true,
  name: true,
  type: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CategorySelect;

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessAccess: BusinessAccessService,
  ) {}

  async list(
    user: AuthenticatedUser,
    businessId: string,
    type?: CreateCategoryDto['type'],
  ): Promise<CategoryResponseDto[]> {
    await this.businessAccess.requireMember(businessId, user);
    const categories = await this.prisma.category.findMany({
      where: { businessId, ...(type ? { type } : {}) },
      select: categorySelect,
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    return categories.map((category) => this.toResponse(category));
  }

  async get(
    user: AuthenticatedUser,
    businessId: string,
    categoryId: string,
  ): Promise<CategoryResponseDto> {
    await this.businessAccess.requireMember(businessId, user);
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, businessId },
      select: categorySelect,
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return this.toResponse(category);
  }

  async create(
    user: AuthenticatedUser,
    businessId: string,
    input: CreateCategoryDto,
  ): Promise<CategoryResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);

    try {
      const category = await this.prisma.category.create({
        data: {
          businessId,
          name: input.name,
          type: input.type,
        },
        select: categorySelect,
      });

      return this.toResponse(category);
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

  async update(
    user: AuthenticatedUser,
    businessId: string,
    categoryId: string,
    input: UpdateCategoryDto,
  ): Promise<CategoryResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    const existing = await this.prisma.category.findFirst({
      where: { id: categoryId, businessId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Category not found');
    }

    try {
      const category = await this.prisma.category.update({
        where: { id: categoryId },
        data: { name: input.name },
        select: categorySelect,
      });

      return this.toResponse(category);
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

  private toResponse(
    category: Prisma.CategoryGetPayload<{ select: typeof categorySelect }>,
  ): CategoryResponseDto {
    return {
      ...category,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
    };
  }
}
