import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';

export const getIngredient = (page: Page, number: number): Locator =>
  page.getByRole('combobox', { name: `Ingredient ${number}`, exact: true });

export const openNewRecipe = async (page: Page): Promise<void> => {
  await page.goto(`${HEALTH_AND_FOOD_URL}/recipes/new`);
  await expect(page.getByRole('heading', { level: 1, name: 'New recipe' })).toBeVisible();
};

export const saveRecipe = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The recipe was saved.')).toBeVisible();
  await expect(page).toHaveURL(/\/recipes\/[0-9a-f-]{36}$/u);
};
