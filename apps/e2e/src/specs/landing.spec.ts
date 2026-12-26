import { expect, test } from '@playwright/test';

const REVIEW_QUOTE_LIST = [
  { language: 'English', path: '/', quotePattern: /^“[^“”]+”$/u },
  { language: 'Ukrainian', path: '/uk', quotePattern: /^«[^«»]+»$/u },
] as const;

const REVIEW_COUNT = 3;

test.describe('landing page', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const { language, path, quotePattern } of REVIEW_QUOTE_LIST) {
    test(`shows the reviews in the quote marks of the language: ${language}`, async ({ page }) => {
      await page.goto(path);

      await expect(page.getByRole('main').getByText(quotePattern)).toHaveCount(REVIEW_COUNT);
    });
  }
});
