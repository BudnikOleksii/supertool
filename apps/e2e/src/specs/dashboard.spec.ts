import { expect, test } from '@playwright/test';

import { PHONE_VIEWPORT } from '../constants/viewport';
import { checkIsInside, getBox, getSpaceBetween } from '../support/element-box';
import { forceTheme } from '../support/force-theme';
import { expectSmallSpaces, expectSmallSpaceBetweenChildren } from '../support/small-space';

const LATEST_SEEDED_MONTH = {
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
  expense: 'UAH 4,542.29',
};
const RECENT_TRANSACTION_COUNT = 5;
const YEARS_TO_LEAVE_BOUNDS = 2;
const YEAR_OUT_OF_BOUNDS_LIST = ['1999', String(new Date().getFullYear() + YEARS_TO_LEAVE_BOUNDS)];
const INCOME_COLOR_BY_THEME = { light: 'rgb(27, 110, 45)', dark: 'rgb(126, 232, 150)' };
const PLACED_TOOLTIP_CLASS_REGEXP = /recharts-tooltip-wrapper-(?:left|right)/;
const PLOT_POINT_LIST = [
  { month: 'first', share: 0.02 },
  { month: 'last', share: 0.98 },
];
const DATE_FILTER_LABEL_LIST = ['From', 'To'];
const CARD_TITLE_LIST = ['Top categories', 'Expenses by category', 'Recent transactions'];
const DECEMBER_RANGE_QUERY = 'dateFrom=2024-12-01&dateTo=2024-12-31';

test.describe('dashboard', () => {
  test('opens on the latest month that has transactions', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByRole('textbox', { name: 'From' })).toHaveValue(
      LATEST_SEEDED_MONTH.dateFrom,
    );
    await expect(page.getByRole('textbox', { name: 'To' })).toHaveValue(LATEST_SEEDED_MONTH.dateTo);
    await expect(page.getByText(LATEST_SEEDED_MONTH.expense, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Top categories' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Expenses by category' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Daily spending' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Income vs. expense trend' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recent transactions' })).toBeVisible();
  });

  test('switches the period with the date range inputs', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText(LATEST_SEEDED_MONTH.expense, { exact: true })).toBeVisible();

    await page.getByRole('textbox', { name: 'From' }).fill('2025-01-01');
    await expect(page).toHaveURL(/dateFrom=2025-01-01/);
    await page.getByRole('textbox', { name: 'To' }).fill('2025-01-31');
    await expect(page).toHaveURL(/dateTo=2025-01-31/);

    await expect(page.getByRole('textbox', { name: 'From' })).toHaveValue('2025-01-01');
    await expect(page.getByRole('textbox', { name: 'To' })).toHaveValue('2025-01-31');
    await expect(page.getByText(LATEST_SEEDED_MONTH.expense, { exact: true })).toBeHidden();
    await expect(page.getByText('Jan 31, 2025').first()).toBeVisible();
  });

  test('shows the selected period from the URL', async ({ page }) => {
    await page.goto(`/dashboard?${DECEMBER_RANGE_QUERY}`);

    await expect(page.getByRole('textbox', { name: 'From' })).toHaveValue('2024-12-01');
    await expect(page.getByRole('textbox', { name: 'To' })).toHaveValue('2024-12-31');
    await expect(page.getByText('Dec 31, 2024').first()).toBeVisible();
  });

  for (const year of YEAR_OUT_OF_BOUNDS_LIST) {
    test(`opens on the latest month for a range in ${year}, outside the bounds`, async ({
      page,
    }) => {
      await page.goto(`/dashboard?dateFrom=${year}-12-01&dateTo=${year}-12-31`);

      await expect(page.getByRole('textbox', { name: 'From' })).toHaveValue(
        LATEST_SEEDED_MONTH.dateFrom,
      );
      await expect(page.getByRole('textbox', { name: 'To' })).toHaveValue(
        LATEST_SEEDED_MONTH.dateTo,
      );
    });
  }

  test('filters the recent transactions by type', async ({ page }) => {
    await page.goto(`/dashboard?${DECEMBER_RANGE_QUERY}`);

    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Income' }).click();

    const recentList = page.getByRole('list').filter({ hasText: 'Dec 31, 2024' });

    await expect(page).toHaveURL(/type=income/);
    await expect(recentList.getByRole('listitem')).toHaveCount(RECENT_TRANSACTION_COUNT);
    await expect(recentList).toContainText('Income');
    await expect(recentList).not.toContainText('Expense');
  });

  test('links recent transactions to the full list', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('link', { name: 'View all' }).click();

    await expect(page).toHaveURL(/\/transactions/);
    await expect(page.getByRole('heading', { name: 'Transactions' })).toBeVisible();
  });
});

test.describe('dashboard: the small spaces', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/dashboard?${DECEMBER_RANGE_QUERY}`);
  });

  test('keeps 4 px between the label and the amount of a figure', async ({ page }) => {
    const figure = page.getByText('Net', { exact: true }).locator('..');

    await expectSmallSpaceBetweenChildren(figure, 'column');
  });

  for (const label of DATE_FILTER_LABEL_LIST) {
    test(`keeps 4 px between the label and the field of the filter "${label}"`, async ({
      page,
    }) => {
      const field = page.getByRole('textbox', { name: label, exact: true });
      const fieldLabel = page.getByRole('main').getByText(label, { exact: true });

      await expect(field).toBeVisible();
      expectSmallSpaces([await getSpaceBetween(fieldLabel, field)]);
    });
  }

  for (const title of CARD_TITLE_LIST) {
    test(`keeps 4 px between the parts of a row in the card "${title}"`, async ({ page }) => {
      const cardContent = page
        .getByRole('main')
        .locator('[data-slot="card-content"]')
        .filter({ has: page.getByRole('heading', { name: title, exact: true }) });

      await expectSmallSpaceBetweenChildren(cardContent.getByRole('listitem').first(), 'column');
    });
  }
});

test.describe('dashboard: the date fields', () => {
  test('applies a typed date only when its year is complete', async ({ page }) => {
    await page.goto('/dashboard?dateFrom=2025-01-05&dateTo=2025-01-31');
    const dateFrom = page.getByRole('textbox', { name: 'From' });

    await dateFrom.focus();
    await dateFrom.pressSequentially('12012024');

    await expect(page).toHaveURL(/dateFrom=2024-12-01&dateTo=2025-01-31/);
    await expect(dateFrom).toHaveValue('2024-12-01');
    await expect(page.getByRole('textbox', { name: 'To' })).toHaveValue('2025-01-31');
  });

  test('resets only the date that is cleared', async ({ page }) => {
    await page.goto('/dashboard?dateFrom=2024-12-10&dateTo=2024-12-20');

    await page.getByRole('textbox', { name: 'From' }).fill('');

    await expect(page).toHaveURL(/\/dashboard\?dateTo=2024-12-20$/);
    await expect(page.getByRole('textbox', { name: 'From' })).toHaveValue('2024-12-01');
    await expect(page.getByRole('textbox', { name: 'To' })).toHaveValue('2024-12-20');
  });

  test('keeps a new date when the type is chosen before the range has loaded', async ({ page }) => {
    const pageLoad: { release?: () => void } = {};
    const released = new Promise<void>((resolve) => {
      pageLoad.release = resolve;
    });
    await page.goto(`/dashboard?${DECEMBER_RANGE_QUERY}`);
    await page.route(/dateFrom=2024-12-10/, async (route) => {
      await released;
      await route.continue();
    });

    await page.getByRole('textbox', { name: 'From' }).fill('2024-12-10');
    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Income' }).click();
    pageLoad.release?.();

    await expect(page).toHaveURL(/dateFrom=2024-12-10&dateTo=2024-12-31&type=income/);
    await expect(page.getByRole('textbox', { name: 'From' })).toHaveValue('2024-12-10');
  });
});

test.describe('dashboard: the trend chart', () => {
  for (const { month, share } of PLOT_POINT_LIST) {
    test(`shows the whole tooltip of the ${month} month on a phone`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize(PHONE_VIEWPORT);
      await page.goto(`/dashboard?${DECEMBER_RANGE_QUERY}`);

      const chart = page.getByTestId('trend-chart');
      const plot = chart.locator('.recharts-cartesian-grid');
      const tooltip = chart.locator('.recharts-tooltip-wrapper');

      await chart.scrollIntoViewIfNeeded();
      const plotBox = await getBox(plot);
      await page.mouse.move(plotBox.x + plotBox.width * share, plotBox.y + plotBox.height * share);

      await expect(tooltip).toContainText('Income : UAH');
      await expect(tooltip).toHaveClass(PLACED_TOOLTIP_CLASS_REGEXP);
      expect(await checkIsInside(tooltip, chart)).toBe(true);
    });
  }

  for (const [theme, color] of Object.entries(INCOME_COLOR_BY_THEME)) {
    test(`draws the bars with the colours of the ${theme} theme`, async ({ page }) => {
      await forceTheme(page, theme);
      await page.goto(`/dashboard?${DECEMBER_RANGE_QUERY}`);

      const incomeBars = page.getByTestId('trend-chart').locator('.recharts-bar').first();

      await expect(incomeBars.locator('path').first()).toHaveCSS('fill', color);
    });
  }
});
