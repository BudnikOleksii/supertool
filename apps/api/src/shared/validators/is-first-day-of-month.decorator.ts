import type { ValidationArguments, ValidationOptions } from 'class-validator';

import { registerDecorator } from 'class-validator';

import { checkIsCalendarDateValue } from './is-calendar-date.decorator';

const FIRST_DAY_SUFFIX = '-01';

export const IsFirstDayOfMonth =
  (validationOptions?: ValidationOptions) =>
  (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'isFirstDayOfMonth',
      target: object.constructor,
      propertyName,
      ...(validationOptions ? { options: validationOptions } : {}),
      validator: {
        validate: (value: unknown): boolean =>
          !checkIsCalendarDateValue(value) || value.endsWith(FIRST_DAY_SUFFIX),
        defaultMessage: (args: ValidationArguments): string =>
          `${args.property} must be the first day of a month`,
      },
    });
  };
