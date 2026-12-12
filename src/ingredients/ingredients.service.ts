import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CategoryType, Prisma } from '../generated/prisma/client';
import { DecimalValue } from '../domain/decimal/decimal-value';
import {
  areUnitsCompatible,
  getCompatibleMeasurementUnits,
} from '../domain/units/units';
import type { MeasurementUnit } from '../domain/units/units';
import { BusinessAccessService } from '../businesses/business-access.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';
import { AddIngredientPriceDto } from './add-ingredient-price.dto';
import { CompatibleUnitsResponseDto } from './compatible-units-response.dto';
import { CreateIngredientDto } from './create-ingredient.dto';
import { IngredientPriceResponseDto } from './ingredient-price-response.dto';
import { IngredientResponseDto } from './ingredient-response.dto';
import { IngredientsQueryDto } from './ingredients-query.dto';
import { PackagePriceInputDto } from './package-price-input.dto';
import { UpdateIngredientDto } from './update-ingredient.dto';

const ingredientSelect = {
  id: true,
  name: true,
  purchaseUnit: true,
  code: true,
  brand: true,
  description: true,
  categoryId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.IngredientSelect;

const priceSelect = {
  id: true,
  packageUnit: true,
  packageQuantity: true,
  packagePrice: true,
  currencyCode: true,
  effectiveAt: true,
  createdAt: true,
  source: true,
  note: true,
} satisfies Prisma.IngredientPriceSelect;

const priceOrderBy: Prisma.IngredientPriceOrderByWithRelationInput[] = [
  { effectiveAt: 'desc' },
  { createdAt: 'desc' },
  { id: 'desc' },
];

@Injectable()
export class IngredientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businessAccess: BusinessAccessService,
  ) {}

  async list(
    user: AuthenticatedUser,
    businessId: string,
    query: IngredientsQueryDto,
  ): Promise<IngredientResponseDto[]> {
    await this.businessAccess.requireMember(businessId, user);
    const asOf = query.asOf ? new Date(query.asOf) : new Date();
    const ingredients = await this.prisma.ingredient.findMany({
      where: {
        businessId,
        ...(query.includeArchived ? {} : { archivedAt: null }),
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      },
      select: {
        ...ingredientSelect,
        priceHistory: {
          where: { effectiveAt: { lte: asOf } },
          orderBy: priceOrderBy,
          take: 1,
          select: priceSelect,
        },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });

    return ingredients.map((ingredient) =>
      this.toResponse(ingredient, ingredient.priceHistory[0] ?? null),
    );
  }

  async get(
    user: AuthenticatedUser,
    businessId: string,
    ingredientId: string,
    asOfInput?: string,
  ): Promise<IngredientResponseDto> {
    await this.businessAccess.requireMember(businessId, user);
    const ingredient = await this.findIngredient(businessId, ingredientId);
    const price = await this.findPriceAt(
      ingredientId,
      asOfInput ? new Date(asOfInput) : new Date(),
    );

    return this.toResponse(ingredient, price);
  }

  async create(
    user: AuthenticatedUser,
    businessId: string,
    input: CreateIngredientDto,
  ): Promise<IngredientResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    const effectiveAt = this.getEffectiveAt(input.effectiveAt);
    if (effectiveAt > new Date()) {
      throw new BadRequestException(
        'The initial ingredient price cannot be effective in the future',
      );
    }

    await this.validateIngredientCategory(businessId, input.categoryId);
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { currencyCode: true },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    const ingredient = await this.prisma.ingredient.create({
      data: {
        businessId,
        name: input.name,
        purchaseUnit: input.purchaseUnit,
        code: input.code ?? null,
        brand: input.brand ?? null,
        description: input.description ?? null,
        categoryId: input.categoryId ?? null,
        priceHistory: {
          create: {
            ...this.priceData(input, business.currencyCode, user, effectiveAt),
          },
        },
      },
      select: {
        ...ingredientSelect,
        priceHistory: {
          orderBy: priceOrderBy,
          take: 1,
          select: priceSelect,
        },
      },
    });

    return this.toResponse(ingredient, ingredient.priceHistory[0] ?? null);
  }

  async update(
    user: AuthenticatedUser,
    businessId: string,
    ingredientId: string,
    input: UpdateIngredientDto,
  ): Promise<IngredientResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    if (Object.values(input).every((value) => value === undefined)) {
      throw new BadRequestException(
        'At least one ingredient field is required',
      );
    }

    const existing = await this.findIngredient(businessId, ingredientId);
    if (existing.archivedAt !== null) {
      throw new BadRequestException(
        'Archived ingredients cannot be modified until restored',
      );
    }
    if (input.categoryId) {
      await this.validateIngredientCategory(businessId, input.categoryId);
    }

    const data: Prisma.IngredientUpdateInput = {};
    if (input.name !== undefined) data.name = input.name;
    if (input.code !== undefined) data.code = input.code;
    if (input.brand !== undefined) data.brand = input.brand;
    if (input.description !== undefined) data.description = input.description;
    if (input.categoryId !== undefined) {
      data.category =
        input.categoryId === null
          ? { disconnect: true }
          : { connect: { id: input.categoryId } };
    }

    const ingredient = await this.prisma.ingredient.update({
      where: { id: ingredientId },
      data,
      select: ingredientSelect,
    });
    const currentPrice = await this.findPriceAt(ingredientId, new Date());

    return this.toResponse(ingredient, currentPrice);
  }

  async addPrice(
    user: AuthenticatedUser,
    businessId: string,
    ingredientId: string,
    input: AddIngredientPriceDto,
  ): Promise<IngredientPriceResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    const ingredient = await this.findIngredient(businessId, ingredientId);
    if (ingredient.archivedAt !== null) {
      throw new BadRequestException(
        'Archived ingredients cannot receive new prices until restored',
      );
    }
    if (!areUnitsCompatible(ingredient.purchaseUnit, input.purchaseUnit)) {
      throw new BadRequestException(
        'Purchase unit must be compatible with the ingredient measurement dimension',
      );
    }
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { currencyCode: true },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    const price = await this.prisma.ingredientPrice.create({
      data: {
        ingredientId,
        ...this.priceData(
          input,
          business.currencyCode,
          user,
          this.getEffectiveAt(input.effectiveAt),
        ),
      },
      select: priceSelect,
    });

    return this.toPriceResponse(price);
  }

  async getCompatibleUnits(
    user: AuthenticatedUser,
    businessId: string,
    ingredientId: string,
  ): Promise<CompatibleUnitsResponseDto> {
    await this.businessAccess.requireMember(businessId, user);
    const ingredient = await this.findIngredient(businessId, ingredientId);

    return {
      units: getCompatibleMeasurementUnits(ingredient.purchaseUnit),
    };
  }

  async archive(
    user: AuthenticatedUser,
    businessId: string,
    ingredientId: string,
  ): Promise<IngredientResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    const ingredient = await this.findIngredient(businessId, ingredientId);
    const updated =
      ingredient.archivedAt === null
        ? await this.prisma.ingredient.update({
            where: { id: ingredientId },
            data: { archivedAt: new Date() },
            select: ingredientSelect,
          })
        : ingredient;
    const currentPrice = await this.findPriceAt(ingredientId, new Date());

    return this.toResponse(updated, currentPrice);
  }

  async restore(
    user: AuthenticatedUser,
    businessId: string,
    ingredientId: string,
  ): Promise<IngredientResponseDto> {
    await this.businessAccess.requireWriter(businessId, user);
    const ingredient = await this.findIngredient(businessId, ingredientId);
    const updated =
      ingredient.archivedAt === null
        ? ingredient
        : await this.prisma.ingredient.update({
            where: { id: ingredientId },
            data: { archivedAt: null },
            select: ingredientSelect,
          });
    const currentPrice = await this.findPriceAt(ingredientId, new Date());

    return this.toResponse(updated, currentPrice);
  }

  async listPriceHistory(
    user: AuthenticatedUser,
    businessId: string,
    ingredientId: string,
  ): Promise<IngredientPriceResponseDto[]> {
    await this.businessAccess.requireMember(businessId, user);
    await this.findIngredient(businessId, ingredientId);
    const prices = await this.prisma.ingredientPrice.findMany({
      where: { ingredientId },
      select: priceSelect,
      orderBy: priceOrderBy,
    });

    return prices.map((price) => this.toPriceResponse(price));
  }

  private async findIngredient(businessId: string, ingredientId: string) {
    const ingredient = await this.prisma.ingredient.findFirst({
      where: { id: ingredientId, businessId },
      select: ingredientSelect,
    });

    if (!ingredient) {
      throw new NotFoundException('Ingredient not found');
    }

    return ingredient;
  }

  private async findPriceAt(ingredientId: string, asOf: Date) {
    return this.prisma.ingredientPrice.findFirst({
      where: { ingredientId, effectiveAt: { lte: asOf } },
      select: priceSelect,
      orderBy: priceOrderBy,
    });
  }

  private async validateIngredientCategory(
    businessId: string,
    categoryId: string | null | undefined,
  ): Promise<void> {
    if (categoryId == null) {
      return;
    }

    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, businessId, type: CategoryType.INGREDIENT },
      select: { id: true },
    });

    if (!category) {
      throw new NotFoundException('Ingredient category not found');
    }
  }

  private getEffectiveAt(value?: string): Date {
    return value ? new Date(value) : new Date();
  }

  private priceData(
    input: PackagePriceInputDto,
    currencyCode: string,
    user: AuthenticatedUser,
    effectiveAt: Date,
  ): Prisma.IngredientPriceCreateWithoutIngredientInput {
    return {
      packageUnit: input.purchaseUnit,
      packageQuantity: input.packageQuantity,
      packagePrice: input.packagePrice,
      currencyCode,
      effectiveAt,
      createdBySubject: user.subject,
      createdByIssuer: user.issuer,
      source: input.source ?? null,
      note: input.note ?? null,
    };
  }

  private toResponse(
    ingredient: Prisma.IngredientGetPayload<{
      select: typeof ingredientSelect;
    }>,
    currentPrice: PricePayload | null,
  ): IngredientResponseDto {
    return {
      id: ingredient.id,
      name: ingredient.name,
      purchaseUnit: ingredient.purchaseUnit as MeasurementUnit,
      code: ingredient.code,
      brand: ingredient.brand,
      description: ingredient.description,
      categoryId: ingredient.categoryId,
      archivedAt: ingredient.archivedAt
        ? ingredient.archivedAt.toISOString()
        : null,
      createdAt: ingredient.createdAt.toISOString(),
      updatedAt: ingredient.updatedAt.toISOString(),
      currentPrice: currentPrice ? this.toPriceResponse(currentPrice) : null,
    };
  }

  private toPriceResponse(price: PricePayload): IngredientPriceResponseDto {
    const unitCost = DecimalValue.fromString(price.packagePrice.toString())
      .divide(DecimalValue.fromString(price.packageQuantity.toString()), 18)
      .toString();

    return {
      id: price.id,
      purchaseUnit: price.packageUnit,
      packageQuantity: price.packageQuantity.toString(),
      packagePrice: price.packagePrice.toString(),
      unitCost,
      currencyCode: price.currencyCode,
      effectiveAt: price.effectiveAt.toISOString(),
      createdAt: price.createdAt.toISOString(),
      ...(price.source === null ? {} : { source: price.source }),
      ...(price.note === null ? {} : { note: price.note }),
    };
  }
}

type PricePayload = Prisma.IngredientPriceGetPayload<{
  select: typeof priceSelect;
}>;
