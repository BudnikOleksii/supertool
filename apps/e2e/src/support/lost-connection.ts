import type { Page, Route } from '@playwright/test';

const EVERY_ADDRESS = '**/*';
const SERVER_ACTION_METHOD = 'POST';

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
