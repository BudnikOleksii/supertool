import { describe, expect, it } from 'vitest';

import { buildRecipeFormValues } from './build-recipe-form-values';

const WITHOUT_DISH = {
  dishId: null,
  measure: null,
  caloriesPerMeasure: null,
  calories: null,
};
const EMPTY_INGREDIENT = { name: '', quantity: '', unit: 'grams' };

describe('the first values of the form of a recipe', () => {
  it('are one empty ingredient and one empty step without a recipe', () => {
    expect(buildRecipeFormValues(null)).toEqual({
      name: '',
      ingredientList: [EMPTY_INGREDIENT],
      stepList: [{ text: '' }],
    });
  });

  it('are the values of a stored recipe, with an empty item where it has none', () => {
    const recipe = {
      id: 'recipe-1',
      name: 'Borscht',
      ingredientList: [
        { ...WITHOUT_DISH, id: 'egg', name: 'Egg', quantity: 0.5, unit: 'portions' as const },
        { ...WITHOUT_DISH, id: 'salt', name: 'Salt', quantity: null, unit: null },
      ],
      stepList: ['Chop\nand boil', 'Serve'],
      yield: null,
      calories: { wholeRecipe: null, perMeasure: null, measure: null, problemList: [] },
      dishId: null,
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
    };
    const values = {
      name: 'Borscht',
      ingredientList: [
        { name: 'Egg', quantity: '0.5', unit: 'portions' },
        { name: 'Salt', quantity: '', unit: 'grams' },
      ],
      stepList: [{ text: 'Chop\nand boil' }, { text: 'Serve' }],
    };

    expect(buildRecipeFormValues(recipe)).toEqual(values);
    expect(buildRecipeFormValues({ ...recipe, stepList: [] })).toEqual({
      ...values,
      stepList: [{ text: '' }],
    });
    expect(buildRecipeFormValues({ ...recipe, ingredientList: [] })).toEqual({
      ...values,
      ingredientList: [EMPTY_INGREDIENT],
    });
  });
});
