import { ConflictException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { Prisma, CategoryType } from '../generated/prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { BusinessAccessService } from '../businesses/business-access.service';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  const categoryFindMany = jest.fn();
  const categoryFindFirst = jest.fn();
  const categoryCreate = jest.fn();
  const categoryUpdate = jest.fn();
  const requireWriter = jest.fn();
  const businessAccess = {
    requireMember: jest.fn(),
    requireWriter,
  } as unknown as BusinessAccessService;
  const prisma = {
    category: {
      findMany: categoryFindMany,
      findFirst: categoryFindFirst,
      create: categoryCreate,
      update: categoryUpdate,
    },
  } as unknown as PrismaService;
  const service = new CategoriesService(prisma, businessAccess);
  const user = { subject: 'user-123', issuer: 'https://id.example.test' };
  const businessId = '39bf15be-80ab-4b28-a1ef-0f7df0977d0f';
  const categoryId = 'd476a63d-e6f8-45ae-8879-695facad443e';
  const category = {
    id: categoryId,
    name: 'Dry goods',
    type: CategoryType.INGREDIENT,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists categories by business and optional type', async () => {
    categoryFindMany.mockResolvedValue([category]);

    await expect(
      service.list(user, businessId, CategoryType.INGREDIENT),
    ).resolves.toEqual([
      {
        ...category,
        createdAt: category.createdAt.toISOString(),
        updatedAt: category.updatedAt.toISOString(),
      },
    ]);
    expect(categoryFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId, type: CategoryType.INGREDIENT },
      }),
    );
  });

  it('returns an empty list for a business without categories', async () => {
    categoryFindMany.mockResolvedValue([]);

    await expect(service.list(user, businessId)).resolves.toEqual([]);
    expect(categoryFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { businessId } }),
    );
  });

  it('gets a category only within the requested business', async () => {
    categoryFindFirst.mockResolvedValue(category);

    await expect(
      service.get(user, businessId, categoryId),
    ).resolves.toMatchObject({ id: categoryId, name: 'Dry goods' });
    expect(categoryFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: categoryId, businessId } }),
    );
  });

  it('does not disclose a category outside the business', async () => {
    categoryFindFirst.mockResolvedValue(null);

    await expect(service.get(user, businessId, categoryId)).rejects.toThrow(
      new NotFoundException('Category not found'),
    );
  });

  it('creates a category for a business writer', async () => {
    categoryCreate.mockResolvedValue(category);

    await expect(
      service.create(user, businessId, {
        name: category.name,
        type: category.type,
      }),
    ).resolves.toMatchObject({ id: categoryId, type: CategoryType.INGREDIENT });
    expect(requireWriter).toHaveBeenCalledWith(businessId, user);
    expect(categoryCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { businessId, name: category.name, type: category.type },
      }),
    );
  });

  it('maps duplicate category names to a conflict', async () => {
    categoryCreate.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.create(user, businessId, {
        name: category.name,
        type: category.type,
      }),
    ).rejects.toThrow(
      new ConflictException(
        'A category with this name and type already exists',
      ),
    );
  });

  it('propagates unexpected category create failures', async () => {
    const error = new Error('Database unavailable');
    categoryCreate.mockRejectedValue(error);

    await expect(
      service.create(user, businessId, {
        name: category.name,
        type: category.type,
      }),
    ).rejects.toBe(error);
  });

  it('renames a category without changing its type or tenant', async () => {
    categoryFindFirst.mockResolvedValue({ id: categoryId });
    categoryUpdate.mockResolvedValue({ ...category, name: 'Baking supplies' });

    await expect(
      service.update(user, businessId, categoryId, {
        name: 'Baking supplies',
      }),
    ).resolves.toMatchObject({ name: 'Baking supplies' });
    expect(categoryUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: categoryId },
        data: { name: 'Baking supplies' },
      }),
    );
  });

  it('does not update a category outside the business', async () => {
    categoryFindFirst.mockResolvedValue(null);

    await expect(
      service.update(user, businessId, categoryId, { name: 'Other' }),
    ).rejects.toThrow(new NotFoundException('Category not found'));
    expect(categoryUpdate).not.toHaveBeenCalled();
  });

  it('maps duplicate category renames to a conflict', async () => {
    categoryFindFirst.mockResolvedValue({ id: categoryId });
    categoryUpdate.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      service.update(user, businessId, categoryId, { name: 'Existing name' }),
    ).rejects.toThrow(
      new ConflictException(
        'A category with this name and type already exists',
      ),
    );
  });

  it('propagates unexpected category update failures', async () => {
    const error = new Error('Database unavailable');
    categoryFindFirst.mockResolvedValue({ id: categoryId });
    categoryUpdate.mockRejectedValue(error);

    await expect(
      service.update(user, businessId, categoryId, { name: 'Other' }),
    ).rejects.toBe(error);
  });
});
