import { expect, test } from '@playwright/test';

import { forceTheme } from '../support/force-theme';

const THEME_LIST = ['light', 'dark'] as const;

const SCREEN_LIST = [
  {
    name: 'dashboard',
    path: '/dashboard?dateFrom=2024-12-01&dateTo=2024-12-31',
    heading: 'Dashboard',
  },
  { name: 'transactions', path: '/transactions?period=2024-12', heading: 'Transactions' },
  {
    name: 'transactions-by-category',
    path: '/transactions/by-category?period=2024-12',
    heading: 'By category',
  },
  { name: 'categories', path: '/categories', heading: 'Categories' },
  { name: 'settings', path: '/settings', heading: 'Profile settings' },
] as const;

test.describe('visual baselines', () => {
  for (const theme of THEME_LIST) {
    for (const screen of SCREEN_LIST) {
      test(`${screen.name} in the ${theme} theme`, async ({ page }) => {
        await forceTheme(page, theme);
        await page.goto(screen.path);

        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(
          page.getByRole('heading', { name: screen.heading, exact: true }),
        ).toBeVisible();
        await page.evaluate(async () => document.fonts.ready);

        await expect(page).toHaveScreenshot(`${screen.name}-${theme}.png`);
      });
    }
  }
});

test.describe('visual baselines: signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const theme of THEME_LIST) {
    test(`sign-in in the ${theme} theme`, async ({ page }) => {
      await forceTheme(page, theme);
      await page.goto('/sign-in');

      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
      await page.evaluate(async () => document.fonts.ready);

      await expect(page).toHaveScreenshot(`sign-in-${theme}.png`);
    });
  }
});
