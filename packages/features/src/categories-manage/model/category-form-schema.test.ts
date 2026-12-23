import { describe, expect, it } from 'vitest';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';

import { categoryFormSchema } from './category-form-schema';

const LONGEST_NAME = 'a'.repeat(NAME_MAX_LENGTH);

const getNameError = (name: string): string | undefined => {
  const { error } = categoryFormSchema.safeParse({ name, type: 'expense', parentId: '' });
  const [issue] = error?.issues ?? [];

  return issue?.message;
};

describe('categoryFormSchema', () => {
  it('accepts a name up to the limit of the API, without the spaces around it', () => {
    expect(getNameError(LONGEST_NAME)).toBeUndefined();
    expect(getNameError(`  ${LONGEST_NAME}  `)).toBeUndefined();
  });

  it('names what is wrong with a name', () => {
    expect(getNameError(`${LONGEST_NAME}a`)).toBe('nameTooLong');
    expect(getNameError('   ')).toBe('nameRequired');
  });
});
