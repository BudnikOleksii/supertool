import { DECORATORS } from '@nestjs/swagger';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { UpdateUserDto } from './update-user.dto';

const NON_STRING_NAME = 123;

interface ValidationOutcome {
  dto: UpdateUserDto;
  errorPropertyList: string[];
}

const getSchemaOptions = (propertyName: keyof UpdateUserDto): unknown =>
  Reflect.getMetadata(DECORATORS.API_MODEL_PROPERTIES, UpdateUserDto.prototype, propertyName);

const getDocumentedMaxLength = (propertyName: keyof UpdateUserDto): number => {
  const schemaOptions = getSchemaOptions(propertyName);

  if (
    typeof schemaOptions !== 'object' ||
    schemaOptions === null ||
    !('maxLength' in schemaOptions) ||
    typeof schemaOptions.maxLength !== 'number'
  ) {
    throw new TypeError(`UpdateUserDto.${propertyName} documents no maxLength`);
  }

  return schemaOptions.maxLength;
};

const validateBody = async (input: Record<string, unknown>): Promise<ValidationOutcome> => {
  const dto = plainToInstance(UpdateUserDto, input);
  const errorList = await validate(dto);

  return { dto, errorPropertyList: errorList.map((error) => error.property) };
};

describe('UpdateUserDto', () => {
  it('trims the surrounding whitespace of first and last name', async () => {
    const { dto, errorPropertyList } = await validateBody({
      firstName: '  Ann ',
      lastName: ' Smith  ',
    });

    expect(errorPropertyList).toEqual([]);
    expect(dto.firstName).toBe('Ann');
    expect(dto.lastName).toBe('Smith');
  });

  it('rejects a whitespace-only first name', async () => {
    const { errorPropertyList } = await validateBody({ firstName: '   ' });

    expect(errorPropertyList).toContain('firstName');
  });

  it('applies the length limit to the trimmed first name', async () => {
    const expectedFirstName = 'a'.repeat(getDocumentedMaxLength('firstName'));

    const { dto, errorPropertyList } = await validateBody({
      firstName: ` ${expectedFirstName} `,
    });

    expect(errorPropertyList).toEqual([]);
    expect(dto.firstName).toBe(expectedFirstName);
  });

  it('accepts a whitespace-only last name as an empty string', async () => {
    const { dto, errorPropertyList } = await validateBody({ lastName: '   ' });

    expect(errorPropertyList).toEqual([]);
    expect(dto.lastName).toBe('');
  });

  it('leaves the name fields undefined when the payload has none', async () => {
    const { dto, errorPropertyList } = await validateBody({ locale: 'uk' });

    expect(errorPropertyList).toEqual([]);
    expect(dto.firstName).toBeUndefined();
    expect(dto.lastName).toBeUndefined();
  });

  it('still rejects a non-string first name', async () => {
    const { errorPropertyList } = await validateBody({ firstName: NON_STRING_NAME });

    expect(errorPropertyList).toContain('firstName');
  });

  it('rejects a null first name', async () => {
    const { errorPropertyList } = await validateBody({ firstName: null });

    expect(errorPropertyList).toEqual(['firstName']);
  });

  it('accepts a null last name and keeps it null', async () => {
    const { dto, errorPropertyList } = await validateBody({ lastName: null });

    expect(errorPropertyList).toEqual([]);
    expect(dto.lastName).toBeNull();
  });

  it('documents only the last name as nullable', () => {
    expect(getSchemaOptions('lastName')).toMatchObject({ nullable: true });
    expect(getSchemaOptions('firstName')).not.toHaveProperty('nullable');
  });
});

describe('UpdateUserDto preference fields', () => {
  it.each(['locale', 'defaultCurrency', 'onboardingCompleted'])(
    'rejects a null %s',
    async (propertyName) => {
      const { errorPropertyList } = await validateBody({ [propertyName]: null });

      expect(errorPropertyList).toEqual([propertyName]);
    },
  );

  it('leaves the preference fields undefined when the payload has none', async () => {
    const { dto, errorPropertyList } = await validateBody({ firstName: 'Ann' });

    expect(errorPropertyList).toEqual([]);
    expect(dto.locale).toBeUndefined();
    expect(dto.defaultCurrency).toBeUndefined();
    expect(dto.onboardingCompleted).toBeUndefined();
  });
});
