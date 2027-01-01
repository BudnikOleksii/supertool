import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';
import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest as test } from '../support/account-test';
import { checkHasSideOverflow } from '../support/element-box';
import { expectNoSkippedHeadingLevel } from '../support/heading-levels';
import { pressTabUntilFocused } from '../support/press-tab-until-focused';
import { getIngredient, openNewRecipe, saveRecipe } from '../support/recipe-form';

const DISHES_URL = `${HEALTH_AND_FOOD_URL}/dishes`;
const DIARY_URL = `${HEALTH_AND_FOOD_URL}/diary`;
const RECIPES_URL = `${HEALTH_AND_FOOD_URL}/recipes`;
const FORM_TAB_COUNT = 24;
const INGREDIENT = { egg: 1, flour: 2, salt: 3 } as const;

const getCalories = (page: Page): Locator => page.getByRole('region', { name: 'Calories' });

const addEgg = async (page: Page): Promise<void> => {
  await page.goto(DISHES_URL);
  await page.getByRole('button', { name: 'Add dish' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add dish' });
  await dialog.getByLabel('Name', { exact: true }).fill('Egg');
  await dialog.getByLabel('Calories, kcal').fill('80');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The dish “Egg” was saved.')).toBeVisible();
};

const tabTo = (page: Page, target: Locator): Promise<void> =>
  pressTabUntilFocused(page, target, FORM_TAB_COUNT);

const chooseEggWithKeyboard = async (page: Page): Promise<void> => {
  await tabTo(page, getIngredient(page, INGREDIENT.egg));
  await page.keyboard.type('eg');
  await expect(page.getByRole('option', { name: 'Egg 80 kcal per portion' })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Amount of ingredient 1')).toBeFocused();
  await page.keyboard.type('2');
};

const addFlourWithKeyboard = async (page: Page): Promise<void> => {
  await expect(getIngredient(page, INGREDIENT.flour)).toBeFocused();
  await page.keyboard.type('Flour');
  await tabTo(page, page.getByRole('button', { name: 'New product for ingredient 2' }));
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'New product' });
  await expect(dialog.getByLabel('Name')).toHaveValue('Flour');
  await tabTo(page, dialog.getByLabel('Calories, kcal'));
  await page.keyboard.type('350');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel('Amount of ingredient 2')).toBeFocused();
  await page.keyboard.type('200');
};

const pressAddIngredient = async (page: Page): Promise<void> => {
  await tabTo(page, page.getByRole('button', { name: 'Add ingredient' }));
  await page.keyboard.press('Enter');
};

const writePancakesWithKeyboard = async (page: Page): Promise<void> => {
  await openNewRecipe(page);
  await page.getByLabel('Name', { exact: true }).focus();
  await page.keyboard.type('Pancakes');
  await chooseEggWithKeyboard(page);
  await pressAddIngredient(page);
  await addFlourWithKeyboard(page);
  await pressAddIngredient(page);
  await expect(getIngredient(page, INGREDIENT.salt)).toBeFocused();
  await page.keyboard.type('Salt');
  await tabTo(page, page.getByLabel('Yield', { exact: true }));
  await page.keyboard.type('4');
  await expect(getCalories(page)).toContainText('Whole recipe: 860 kcal');
  await expect(getCalories(page)).toContainText('215 kcal per portion');
  await expectNoSkippedHeadingLevel(page);
  await tabTo(page, page.getByRole('button', { name: 'Save' }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('The recipe was saved.')).toBeVisible();
};

const recordTwoPortions = async (page: Page): Promise<void> => {
  await page.goto(DIARY_URL);
  await page.getByRole('combobox', { name: 'Dish, Choose a dish' }).click();
  await page.getByRole('option', { name: /Pancakes/u }).click();
  await page.getByLabel('Portions').fill('2');
  await page.getByRole('button', { name: 'Record' }).click();
  await expect(page.getByRole('main').getByRole('status')).toHaveText('430 kcal');
};

test('a recipe written with the keyboard has calories and is recorded in the diary', async ({
  page,
}) => {
  await addEgg(page);
  await writePancakesWithKeyboard(page);
  await expect(page.getByRole('region', { name: 'Ingredients' }).getByRole('listitem')).toHaveText([
    'Egg2 portions160 kcal',
    'Flour200 g700 kcal',
    'Salt',
  ]);
  await expect(getCalories(page)).toContainText('215 kcal per portion');
  await expectNoSkippedHeadingLevel(page);
  await recordTwoPortions(page);

  await page.goto(DISHES_URL);
  await page.getByRole('button', { name: 'Edit “Egg”' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit dish' });
  await dialog.getByLabel('Calories, kcal').fill('100');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The dish “Egg” was saved.')).toBeVisible();

  await page.goto(RECIPES_URL);
  await expect(page.getByRole('main').getByRole('listitem')).toHaveText([
    'Pancakes225 kcal per portion',
  ]);
  await page.getByRole('link', { name: 'Pancakes' }).click();
  await expect(getCalories(page)).toContainText('Whole recipe: 900 kcal');
  await page.goto(DIARY_URL);
  await expect(page.getByRole('main').getByRole('status')).toHaveText('430 kcal');
});

test('the form with a linked ingredient fits a phone and keeps a name typed without a choice', async ({
  page,
}) => {
  await addEgg(page);
  await page.setViewportSize(PHONE_VIEWPORT);
  await openNewRecipe(page);
  await getIngredient(page, INGREDIENT.egg).pressSequentially('eg');
  await page.getByRole('option', { name: 'Egg 80 kcal per portion' }).click();
  await page.getByLabel('Amount of ingredient 1').fill('99.99');

  await expect(getCalories(page)).toContainText('Whole recipe: 7,999 kcal');
  expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);

  await page.getByRole('button', { name: 'Add ingredient' }).click();
  await getIngredient(page, INGREDIENT.flour).pressSequentially('eg');
  await expect(page.getByRole('option', { name: 'Egg 80 kcal per portion' })).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Omelette');
  await saveRecipe(page);
  await expect(page.getByRole('region', { name: 'Ingredients' }).getByRole('listitem')).toHaveText([
    'Egg99.99 portions7,999 kcal',
    'eg',
  ]);
});
