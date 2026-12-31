import { describe, expect, it } from 'vitest';

import { buildDishRequestBody } from './build-dish-request-body';
import { dishFormSchema } from './dish-form-schema';

const VALUES = { name: 'Борщ', measure: 'portion', calories: '250' } as const;
const MAX_NAME_LENGTH = 100;
const LONGEST_NAME = 'x'.repeat(MAX_NAME_LENGTH);

const getMessageList = (override: Partial<Record<keyof typeof VALUES, unknown>>): string[] => {
  const { error } = dishFormSchema.safeParse({ ...VALUES, ...override });

  return (error?.issues ?? []).map((issue) => `${issue.path.join('.')}: ${issue.message}`);
};

describe('dishFormSchema', () => {
  it('removes the spaces around the name and the calories', () => {
    const values = dishFormSchema.parse({ ...VALUES, name: '  Борщ ', calories: ' 250 ' });

    expect(values).toEqual(VALUES);
    expect(buildDishRequestBody(values)).toEqual({ ...VALUES, calories: 250 });
  });

  it.each([{ calories: '0' }, { calories: '10000' }, { name: 'x' }, { name: LONGEST_NAME }])(
    'accepts the bound %o',
    (override) => {
      expect(getMessageList(override)).toEqual([]);
    },
  );

  it.each([
    [{ name: '' }, 'name: nameRequired'],
    [{ name: '   ' }, 'name: nameRequired'],
    [{ name: `${LONGEST_NAME}x` }, 'name: nameTooLong'],
    [{ calories: '' }, 'calories: caloriesRequired'],
    [{ calories: '  ' }, 'calories: caloriesRequired'],
    [{ calories: '10001' }, 'calories: caloriesInvalid'],
    [{ calories: '-1' }, 'calories: caloriesInvalid'],
    [{ calories: '2.5' }, 'calories: caloriesInvalid'],
    [{ calories: '1e3' }, 'calories: caloriesInvalid'],
    [{ calories: 'many' }, 'calories: caloriesInvalid'],
  ])('refuses %o with one message', (override, message) => {
    expect(getMessageList(override)).toEqual([message]);
  });

  it('refuses an unknown measure', () => {
    expect(dishFormSchema.safeParse({ ...VALUES, measure: 'spoon' }).success).toBe(false);
  });
});
