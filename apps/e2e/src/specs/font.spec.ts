import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { PlatformFont } from '../support/platform-fonts';

import { fetchPlatformFontList } from '../support/platform-fonts';

const FONT_FAMILY = 'Montserrat';
const UKRAINIAN_CHARACTERS = 'іїєґ ІЇЄҐ ₴';
const UKRAINIAN_FIRST_NAME_LABEL = "Ім'я";

const LANDING_PAGE_LIST = [
  { language: 'English', path: '/' },
  { language: 'Ukrainian', path: '/uk' },
] as const;

const TRANSACTIONS_PAGE_LIST = [
  { language: 'English', path: '/transactions?period=2024-12' },
  { language: 'Ukrainian', path: '/uk/transactions?period=2024-12' },
] as const;

const checkIsFontOfApp = ({ familyName, isCustomFont }: PlatformFont): boolean =>
  isCustomFont && familyName.startsWith(FONT_FAMILY);

const expectDrawnWithFontOfApp = async (root: Locator): Promise<void> => {
  await expect
    .poll(async () => {
      const fontList = await fetchPlatformFontList(root);

      return {
        hasFontOfApp: fontList.some(checkIsFontOfApp),
        otherFontList: fontList.filter((font) => !checkIsFontOfApp(font)),
      };
    })
    .toEqual({ hasFontOfApp: true, otherFontList: [] });
};

const collectFontRequestUrlList = (page: Page): string[] => {
  const urlList: string[] = [];

  page.on('request', (request) => {
    if (request.resourceType() === 'font') {
      urlList.push(request.url());
    }
  });

  return urlList;
};

test.describe('font: signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  for (const { language, path } of LANDING_PAGE_LIST) {
    test(`draws the landing page with one family: ${language}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      await expectDrawnWithFontOfApp(page.locator('body'));
    });

    test(`loads the font files from the app only: ${language}`, async ({ page }) => {
      const fontRequestUrlList = collectFontRequestUrlList(page);

      await page.goto(path);
      await page.evaluate(async () => document.fonts.ready);

      const originSet = new Set(fontRequestUrlList.map((url) => new URL(url).origin));

      expect([...originSet]).toEqual([new URL(page.url()).origin]);
    });
  }

  test('draws the Ukrainian letters and the hryvnia sign that the user types', async ({ page }) => {
    await page.goto('/uk/sign-up');
    const firstNameField = page.getByLabel(UKRAINIAN_FIRST_NAME_LABEL);
    await firstNameField.fill(UKRAINIAN_CHARACTERS);

    await expect(firstNameField).toHaveValue(UKRAINIAN_CHARACTERS);
    await expectDrawnWithFontOfApp(firstNameField);
  });
});

test.describe('font: signed in', () => {
  for (const { language, path } of TRANSACTIONS_PAGE_LIST) {
    test(`draws the list of transactions with one family: ${language}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible();

      await expectDrawnWithFontOfApp(page.locator('body'));
    });
  }
});
