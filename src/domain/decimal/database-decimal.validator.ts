import { ValidateBy, ValidationOptions } from 'class-validator';
import { DecimalValue } from './decimal-value';

type DecimalRequirement = 'positive' | 'non-negative';

const decimalPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

function isDatabaseDecimal(
  value: unknown,
  requirement: DecimalRequirement,
): boolean {
  if (typeof value !== 'string' || !decimalPattern.test(value)) {
    return false;
  }

  const unsignedValue = value.replace(/^[+-]/, '');
  const [integerPart = '', fractionPart = ''] = unsignedValue.split('.');
  const significantIntegerPart = integerPart.replace(/^0+/, '');
  if (significantIntegerPart.length > 20 || fractionPart.length > 18) {
    return false;
  }

  const decimal = DecimalValue.fromString(value);
  return requirement === 'positive'
    ? decimal.isPositive()
    : decimal.isNonNegative();
}

export function IsDatabaseDecimal(
  requirement: DecimalRequirement,
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isDatabaseDecimal',
      validator: {
        validate: (value: unknown) => isDatabaseDecimal(value, requirement),
        defaultMessage: () =>
          `Value must be a ${requirement} decimal fitting NUMERIC(38,18)`,
      },
    },
    validationOptions,
  );
}
