import { expect, test } from '@playwright/test';

const LATEST_SEEDED_MONTH = {
  dateFrom: '2025-02-01',
  dateTo: '2025-02-28',
  expense: 'UAH 4,542.29',
};
const RECENT_TRANSACTION_COUNT = 5;
const YEARS_TO_LEAVE_BOUNDS = 2;
const YEAR_OUT_OF_BOUNDS_LIST = ['1999', String(new Date().getFullYear() + YEARS_TO_LEAVE_BOUNDS)];
const DECEMBER_RANGE_QUERY = 'dateFrom=2024-12-01&dateTo=2024-12-31';

test.describe('dashboard', () => {
  test('opens on the latest month that has transactions', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page.getByRole('textbox', { name: 'From' })).toHaveValue(
      LATEST_SEEDED_MONTH.dateFrom,
    );
    await expect(page.getByRole('textbox', { name: 'To' })).toHaveValue(LATEST_SEEDED_MONTH.dateTo);
    await expect(
      page.getByRole('heading', { name: LATEST_SEEDED_MONTH.expense, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Top categories' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Expenses by category' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Daily spending' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Income vs. expense trend' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recent transactions' })).toBeVisible();
  });

  test('switches the period with the date range inputs', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(
      page.getByRole('heading', { name: LATEST_SEEDED_MONTH.expense, exact: true }),
    ).toBeVisible();

    await page.getByRole('textbox', { name: 'From' }).fill('2025-01-01');
    await expect(page).toHaveURL(/dateFrom=2025-01-01/);
    await page.getByRole('textbox', { name: 'To' }).fill('2025-01-31');
    await expect(page).toHaveURL(/dateTo=2025-01-31/);

    await expect(page.getByRole('textbox', { name: 'From' })).toHaveValue('2025-01-01');
    await expect(page.getByRole('textbox', { name: 'To' })).toHaveValue('2025-01-31');
    await expect(
      page.getByRole('heading', { name: LATEST_SEEDED_MONTH.expense, exact: true }),
    ).toBeHidden();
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
