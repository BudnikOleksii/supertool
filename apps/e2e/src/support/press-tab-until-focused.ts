import type { Locator, Page } from '@playwright/test';

const TAB_COUNT_LIMIT = 8;
const ONE_TAB = 1;
const NONE = 0;

export const pressTabUntilFocused = async (
  page: Page,
  target: Locator,
  tabCountLimit = TAB_COUNT_LIMIT,
): Promise<void> => {
  if (tabCountLimit === NONE) {
    throw new Error('Tab did not reach the field');
  }

  await page.keyboard.press('Tab');

  if (!(await target.evaluate((element) => element === document.activeElement))) {
    await pressTabUntilFocused(page, target, tabCountLimit - ONE_TAB);
  }
};
