import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';
import { accountTest as test } from '../support/account-test';
import { expectNoSkippedHeadingLevel } from '../support/heading-levels';
import {
  CONNECTION_LOST_TEXT,
  loseConnection,
  restoreConnection,
} from '../support/lost-connection';

const DISHES_URL = `${HEALTH_AND_FOOD_URL}/dishes`;
const RANGE_MESSAGE = 'Enter a whole number from 0 to 10,000.';

const openDishes = async (page: Page): Promise<void> => {
  await page.goto(HEALTH_AND_FOOD_URL);
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Dishes' })
    .click();
  await expect(page).toHaveURL(DISHES_URL);
};

const addDish = async (page: Page, name: string, calories: string): Promise<void> => {
  await page.getByRole('button', { name: 'Add dish' }).click();

  const dialog = page.getByRole('dialog', { name: 'Add dish' });
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  await dialog.getByLabel('Calories, kcal').fill(calories);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(`The dish “${name}” was saved.`)).toBeVisible();
  await expect(dialog).toBeHidden();
};

test.describe('the list of dishes', () => {
  test('adds a dish, changes its calories, finds it and deletes it', async ({ page }) => {
    const rowList = page.getByRole('main').getByRole('listitem');

    await openDishes(page);
    await expect(page).toHaveTitle('Dishes — Health and Food');
    await expect(page.getByRole('heading', { name: 'No dishes yet' })).toBeVisible();
    await expectNoSkippedHeadingLevel(page);

    await addDish(page, 'Salad', '90');
    await addDish(page, 'Borscht', '250');
    await expect(rowList).toHaveText([/^Borscht250 kcal per portion/, /^Salad90 kcal per portion/]);

    await page.getByRole('button', { name: 'Edit “Borscht”' }).click();
    await page.getByRole('radio', { name: 'Per 100 g' }).click();
    await page.getByLabel('Calories, kcal').fill('60');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(rowList).toHaveText([/^Borscht60 kcal per 100 g/, /^Salad90 kcal per portion/]);

    await page.getByLabel('Search dishes by name').fill('bor');
    await expect(page).toHaveURL(`${DISHES_URL}?search=bor`);
    await expect(rowList).toHaveText([/^Borscht/]);
    await page.reload();
    await expect(page.getByLabel('Search dishes by name')).toHaveValue('bor');
    await expect(rowList).toHaveText([/^Borscht/]);

    await page.getByRole('button', { name: 'Delete “Borscht”' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('heading', { name: 'No dishes found' })).toBeVisible();

    await page.getByLabel('Search dishes by name').fill('');
    await expect(rowList).toHaveText([/^Salad/]);
  });

  test('is filled in with the keyboard alone', async ({ page }) => {
    await openDishes(page);
    await page.getByRole('button', { name: 'Add the first dish' }).press('Enter');

    const name = page.getByLabel('Name', { exact: true });
    const calories = page.getByLabel('Calories, kcal');
    await expect(name).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(name).toBeFocused();
    await expect(name).toHaveAccessibleDescription('Enter a name.');

    await page.keyboard.type('Cheese');
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: 'Per 100 g' })).toBeChecked();
    await page.keyboard.press('Tab');
    await page.keyboard.type('10001');
    await page.keyboard.press('Enter');
    await expect(calories).toBeFocused();
    await expect(calories).toHaveAccessibleDescription(RANGE_MESSAGE);
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('350');
    await page.keyboard.press('Enter');

    await expect(page.getByText('The dish “Cheese” was saved.')).toBeVisible();
    await expect(page.getByText('350 kcal per 100 g')).toBeVisible();
  });

  test('keeps the typed values when the connection is lost', async ({ page }) => {
    await openDishes(page);
    await page.getByRole('button', { name: 'Add dish' }).click();
    await page.getByLabel('Name', { exact: true }).fill('Soup');
    await page.getByLabel('Calories, kcal').fill('70');

    await loseConnection(page);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Soup');

    await restoreConnection(page);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('The dish “Soup” was saved.')).toBeVisible();
    await expect(page.getByRole('main').getByRole('listitem')).toHaveText([/^Soup/]);
  });
});
