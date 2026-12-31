import type { Page, Route } from '@playwright/test';

import { expect } from '@playwright/test';

const EVERY_ADDRESS = '**/*';
const SERVER_ACTION_METHOD = 'POST';

export const CONNECTION_LOST_TEXT = 'Something went wrong. Please try again.';

const abortServerAction = async (route: Route): Promise<void> => {
  if (route.request().method() === SERVER_ACTION_METHOD) {
    await route.abort('connectionfailed');
    return;
  }

  await route.fallback();
};

export const loseConnection = async (page: Page): Promise<void> => {
  await page.route(EVERY_ADDRESS, abortServerAction);
};

export const restoreConnection = async (page: Page): Promise<void> => {
  await page.unroute(EVERY_ADDRESS, abortServerAction);
};

export const failToSave = async (page: Page, buttonName: string): Promise<void> => {
  const address = page.url();
  const button = page.getByRole('button', { name: buttonName });
  const failedRequest = page.waitForEvent('requestfailed');

  await button.click();
  await failedRequest;

  await expect(page.getByRole('main').getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
  await expect(button).toBeEnabled();
  expect(page.url()).toBe(address);
};
