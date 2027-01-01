import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { getIngredient, openNewRecipe, saveRecipe } from './recipe-form';

const FIRST = 1;

export const createRecipeWithCalories = async (page: Page, name: string): Promise<void> => {
  await openNewRecipe(page);
  await page.getByLabel('Name', { exact: true }).fill(name);
  await getIngredient(page, FIRST).fill('Beetroot');
  await page.getByRole('button', { name: 'New product for ingredient 1' }).click();
  const dialog = page.getByRole('dialog', { name: 'New product' });
  await dialog.getByLabel('Calories, kcal').fill('50');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  await page.getByLabel('Amount of ingredient 1').fill('1000');
  await page.getByLabel('Yield', { exact: true }).fill('2');
  await expect(page.getByRole('region', { name: 'Calories' })).toContainText(
    '250 kcal per portion',
  );
  await saveRecipe(page);
};
