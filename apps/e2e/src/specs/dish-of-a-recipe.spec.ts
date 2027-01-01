import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';
import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest as test } from '../support/account-test';
import { createRecipeWithCalories } from '../support/create-recipe-with-calories';
import { checkHasSideOverflow } from '../support/element-box';

const NAME_MAX_LENGTH = 100;
const LONGEST_NAME = 'W'.repeat(NAME_MAX_LENGTH);

test('the dish of a recipe leads to the recipe and shares its name', async ({ page }) => {
  await createRecipeWithCalories(page, 'Borscht');
  await page.goto(`${HEALTH_AND_FOOD_URL}/dishes`);
  const row = page.getByRole('listitem').filter({ hasText: 'Borscht' });
  await expect(row).toContainText('250 kcal per portion');
  await expect(row.getByRole('button', { name: 'Delete “Borscht”' })).toBeHidden();

  await row.getByRole('link', { name: 'From a recipe, open “Borscht”' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Borscht' })).toBeVisible();

  await page.goBack();
  await page.getByRole('button', { name: 'Edit “Borscht”' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit dish' });
  await expect(dialog.getByText('250 kcal per portion')).toBeVisible();
  await dialog.getByRole('textbox').fill('Green borscht');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The dish “Green borscht” was saved.')).toBeVisible();

  await page.getByRole('link', { name: 'From a recipe, open “Green borscht”' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Green borscht' })).toBeVisible();
});

test('the longest name of a recipe fits the list on a phone', async ({ page }) => {
  await page.setViewportSize(PHONE_VIEWPORT);
  await createRecipeWithCalories(page, LONGEST_NAME);
  await page.goto(`${HEALTH_AND_FOOD_URL}/dishes`);

  await expect(
    page.getByRole('link', { name: `From a recipe, open “${LONGEST_NAME}”` }),
  ).toBeVisible();
  expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
});
