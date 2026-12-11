import {
  DecimalValue,
  DivisionByZeroError,
  InvalidDecimalScaleError,
  InvalidDecimalShiftError,
  InvalidDecimalValueError,
} from './decimal-value';

describe('DecimalValue', () => {
  it('adds and subtracts values with different scales exactly', () => {
    const left = DecimalValue.fromString('99999999999999999999.99');
    const right = DecimalValue.fromString('0.01');

    expect(left.add(right).toString()).toBe('100000000000000000000');
    expect(left.subtract(right).toString()).toBe('99999999999999999999.98');
  });

  it('checks decimal signs without converting through floating point', () => {
    expect(DecimalValue.fromString('0.0001').isPositive()).toBe(true);
    expect(DecimalValue.fromString('0').isPositive()).toBe(false);
    expect(DecimalValue.fromString('0').isNonNegative()).toBe(true);
    expect(DecimalValue.fromString('-0.01').isNonNegative()).toBe(false);
  });

  it('multiplies without intermediate rounding', () => {
    const result = DecimalValue.fromString('12345678901234567890.123')
      .multiply(DecimalValue.fromString('0.0007'))
      .toString();

    expect(result).toBe('8641975230864197.5230861');
  });

  it('rounds division half-up only at the requested scale', () => {
    expect(
      DecimalValue.fromString('1')
        .divide(DecimalValue.fromString('3'), 6)
        .toString(),
    ).toBe('0.333333');
    expect(
      DecimalValue.fromString('-1')
        .divide(DecimalValue.fromString('8'), 2)
        .toFixed(2),
    ).toBe('-0.13');
    expect(
      DecimalValue.fromString('1')
        .divide(DecimalValue.fromString('-8'), 2)
        .toFixed(2),
    ).toBe('-0.13');
  });

  it('rounds positive and negative midpoint values away from zero', () => {
    expect(DecimalValue.fromString('1.005').round(2).toFixed(2)).toBe('1.01');
    expect(DecimalValue.fromString('-1.005').round(2).toFixed(2)).toBe('-1.01');
  });

  it('shifts decimal places without losing precision', () => {
    expect(DecimalValue.fromString('0.0001').shift(3).toString()).toBe('0.1');
    expect(DecimalValue.fromString('123').shift(-3).toString()).toBe('0.123');
  });

  it('formats the requested number of decimal places', () => {
    expect(DecimalValue.fromString('12.3').toFixed(3)).toBe('12.300');
    expect(DecimalValue.fromString('1.2009').toFixed(2)).toBe('1.20');
    expect(DecimalValue.fromString('-0.004').toFixed(2)).toBe('0.00');
  });

  it('rejects exponent notation and malformed decimal strings', () => {
    expect(() => DecimalValue.fromString('1e3')).toThrow(
      InvalidDecimalValueError,
    );
    expect(() => DecimalValue.fromString('')).toThrow(InvalidDecimalValueError);
  });

  it('rejects division by zero and invalid scales', () => {
    expect(() =>
      DecimalValue.fromString('1').divide(DecimalValue.fromString('0'), 2),
    ).toThrow(DivisionByZeroError);
    expect(() => DecimalValue.fromString('1').round(-1)).toThrow(
      InvalidDecimalScaleError,
    );
    expect(() => DecimalValue.fromString('1').shift(1.5)).toThrow(
      InvalidDecimalShiftError,
    );
  });
});
