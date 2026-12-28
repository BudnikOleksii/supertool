import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

const expectTitleAndHeading = async (page: Page, title: string, heading: string): Promise<void> => {
  await expect(page).toHaveTitle(title);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText([heading]);
};

const PAGE_LIST = [
  { path: '/dashboard', heading: 'Dashboard' },
  { path: '/transactions?period=2024-12', heading: 'Transactions' },
  { path: '/transactions/new', heading: 'Add transaction' },
  { path: '/transactions/import', heading: 'Import transactions' },
  { path: '/transactions/by-category?period=2024-12', heading: 'By category' },
  { path: '/transactions/recurring', heading: 'Recurring transactions' },
  { path: '/transactions/recurring/new', heading: 'Add recurring transaction' },
  { path: '/categories', heading: 'Categories' },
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
  for (const { path, heading } of PAGE_LIST) {
    test(`names ${path} in the title and in its only level-one heading`, async ({ page }) => {
      await page.goto(path);

      await expectTitleAndHeading(page, `${heading} — Money Tracker`, heading);
    });
  }

  test('changes the title with the page that a link opens', async ({ page }) => {
    await page.goto('/categories');
    await page.getByRole('link', { name: 'Edit' }).first().click();

    await expectTitleAndHeading(page, 'Edit category — Money Tracker', 'Edit category');
  });

  test('names the form of a recurring transaction in the same way', async ({ page }) => {
    await page.goto('/transactions/recurring');
    await page.getByRole('main').getByRole('link', { name: 'Edit' }).first().click();

    await expectTitleAndHeading(
      page,
      'Edit recurring transaction — Money Tracker',
      'Edit recurring transaction',
    );
  });
});

test.describe('page structure: a visitor', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const { path, title, heading } of PUBLIC_PAGE_LIST) {
    test(`names ${path} in the title and in its only level-one heading`, async ({ page }) => {
      await page.goto(path);

      await expectTitleAndHeading(page, title, heading);
    });
  }
});
