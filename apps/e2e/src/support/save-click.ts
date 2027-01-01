import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

const PRESS_TIME_MS = 80;
const NONE = 0;
const ONCE = 1;
const SAVE_METHOD = 'POST';

interface SaveCounter {
  expectOneSubmitWithoutRequest: () => Promise<void>;
  expectNoSubmit: () => Promise<void>;
  expectOneRequest: () => void;
  expectNoRequest: () => void;
}

export const clickWithPressTime = async (page: Page, buttonName: string): Promise<void> => {
  await page.getByRole('button', { name: buttonName }).click({ delay: PRESS_TIME_MS });
};

export const countSaves = async (page: Page): Promise<SaveCounter> => {
  const requestUrlList: string[] = [];
  page.on('request', (request) => {
    if (request.method() === SAVE_METHOD) {
      requestUrlList.push(request.url());
    }
  });
  const submitCounter = await page.evaluateHandle(() => {
    const counter = { count: 0 };
    document.addEventListener(
      'submit',
      () => {
        counter.count += 1;
      },
      { capture: true },
    );

    return counter;
  });
  const getSubmitCount = (): Promise<number> => submitCounter.evaluate(({ count }) => count);

  return {
    expectOneSubmitWithoutRequest: async () => {
      expect(await getSubmitCount()).toBe(ONCE);
      expect(requestUrlList).toHaveLength(NONE);
    },
    expectNoSubmit: async () => {
      expect(await getSubmitCount()).toBe(NONE);
    },
    expectOneRequest: () => {
      expect(requestUrlList).toHaveLength(ONCE);
    },
    expectNoRequest: () => {
      expect(requestUrlList).toHaveLength(NONE);
    },
  };
};

export const getFieldMessageList = (page: Page): Locator =>
  page.locator('[data-slot="field-error"]');
