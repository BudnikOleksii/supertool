import { describe, expect, it } from 'vitest';

import type { RecipeQuantityUnit } from '@supertool/config/src/api-limits/recipe';

import type { RecipeFormValues } from './recipe-form-schema';

import { buildRecipeRequestBody } from './build-recipe-request-body';
import { EMPTY_INGREDIENT, EMPTY_YIELD } from './empty-item';
import { recipeFormSchema } from './recipe-form-schema';

const VALUES: RecipeFormValues = {
  name: ' Борщ ',
  ingredientList: [
    { ...EMPTY_INGREDIENT, name: ' Буряк ', quantity: '300' },
    { ...EMPTY_INGREDIENT, name: '  ' },
    { ...EMPTY_INGREDIENT, name: 'Яйце', quantity: '0,5', unit: 'portions' },
    { ...EMPTY_INGREDIENT, name: 'Сіль', unit: 'portions' },
  ],
  stepList: [{ text: ' Нарізати\nі зварити ' }, { text: ' \n ' }, { text: 'Посолити' }],
  yield: EMPTY_YIELD,
};
const TOO_LONG_NAME_LENGTH = 101;
const TOO_LONG_STEP_LENGTH = 1001;
const TOO_LONG_NAME = 'x'.repeat(TOO_LONG_NAME_LENGTH);
const TOO_LONG_STEP = 'x'.repeat(TOO_LONG_STEP_LENGTH);
const TOO_MANY_COUNT = 51;

const getIssueList = (change: Partial<RecipeFormValues>): string[] =>
  recipeFormSchema
    .safeParse({ ...VALUES, ...change })
    .error?.issues.map(({ path, message }) => `${path.join('.')}: ${message}`) ?? [];

describe('the values of the form of a recipe', () => {
  it('become a request without the empty items and the spaces around a text', () => {
    expect(buildRecipeRequestBody(recipeFormSchema.parse(VALUES))).toEqual({
      name: 'Борщ',
      ingredientList: [
        { name: 'Буряк', quantity: 300, unit: 'grams' },
        { name: 'Яйце', quantity: 0.5, unit: 'portions' },
        { name: 'Сіль' },
      ],
      stepList: ['Нарізати\nі зварити', 'Посолити'],
      yield: null,
    });
  });

  it('send a dish by its id, a kept ingredient by its own id, and the yield', () => {
    const link = { measure: 'portion', caloriesPerMeasure: 80 } as const;
    const egg = { ...EMPTY_INGREDIENT, name: 'Egg', unit: 'portions' } as const;

    expect(
      buildRecipeRequestBody({
        ...VALUES,
        ingredientList: [
          { ...egg, ingredientId: 'stored', quantity: '2', link: { ...link, dishId: 'egg' } },
          { ...egg, ingredientId: 'kept', link: { ...link, dishId: null } },
        ],
        yield: { quantity: '1200', unit: 'grams' },
      }),
    ).toMatchObject({
      ingredientList: [
        { id: 'stored', dishId: 'egg', quantity: 2, unit: 'portions' },
        { id: 'kept', name: 'Egg' },
      ],
      yield: { quantity: 1200, unit: 'grams' },
    });
  });

  it.each<[string, RecipeQuantityUnit]>([
    ['0', 'portions'],
    ['1.555', 'portions'],
    ['100.01', 'portions'],
    ['0', 'grams'],
    ['1.5', 'grams'],
    ['100001', 'grams'],
  ])('refuse the yield %s in %s', (quantity, unit) => {
    expect(getIssueList({ yield: { quantity, unit } })).toEqual(['yield.quantity: yieldInvalid']);
  });

  it.each<[string, RecipeQuantityUnit]>([
    ['0,01', 'portions'],
    ['100', 'portions'],
    ['1', 'grams'],
    ['100000', 'grams'],
  ])('take the yield %s in %s', (quantity, unit) => {
    expect(getIssueList({ yield: { quantity, unit } })).toEqual([]);
  });

  it.each<[string, Partial<RecipeFormValues>]>([
    ['name: nameRequired', { name: '  ' }],
    ['name: nameTooLong', { name: TOO_LONG_NAME }],
    [
      'ingredientList.0.name: nameRequired',
      { ingredientList: [{ ...EMPTY_INGREDIENT, quantity: '5' }] },
    ],
    [
      'ingredientList.0.name: nameTooLong',
      { ingredientList: [{ ...EMPTY_INGREDIENT, name: TOO_LONG_NAME }] },
    ],
    ['stepList.1.text: stepTooLong', { stepList: [{ text: '' }, { text: TOO_LONG_STEP }] }],
  ])('give the message %s', (issue, change) => {
    expect(getIssueList(change)).toEqual([issue]);
  });

  it.each<[string, RecipeQuantityUnit]>([
    ['0', 'grams'],
    ['1.5', 'grams'],
    ['10001', 'grams'],
    ['0', 'portions'],
    ['1.555', 'portions'],
    ['100.01', 'portions'],
    ['some', 'portions'],
  ])('refuse the quantity %s in %s', (quantity, unit) => {
    expect(
      getIssueList({ ingredientList: [{ ...EMPTY_INGREDIENT, name: 'Flour', quantity, unit }] }),
    ).toEqual(['ingredientList.0.quantity: quantityInvalid']);
  });

  it('name both wrong fields of one ingredient', () => {
    expect(
      getIssueList({
        ingredientList: [{ ...EMPTY_INGREDIENT, name: TOO_LONG_NAME, quantity: '0' }],
      }),
    ).toEqual(['ingredientList.0.name: nameTooLong', 'ingredientList.0.quantity: quantityInvalid']);
  });

  it('need one ingredient or one step', () => {
    const noIngredient = { ingredientList: [EMPTY_INGREDIENT] };
    const noStep = { stepList: [{ text: ' ' }] };

    expect(getIssueList({ ...noIngredient, ...noStep })).toEqual([
      'ingredientList: contentRequired',
    ]);
    expect(getIssueList({ ingredientList: [], stepList: [] })).toEqual([
      'ingredientList: contentRequired',
    ]);
    expect(getIssueList(noIngredient)).toEqual([]);
    expect(getIssueList(noStep)).toEqual([]);
  });

  it('hold no more items than the API takes', () => {
    const ingredientList = Array.from({ length: TOO_MANY_COUNT }, () => EMPTY_INGREDIENT);
    const stepList = Array.from({ length: TOO_MANY_COUNT }, () => ({ text: 'Boil' }));

    expect(getIssueList({ ingredientList })).toEqual([expect.stringMatching(/^ingredientList: /u)]);
    expect(getIssueList({ stepList })).toEqual([expect.stringMatching(/^stepList: /u)]);
  });
});
