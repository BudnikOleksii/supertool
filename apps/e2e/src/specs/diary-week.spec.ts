import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { HEALTH_AND_FOOD_URL } from '../constants/environment';
import { accountTest as test } from '../support/account-test';
import { expectNoSkippedHeadingLevel } from '../support/heading-levels';

const DAYS_PER_WEEK = 7;
const WEEK_URL = `${HEALTH_AND_FOOD_URL}/week`;
const WEEK_ADDRESS_PATTERN = /\/week\?date=\d{4}-\d{2}-\d{2}$/u;

const getDays = (page: Page): Locator => page.getByRole('main').getByRole('listitem');
const getToday = (page: Page): Locator => page.locator('main [aria-current="date"]');

const recordFood = async (page: Page, calories: string): Promise<void> => {
  await page.getByLabel('Calories, kcal').fill(calories);
  await page.getByRole('button', { name: 'Record' }).click();
  await expect(page.getByLabel('Calories, kcal')).toHaveValue('');
};

test.describe('the week of the diary', () => {
  test('sees the change of a day after going back', async ({ page }) => {
    await page.goto(`${HEALTH_AND_FOOD_URL}/diary`);
    await page.getByRole('button', { name: 'Set a daily limit' }).click();
    await page.getByLabel('Limit for a day, kcal').fill('500');
    await page.getByRole('button', { name: 'Save' }).click();
    await recordFood(page, '450');

    await page.getByRole('link', { name: 'Week' }).click();
    await expect(getDays(page)).toHaveCount(DAYS_PER_WEEK);
    await expect(getToday(page)).toHaveAccessibleName(/450 kcal In progress$/u);
    await expectNoSkippedHeadingLevel(page);

    await getToday(page).click();
    await recordFood(page, '200');
    await page.goBack();
    await expect(getToday(page)).toHaveAccessibleName(
      /650 kcal In progress Over the limit by 150 kcal$/u,
    );
  });

  test('moves to another week and back, and opens a past day', async ({ page }) => {
    await page.goto(WEEK_URL);
    await page.getByRole('button', { name: 'Previous week' }).click();
    await page.waitForURL(WEEK_ADDRESS_PATTERN);
    await expect(getDays(page).getByRole('link')).toHaveCount(DAYS_PER_WEEK);
    await expect(getDays(page).first()).toContainText('Not recorded');
    const range = await page.getByRole('heading', { level: 2 }).textContent();
    await page.reload();
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(range ?? '');

    await getDays(page).first().getByRole('link').click();
    await recordFood(page, '300');
    await page.goBack();
    await expect(getDays(page).first()).toContainText('300 kcal');
    await expect(getDays(page).first()).toContainText('No limit');

    await page.getByRole('button', { name: 'This week' }).click();
    await page.waitForURL(WEEK_URL);
    await expect(getToday(page)).toBeVisible();
  });
});
