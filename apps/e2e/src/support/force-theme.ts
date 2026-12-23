import type { Page } from '@playwright/test';

export const forceTheme = async (page: Page, theme: string): Promise<void> => {
  await page.addInitScript((value) => {
    globalThis.localStorage.setItem('theme', value);
  }, theme);
};
