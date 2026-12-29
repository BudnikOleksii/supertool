import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest as test } from '../support/account-test';
import { checkHasSideOverflow, checkIsInside, getBox } from '../support/element-box';

const LARGEST_AMOUNT = '999999999999.99';
const EXPENSE_DATE = '03/16/2024 09:00:00';
const INCOME_DATE_LIST = [
  '03/02/2024 09:00:00',
  '03/09/2024 09:00:00',
  '03/23/2024 09:00:00',
  '03/30/2024 09:00:00',
];
const SUBCATEGORY_LIST = ['Market', 'Bakery'];
const ROW_LIST = [
  ...INCOME_DATE_LIST.map((date) => ({
    Date: date,
    Category: 'Salary',
    Type: 'Income',
    Amount: LARGEST_AMOUNT,
    Currency: 'UAH',
  })),
  ...SUBCATEGORY_LIST.map((subcategory) => ({
    Date: EXPENSE_DATE,
    Category: 'Food',
    Subcategory: subcategory,
    Type: 'Expense',
    Amount: LARGEST_AMOUNT,
    Currency: 'UAH',
  })),
];
const LARGE_TOTALS_FILE = {
  name: 'large-totals.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify(ROW_LIST)),
};

const INCOME_TOTAL = 'UAH 3,999,999,999,999.96';
const EXPENSE_TOTAL = 'UAH 1,999,999,999,999.98';
const SUBCATEGORY_TOTAL = 'UAH 999,999,999,999.99';
const FIGURE_LIST = [
  { label: 'Income', amount: INCOME_TOTAL },
  { label: 'Expense', amount: EXPENSE_TOTAL },
  { label: 'Net', amount: EXPENSE_TOTAL },
];
const CATEGORY_CARD_TITLE_LIST = ['Top categories', 'Expenses by category'];
const CHART_CARD_TITLE_LIST = ['Daily spending', 'Income vs. expense trend'];
const CHART_LIST = [
  {
    title: 'Income vs. expense trend',
    share: 0.96,
    label: 'Mar 24',
    textList: [`Income : ${INCOME_TOTAL}`, `Expense : ${EXPENSE_TOTAL}`],
  },
  {
    title: 'Daily spending',
    share: 0.5,
    label: 'Mar 16',
    textList: [`Expense : ${EXPENSE_TOTAL}`],
  },
];
const MIDDLE = 0.5;
const NONE = 0;
const PLACED_TOOLTIP_CLASS_REGEXP = /recharts-tooltip-wrapper-(?:left|right)/;
const LOAD_ERROR_REGEXP = /^Couldn’t load/;

const DASHBOARD_PATH = '/dashboard?dateFrom=2024-03-01&dateTo=2024-03-31';
const BY_CATEGORY_PATH = '/transactions/by-category?period=2024-03';
const SMALL_DESKTOP_VIEWPORT = { width: 1280, height: 800 };
const PHONE_VIEWPORT_BY_NAME = {
  phone: PHONE_VIEWPORT,
  'narrow phone': { width: 320, height: 568 },
};
const DASHBOARD_VIEWPORT_BY_NAME = {
  desktop: SMALL_DESKTOP_VIEWPORT,
  'landscape tablet': { width: 1024, height: 768 },
  tablet: { width: 768, height: 1024 },
  ...PHONE_VIEWPORT_BY_NAME,
};
const BY_CATEGORY_VIEWPORT_BY_NAME = {
  desktop: SMALL_DESKTOP_VIEWPORT,
  ...PHONE_VIEWPORT_BY_NAME,
};

const getCardList = (page: Page): Locator => page.getByRole('main').locator('[data-slot="card"]');

const getCard = (page: Page, title: string): Locator =>
  getCardList(page).filter({ has: page.getByRole('heading', { name: title, exact: true }) });

const expectShownInside = async (amount: Locator, container: Locator): Promise<void> => {
  await expect(amount).toBeVisible();
  expect(await checkIsInside(amount, container)).toBe(true);
  expect(await checkHasSideOverflow(amount)).toBe(false);
};

test.beforeEach(async ({ page }) => {
  await page.goto('/transactions/import');
  await page.locator('input[type="file"]').setInputFiles(LARGE_TOTALS_FILE);
  await page.getByRole('button', { name: 'Preview import' }).click();
  await page.getByRole('button', { name: `Import ${ROW_LIST.length} transactions` }).click();
  await expect(page.getByText(`Transactions imported: ${ROW_LIST.length}`)).toBeVisible();
});

test.describe('totals above the largest amount: the dashboard', () => {
  for (const [name, viewport] of Object.entries(DASHBOARD_VIEWPORT_BY_NAME)) {
    test(`shows the exact totals inside their cards on a ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(DASHBOARD_PATH);

      const summaryCard = getCardList(page).filter({
        has: page.getByText('Net', { exact: true }),
      });

      await Promise.all(
        FIGURE_LIST.map(({ label, amount }) => {
          const figure = summaryCard.getByText(label, { exact: true }).locator('..');

          return expectShownInside(figure.getByText(amount, { exact: true }), summaryCard);
        }),
      );
      await Promise.all(
        CATEGORY_CARD_TITLE_LIST.flatMap((title) => {
          const card = getCard(page, title);
          const row = card.getByRole('listitem').filter({ hasText: 'Food' });

          return ['Food', EXPENSE_TOTAL].map((text) =>
            expectShownInside(row.getByText(text, { exact: true }), card),
          );
        }),
      );
      await Promise.all(
        CHART_CARD_TITLE_LIST.map((title) =>
          expect(getCard(page, title).locator('.recharts-surface').first()).toBeVisible(),
        ),
      );
      await expect(page.getByText(LOAD_ERROR_REGEXP)).toHaveCount(NONE);

      const cardList = await getCardList(page).all();
      const overflowList = await Promise.all(cardList.map(checkHasSideOverflow));
      expect(overflowList).not.toContain(true);
    });
  }

  for (const [name, viewport] of Object.entries(PHONE_VIEWPORT_BY_NAME)) {
    for (const { title, share, label, textList } of CHART_LIST) {
      test(`shows the whole tooltip of "${title}" on a ${name}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.setViewportSize(viewport);
        await page.goto(DASHBOARD_PATH);

        const chart = getCard(page, title).locator('.recharts-wrapper');
        const tooltip = chart.locator('.recharts-tooltip-wrapper');
        const tooltipFrame = tooltip.locator('.recharts-default-tooltip');

        await chart.scrollIntoViewIfNeeded();
        const plotBox = await getBox(chart.locator('.recharts-cartesian-grid'));
        await page.mouse.move(
          plotBox.x + plotBox.width * share,
          plotBox.y + plotBox.height * MIDDLE,
        );

        await expect(tooltip).toHaveClass(PLACED_TOOLTIP_CLASS_REGEXP);
        await expect(tooltipFrame).toContainText(label);

        await Promise.all(textList.map((text) => expect(tooltipFrame).toContainText(text)));

        expect(await checkIsInside(tooltipFrame, chart)).toBe(true);
        expect(await checkHasSideOverflow(tooltipFrame)).toBe(false);
      });
    }
  }
});

test.describe('totals above the largest amount: the view by category', () => {
  for (const [name, viewport] of Object.entries(BY_CATEGORY_VIEWPORT_BY_NAME)) {
    test(`shows the exact totals inside their rows on a ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(BY_CATEGORY_PATH);

      const category = page.locator('[data-slot="accordion-item"]').filter({ hasText: 'Food' });
      const total = category.getByText(EXPENSE_TOTAL, { exact: true });
      await expectShownInside(total, category);

      const totalBox = await getBox(total);
      const linkBox = await getBox(page.getByRole('link', { name: 'View Food transactions' }));
      expect(totalBox.x + totalBox.width).toBeLessThanOrEqual(linkBox.x);

      await page.getByRole('button', { name: /^Food/ }).click();

      await Promise.all(
        SUBCATEGORY_LIST.map((subcategory) => {
          const row = category.getByRole('listitem').filter({ hasText: subcategory });

          return expectShownInside(row.getByText(SUBCATEGORY_TOTAL, { exact: true }), row);
        }),
      );
    });
  }
});
