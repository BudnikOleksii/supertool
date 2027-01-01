import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';
import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest as test } from '../support/account-test';
import { checkHasSideOverflow } from '../support/element-box';
import { expectNoSkippedHeadingLevel } from '../support/heading-levels';
import {
  CONNECTION_LOST_TEXT,
  loseConnection,
  restoreConnection,
} from '../support/lost-connection';
import { pressTabUntilFocused } from '../support/press-tab-until-focused';

const RECIPES_URL = `${HEALTH_AND_FOOD_URL}/recipes`;
const RECIPE_URL_PATTERN = /\/recipes\/[0-9a-f-]{36}$/u;
const UNKNOWN_RECIPE_ID = '00000000-0000-4000-8000-000000000000';
const SAVED_TEXT = 'The recipe was saved.';
const NAME_MAX_LENGTH = 100;
const STEP_MAX_LENGTH = 1000;

const openNewRecipe = async (page: Page): Promise<void> => {
  await page.goto(`${RECIPES_URL}/new`);
  await expect(page.getByRole('heading', { level: 1, name: 'New recipe' })).toBeVisible();
};

const save = async (page: Page): Promise<void> => {
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(SAVED_TEXT)).toBeVisible();
  await expect(page).toHaveURL(RECIPE_URL_PATTERN);
};

const getFontSize = (text: Locator): Promise<number> =>
  text.evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));

const writeRecipe = async (page: Page, name: string): Promise<void> => {
  await openNewRecipe(page);
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Step 1', { exact: true }).fill('Boil it');
  await save(page);
};

test.describe('the recipes', () => {
  test('are written with the keyboard, read in their order and found in the list', async ({
    page,
  }) => {
    await page.goto(HEALTH_AND_FOOD_URL);
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('link', { name: 'Recipes' })
      .click();
    await expect(page).toHaveURL(RECIPES_URL);
    await expect(page).toHaveTitle('Recipes — Health and Food');
    await expectNoSkippedHeadingLevel(page);
    await page.getByRole('link', { name: 'Write the first recipe' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'New recipe' })).toBeVisible();
    await expectNoSkippedHeadingLevel(page);

    await page.getByLabel('Name', { exact: true }).fill('Borscht');
    await page.getByRole('combobox', { name: 'Ingredient 1', exact: true }).fill('Beetroot');
    await page.getByLabel('Amount of ingredient 1').fill('300');
    await page.getByRole('button', { name: 'Add ingredient' }).press('Enter');
    await expect(page.getByRole('combobox', { name: 'Ingredient 2', exact: true })).toBeFocused();
    await page.keyboard.type('Egg');
    await page.getByLabel('Amount of ingredient 2').fill('1,5');
    await page.getByRole('combobox', { name: 'Unit of ingredient 2' }).click();
    await page.getByRole('option', { name: 'portions' }).click();
    await page.getByRole('button', { name: 'Add ingredient' }).press('Enter');
    await page.keyboard.type('Salt');

    await page.getByLabel('Step 1', { exact: true }).fill('Boil it.\nAdd salt.');
    await page.getByRole('button', { name: 'Add step' }).press('Enter');
    await expect(page.getByLabel('Step 2', { exact: true })).toBeFocused();
    await page.keyboard.type('Serve it');
    await page.getByRole('button', { name: 'Add step' }).press('Enter');
    await expect(page.getByLabel('Step 3', { exact: true })).toBeFocused();
    await page.keyboard.type('Chop the beetroot');
    await pressTabUntilFocused(page, page.getByRole('button', { name: 'Move step 3 up' }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Move step 2 up' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Move step 1 down' })).toBeFocused();
    await save(page);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Borscht' })).toBeVisible();
    await expect(page.getByText(SAVED_TEXT)).toBeHidden();
    await expect(
      page.getByRole('region', { name: 'Ingredients' }).getByRole('listitem'),
    ).toHaveText(['Beetroot300 g', 'Egg1.5 portions', 'Salt']);
    const stepList = page.getByRole('region', { name: 'Steps' }).getByRole('listitem');
    await expect(stepList).toHaveText(['Chop the beetroot', 'Boil it. Add salt.', 'Serve it']);
    expect(await stepList.allInnerTexts()).toContain('Boil it.\nAdd salt.');
    expect(await getFontSize(stepList.getByText('Serve it'))).toBeGreaterThan(
      await getFontSize(page.getByText('Salt', { exact: true })),
    );
    await expectNoSkippedHeadingLevel(page);

    await page.goto(RECIPES_URL);
    await page.getByRole('link', { name: 'Borscht' }).click();
    await expect(page).toHaveURL(RECIPE_URL_PATTERN);
  });

  test('keep the longest texts inside a narrow screen', async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    await openNewRecipe(page);
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);

    await page.getByLabel('Name', { exact: true }).fill('W'.repeat(NAME_MAX_LENGTH));
    await page
      .getByRole('combobox', { name: 'Ingredient 1', exact: true })
      .fill('W'.repeat(NAME_MAX_LENGTH));
    await page.getByLabel('Amount of ingredient 1').fill('10000');
    await page.getByLabel('Step 1', { exact: true }).fill('w'.repeat(STEP_MAX_LENGTH));
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
    await save(page);
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);

    await page.goto(RECIPES_URL);
    await expect(page.getByRole('link', { name: 'W'.repeat(NAME_MAX_LENGTH) })).toBeVisible();
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
  });

  test('keep the typed text when the connection is lost', async ({ page }) => {
    await openNewRecipe(page);
    await page.getByLabel('Name', { exact: true }).fill('Soup');
    await page.getByLabel('Step 1', { exact: true }).fill('Boil it');

    await loseConnection(page);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
    await expect(page.getByLabel('Step 1', { exact: true })).toHaveValue('Boil it');

    await restoreConnection(page);
    await save(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Soup' })).toBeVisible();
  });

  test('are found, changed and deleted', async ({ page }) => {
    await writeRecipe(page, 'Apple pie');
    await writeRecipe(page, 'Borscht');

    await page.goto(RECIPES_URL);
    await page.getByLabel('Search recipes by name').fill('bor');
    await expect(page).toHaveURL(`${RECIPES_URL}?search=bor`);
    await page.reload();
    await expect(page.getByLabel('Search recipes by name')).toHaveValue('bor');
    await expect(page.getByRole('main').getByRole('listitem')).toHaveText(['Borscht']);
    await page.getByRole('link', { name: 'Borscht' }).click();

    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Step 1', { exact: true })).toHaveValue('Boil it');
    await expectNoSkippedHeadingLevel(page);
    await page.getByLabel('Step 1', { exact: true }).fill('Boil it for an hour');
    await page.getByRole('combobox', { name: 'Ingredient 1', exact: true }).fill('Salt');
    await save(page);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Ingredients' })).toContainText('Salt');
    await expect(page.getByRole('region', { name: 'Steps' })).toContainText('Boil it for an hour');

    await page.getByRole('button', { name: 'Delete' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('“Borscht”');
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('The recipe was deleted.')).toBeVisible();
    await expect(page).toHaveURL(RECIPES_URL);
    await expect(page.getByRole('main').getByRole('listitem')).toHaveText(['Apple pie']);

    await page.getByLabel('Search recipes by name').fill('bor');
    await expect(page.getByRole('heading', { name: 'No recipes found' })).toBeVisible();
  });

  for (const id of [UNKNOWN_RECIPE_ID, 'no-such-recipe']) {
    test(`answer the unknown address ${id} with the page "not found"`, async ({ page }) => {
      await page.goto(`${RECIPES_URL}/${id}`);

      await expect(page.getByRole('heading', { level: 1, name: 'Recipe not found' })).toBeVisible();
      await page.getByRole('link', { name: 'All recipes' }).click();
      await expect(page).toHaveURL(RECIPES_URL);
    });
  }
});
