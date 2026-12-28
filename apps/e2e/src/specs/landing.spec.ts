import { expect, test } from '@playwright/test';

import { checkHasSideOverflow, getBox } from '../support/element-box';

const REVIEW_QUOTE_LIST = [
  { language: 'English', path: '/', quotePattern: /^“[^“”]+”$/u },
  { language: 'Ukrainian', path: '/uk', quotePattern: /^«[^«»]+»\.$/u },
] as const;

const REVIEW_COUNT = 3;

const FRAME_PADDING_LIST = ['16px', '64px'] as const;

test.describe('landing page', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const { language, path, quotePattern } of REVIEW_QUOTE_LIST) {
    test(`shows the reviews in the quote marks of the language: ${language}`, async ({ page }) => {
      await page.goto(path);

      await expect(page.getByRole('main').getByText(quotePattern)).toHaveCount(REVIEW_COUNT);
    });
  }

  for (const padding of FRAME_PADDING_LIST) {
    test(`fills the width of the frame when its padding is ${padding}`, async ({ page }) => {
      await page.goto('/');
      const main = page.getByRole('main');
      const hero = page.getByRole('region', { name: 'See where your money goes' });
      await page.locator('html').evaluate((element, value) => {
        element.style.setProperty('--page-padding-block', value);
        element.style.setProperty('--page-padding-inline', value);
      }, padding);

      await expect(main).toHaveCSS('padding', padding);

      const [mainBox, heroBox] = await Promise.all([getBox(main), getBox(hero)]);

      expect(heroBox.x).toBe(mainBox.x);
      expect(heroBox.y).toBe(mainBox.y);
      expect(heroBox.width).toBe(mainBox.width);
      expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
    });
  }

  test('has a footer landmark beside the main landmark, on this page only', async ({ page }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');

    await expect(footer).toContainText('All rights reserved.');
    await expect(page.getByRole('main').locator('footer')).not.toBeAttached();

    await footer.getByRole('link', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(footer).not.toBeAttached();
  });
});
