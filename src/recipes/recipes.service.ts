import {
  BadRequestException,
  InternalServerErrorException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { BusinessAccessService } from '../businesses/business-access.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { CategoryType } from '../generated/prisma/client';
import { areUnitsCompatible, isMeasurementUnit } from '../domain/units/units';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRecipeDto } from './create-recipe.dto';
import { RecipeResponseDto } from './recipe-response.dto';
import { RecipesQueryDto } from './recipes-query.dto';
import { UpdateRecipeDto } from './update-recipe.dto';
import { RecipeImageStorageService } from './recipe-image-storage.service';

const recipeSelect = {
  id: true,
  businessId: true,
  categoryId: true,
  name: true,
  description: true,
  servingYield: true,
  notes: true,
  archivedAt: true,
  imageKey: true,
  imageMimeType: true,
  createdAt: true,
  updatedAt: true,
  ingredients: {
    orderBy: { position: 'asc' },
    select: {
      id: true,
      ingredientId: true,
      quantity: true,
      unit: true,
      position: true,
      ingredient: { select: { name: true } },
    },
  },
  steps: {
    orderBy: { position: 'asc' },
    select: { instruction: true, position: true },
  },
  expenses: {
    orderBy: { position: 'asc' },
    select: { id: true, description: true, amount: true, position: true },
  },
} satisfies Prisma.RecipeSelect;

@Injectable()
export class RecipesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessAccess: BusinessAccessService,
    private readonly imageStorage: RecipeImageStorageService,
  ) {}

  async list(
    user: AuthenticatedUser,
    businessId: string,
    query: RecipesQueryDto,
  ): Promise<RecipeResponseDto[]> {
    await this.businessAccess.requireMember(businessId, user);
    const recipes = await this.prisma.recipe.findMany({
      where: {
        businessId,
        ...(query.includeArchived ? {} : { archivedAt: null }),
      },
      select: recipeSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return recipes.map((recipe) => this.toResponse(recipe));
  }

  async get(
    user: AuthenticatedUser,
    businessId: string,
    recipeId: string,
  ): Promise<RecipeResponseDto> {
    await this.businessAccess.requireMember(businessId, user);
    return this.toResponse(await this.findRecipe(businessId, recipeId));
  }

  async create(
    user: AuthenticatedUser,
    businessId: string,
    input: CreateRecipeDto,
  ): Promise<RecipeResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    const recipe = await this.prisma.$transaction(async (transaction) => {
      await this.validateReferences(transaction, businessId, input);

      return transaction.recipe.create({
        data: {
          business: { connect: { id: businessId } },
          ...(input.categoryId
            ? { category: { connect: { id: input.categoryId } } }
            : {}),
          name: input.name,
          description: input.description,
          servingYield: input.servingYield,
          notes: input.notes ?? null,
          ingredients: {
            create: input.ingredients.map((ingredient, position) => ({
              ingredientId: ingredient.ingredientId,
              quantity: ingredient.quantity,
              unit: ingredient.unit,
              position,
            })),
          },
          steps: {
            create: input.steps.map((step, position) => ({
              instruction: step.instruction,
              position,
            })),
          },
          expenses: {
            create: input.expenses.map((expense, position) => ({
              description: expense.description,
              amount: expense.amount,
              position,
            })),
          },
        },
        select: recipeSelect,
      });
    });

    return this.toResponse(recipe);
  }

  async update(
    user: AuthenticatedUser,
    businessId: string,
    recipeId: string,
    input: UpdateRecipeDto,
  ): Promise<RecipeResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    if (Object.values(input).every((value) => value === undefined)) {
      throw new BadRequestException('At least one recipe field is required');
    }

    const recipe = await this.prisma.$transaction(async (transaction) => {
      const existing = await this.findRecipe(businessId, recipeId, transaction);
      if (existing.archivedAt !== null) {
        throw new BadRequestException('Archived recipes cannot be modified');
      }
      await this.validateReferences(transaction, businessId, input);

      const data: Prisma.RecipeUpdateInput = {};
      if (input.name !== undefined) data.name = input.name;
      if (input.description !== undefined) data.description = input.description;
      if (input.servingYield !== undefined) {
        data.servingYield = input.servingYield;
      }
      if (input.notes !== undefined) data.notes = input.notes;
      if (input.categoryId !== undefined) {
        data.category =
          input.categoryId === null
            ? { disconnect: true }
            : { connect: { id: input.categoryId } };
      }

      await transaction.recipe.update({ where: { id: recipeId }, data });
      if (input.ingredients !== undefined) {
        await transaction.recipeIngredient.deleteMany({
          where: { recipeId },
        });
        await transaction.recipeIngredient.createMany({
          data: input.ingredients.map((ingredient, position) => ({
            recipeId,
            ingredientId: ingredient.ingredientId,
            quantity: ingredient.quantity,
            unit: ingredient.unit,
            position,
          })),
        });
      }
      if (input.steps !== undefined) {
        await transaction.recipeStep.deleteMany({ where: { recipeId } });
        await transaction.recipeStep.createMany({
          data: input.steps.map((step, position) => ({
            recipeId,
            instruction: step.instruction,
            position,
          })),
        });
      }
      if (input.expenses !== undefined) {
        await transaction.recipeExpense.deleteMany({ where: { recipeId } });
        await transaction.recipeExpense.createMany({
          data: input.expenses.map((expense, position) => ({
            recipeId,
            description: expense.description,
            amount: expense.amount,
            position,
          })),
        });
      }

      return transaction.recipe.findUniqueOrThrow({
        where: { id: recipeId },
        select: recipeSelect,
      });
    });

    return this.toResponse(recipe);
  }

  async archive(
    user: AuthenticatedUser,
    businessId: string,
    recipeId: string,
  ): Promise<RecipeResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    const existing = await this.findRecipe(businessId, recipeId);
    const recipe =
      existing.archivedAt === null
        ? await this.prisma.recipe.update({
            where: { id: recipeId },
            data: { archivedAt: new Date() },
            select: recipeSelect,
          })
        : existing;

    return this.toResponse(recipe);
  }

  async uploadImage(
    user: AuthenticatedUser,
    businessId: string,
    recipeId: string,
    file: Express.Multer.File | undefined,
  ): Promise<RecipeResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    if (!file) {
      throw new BadRequestException('An image file is required');
    }
    const existing = await this.findRecipe(businessId, recipeId);
    if (existing.archivedAt !== null) {
      throw new BadRequestException('Archived recipes cannot be modified');
    }

    const image = await this.imageStorage.save(file);
    let recipe: RecipePayload;
    try {
      recipe = await this.prisma.recipe.update({
        where: { id: recipeId },
        data: { imageKey: image.key, imageMimeType: image.mimeType },
        select: recipeSelect,
      });
    } catch (error) {
      await this.imageStorage.remove(image.key);
      throw error;
    }
    if (existing.imageKey) {
      await this.imageStorage.remove(existing.imageKey);
    }

    return this.toResponse(recipe);
  }

  async getImage(
    user: AuthenticatedUser,
    businessId: string,
    recipeId: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    await this.businessAccess.requireMember(businessId, user);
    const recipe = await this.findRecipe(businessId, recipeId);
    if (!recipe.imageKey || !recipe.imageMimeType) {
      throw new NotFoundException('Recipe image not found');
    }

    return {
      buffer: await this.imageStorage.read(recipe.imageKey),
      mimeType: recipe.imageMimeType,
    };
  }

  async removeImage(
    user: AuthenticatedUser,
    businessId: string,
    recipeId: string,
  ): Promise<RecipeResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    const existing = await this.findRecipe(businessId, recipeId);
    if (existing.archivedAt !== null) {
      throw new BadRequestException('Archived recipes cannot be modified');
    }
    if (!existing.imageKey) {
      return this.toResponse(existing);
    }

    const recipe = await this.prisma.recipe.update({
      where: { id: recipeId },
      data: { imageKey: null, imageMimeType: null },
      select: recipeSelect,
    });
    await this.imageStorage.remove(existing.imageKey);

    return this.toResponse(recipe);
  }

  private async validateReferences(
    transaction: Prisma.TransactionClient,
    businessId: string,
    input: CreateRecipeDto | UpdateRecipeDto,
  ): Promise<void> {
    if (input.categoryId) {
      const category = await transaction.category.findFirst({
        where: {
          id: input.categoryId,
          businessId,
          type: CategoryType.RECIPE,
        },
        select: { id: true },
      });
      if (!category) {
        throw new NotFoundException(
          'Recipe category not found in this business',
        );
      }
    }

    if (input.ingredients === undefined || input.ingredients.length === 0) {
      return;
    }

    const ingredientIds = [
      ...new Set(input.ingredients.map((item) => item.ingredientId)),
    ];
    const ingredients = await transaction.ingredient.findMany({
      where: { id: { in: ingredientIds }, businessId },
      select: { id: true, name: true, purchaseUnit: true, archivedAt: true },
    });
    const byId = new Map(ingredients.map((item) => [item.id, item]));

    for (const recipeIngredient of input.ingredients) {
      const ingredient = byId.get(recipeIngredient.ingredientId);
      if (!ingredient) {
        throw new NotFoundException(
          `Ingredient ${recipeIngredient.ingredientId} not found in this business`,
        );
      }
      if (ingredient.archivedAt !== null) {
        throw new BadRequestException(
          `Ingredient "${ingredient.name}" is archived and cannot be added to a recipe`,
        );
      }
      if (!areUnitsCompatible(ingredient.purchaseUnit, recipeIngredient.unit)) {
        throw new BadRequestException(
          `Usage unit "${recipeIngredient.unit}" is incompatible with ingredient "${ingredient.name}" (${ingredient.purchaseUnit})`,
        );
      }
    }
  }

  private async findRecipe(
    businessId: string,
    recipeId: string,
    transaction: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<RecipePayload> {
    const recipe = await transaction.recipe.findFirst({
      where: { id: recipeId, businessId },
      select: recipeSelect,
    });
    if (!recipe) {
      throw new NotFoundException('Recipe not found');
    }

    return recipe;
  }

  private toResponse(recipe: RecipePayload): RecipeResponseDto {
    return {
      id: recipe.id,
      businessId: recipe.businessId,
      categoryId: recipe.categoryId,
      name: recipe.name,
      description: recipe.description,
      servingYield: recipe.servingYield.toString(),
      notes: recipe.notes,
      imageUrl: recipe.imageKey
        ? `/api/v1/businesses/${recipe.businessId}/recipes/${recipe.id}/image`
        : null,
      archivedAt: recipe.archivedAt?.toISOString() ?? null,
      createdAt: recipe.createdAt.toISOString(),
      updatedAt: recipe.updatedAt.toISOString(),
      ingredients: recipe.ingredients.map((item) => {
        if (!isMeasurementUnit(item.unit)) {
          throw new InternalServerErrorException(
            'Stored recipe contains an unsupported measurement unit',
          );
        }
        return {
          id: item.id,
          ingredientId: item.ingredientId,
          ingredientName: item.ingredient.name,
          quantity: item.quantity.toString(),
          unit: item.unit,
          position: item.position,
        };
      }),
      steps: recipe.steps,
      expenses: recipe.expenses.map((expense) => ({
        ...expense,
        amount: expense.amount.toString(),
      })),
    };
  }
}

type RecipePayload = Prisma.RecipeGetPayload<{ select: typeof recipeSelect }>;
