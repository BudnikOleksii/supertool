import { expect, test } from '@playwright/test';

test.describe('mobile drawer', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/dashboard');
  });

  test('keeps the navigation off screen until the menu is opened', async ({ page }) => {
    const navigation = page.getByRole('navigation', { name: 'Primary navigation' });

    await expect(navigation).not.toBeInViewport();

    await page.getByRole('button', { name: 'Open menu' }).click();

    await expect(navigation).toBeInViewport();
    await expect(navigation.getByRole('link', { name: 'Categories' })).toBeVisible();
  });

  test('navigates from the drawer and closes it', async ({ page }) => {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('link', { name: 'Categories' })
      .click();

    await expect(page).toHaveURL(/\/categories/);
    await expect(page.getByRole('heading', { name: 'Categories' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).not.toBeInViewport();
  });

  test('expands the transactions group inside the drawer', async ({ page }) => {
    await page.getByRole('button', { name: 'Open menu' }).click();

    const navigation = page.getByRole('navigation', { name: 'Primary navigation' });
    await navigation.getByRole('button', { name: 'Transactions' }).click();
    await navigation.getByRole('link', { name: 'By category' }).click();

    await expect(page).toHaveURL(/\/transactions\/by-category/);
  });

  test('closes with the Escape key', async ({ page }) => {
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toBeInViewport();

    await page.keyboard.press('Escape');

    await expect(page.getByRole('navigation', { name: 'Primary navigation' })).not.toBeInViewport();
  });
});
