import { ValidateBy, ValidationOptions } from 'class-validator';
import { isValidIanaTimeZone } from './date-time';

export function IsIanaTimeZone(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isIanaTimeZone',
      validator: {
        validate: (value: unknown) => isValidIanaTimeZone(value),
        defaultMessage: () =>
          'timeZone must be a valid IANA time zone identifier',
      },
    },
    validationOptions,
  );
}
