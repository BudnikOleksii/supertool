import type { ValidationArguments, ValidationOptions } from 'class-validator';

import { registerDecorator } from 'class-validator';

import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';

export const checkIsCalendarDateValue = (value: unknown): value is string =>
  typeof value === 'string' && checkIsCalendarDate(value);

export const IsCalendarDate =
  (validationOptions?: ValidationOptions) =>
  (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'isCalendarDate',
      target: object.constructor,
      propertyName,
      ...(validationOptions ? { options: validationOptions } : {}),
      validator: {
        validate: checkIsCalendarDateValue,
        defaultMessage: (args: ValidationArguments): string =>
          `${args.property} must be a calendar date`,
      },
    });
  };
