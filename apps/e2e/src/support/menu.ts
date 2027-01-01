import type { Locator, Page } from '@playwright/test';

const getMenu = (page: Page): Locator =>
  page.getByRole('navigation', { name: 'Primary navigation' });

export const openFromMenu = async (page: Page, name: string): Promise<void> => {
  await getMenu(page).getByRole('link', { name, exact: true }).click();
};

export const openFromTransactionsMenu = async (page: Page, name: string): Promise<void> => {
  const group = getMenu(page).getByRole('button', { name: 'Transactions' });

  if ((await group.getAttribute('aria-expanded')) !== 'true') {
    await group.click();
  }

  await openFromMenu(page, name);
};
