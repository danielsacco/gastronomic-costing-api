import { validate } from 'class-validator';
import { IsDatabaseDecimal } from './database-decimal.validator';

class DecimalInput {
  @IsDatabaseDecimal('positive')
  quantity!: string;

  @IsDatabaseDecimal('non-negative')
  price!: string;
}

describe('IsDatabaseDecimal', () => {
  async function errorsFor(quantity: string, price: string): Promise<string[]> {
    const input = Object.assign(new DecimalInput(), { quantity, price });
    const errors = await validate(input);
    return errors.map(({ property }) => property);
  }

  it('accepts valid positive quantities and non-negative prices', async () => {
    await expect(errorsFor('0.000000000000000001', '0')).resolves.toEqual([]);
    await expect(
      errorsFor('99999999999999999999.99', '12.34'),
    ).resolves.toEqual([]);
  });

  it('rejects invalid signs, scale, precision, and exponent notation', async () => {
    await expect(errorsFor('0', '-1')).resolves.toEqual(['quantity', 'price']);
    await expect(errorsFor('1.0000000000000000001', '1e3')).resolves.toEqual([
      'quantity',
      'price',
    ]);
    await expect(errorsFor('100000000000000000000', '1')).resolves.toEqual([
      'quantity',
    ]);
  });

  it('rejects non-string values', async () => {
    const input = Object.assign(new DecimalInput(), {
      quantity: 1,
      price: 2,
    });

    await expect(validate(input)).resolves.toHaveLength(2);
  });
});
