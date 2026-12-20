import { ValidateBy, ValidationOptions } from 'class-validator';
import {
  dateTimeWithTimezonePattern,
  localDateTimePattern,
  resolveEffectiveDateTime,
} from './date-time';

function isValidEffectiveDateTime(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false;
  }

  if (
    !dateTimeWithTimezonePattern.test(value) &&
    !localDateTimePattern.test(value)
  ) {
    return false;
  }

  try {
    resolveEffectiveDateTime(value, 'UTC');
    return true;
  } catch {
    return false;
  }
}

export function IsEffectiveDateTime(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isEffectiveDateTime',
      validator: {
        validate: (value: unknown) => isValidEffectiveDateTime(value),
        defaultMessage: () =>
          'Value must be a valid ISO date-time (with offset or local wall-clock time)',
      },
    },
    validationOptions,
  );
}
