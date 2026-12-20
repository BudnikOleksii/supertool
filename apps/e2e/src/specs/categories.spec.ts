import { expect } from '@playwright/test';

import { accountTest as test } from '../support/account-test';

test.describe('categories', () => {
  test('creates and renames a category', async ({ page }) => {
    await page.goto('/categories');
    await expect(page.getByText('No categories yet')).toBeVisible();

    await page.getByRole('link', { name: 'New category' }).click();
    await page.getByLabel('Name').fill('Pets');
    await page.getByRole('button', { name: 'Create category' }).click();

    await expect(page).toHaveURL(/\/categories$/);
    await expect(page.getByRole('heading', { name: 'Pets Expense' })).toBeVisible();

    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByRole('heading', { name: 'Edit category' })).toBeVisible();
    await page.getByLabel('Name').fill('Animals');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page).toHaveURL(/\/categories$/);
    await expect(page.getByRole('heading', { name: 'Animals Expense' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pets Expense' })).toBeHidden();
  });

  test('deletes a category after confirmation', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Animals');
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page.getByRole('heading', { name: 'Animals Expense' })).toBeVisible();

    await page.goto('/categories');
    await page.getByRole('button', { name: 'Delete' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Delete “Animals”? This action cannot be undone.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('No categories yet')).toBeVisible();
  });

  test('renames a category, then deletes it', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Pets');
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page.getByRole('heading', { name: 'Pets Expense' })).toBeVisible();

    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByRole('heading', { name: 'Edit category' })).toBeVisible();
    await page.getByLabel('Name').fill('Animals');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page).toHaveURL(/\/categories$/);
    await expect(page.getByRole('heading', { name: 'Animals Expense' })).toBeVisible();

    await page.getByRole('button', { name: 'Delete' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Delete “Animals”? This action cannot be undone.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('No categories yet')).toBeVisible();
  });

  test('creates an income category and a subcategory under it', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Side jobs');
    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Income' }).click();
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page.getByRole('heading', { name: 'Side jobs Income' })).toBeVisible();

    await page.getByRole('link', { name: 'New category' }).click();
    await page.getByLabel('Name').fill('Tutoring');
    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Income' }).click();
    await page.getByRole('combobox', { name: 'Select a parent category' }).click();
    await page.getByRole('option', { name: 'Side jobs' }).click();
    await page.getByRole('button', { name: 'Create category' }).click();

    await expect(page).toHaveURL(/\/categories$/);
    await page.getByRole('button', { name: 'Side jobs Income' }).click();
    await expect(page.getByText('Tutoring')).toBeVisible();
  });

  test('rejects a duplicate category name', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Pets');
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page.getByRole('heading', { name: 'Pets Expense' })).toBeVisible();

    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Pets');
    await page.getByRole('button', { name: 'Create category' }).click();

    await expect(
      page.getByText('A category with this name already exists in this place.'),
    ).toBeVisible();
  });
});
