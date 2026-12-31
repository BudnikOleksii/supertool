import { describe, expect, it } from 'vitest';

import { CATEGORY_DELETE_REFUSAL_REASON } from '@supertool/config/src/api-limits/category';

import enMessages from '../../messages/en/categories-manage.json';
import ukMessages from '../../messages/uk/categories-manage.json';

describe('the texts of a refused category delete', () => {
  it.each([
    ['English', enMessages.delete.errors],
    ['Ukrainian', ukMessages.delete.errors],
  ])('exist in %s for every reason', (_language, messages) => {
    expect(Object.keys(messages)).toEqual(
      expect.arrayContaining(Object.values(CATEGORY_DELETE_REFUSAL_REASON)),
    );
  });

  it('name the collision and the ways on in English', () => {
    expect(enMessages.delete.errors.SUBCATEGORY_NAME_TAKEN).toBe(
      'A subcategory has the same name as a category in the chosen place. Choose another place, or rename one of them first.',
    );
  });

  it('name the collision and the ways on in Ukrainian', () => {
    expect(ukMessages.delete.errors.SUBCATEGORY_NAME_TAKEN).toBe(
      'Підкатегорія має таку саму назву, як категорія в обраному місці. Оберіть інше місце або спершу перейменуйте одну з них.',
    );
  });
});
