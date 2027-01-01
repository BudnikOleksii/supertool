import type { Page } from '@playwright/test';

export interface TransactionDraft {
  amount: string;
  category: string;
  subcategory: string;
  date?: string | undefined;
  note: string;
}

export const fillExpense = async (page: Page, draft: TransactionDraft): Promise<void> => {
  await page.getByLabel('Amount').fill(draft.amount);
  await page.getByRole('combobox', { name: 'Category' }).click();
  await page
    .getByRole('listbox', { name: 'Category' })
    .getByRole('option', { name: draft.category })
    .click();
  await page
    .getByRole('listbox', { name: draft.category })
    .getByRole('option', { name: draft.subcategory })
    .click();

  if (draft.date !== undefined) {
    await page.getByLabel('Date').fill(draft.date);
  }

  await page.getByLabel('Note').fill(draft.note);
};
