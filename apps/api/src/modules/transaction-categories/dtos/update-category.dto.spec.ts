import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { UpdateCategoryDto } from './update-category.dto';

interface ValidationOutcome {
  dto: UpdateCategoryDto;
  errorPropertyList: string[];
}

const validateBody = async (input: Record<string, unknown>): Promise<ValidationOutcome> => {
  const dto = plainToInstance(UpdateCategoryDto, input);
  const errorList = await validate(dto);

  return { dto, errorPropertyList: errorList.map((error) => error.property) };
};

describe('UpdateCategoryDto', () => {
  it('rejects a null name', async () => {
    const { errorPropertyList } = await validateBody({ name: null });

    expect(errorPropertyList).toEqual(['name']);
  });

  it('accepts a null parent alone, keeps it null and leaves the name undefined', async () => {
    const { dto, errorPropertyList } = await validateBody({ parentId: null });

    expect(errorPropertyList).toEqual([]);
    expect(dto.parentId).toBeNull();
    expect(dto.name).toBeUndefined();
  });
});
