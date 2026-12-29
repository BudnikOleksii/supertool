import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import { expectHeadingLevels, expectNoSkippedHeadingLevel } from '../support/heading-levels';
import { getRowList } from '../support/recurring-transactions';

const DECEMBER_DASHBOARD_PATH = '/dashboard?dateFrom=2024-12-01&dateTo=2024-12-31';
const DECEMBER_BY_CATEGORY_PATH = '/transactions/by-category?period=2024-12';
const DASHBOARD_HEADING_LIST = [
  'Dashboard',
  'Top categories',
  'Expenses by category',
  'Daily spending',
  'Income vs. expense trend',
  'Recent transactions',
];
const DASHBOARD_HEADING_LEVELS = '1 2 2 2 2 2';

const expectTitleAndHeading = async (page: Page, title: string, heading: string): Promise<void> => {
  await expect(page).toHaveTitle(title);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText([heading]);
};

const getTransactionAmount = (page: Page): Locator =>
  getRowList(page)
    .getByText(/^UAH\s/)
    .first();

const getCategoryTotal = (page: Page): Locator => page.getByLabel('Category total').first();

interface StructuredPage {
  path: string;
  heading: string;
  getStreamedContent?: (page: Page) => Locator;
}

const PAGE_LIST: StructuredPage[] = [
  {
    path: DECEMBER_DASHBOARD_PATH,
    heading: 'Dashboard',
    getStreamedContent: (page) => page.getByRole('heading', { name: 'Recent transactions' }),
  },
  {
    path: '/transactions?period=2024-12',
    heading: 'Transactions',
    getStreamedContent: getTransactionAmount,
  },
  { path: '/transactions/new', heading: 'Add transaction' },
  { path: '/transactions/import', heading: 'Import transactions' },
  {
    path: DECEMBER_BY_CATEGORY_PATH,
    heading: 'By category',
    getStreamedContent: getCategoryTotal,
  },
  {
    path: '/transactions/recurring',
    heading: 'Recurring transactions',
    getStreamedContent: (page) => getRowList(page).first(),
  },
  { path: '/transactions/recurring/new', heading: 'Add recurring transaction' },
  {
    path: '/categories',
    heading: 'Categories',
    getStreamedContent: (page) => page.getByRole('main').getByRole('heading', { level: 2 }).first(),
  },
  { path: '/categories/new', heading: 'New category' },
  { path: '/settings', heading: 'Profile settings' },
];

const PUBLIC_PAGE_LIST = [
  {
    path: '/',
    title: 'Money Tracker — Personal Finance, Simplified',
    heading: 'See where your money goes',
  },
  { path: '/sign-in', title: 'Sign in — Money Tracker', heading: 'Sign in' },
  { path: '/sign-up', title: 'Create account — Money Tracker', heading: 'Create account' },
  { path: '/uk/sign-in', title: 'Вхід — Трекер грошей', heading: 'Вхід' },
];

test.describe('page structure', () => {
  for (const { path, heading, getStreamedContent } of PAGE_LIST) {
    test(`names ${path} in the title and in its only level-one heading, and skips no level`, async ({
      page,
    }) => {
      await page.goto(path);

      await expectTitleAndHeading(page, `${heading} — Money Tracker`, heading);
      if (getStreamedContent) {
        await expect(getStreamedContent(page)).toBeVisible();
      }
      await expectNoSkippedHeadingLevel(page);
    });
  }

  test('lists the title of the dashboard and of every card with data', async ({ page }) => {
    await page.goto(DECEMBER_DASHBOARD_PATH);

    await expect(page.getByRole('heading')).toHaveText(DASHBOARD_HEADING_LIST);
    await expectHeadingLevels(page, DASHBOARD_HEADING_LEVELS);
  });

  test('has no heading but the title in the view by category', async ({ page }) => {
    await page.goto(DECEMBER_BY_CATEGORY_PATH);
    await expect(getCategoryTotal(page)).toBeVisible();

    await expect(page.getByRole('heading')).toHaveText(['By category']);
  });

  test('skips no level on the page of one category', async ({ page }) => {
    await page.goto(DECEMBER_BY_CATEGORY_PATH);
    await page
      .getByRole('link', { name: /^View .+ transactions$/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/by-category\/[\w-]+/);
    await expect(getTransactionAmount(page)).toBeVisible();

    await expectNoSkippedHeadingLevel(page);
  });

  test('changes the title with the page that a link opens', async ({ page }) => {
    await page.goto('/categories');
    await page.getByRole('link', { name: 'Edit' }).first().click();

    await expectTitleAndHeading(page, 'Edit category — Money Tracker', 'Edit category');
    await expectNoSkippedHeadingLevel(page);
  });

  test('names the form of a recurring transaction in the same way', async ({ page }) => {
    await page.goto('/transactions/recurring');
    await page.getByRole('main').getByRole('link', { name: 'Edit' }).first().click();

    await expectTitleAndHeading(
      page,
      'Edit recurring transaction — Money Tracker',
      'Edit recurring transaction',
    );
    await expectNoSkippedHeadingLevel(page);
  });
});

test.describe('page structure: a visitor', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const { path, title, heading } of PUBLIC_PAGE_LIST) {
    test(`names ${path} in the title and in its only level-one heading, and skips no level`, async ({
      page,
    }) => {
      await page.goto(path);

      await expectTitleAndHeading(page, title, heading);
      await expectNoSkippedHeadingLevel(page);
    });
  }
});
