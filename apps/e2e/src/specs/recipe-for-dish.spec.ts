import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';
import { accountTest as test } from '../support/account-test';
import { expectNoSkippedHeadingLevel } from '../support/heading-levels';
import { getIngredient, saveRecipe } from '../support/recipe-form';

const DISHES_URL = `${HEALTH_AND_FOOD_URL}/dishes`;
const DIARY_URL = `${HEALTH_AND_FOOD_URL}/diary`;
const FIRST = 1;
const DISH_COUNT = 2;

const addDish = async (page: Page, name: string, calories: string): Promise<void> => {
  await page.goto(DISHES_URL);
  await page.getByRole('button', { name: 'Add dish' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add dish' });
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  await dialog.getByLabel('Calories, kcal').fill(calories);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`The dish “${name}” was saved.`)).toBeVisible();
};

const recordBorscht = async (page: Page): Promise<void> => {
  await page.goto(DIARY_URL);
  await page.getByRole('combobox', { name: 'Dish, Choose a dish' }).click();
  await page.getByRole('option', { name: /Borscht/u }).click();
  await page.getByRole('button', { name: 'Record' }).click();
  await expect(page.getByRole('main').getByRole('status')).toHaveText('250 kcal');
};

test('a dish of the list gets a recipe and stays one dish', async ({ page }) => {
  await addDish(page, 'Beetroot', '310');
  await addDish(page, 'Borscht', '250');
  await recordBorscht(page);

  await page.goto(DISHES_URL);
  await page.getByRole('link', { name: 'Add recipe for “Borscht”' }).click();
  await expect(page.getByText('This recipe is for the dish “Borscht” of your list.')).toBeVisible();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Borscht');
  await expectNoSkippedHeadingLevel(page);
  await getIngredient(page, FIRST).pressSequentially('bee');
  await page.getByRole('option', { name: 'Beetroot 310 kcal per portion' }).click();
  await page.getByLabel('Amount of ingredient 1').fill('1');
  await page.getByLabel('Yield', { exact: true }).fill('1');
  await expect(
    page.getByText('now 250 kcal per portion, after the save 310 kcal per portion'),
  ).toBeVisible();
  await saveRecipe(page);

  await page.goto(DISHES_URL);
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(DISH_COUNT);
  const row = page.getByRole('listitem').filter({ hasText: 'Borscht' });
  await expect(row).toContainText('310 kcal per portion');
  await expect(
    page.getByText('It is an ingredient of a recipe, so it cannot have its own.'),
  ).toBeVisible();
  await page.goto(DIARY_URL);
  await expect(page.getByRole('main').getByRole('status')).toHaveText('250 kcal');
});
