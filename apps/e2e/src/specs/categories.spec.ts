import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest as test } from '../support/account-test';
import { checkHasSideOverflow, checkIsInside } from '../support/element-box';

const LONG_CATEGORY_NAME = 'Дохід (програмування)';
const UKRAINIAN_DELETE_LABEL = 'Видалити';

const chooseParent = async (page: Page, parentName: string): Promise<void> => {
  await page.getByRole('combobox', { name: 'Select a parent category' }).click();
  await page.getByRole('option', { name: parentName }).click();
};

const createCategory = async (page: Page, name: string, parentName?: string): Promise<void> => {
  await page.goto('/categories/new');
  await page.getByLabel('Name').fill(name);

  if (parentName !== undefined) {
    await chooseParent(page, parentName);
  }

  await page.getByRole('button', { name: 'Create category' }).click();
  await expect(page).toHaveURL(/\/categories$/);
};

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

  test('keeps the actions of a long name inside its row on a phone in Ukrainian', async ({
    page,
  }) => {
    await createCategory(page, LONG_CATEGORY_NAME);
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto('/uk/categories');

    const deleteButton = page.getByRole('button', { name: UKRAINIAN_DELETE_LABEL });
    const row = page
      .getByRole('main')
      .locator('div')
      .filter({ has: page.getByRole('heading', { name: LONG_CATEGORY_NAME }) })
      .filter({ has: deleteButton })
      .last();

    await expect(deleteButton).toBeVisible();
    await page.evaluate(async () => document.fonts.ready);

    expect(await checkIsInside(deleteButton, row)).toBe(true);
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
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

  test('offers no parent that would make a third level', async ({ page }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Groceries', 'Food');

    await page.goto('/categories/new');
    await page.getByRole('combobox', { name: 'Select a parent category' }).click();
    await expect(page.getByRole('option')).toHaveText(['Food']);

    await page.goto('/categories');
    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Name')).toHaveValue('Food');
    await page.getByRole('combobox', { name: 'Select a parent category' }).click();
    await expect(
      page.getByText('A category that has subcategories cannot move under a parent.'),
    ).toBeVisible();
    await expect(page.getByRole('option').first()).toBeHidden();
  });

  test('explains why a parent that became a subcategory is rejected', async ({ page, context }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Groceries');
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Bakery');
    await chooseParent(page, 'Groceries');

    const otherPage = await context.newPage();
    await otherPage.goto('/categories');
    await otherPage.getByRole('link', { name: 'Edit' }).last().click();
    await expect(otherPage.getByLabel('Name')).toHaveValue('Groceries');
    await chooseParent(otherPage, 'Food');
    await otherPage.getByRole('button', { name: 'Save changes' }).click();
    await expect(otherPage).toHaveURL(/\/categories$/);

    await page.getByRole('button', { name: 'Create category' }).click();

    await expect(page.getByText('This parent category cannot be used.')).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveValue('Bakery');
  });

  test('moves the subcategories when their category is deleted', async ({ page }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Groceries', 'Food');
    await createCategory(page, 'Pets');

    await page.getByRole('button', { name: 'Delete' }).first().click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Delete “Food”?')).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await dialog.getByRole('combobox').last().click();
    await expect(page.getByRole('option')).toHaveText(['Top level (no parent)', 'Pets']);
    await page.getByRole('option', { name: 'Pets' }).click();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByRole('heading', { name: 'Food Expense' })).toBeHidden();
    await page.getByRole('button', { name: 'Pets Expense' }).click();
    await expect(page.getByText('Groceries')).toBeVisible();
  });
});
