import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';

const API_PATH = `${HEALTH_AND_FOOD_URL}/api/v1`;

const createByApi = async (page: Page, path: string, data: object): Promise<string> => {
  const response = await page.request.post(`${API_PATH}/${path}`, {
    data,
    headers: { origin: HEALTH_AND_FOOD_URL },
  });
  expect(response.ok()).toBe(true);
  const body: unknown = await response.json();
  expect(body).toMatchObject({ id: expect.any(String) });

  return String(Reflect.get(Object(body), 'id'));
};

export const createRecipeWithCalories = async (page: Page, name: string): Promise<void> => {
  const dishId = await createByApi(page, 'dishes', {
    name: 'Beetroot',
    measure: 'hundredGrams',
    calories: 50,
  });
  await createByApi(page, 'recipes', {
    name,
    ingredientList: [{ dishId, quantity: 1000, unit: 'grams' }],
    stepList: ['Boil'],
    yield: { quantity: 2, unit: 'portions' },
  });
};
