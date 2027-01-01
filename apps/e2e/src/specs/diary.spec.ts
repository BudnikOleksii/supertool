import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';
import { accountTest as test } from '../support/account-test';
import { expectNoSkippedHeadingLevel } from '../support/heading-levels';
import {
  CONNECTION_LOST_TEXT,
  loseConnection,
  restoreConnection,
} from '../support/lost-connection';

const DIARY_URL = `${HEALTH_AND_FOOD_URL}/diary`;
const DAY_URL_PATTERN = /\/diary\?date=\d{4}-\d{2}-\d{2}$/u;

const getRows = (page: Page): Locator => page.getByRole('main').getByRole('listitem');
const getTotal = (page: Page): Locator => page.getByRole('main').getByRole('status');
const getCalories = (page: Page): Locator => page.getByLabel('Calories, kcal');

const recordFood = async (page: Page, calories: string, name: string): Promise<void> => {
  await getCalories(page).fill(calories);
  await page.getByLabel('Name (optional)').fill(name);
  await page.getByRole('button', { name: 'Record' }).click();
  await expect(getCalories(page)).toHaveValue('');
};

const getDish = (page: Page): Locator => page.getByRole('combobox');

const addDish = async (page: Page, name: string, calories: string): Promise<void> => {
  await page.getByRole('radio', { name: 'New dish' }).click();
  await page.getByLabel('Name of the dish').fill(name);
  await page.getByLabel('Calories per portion, kcal').fill(calories);
  await page.getByRole('button', { name: 'Record' }).click();
  await expect(getDish(page)).toBeFocused();
};

const recordDishWithKeyboard = async (
  page: Page,
  name: string,
  quantity: string,
): Promise<void> => {
  await expect(getDish(page)).toBeFocused();
  await expect(getDish(page)).toHaveAccessibleName('Dish, Choose a dish');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Search dishes by name').getByRole('searchbox')).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(getDish(page)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Portions')).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(quantity);
  await page.keyboard.press('Enter');
};

test.describe('the diary of a day', () => {
  test('records two entries, corrects one and deletes the other', async ({ page }) => {
    await page.goto(DIARY_URL);
    await expect(page.getByRole('heading', { name: 'Nothing recorded yet' })).toBeVisible();
    await expect(getTotal(page)).toHaveText('0 kcal');
    await expectNoSkippedHeadingLevel(page);

    await recordFood(page, '80', 'Apple');
    await expect(getTotal(page)).toHaveText('80 kcal');
    await recordFood(page, '250', '');
    await expect(getRows(page)).toHaveText(['Apple80 kcal', 'Food without a name250 kcal']);
    await expect(getTotal(page)).toHaveText('330 kcal');

    await page.getByRole('button', { name: 'Edit “Apple”' }).click();
    const dialog = page.getByRole('dialog', { name: 'Edit entry' });
    await dialog.getByLabel('Calories, kcal').fill('95');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
    await expect(getTotal(page)).toHaveText('345 kcal');

    await page.getByRole('button', { name: 'Delete “Food without a name”' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(getRows(page)).toHaveText(['Apple95 kcal']);
    await expect(getTotal(page)).toHaveText('95 kcal');
  });

  test('keeps the food of yesterday apart from today', async ({ page }) => {
    await page.goto(DIARY_URL);
    await expect(page.getByRole('button', { name: 'Next day' })).toBeDisabled();
    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(page).toHaveURL(DAY_URL_PATTERN);
    await expect(page.getByRole('button', { name: 'Next day' })).toBeEnabled();

    await expect(getTotal(page)).toHaveText('0 kcalNo limit');
    await recordFood(page, '300', 'Pizza');
    await expect(getRows(page)).toHaveText(['Pizza300 kcal']);
    await page.reload();
    await expect(getRows(page)).toHaveText(['Pizza300 kcal']);

    await page.getByRole('button', { name: 'Today' }).click();
    await expect(page).toHaveURL(DIARY_URL);
    await expect(getTotal(page)).toHaveText('0 kcal');
    await expect(getRows(page)).toHaveText([]);
  });

  test('opens today for an address with a day in the future', async ({ page }) => {
    await page.goto(`${DIARY_URL}?date=2999-01-01`);

    await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^Today, /u);
    await expect(getTotal(page)).toHaveText('0 kcal');
  });

  test('is filled in with the keyboard alone', async ({ page }) => {
    await page.goto(DIARY_URL);
    await expect(getCalories(page)).toBeVisible();
    await getCalories(page).focus();
    await page.keyboard.type('80');
    await page.keyboard.press('Enter');
    await expect(getRows(page)).toHaveText(['Food without a name80 kcal']);
    await expect(getCalories(page)).toBeFocused();
    await expect(getCalories(page)).toHaveValue('');

    await page.keyboard.type('10001');
    await page.keyboard.press('Enter');
    await expect(getCalories(page)).toHaveAccessibleDescription(
      'Enter a whole number from 0 to 10,000.',
    );
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('120');
    await page.keyboard.press('Enter');
    await expect(getTotal(page)).toHaveText('200 kcal');
  });

  test('keeps the typed values when the connection is lost', async ({ page }) => {
    await page.goto(DIARY_URL);
    await getCalories(page).fill('70');

    await loseConnection(page);
    await page.getByRole('button', { name: 'Record' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
    await expect(getCalories(page)).toHaveValue('70');

    await restoreConnection(page);
    await page.getByRole('button', { name: 'Record' }).click();
    await expect(getTotal(page)).toHaveText('70 kcal');
  });
});

test.describe('the dishes in the diary', () => {
  test('are recorded three in a row with the keyboard alone', async ({ page }) => {
    await page.goto(DIARY_URL);
    await addDish(page, 'Soup', '125');
    await addDish(page, 'Salad', '80');

    await recordDishWithKeyboard(page, 'sou', '0,5');
    await recordDishWithKeyboard(page, 'sal', '2');
    await recordDishWithKeyboard(page, 'sou', '3');

    await expect(getRows(page)).toHaveText([
      'Soup1 portion, 125 kcal',
      'Salad1 portion, 80 kcal',
      'Soup0.5 portions, 63 kcal',
      'Salad2 portions, 160 kcal',
      'Soup3 portions, 375 kcal',
    ]);
    await expect(getTotal(page)).toHaveText('803 kcal');
  });

  test('can be added in the diary, and are on the page of the dishes', async ({ page }) => {
    await page.goto(DIARY_URL);
    await expect(page.getByRole('radio')).toHaveText(['New dish', 'Calories']);
    await page.getByRole('radio', { name: 'New dish' }).click();
    await page.getByLabel('Name of the dish').fill('Rice');
    await page.getByRole('radio', { name: 'Per 100 g' }).click();
    await page.getByLabel('Calories per 100 g, kcal').fill('85');
    await page.getByLabel('Grams').fill('150');
    await expect(page.getByText('This is 128 kcal')).toBeVisible();
    await page.getByRole('button', { name: 'Record' }).click();
    await expect(getRows(page)).toHaveText(['Rice150 g, 128 kcal']);

    await page.getByRole('link', { name: 'Dishes' }).click();
    await expect(getRows(page)).toHaveText(/^Rice85 kcal per 100 g/u);
  });

  test('that are deleted in another tab are not recorded', async ({ page, context }) => {
    await page.goto(DIARY_URL);
    await addDish(page, 'Soup', '125');
    await getDish(page).click();
    await page.getByRole('option', { name: 'Soup 125 kcal per portion' }).click();

    const dishesPage = await context.newPage();
    await dishesPage.goto(`${HEALTH_AND_FOOD_URL}/dishes`);
    await dishesPage.getByRole('button', { name: 'Delete “Soup”' }).click();
    await dishesPage
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await expect(getRows(dishesPage)).toHaveText([]);

    await page.getByRole('button', { name: 'Record' }).click();
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(
      'This dish no longer exists.',
    );
    await expect(getTotal(page)).toHaveText('125 kcal');
    await getDish(page).click();
    await expect(page.getByText('No dishes found')).toBeVisible();
  });
});

test.describe('the daily limit', () => {
  test('shows what is left and then what is over it', async ({ page }) => {
    await page.goto(DIARY_URL);
    await page.getByRole('button', { name: 'Set a daily limit' }).click();
    await page.getByLabel('Limit for a day, kcal').fill('500');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(getTotal(page)).toHaveText('0 of 500 kcal500 left');

    await recordFood(page, '500', '');
    await expect(getTotal(page)).toHaveText('500 of 500 kcal0 left');
    await recordFood(page, '150', '');
    await expect(getTotal(page)).toHaveText('650 of 500 kcal150 kcal over the limit');

    await page.getByRole('button', { name: 'Change the daily limit' }).click();
    await page.getByLabel('Limit for a day, kcal').fill('700');
    await page.keyboard.press('Enter');
    await expect(getTotal(page)).toHaveText('650 of 700 kcal50 left');

    await page.getByRole('button', { name: 'Previous day' }).click();
    await expect(getTotal(page)).toHaveText('0 kcalNo limit');
  });
});
