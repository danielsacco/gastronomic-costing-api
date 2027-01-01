import { BadRequestException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { CategoryType, Prisma } from '../generated/prisma/client';
import type { BusinessAccessService } from '../businesses/business-access.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RecipeImageStorageService } from './recipe-image-storage.service';
import { RecipesService } from './recipes.service';

describe('RecipesService', () => {
  const businessId = '39bf15be-80ab-4b28-a1ef-0f7df0977d0f';
  const recipeId = 'd476a63d-e6f8-45ae-8879-695facad443e';
  const ingredientId = 'b98bcd70-f898-4c1b-9998-15160c91110c';
  const categoryId = 'c0d0a589-620d-4c0c-91b5-b69c57d82c87';
  const user = { subject: 'user-123', issuer: 'https://id.example.test' };
  const recipe = {
    id: recipeId,
    businessId,
    categoryId: null,
    name: 'Bread',
    description: 'A test recipe',
    servingYield: '8',
    notes: null,
    archivedAt: null,
    imageKey: null,
    imageMimeType: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
    ingredients: [
      {
        id: 'd104b12a-6ba3-40af-a966-e53af9f782b5',
        ingredientId,
        quantity: '250',
        unit: 'g',
        position: 0,
        ingredient: { name: 'Flour' },
      },
    ],
    steps: [{ instruction: 'Mix.', position: 0 }],
    expenses: [
      {
        id: '96a9a0e5-51df-4239-a19b-1d02180b1bd9',
        description: 'Packaging',
        amount: '0',
        position: 0,
      },
    ],
  };
  const categoryFindFirst = jest.fn();
  const ingredientFindMany = jest.fn();
  const recipeFindMany = jest.fn();
  const recipeFindFirst = jest.fn();
  const recipeFindUniqueOrThrow = jest.fn();
  const recipeCreate =
    jest.fn<(args: Prisma.RecipeCreateArgs) => Promise<unknown>>();
  const recipeUpdate =
    jest.fn<(args: Prisma.RecipeUpdateArgs) => Promise<unknown>>();
  const recipeIngredientDeleteMany = jest.fn();
  const recipeIngredientCreateMany = jest.fn();
  const recipeStepDeleteMany = jest.fn();
  const recipeStepCreateMany = jest.fn();
  const recipeExpenseDeleteMany = jest.fn();
  const recipeExpenseCreateMany = jest.fn();
  const transactionClient = {
    category: { findFirst: categoryFindFirst },
    ingredient: { findMany: ingredientFindMany },
    recipe: {
      create: recipeCreate,
      findFirst: recipeFindFirst,
      findUniqueOrThrow: recipeFindUniqueOrThrow,
      update: recipeUpdate,
    },
    recipeIngredient: {
      deleteMany: recipeIngredientDeleteMany,
      createMany: recipeIngredientCreateMany,
    },
    recipeStep: {
      deleteMany: recipeStepDeleteMany,
      createMany: recipeStepCreateMany,
    },
    recipeExpense: {
      deleteMany: recipeExpenseDeleteMany,
      createMany: recipeExpenseCreateMany,
    },
  };
  const transaction = jest.fn(
    async (action: (client: typeof transactionClient) => Promise<unknown>) =>
      action(transactionClient),
  );
  const prisma = {
    $transaction: transaction,
    recipe: {
      findMany: recipeFindMany,
      findFirst: recipeFindFirst,
      update: recipeUpdate,
    },
  } as unknown as PrismaService;
  const requireMember = jest.fn();
  const requireWriter = jest.fn();
  const businessAccess = {
    requireMember,
    requireWriter,
  } as unknown as BusinessAccessService;
  const imageSave = jest.fn();
  const imageRead = jest.fn();
  const imageRemove = jest.fn();
  const imageStorage = {
    save: imageSave,
    read: imageRead,
    remove: imageRemove,
  } as unknown as RecipeImageStorageService;
  const service = new RecipesService(prisma, businessAccess, imageStorage);

  beforeEach(() => {
    jest.clearAllMocks();
    recipeFindMany.mockResolvedValue([recipe]);
    recipeFindFirst.mockResolvedValue(recipe);
    recipeFindUniqueOrThrow.mockResolvedValue(recipe);
    recipeCreate.mockResolvedValue(recipe);
    recipeUpdate.mockResolvedValue(recipe);
    categoryFindFirst.mockResolvedValue({ id: categoryId });
    ingredientFindMany.mockResolvedValue([
      {
        id: ingredientId,
        name: 'Flour',
        purchaseUnit: 'kg',
        archivedAt: null,
      },
    ]);
    imageSave.mockResolvedValue({
      key: `${recipeId}.png`,
      mimeType: 'image/png',
    });
    imageRead.mockResolvedValue(Buffer.from('image'));
    imageRemove.mockResolvedValue(undefined);
  });

  it('lists only active recipes by default and includes archived on request', async () => {
    await expect(service.list(user, businessId, {})).resolves.toHaveLength(1);
    expect(recipeFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { businessId, archivedAt: null },
      }),
    );

    await service.list(user, businessId, { includeArchived: true });
    expect(recipeFindMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: { businessId } }),
    );
  });

  it('hides recipes outside the business', async () => {
    recipeFindFirst.mockResolvedValue(null);

    await expect(service.get(user, businessId, recipeId)).rejects.toThrow(
      new NotFoundException('Recipe not found'),
    );
  });

  it('creates recipe contents in order after validating tenant relationships', async () => {
    const result = await service.create(user, businessId, {
      name: 'Bread',
      description: 'A simple loaf',
      servingYield: '8',
      ingredients: [{ ingredientId, quantity: '250', unit: 'g' }],
      steps: [{ instruction: 'Mix.' }],
      expenses: [{ description: 'Packaging', amount: '0' }],
    });

    expect(result).toMatchObject({
      name: 'Bread',
      description: 'A test recipe',
      servingYield: '8',
      ingredients: [{ ingredientName: 'Flour', position: 0 }],
      steps: [{ instruction: 'Mix.', position: 0 }],
      expenses: [{ amount: '0', position: 0 }],
      imageUrl: null,
    });
    expect(recipeCreate.mock.calls[0]?.[0].data).toMatchObject({
      ingredients: {
        create: [{ ingredientId, quantity: '250', unit: 'g', position: 0 }],
      },
      steps: { create: [{ instruction: 'Mix.', position: 0 }] },
      expenses: {
        create: [{ description: 'Packaging', amount: '0', position: 0 }],
      },
    });
  });

  it('rejects a recipe category from another business', async () => {
    categoryFindFirst.mockResolvedValue(null);

    await expect(
      service.create(user, businessId, {
        name: 'Bread',
        description: 'A simple loaf',
        servingYield: '8',
        categoryId,
        ingredients: [],
        steps: [],
        expenses: [],
      }),
    ).rejects.toThrow(
      new NotFoundException('Recipe category not found in this business'),
    );
    expect(recipeCreate).not.toHaveBeenCalled();
  });

  it('rejects missing, archived, and measurement-incompatible ingredients', async () => {
    const input = {
      name: 'Bread',
      description: 'A simple loaf',
      servingYield: '8',
      ingredients: [{ ingredientId, quantity: '250', unit: 'L' as const }],
      steps: [],
      expenses: [],
    };
    await expect(service.create(user, businessId, input)).rejects.toThrow(
      BadRequestException,
    );

    ingredientFindMany.mockResolvedValue([]);
    await expect(service.create(user, businessId, input)).rejects.toThrow(
      new NotFoundException(
        `Ingredient ${ingredientId} not found in this business`,
      ),
    );

    ingredientFindMany.mockResolvedValue([
      {
        id: ingredientId,
        name: 'Flour',
        purchaseUnit: 'kg',
        archivedAt: new Date(),
      },
    ]);
    await expect(service.create(user, businessId, input)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects empty and archived recipe updates', async () => {
    await expect(
      service.update(user, businessId, recipeId, {}),
    ).rejects.toThrow(
      new BadRequestException('At least one recipe field is required'),
    );

    recipeFindFirst.mockResolvedValue({ ...recipe, archivedAt: new Date() });
    await expect(
      service.update(user, businessId, recipeId, { name: 'Changed' }),
    ).rejects.toThrow(
      new BadRequestException('Archived recipes cannot be modified'),
    );
  });

  it('replaces only the recipe collections supplied in an update transaction', async () => {
    await service.update(user, businessId, recipeId, {
      name: 'Updated bread',
      ingredients: [],
      expenses: [],
    });

    expect(recipeUpdate).toHaveBeenCalledWith({
      where: { id: recipeId },
      data: { name: 'Updated bread' },
    });
    expect(recipeIngredientDeleteMany).toHaveBeenCalledWith({
      where: { recipeId },
    });
    expect(recipeIngredientCreateMany).toHaveBeenCalledWith({ data: [] });
    expect(recipeExpenseDeleteMany).toHaveBeenCalledWith({
      where: { recipeId },
    });
    expect(recipeExpenseCreateMany).toHaveBeenCalledWith({ data: [] });
    expect(recipeStepDeleteMany).not.toHaveBeenCalled();
  });

  it('archives recipes without deleting their contents', async () => {
    recipeUpdate.mockResolvedValue({ ...recipe, archivedAt: new Date() });

    await service.archive(user, businessId, recipeId);
    expect(recipeUpdate.mock.calls[0]?.[0].where).toEqual({ id: recipeId });
    expect(recipeUpdate.mock.calls[0]?.[0].data.archivedAt).toEqual(
      expect.any(Date),
    );

    jest.clearAllMocks();
    recipeFindFirst.mockResolvedValue({ ...recipe, archivedAt: new Date() });
    await service.archive(user, businessId, recipeId);
    expect(recipeUpdate).not.toHaveBeenCalled();
  });

  it('stores a private image and removes the prior file after replacement', async () => {
    recipeFindFirst.mockResolvedValue({
      ...recipe,
      imageKey: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png',
    });
    recipeUpdate.mockResolvedValue({
      ...recipe,
      imageKey: `${recipeId}.png`,
      imageMimeType: 'image/png',
    });

    const result = await service.uploadImage(user, businessId, recipeId, {
      buffer: Buffer.from('image'),
      mimetype: 'image/png',
    } as Express.Multer.File);

    expect(imageSave).toHaveBeenCalled();
    expect(imageRemove).toHaveBeenCalledWith(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png',
    );
    expect(result.imageUrl).toContain(`/recipes/${recipeId}/image`);
  });

  it('rejects image uploads without a file or to an archived recipe', async () => {
    await expect(
      service.uploadImage(user, businessId, recipeId, undefined),
    ).rejects.toThrow(new BadRequestException('An image file is required'));

    recipeFindFirst.mockResolvedValue({ ...recipe, archivedAt: new Date() });
    await expect(
      service.uploadImage(user, businessId, recipeId, {
        buffer: Buffer.from('image'),
        mimetype: 'image/png',
      } as Express.Multer.File),
    ).rejects.toThrow(
      new BadRequestException('Archived recipes cannot be modified'),
    );
    expect(imageSave).not.toHaveBeenCalled();
  });

  it('cleans the new image if recipe metadata cannot be updated', async () => {
    recipeUpdate.mockRejectedValue(new Error('database failed'));

    await expect(
      service.uploadImage(user, businessId, recipeId, {
        buffer: Buffer.from('image'),
        mimetype: 'image/png',
      } as Express.Multer.File),
    ).rejects.toThrow('database failed');
    expect(imageRemove).toHaveBeenCalledWith(`${recipeId}.png`);
  });

  it('requires image metadata for private image downloads', async () => {
    await expect(service.getImage(user, businessId, recipeId)).rejects.toThrow(
      new NotFoundException('Recipe image not found'),
    );

    recipeFindFirst.mockResolvedValue({
      ...recipe,
      imageKey: `${recipeId}.png`,
      imageMimeType: 'image/png',
    });
    await expect(service.getImage(user, businessId, recipeId)).resolves.toEqual(
      {
        buffer: Buffer.from('image'),
        mimeType: 'image/png',
      },
    );
  });

  it('removes image metadata and stored file', async () => {
    recipeFindFirst.mockResolvedValue({
      ...recipe,
      imageKey: `${recipeId}.png`,
      imageMimeType: 'image/png',
    });
    await service.removeImage(user, businessId, recipeId);
    expect(recipeUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { imageKey: null, imageMimeType: null },
      }),
    );
    expect(imageRemove).toHaveBeenCalledWith(`${recipeId}.png`);
  });

  it('validates recipe category types when a category is supplied', async () => {
    await service.create(user, businessId, {
      name: 'Bread',
      description: 'A simple loaf',
      servingYield: '8',
      categoryId,
      ingredients: [],
      steps: [],
      expenses: [],
    });
    expect(categoryFindFirst).toHaveBeenCalledWith({
      where: { id: categoryId, businessId, type: CategoryType.RECIPE },
      select: { id: true },
    });
  });
});
