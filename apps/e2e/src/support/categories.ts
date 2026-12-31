import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

export const chooseParent = async (page: Page, parentName: string): Promise<void> => {
  await page.getByRole('combobox', { name: 'Select a parent category' }).click();
  await page.getByRole('option', { name: parentName }).click();
};

export const createCategory = async (
  page: Page,
  name: string,
  parentName?: string,
): Promise<void> => {
  await page.goto('/categories/new');
  await page.getByLabel('Name').fill(name);

  if (parentName !== undefined) {
    await chooseParent(page, parentName);
  }

  await page.getByRole('button', { name: 'Create category' }).click();
  await expect(page).toHaveURL(/\/categories$/);
};
