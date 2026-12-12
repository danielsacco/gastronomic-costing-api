import { BadRequestException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { CategoryType } from '../generated/prisma/client';
import type { BusinessAccessService } from '../businesses/business-access.service';
import type { PrismaService } from '../prisma/prisma.service';
import { IngredientsService } from './ingredients.service';

describe('IngredientsService', () => {
  const ingredientFindMany = jest.fn();
  const ingredientFindFirst = jest.fn();
  const ingredientCreate = jest.fn();
  const ingredientUpdate = jest.fn();
  const priceFindFirst = jest.fn();
  const priceFindMany = jest.fn();
  const priceCreate = jest.fn();
  const businessFindUnique = jest.fn();
  const categoryFindFirst = jest.fn();
  const requireMember = jest.fn();
  const requireWriter = jest.fn();
  const businessAccess = {
    requireMember,
    requireWriter,
  } as unknown as BusinessAccessService;
  const prisma = {
    business: { findUnique: businessFindUnique },
    category: { findFirst: categoryFindFirst },
    ingredient: {
      findMany: ingredientFindMany,
      findFirst: ingredientFindFirst,
      create: ingredientCreate,
      update: ingredientUpdate,
    },
    ingredientPrice: {
      findFirst: priceFindFirst,
      findMany: priceFindMany,
      create: priceCreate,
    },
  } as unknown as PrismaService;
  const service = new IngredientsService(prisma, businessAccess);
  const user = { subject: 'user-123', issuer: 'https://id.example.test' };
  const businessId = '39bf15be-80ab-4b28-a1ef-0f7df0977d0f';
  const ingredientId = 'd476a63d-e6f8-45ae-8879-695facad443e';
  const categoryId = 'c0d0a589-620d-4c0c-91b5-b69c57d82c87';
  const ingredient = {
    id: ingredientId,
    name: 'Flour',
    purchaseUnit: 'kg',
    code: null,
    brand: null,
    description: null,
    categoryId: null,
    archivedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };
  const price = {
    id: 'b98bcd70-f898-4c1b-9998-15160c91110c',
    packageUnit: 'kg',
    packageQuantity: '3',
    packagePrice: '10',
    currencyCode: 'ARS',
    effectiveAt: new Date('2026-01-01T00:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    source: null,
    note: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists tenant ingredients with the price effective at the requested time', async () => {
    ingredientFindMany.mockResolvedValue([
      { ...ingredient, priceHistory: [price] },
    ]);

    await expect(
      service.list(user, businessId, {
        categoryId,
        asOf: '2026-02-01T00:00:00.000Z',
      }),
    ).resolves.toEqual([
      {
        ...ingredient,
        createdAt: ingredient.createdAt.toISOString(),
        updatedAt: ingredient.updatedAt.toISOString(),
        currentPrice: {
          packageQuantity: '3',
          packagePrice: '10',
          effectiveAt: price.effectiveAt.toISOString(),
          createdAt: price.createdAt.toISOString(),
          purchaseUnit: 'kg',
          unitCost: '3.333333333333333333',
          id: price.id,
          currencyCode: 'ARS',
        },
      },
    ]);
    expect(ingredientFindMany).toHaveBeenCalledTimes(1);
  });

  it('returns an empty list for a business without ingredients', async () => {
    ingredientFindMany.mockResolvedValue([]);

    await expect(service.list(user, businessId, {})).resolves.toEqual([]);
    expect(ingredientFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { businessId, archivedAt: null },
      }),
    );

    await service.list(user, businessId, { includeArchived: true });
    expect(ingredientFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { businessId } }),
    );
  });

  it('returns null when no price was effective at the requested time', async () => {
    ingredientFindFirst.mockResolvedValue(ingredient);
    priceFindFirst.mockResolvedValue(null);

    await expect(
      service.get(user, businessId, ingredientId, '2025-01-01T00:00:00.000Z'),
    ).resolves.toMatchObject({ id: ingredientId, currentPrice: null });
  });

  it('hides an ingredient outside the requested business', async () => {
    ingredientFindFirst.mockResolvedValue(null);

    await expect(service.get(user, businessId, ingredientId)).rejects.toThrow(
      new NotFoundException('Ingredient not found'),
    );
    expect(priceFindFirst).not.toHaveBeenCalled();
  });

  it('creates an ingredient and its initial price in one nested write', async () => {
    categoryFindFirst.mockResolvedValue({ id: categoryId });
    businessFindUnique.mockResolvedValue({ currencyCode: 'ARS' });
    ingredientCreate.mockResolvedValue({
      ...ingredient,
      categoryId,
      priceHistory: [price],
    });

    const result = await service.create(user, businessId, {
      name: 'Flour',
      categoryId,
      purchaseUnit: 'kg',
      packageQuantity: '3',
      packagePrice: '10',
      effectiveAt: '2026-01-01T00:00:00.000Z',
      source: 'Invoice',
      note: 'Initial price',
    });

    expect(result).toMatchObject({
      id: ingredientId,
      categoryId,
      currentPrice: {
        purchaseUnit: 'kg',
        packageQuantity: '3',
        packagePrice: '10',
        unitCost: '3.333333333333333333',
        currencyCode: 'ARS',
      },
    });
    expect(result.currentPrice).not.toHaveProperty('createdBySubject');
    expect(result.currentPrice).not.toHaveProperty('createdByIssuer');
    expect(ingredientCreate).toHaveBeenCalledTimes(1);
  });

  it('rejects a future initial price so every new ingredient has a current price', async () => {
    const future = new Date(Date.now() + 60_000).toISOString();

    await expect(
      service.create(user, businessId, {
        name: 'Flour',
        purchaseUnit: 'kg',
        packageQuantity: '1',
        packagePrice: '10',
        effectiveAt: future,
      }),
    ).rejects.toThrow(
      new BadRequestException(
        'The initial ingredient price cannot be effective in the future',
      ),
    );
    expect(ingredientCreate).not.toHaveBeenCalled();
  });

  it('creates an uncategorized ingredient with a default effective timestamp', async () => {
    businessFindUnique.mockResolvedValue({ currencyCode: 'ARS' });
    ingredientCreate.mockResolvedValue({
      ...ingredient,
      priceHistory: [price],
    });

    const result = await service.create(user, businessId, {
      name: 'Flour',
      purchaseUnit: 'kg',
      packageQuantity: '3',
      packagePrice: '10',
    });

    expect(result).toMatchObject({
      id: ingredientId,
      categoryId: null,
    });
    expect(result.currentPrice).not.toHaveProperty('source');
    expect(result.currentPrice).not.toHaveProperty('note');
    expect(categoryFindFirst).not.toHaveBeenCalled();
  });

  it('fails creation if the business currency cannot be loaded', async () => {
    businessFindUnique.mockResolvedValue(null);

    await expect(
      service.create(user, businessId, {
        name: 'Flour',
        purchaseUnit: 'kg',
        packageQuantity: '3',
        packagePrice: '10',
      }),
    ).rejects.toThrow(new NotFoundException('Business not found'));
    expect(ingredientCreate).not.toHaveBeenCalled();
  });

  it('rejects a category that is not an ingredient category in this business', async () => {
    categoryFindFirst.mockResolvedValue(null);

    await expect(
      service.create(user, businessId, {
        name: 'Flour',
        categoryId,
        purchaseUnit: 'kg',
        packageQuantity: '1',
        packagePrice: '10',
      }),
    ).rejects.toThrow(new NotFoundException('Ingredient category not found'));
    expect(categoryFindFirst).toHaveBeenCalledWith({
      where: {
        id: categoryId,
        businessId,
        type: CategoryType.INGREDIENT,
      },
      select: { id: true },
    });
  });

  it('rejects empty metadata updates', async () => {
    await expect(
      service.update(user, businessId, ingredientId, {}),
    ).rejects.toThrow(
      new BadRequestException('At least one ingredient field is required'),
    );
    expect(ingredientUpdate).not.toHaveBeenCalled();
  });

  it('updates descriptive fields and allows clearing an ingredient category', async () => {
    ingredientFindFirst.mockResolvedValue(ingredient);
    ingredientUpdate.mockResolvedValue(ingredient);
    priceFindFirst.mockResolvedValue(price);

    await expect(
      service.update(user, businessId, ingredientId, {
        description: null,
        categoryId: null,
      }),
    ).resolves.toMatchObject({ currentPrice: { purchaseUnit: 'kg' } });
    expect(ingredientUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: ingredientId },
        data: {
          description: null,
          category: { disconnect: true },
        },
      }),
    );
  });

  it('validates and connects an ingredient category during update', async () => {
    ingredientFindFirst.mockResolvedValue(ingredient);
    categoryFindFirst.mockResolvedValue({ id: categoryId });
    ingredientUpdate.mockResolvedValue({ ...ingredient, categoryId });
    priceFindFirst.mockResolvedValue(price);

    await expect(
      service.update(user, businessId, ingredientId, { categoryId }),
    ).resolves.toMatchObject({ categoryId });
    expect(categoryFindFirst).toHaveBeenCalledWith({
      where: {
        id: categoryId,
        businessId,
        type: CategoryType.INGREDIENT,
      },
      select: { id: true },
    });
    expect(ingredientUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { category: { connect: { id: categoryId } } },
      }),
    );
  });

  it('appends a price version with business currency and verified actor', async () => {
    ingredientFindFirst.mockResolvedValue(ingredient);
    businessFindUnique.mockResolvedValue({ currencyCode: 'ARS' });
    priceCreate.mockResolvedValue({
      ...price,
      source: 'Invoice',
      note: 'Current price',
    });

    await expect(
      service.addPrice(user, businessId, ingredientId, {
        purchaseUnit: 'kg',
        packageQuantity: '3',
        packagePrice: '10',
        source: 'Invoice',
        note: 'Current price',
      }),
    ).resolves.toMatchObject({
      purchaseUnit: 'kg',
      unitCost: '3.333333333333333333',
      source: 'Invoice',
      note: 'Current price',
    });
    expect(priceCreate).toHaveBeenCalledTimes(1);
  });

  it('fails to append a price if the business currency cannot be loaded', async () => {
    ingredientFindFirst.mockResolvedValue(ingredient);
    businessFindUnique.mockResolvedValue(null);

    await expect(
      service.addPrice(user, businessId, ingredientId, {
        purchaseUnit: 'kg',
        packageQuantity: '3',
        packagePrice: '10',
      }),
    ).rejects.toThrow(new NotFoundException('Business not found'));
    expect(priceCreate).not.toHaveBeenCalled();
  });

  it('lists price history newest effective version first without audit identities', async () => {
    priceFindMany.mockResolvedValue([price]);
    ingredientFindFirst.mockResolvedValue(ingredient);

    const result = await service.listPriceHistory(
      user,
      businessId,
      ingredientId,
    );

    expect(result).toMatchObject([
      { id: price.id, packagePrice: '10', unitCost: '3.333333333333333333' },
    ]);
    expect(result[0]).not.toHaveProperty('createdBySubject');
    expect(result[0]).not.toHaveProperty('createdByIssuer');
    expect(priceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ingredientId },
        orderBy: [
          { effectiveAt: 'desc' },
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
      }),
    );
  });

  it('lists compatible units anchored to the ingredient initial unit', async () => {
    ingredientFindFirst.mockResolvedValueOnce(ingredient);
    await expect(
      service.getCompatibleUnits(user, businessId, ingredientId),
    ).resolves.toEqual({ units: ['kg', 'g'] });

    ingredientFindFirst.mockResolvedValueOnce({
      ...ingredient,
      purchaseUnit: 'L',
    });
    await expect(
      service.getCompatibleUnits(user, businessId, ingredientId),
    ).resolves.toEqual({ units: ['L', 'mL', 'cm³'] });
  });

  it('accepts compatible units and rejects incompatible units when adding prices', async () => {
    ingredientFindFirst.mockResolvedValue(ingredient);
    businessFindUnique.mockResolvedValue({ currencyCode: 'ARS' });
    priceCreate.mockResolvedValue({
      ...price,
      packageUnit: 'g',
      packageQuantity: '500',
      packagePrice: '5',
    });

    await expect(
      service.addPrice(user, businessId, ingredientId, {
        purchaseUnit: 'g',
        packageQuantity: '500',
        packagePrice: '5',
      }),
    ).resolves.toMatchObject({ purchaseUnit: 'g' });

    await expect(
      service.addPrice(user, businessId, ingredientId, {
        purchaseUnit: 'L',
        packageQuantity: '1',
        packagePrice: '10',
      }),
    ).rejects.toThrow(
      new BadRequestException(
        'Purchase unit must be compatible with the ingredient measurement dimension',
      ),
    );
    expect(priceCreate).toHaveBeenCalledTimes(1);
  });

  it('archives and restores ingredients while blocking edits and new prices while archived', async () => {
    const archivedAt = new Date('2026-01-03T00:00:00.000Z');
    const archivedIngredient = { ...ingredient, archivedAt };

    ingredientFindFirst.mockResolvedValueOnce(ingredient);
    ingredientUpdate.mockResolvedValueOnce(archivedIngredient);
    priceFindFirst.mockResolvedValueOnce(price);

    await expect(
      service.archive(user, businessId, ingredientId),
    ).resolves.toMatchObject({
      id: ingredientId,
      archivedAt: archivedAt.toISOString(),
    });

    ingredientFindFirst.mockResolvedValueOnce(archivedIngredient);
    priceFindFirst.mockResolvedValueOnce(price);
    await expect(
      service.archive(user, businessId, ingredientId),
    ).resolves.toMatchObject({ archivedAt: archivedAt.toISOString() });
    expect(ingredientUpdate).toHaveBeenCalledTimes(1);

    ingredientFindFirst.mockResolvedValueOnce(archivedIngredient);
    await expect(
      service.update(user, businessId, ingredientId, { name: 'Renamed' }),
    ).rejects.toThrow(
      new BadRequestException(
        'Archived ingredients cannot be modified until restored',
      ),
    );

    ingredientFindFirst.mockResolvedValueOnce(archivedIngredient);
    await expect(
      service.addPrice(user, businessId, ingredientId, {
        purchaseUnit: 'kg',
        packageQuantity: '1',
        packagePrice: '10',
      }),
    ).rejects.toThrow(
      new BadRequestException(
        'Archived ingredients cannot receive new prices until restored',
      ),
    );

    ingredientFindFirst.mockResolvedValueOnce(archivedIngredient);
    ingredientUpdate.mockResolvedValueOnce(ingredient);
    priceFindFirst.mockResolvedValueOnce(price);
    await expect(
      service.restore(user, businessId, ingredientId),
    ).resolves.toMatchObject({ id: ingredientId, archivedAt: null });

    ingredientFindFirst.mockResolvedValueOnce(ingredient);
    priceFindFirst.mockResolvedValueOnce(price);
    await expect(
      service.restore(user, businessId, ingredientId),
    ).resolves.toMatchObject({ archivedAt: null });
    expect(ingredientUpdate).toHaveBeenCalledTimes(2);
  });
});
