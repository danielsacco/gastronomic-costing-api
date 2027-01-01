import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRecipeDto } from './create-recipe.dto';
import { RecipesQueryDto } from './recipes-query.dto';
import { UpdateRecipeDto } from './update-recipe.dto';

describe('recipe DTO validation', () => {
  it('accepts exact positive yield, compatible-unit inputs, and zero expenses', async () => {
    const input = plainToInstance(CreateRecipeDto, {
      name: ' Bread ',
      description: ' A loaf ',
      servingYield: '8',
      ingredients: [
        {
          ingredientId: 'b98bcd70-f898-4c1b-9998-15160c91110c',
          quantity: '250.125',
          unit: 'g',
        },
      ],
      steps: [{ instruction: ' Mix. ' }],
      expenses: [{ description: ' Packaging ', amount: '0' }],
    });

    await expect(validate(input)).resolves.toHaveLength(0);
    expect(input.name).toBe('Bread');
    expect(input.steps[0]?.instruction).toBe('Mix.');
  });

  it('rejects invalid decimal values, units, and non-object nested entries', async () => {
    const input = plainToInstance(CreateRecipeDto, {
      name: 'Bread',
      description: 'A loaf',
      servingYield: '0',
      ingredients: [
        {
          ingredientId: 'b98bcd70-f898-4c1b-9998-15160c91110c',
          quantity: '0',
          unit: 'cup',
        },
      ],
      steps: [{ instruction: '   ' }],
      expenses: [{ description: 'Packaging', amount: '-0.01' }],
    });

    const errors = await validate(input);
    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining([
        'servingYield',
        'ingredients',
        'steps',
        'expenses',
      ]),
    );
  });

  it('parses strict boolean query values and rejects other strings', async () => {
    const included = plainToInstance(RecipesQueryDto, {
      includeArchived: 'true',
    });
    const excluded = plainToInstance(RecipesQueryDto, {
      includeArchived: 'false',
    });
    const invalid = plainToInstance(RecipesQueryDto, {
      includeArchived: 'yes',
    });

    expect(included.includeArchived).toBe(true);
    expect(excluded.includeArchived).toBe(false);
    await expect(validate(included)).resolves.toHaveLength(0);
    await expect(validate(excluded)).resolves.toHaveLength(0);
    await expect(validate(invalid)).resolves.toHaveLength(1);
  });

  it('allows partial updates while rejecting a cleared required description', async () => {
    const input = plainToInstance(UpdateRecipeDto, { name: 'Bread' });
    const invalid = plainToInstance(UpdateRecipeDto, { description: null });

    await expect(validate(input)).resolves.toHaveLength(0);
    await expect(validate(invalid)).resolves.toHaveLength(1);
  });
});
