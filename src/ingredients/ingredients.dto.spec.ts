import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AddIngredientPriceDto } from './add-ingredient-price.dto';
import { CreateIngredientDto } from './create-ingredient.dto';
import { IngredientsQueryDto } from './ingredients-query.dto';
import { PackagePriceInputDto } from './package-price-input.dto';
import { UpdateIngredientDto } from './update-ingredient.dto';

describe('ingredient request DTOs', () => {
  const validPrice = {
    purchaseUnit: 'kg',
    packageQuantity: '1.25',
    packagePrice: '1250.50',
  };

  it('validates and normalizes the initial ingredient and price fields', async () => {
    const ingredient = plainToInstance(CreateIngredientDto, {
      ...validPrice,
      name: '  Bread flour  ',
      code: ' FLOUR-1 ',
      effectiveAt: '2026-01-01T00:00:00.000Z',
    });

    await expect(validate(ingredient)).resolves.toHaveLength(0);
    expect(ingredient.name).toBe('Bread flour');
    expect(ingredient.code).toBe('FLOUR-1');
  });

  it('rejects unsupported units, malformed decimals, and dates without offsets', async () => {
    const price = plainToInstance(PackagePriceInputDto, {
      purchaseUnit: 'oz',
      packageQuantity: '1e3',
      packagePrice: '-1',
      effectiveAt: '2026-01-01T00:00:00',
    });

    await expect(validate(price)).resolves.toHaveLength(4);
  });

  it('rejects non-string package and descriptive values at the API boundary', async () => {
    const ingredient = plainToInstance(CreateIngredientDto, {
      purchaseUnit: 12,
      packageQuantity: 3,
      packagePrice: 10,
      name: 12,
      code: 12,
      brand: 12,
      description: 12,
    });

    const errors = await validate(ingredient);
    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining([
        'purchaseUnit',
        'packageQuantity',
        'packagePrice',
        'name',
        'code',
        'brand',
        'description',
      ]),
    );
  });

  it('validates ingredient updates and permits clearing nullable metadata', async () => {
    const update = plainToInstance(UpdateIngredientDto, {
      name: '  Flour  ',
      categoryId: null,
      description: null,
    });

    await expect(validate(update)).resolves.toHaveLength(0);
    expect(update.name).toBe('Flour');

    const invalidUpdate = plainToInstance(UpdateIngredientDto, { name: null });
    await expect(validate(invalidUpdate)).resolves.toHaveLength(1);
  });

  it('validates as-of timestamps, archive filter, and optional category filters', async () => {
    const validQuery = plainToInstance(IngredientsQueryDto, {
      asOf: '2026-01-01T00:00:00Z',
      includeArchived: 'true',
    });
    const falseArchiveQuery = plainToInstance(IngredientsQueryDto, {
      includeArchived: 'false',
    });
    const booleanArchiveQuery = plainToInstance(IngredientsQueryDto, {
      includeArchived: true,
    });
    const invalidQuery = plainToInstance(IngredientsQueryDto, {
      categoryId: 'not-a-uuid',
      asOf: '2026-01-01',
      includeArchived: 'yes',
    });

    await expect(validate(validQuery)).resolves.toHaveLength(0);
    expect(validQuery.includeArchived).toBe(true);
    await expect(validate(falseArchiveQuery)).resolves.toHaveLength(0);
    expect(falseArchiveQuery.includeArchived).toBe(false);
    await expect(validate(booleanArchiveQuery)).resolves.toHaveLength(0);
    expect(booleanArchiveQuery.includeArchived).toBe(true);
    await expect(validate(invalidQuery)).resolves.toHaveLength(3);

    const nonStringQuery = plainToInstance(IngredientsQueryDto, {
      asOf: 12,
    });
    await expect(validate(nonStringQuery)).resolves.toHaveLength(1);
  });

  it('uses the same validation rules when appending price history', async () => {
    const price = plainToInstance(AddIngredientPriceDto, {
      ...validPrice,
      source: ' Supplier invoice ',
    });

    await expect(validate(price)).resolves.toHaveLength(0);
    expect(price.source).toBe('Supplier invoice');
  });
});
