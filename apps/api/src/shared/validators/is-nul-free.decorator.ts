import type { ValidationArguments, ValidationOptions } from 'class-validator';

import { registerDecorator } from 'class-validator';

const NUL_CHARACTER = '\u0000';

export const checkIsNulFree = (value: unknown): boolean =>
  typeof value !== 'string' || !value.includes(NUL_CHARACTER);

export const formatNulFreeMessage = (fieldName: string): string =>
  `${fieldName} must not contain the character U+0000`;

export const IsNulFree =
  (validationOptions?: ValidationOptions) =>
  (object: object, propertyName: string): void => {
    registerDecorator({
      name: 'isNulFree',
      target: object.constructor,
      propertyName,
      ...(validationOptions ? { options: validationOptions } : {}),
      validator: {
        validate: checkIsNulFree,
        defaultMessage: (args: ValidationArguments): string => formatNulFreeMessage(args.property),
      },
    });
  };
