import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CategoryType } from '../generated/prisma/client';
import { CategoriesQueryDto } from './categories-query.dto';
import { CreateCategoryDto } from './create-category.dto';
import { UpdateCategoryDto } from './update-category.dto';

describe('category request DTOs', () => {
  it('trims and validates a category name and type', async () => {
    const category = plainToInstance(CreateCategoryDto, {
      name: '  Dry goods  ',
      type: CategoryType.INGREDIENT,
    });

    await expect(validate(category)).resolves.toHaveLength(0);
    expect(category.name).toBe('Dry goods');
  });

  it('rejects empty names and unsupported category types', async () => {
    const category = plainToInstance(CreateCategoryDto, {
      name: '  ',
      type: 'OTHER',
    });

    await expect(
      validate(category).then((errors) =>
        errors.map(({ property }) => property),
      ),
    ).resolves.toEqual(['name', 'type']);

    const nonString = plainToInstance(CreateCategoryDto, {
      name: 12,
      type: CategoryType.INGREDIENT,
    });
    await expect(validate(nonString)).resolves.toHaveLength(1);
  });

  it('validates category filters and renames', async () => {
    const query = plainToInstance(CategoriesQueryDto, {
      type: CategoryType.RECIPE,
    });
    const update = plainToInstance(UpdateCategoryDto, {
      name: '  Breads  ',
    });

    await expect(validate(query)).resolves.toHaveLength(0);
    await expect(validate(update)).resolves.toHaveLength(0);
    expect(update.name).toBe('Breads');

    const invalidQuery = plainToInstance(CategoriesQueryDto, { type: 'OTHER' });
    const invalidUpdate = plainToInstance(UpdateCategoryDto, { name: 12 });
    await expect(validate(invalidQuery)).resolves.toHaveLength(1);
    await expect(validate(invalidUpdate)).resolves.toHaveLength(1);
  });
});
