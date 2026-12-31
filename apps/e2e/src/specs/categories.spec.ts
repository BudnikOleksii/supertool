import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { DESKTOP_VIEWPORT, PHONE_VIEWPORT } from '../constants/viewport';
import { accountTest as test } from '../support/account-test';
import {
  checkHasSideOverflow,
  checkIsInside,
  checkReceivesTapAt,
  getBox,
  getMiddleY,
  getSpaceBetween,
} from '../support/element-box';
import {
  CONNECTION_LOST_TEXT,
  failToSave,
  loseConnection,
  restoreConnection,
} from '../support/lost-connection';
import { expectSmallSpaceBetweenChildren } from '../support/small-space';

const LONG_CATEGORY_NAME = 'Дохід (програмування)';
const SHORT_CATEGORY_NAME = 'Їжа';
const SHORT_SUBCATEGORY_NAME = 'Чай';
const OTHER_SUBCATEGORY_NAME = 'Сир';
const NAME_MAX_LENGTH = 100;
const LONGEST_CATEGORY_NAME = 'щ'.repeat(NAME_MAX_LENGTH);
const LONGEST_SUBCATEGORY_NAME = 'ж'.repeat(NAME_MAX_LENGTH);
const UKRAINIAN_DELETE_LABEL = 'Видалити';
const CATEGORY_LIST_PATH_LIST = ['/categories', '/uk/categories'];
const DELETE_TEXTS_BY_PATH = {
  '/categories': {
    confirm: 'Delete',
    targetLabel: 'Move transactions and recurring transactions to',
    targetRequired: 'Choose where to move the transactions and recurring transactions.',
  },
  '/uk/categories': {
    confirm: UKRAINIAN_DELETE_LABEL,
    targetLabel: 'Перемістити транзакції та регулярні транзакції до',
    targetRequired: 'Оберіть, куди перемістити транзакції та регулярні транзакції.',
  },
};
const ONE_LINE_ROW_HEIGHT = 56;
const BUTTON_HEIGHT = 32;
const TOLERANCE = 1;
const EDGE_OFFSET = 2;

interface CategoryRow {
  row: Locator;
  name: Locator;
  editLink: Locator;
  deleteButton: Locator;
}

const chooseParent = async (page: Page, parentName: string): Promise<void> => {
  await page.getByRole('combobox', { name: 'Select a parent category' }).click();
  await page.getByRole('option', { name: parentName }).click();
};

const createCategory = async (page: Page, name: string, parentName?: string): Promise<void> => {
  await page.goto('/categories/new');
  await page.getByLabel('Name').fill(name);

  if (parentName !== undefined) {
    await chooseParent(page, parentName);
  }

  await page.getByRole('button', { name: 'Create category' }).click();
  await expect(page).toHaveURL(/\/categories$/);
};

const addExpense = async (page: Page, categoryName: string): Promise<void> => {
  await page.goto('/transactions/new');
  await page.getByLabel('Amount').fill('25.00');
  await page.getByRole('combobox', { name: 'Category' }).click();
  await page
    .getByRole('listbox', { name: 'Category' })
    .getByRole('option', { name: categoryName })
    .click();
  await page.getByRole('button', { name: 'Add transaction' }).click();
  await expect(page).toHaveURL(/\/transactions\?/);
};

const prepareCategoryRow = (row: Locator, name: string): CategoryRow => ({
  row,
  name: row.getByText(name),
  editLink: row.getByRole('link'),
  deleteButton: row.getByRole('button').last(),
});

const getMainCategoryRow = (page: Page, name: string): CategoryRow =>
  prepareCategoryRow(
    page
      .getByRole('main')
      .locator('div')
      .filter({ has: page.getByRole('heading', { name }) })
      .filter({ has: page.getByRole('link') })
      .last(),
    name,
  );

const getSubcategoryRow = (page: Page, name: string): CategoryRow =>
  prepareCategoryRow(page.getByRole('main').getByRole('listitem').filter({ hasText: name }), name);

const openCategoryList = async (
  page: Page,
  path: string,
  viewport: typeof PHONE_VIEWPORT,
): Promise<void> => {
  await page.setViewportSize(viewport);
  await page.goto(path);
  await expect(page.getByRole('main').getByRole('heading', { level: 2 }).first()).toBeVisible();
  await page.evaluate(async () => document.fonts.ready);
};

const openCategory = async ({ row }: CategoryRow): Promise<void> => {
  const trigger = row.getByRole('button').first();

  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
};

const expectButtonsNextToName = async ({
  name,
  editLink,
  deleteButton,
}: CategoryRow): Promise<void> => {
  const nameMiddle = await getMiddleY(name);

  expect(Math.abs((await getMiddleY(editLink)) - nameMiddle)).toBeLessThanOrEqual(TOLERANCE);
  expect(Math.abs((await getMiddleY(deleteButton)) - nameMiddle)).toBeLessThanOrEqual(TOLERANCE);
};

const expectOneLineHeight = async ({ row }: CategoryRow): Promise<void> => {
  const { height } = await getBox(row);

  expect(Math.abs(height - ONE_LINE_ROW_HEIGHT)).toBeLessThanOrEqual(TOLERANCE);
};

const expectButtonsDirectlyUnderName = async (
  { name, editLink, deleteButton }: CategoryRow,
  oneLineRow: CategoryRow,
): Promise<void> => {
  const [oneLineRowBox, oneLineEditBox, ...spaceList] = await Promise.all([
    getBox(oneLineRow.row),
    getBox(oneLineRow.editLink),
    getSpaceBetween(name, editLink),
    getSpaceBetween(name, deleteButton),
  ]);
  const spaceAboveButtons = oneLineEditBox.y - oneLineRowBox.y;

  expect(Math.min(...spaceList)).toBeGreaterThanOrEqual(-TOLERANCE);
  expect(Math.max(...spaceList)).toBeLessThanOrEqual(spaceAboveButtons + TOLERANCE);
};

const expectContentInsideRow = async ({
  row,
  name,
  editLink,
  deleteButton,
}: CategoryRow): Promise<void> => {
  expect(await checkIsInside(name, row)).toBe(true);
  expect(await checkIsInside(editLink, row)).toBe(true);
  expect(await checkIsInside(deleteButton, row)).toBe(true);
};

const expectWholeRowTakesTap = async ({ row, name }: CategoryRow): Promise<void> => {
  const trigger = row.getByRole('button').first();
  const [rowBox, nameBox] = await Promise.all([getBox(row), getBox(name)]);
  const left = nameBox.x + EDGE_OFFSET;
  const lowerEdge = rowBox.y + ONE_LINE_ROW_HEIGHT;

  expect(await checkReceivesTapAt(trigger, left, rowBox.y + EDGE_OFFSET)).toBe(true);
  expect(await checkReceivesTapAt(trigger, left, lowerEdge - EDGE_OFFSET)).toBe(true);
};

const expectWholeButtonTakesTap = async (button: Locator): Promise<void> => {
  const box = await getBox(button);
  const left = box.x + EDGE_OFFSET;
  const lowerEdge = box.y + box.height;

  expect(box.height).toBeGreaterThanOrEqual(BUTTON_HEIGHT);
  expect(await checkReceivesTapAt(button, left, box.y + EDGE_OFFSET)).toBe(true);
  expect(await checkReceivesTapAt(button, left, lowerEdge - EDGE_OFFSET)).toBe(true);
};

const expectTapAreas = async (categoryRow: CategoryRow): Promise<void> => {
  await expectWholeRowTakesTap(categoryRow);
  await expectWholeButtonTakesTap(categoryRow.editLink);
  await expectWholeButtonTakesTap(categoryRow.deleteButton);
};

const confirmDeleteWithoutTarget = async (
  page: Page,
  path: keyof typeof DELETE_TEXTS_BY_PATH,
  categoryName: string,
): Promise<Locator> => {
  const { confirm, targetLabel, targetRequired } = DELETE_TEXTS_BY_PATH[path];
  await page.goto(path);
  await getMainCategoryRow(page, categoryName).deleteButton.click();
  const dialog = page.getByRole('alertdialog');
  const confirmButton = dialog.getByRole('button', { name: confirm });

  await confirmButton.click();
  await expect(dialog.getByText(targetLabel, { exact: true })).toBeVisible();
  await expect(confirmButton).toBeFocused();
  await confirmButton.click();
  await expect(dialog.getByText(targetRequired, { exact: true })).toBeVisible();

  return dialog;
};

test.describe('categories', () => {
  test('creates and renames a category', async ({ page }) => {
    await page.goto('/categories');
    await expect(page.getByText('No categories yet')).toBeVisible();

    await page.getByRole('link', { name: 'New category' }).click();
    await page.getByLabel('Name').fill('Pets');
    await page.getByRole('button', { name: 'Create category' }).click();

    await expect(page).toHaveURL(/\/categories$/);
    await expect(page.getByRole('heading', { name: 'Pets Expense' })).toBeVisible();

    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByRole('heading', { name: 'Edit category' })).toBeVisible();
    await page.getByLabel('Name').fill('Animals');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page).toHaveURL(/\/categories$/);
    await expect(page.getByRole('heading', { name: 'Animals Expense' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pets Expense' })).toBeHidden();
  });

  test('keeps the typed name while the connection is lost, and then saves it', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Pets');

    await loseConnection(page);
    await failToSave(page, 'Create category');
    await expect(page.getByLabel('Name')).toHaveValue('Pets');

    await restoreConnection(page);
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page).toHaveURL(/\/categories$/);
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([/Pets/]);
  });

  test('keeps the actions of a long name inside its row on a phone in Ukrainian', async ({
    page,
  }) => {
    await createCategory(page, LONG_CATEGORY_NAME);
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto('/uk/categories');

    const deleteButton = page.getByRole('button', { name: UKRAINIAN_DELETE_LABEL });
    const row = page
      .getByRole('main')
      .locator('div')
      .filter({ has: page.getByRole('heading', { name: LONG_CATEGORY_NAME }) })
      .filter({ has: deleteButton })
      .last();

    await expect(deleteButton).toBeVisible();
    await page.evaluate(async () => document.fonts.ready);

    expect(await checkIsInside(deleteButton, row)).toBe(true);
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
  });

  for (const path of CATEGORY_LIST_PATH_LIST) {
    test(`shows the buttons of a long name directly under it on a phone, on ${path}`, async ({
      page,
    }) => {
      await createCategory(page, SHORT_CATEGORY_NAME);
      await createCategory(page, LONG_CATEGORY_NAME);
      await openCategoryList(page, path, PHONE_VIEWPORT);

      const shortRow = getMainCategoryRow(page, SHORT_CATEGORY_NAME);

      await expectButtonsNextToName(shortRow);
      await expectOneLineHeight(shortRow);
      await expectButtonsDirectlyUnderName(getMainCategoryRow(page, LONG_CATEGORY_NAME), shortRow);
    });
  }

  test('keeps the longest names inside their rows on a phone', async ({ page }) => {
    await createCategory(page, LONGEST_CATEGORY_NAME);
    await createCategory(page, LONGEST_SUBCATEGORY_NAME, LONGEST_CATEGORY_NAME);
    await openCategoryList(page, '/categories', PHONE_VIEWPORT);

    const mainRow = getMainCategoryRow(page, LONGEST_CATEGORY_NAME);
    await openCategory(mainRow);

    await expectContentInsideRow(mainRow);
    await expectContentInsideRow(getSubcategoryRow(page, LONGEST_SUBCATEGORY_NAME));
    expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);
  });

  test('takes a tap anywhere in a row on a phone', async ({ page }) => {
    await createCategory(page, SHORT_CATEGORY_NAME);
    await createCategory(page, LONG_CATEGORY_NAME);
    await openCategoryList(page, '/categories', PHONE_VIEWPORT);

    const longRow = getMainCategoryRow(page, LONG_CATEGORY_NAME);

    await expectTapAreas(getMainCategoryRow(page, SHORT_CATEGORY_NAME));
    await expectTapAreas(longRow);

    const trigger = longRow.row.getByRole('button').first();
    const nameBox = await getBox(longRow.name);
    const left = nameBox.x + EDGE_OFFSET;
    const top = await getMiddleY(longRow.editLink);

    expect(await checkReceivesTapAt(trigger, left, top)).toBe(true);
    await page.mouse.click(left, top);
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  test('shows the buttons of a long subcategory directly under its name on a phone', async ({
    page,
  }) => {
    await createCategory(page, SHORT_CATEGORY_NAME);
    await createCategory(page, SHORT_SUBCATEGORY_NAME, SHORT_CATEGORY_NAME);
    await createCategory(page, LONG_CATEGORY_NAME, SHORT_CATEGORY_NAME);
    await openCategoryList(page, '/uk/categories', PHONE_VIEWPORT);

    const mainRow = getMainCategoryRow(page, SHORT_CATEGORY_NAME);
    await openCategory(mainRow);

    await expectButtonsNextToName(getSubcategoryRow(page, SHORT_SUBCATEGORY_NAME));
    await expectButtonsDirectlyUnderName(getSubcategoryRow(page, LONG_CATEGORY_NAME), mainRow);
  });

  test('keeps long names and their buttons on one line on a desktop', async ({ page }) => {
    await createCategory(page, LONG_CATEGORY_NAME);
    await createCategory(page, LONG_CATEGORY_NAME, LONG_CATEGORY_NAME);
    await createCategory(page, SHORT_SUBCATEGORY_NAME, LONG_CATEGORY_NAME);
    await openCategoryList(page, '/uk/categories', DESKTOP_VIEWPORT);

    const mainRow = getMainCategoryRow(page, LONG_CATEGORY_NAME);
    await expectOneLineHeight(mainRow);
    await openCategory(mainRow);

    await expectButtonsNextToName(mainRow);
    await expectButtonsNextToName(getSubcategoryRow(page, LONG_CATEGORY_NAME));
    await expectButtonsNextToName(getSubcategoryRow(page, SHORT_SUBCATEGORY_NAME));
  });

  test('keeps 4 px between the texts of the header, the buttons of a row and the subcategories', async ({
    page,
  }) => {
    await createCategory(page, SHORT_CATEGORY_NAME);
    await createCategory(page, SHORT_SUBCATEGORY_NAME, SHORT_CATEGORY_NAME);
    await createCategory(page, OTHER_SUBCATEGORY_NAME, SHORT_CATEGORY_NAME);
    await openCategoryList(page, '/categories', DESKTOP_VIEWPORT);

    const mainRow = getMainCategoryRow(page, SHORT_CATEGORY_NAME);
    const subcategoryRow = getSubcategoryRow(page, SHORT_SUBCATEGORY_NAME);
    await openCategory(mainRow);

    await expectSmallSpaceBetweenChildren(
      page.getByRole('heading', { level: 1 }).locator('..'),
      'column',
    );
    await expectSmallSpaceBetweenChildren(mainRow.editLink.locator('..'), 'row');
    await expectSmallSpaceBetweenChildren(subcategoryRow.editLink.locator('..'), 'row');
    await expectSmallSpaceBetweenChildren(subcategoryRow.row.locator('..'), 'column');
  });

  test('deletes a category after confirmation', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Animals');
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page.getByRole('heading', { name: 'Animals Expense' })).toBeVisible();

    await page.goto('/categories');
    await page.getByRole('button', { name: 'Delete' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Delete “Animals”? This action cannot be undone.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('No categories yet')).toBeVisible();
  });

  test('renames a category, then deletes it', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Pets');
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page.getByRole('heading', { name: 'Pets Expense' })).toBeVisible();

    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByRole('heading', { name: 'Edit category' })).toBeVisible();
    await page.getByLabel('Name').fill('Animals');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page).toHaveURL(/\/categories$/);
    await expect(page.getByRole('heading', { name: 'Animals Expense' })).toBeVisible();

    await page.getByRole('button', { name: 'Delete' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Delete “Animals”? This action cannot be undone.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByText('No categories yet')).toBeVisible();
  });

  test('creates an income category and a subcategory under it', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Side jobs');
    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Income' }).click();
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page.getByRole('heading', { name: 'Side jobs Income' })).toBeVisible();

    await page.getByRole('link', { name: 'New category' }).click();
    await page.getByLabel('Name').fill('Tutoring');
    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Income' }).click();
    await page.getByRole('combobox', { name: 'Select a parent category' }).click();
    await page.getByRole('option', { name: 'Side jobs' }).click();
    await page.getByRole('button', { name: 'Create category' }).click();

    await expect(page).toHaveURL(/\/categories$/);
    await page.getByRole('button', { name: 'Side jobs Income' }).click();
    await expect(page.getByText('Tutoring')).toBeVisible();
  });

  test('rejects a duplicate category name', async ({ page }) => {
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Pets');
    await page.getByRole('button', { name: 'Create category' }).click();
    await expect(page.getByRole('heading', { name: 'Pets Expense' })).toBeVisible();

    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Pets');
    await page.getByRole('button', { name: 'Create category' }).click();

    await expect(
      page.getByText('A category with this name already exists in this place.'),
    ).toBeVisible();
  });

  test('offers no parent that would make a third level', async ({ page }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Groceries', 'Food');

    await page.goto('/categories/new');
    await page.getByRole('combobox', { name: 'Select a parent category' }).click();
    await expect(page.getByRole('option')).toHaveText(['Food']);

    await page.goto('/categories');
    await page.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Name')).toHaveValue('Food');
    await page.getByRole('combobox', { name: 'Select a parent category' }).click();
    await expect(
      page.getByText('A category that has subcategories cannot move under a parent.'),
    ).toBeVisible();
    await expect(page.getByRole('option').first()).toBeHidden();
  });

  test('explains why a parent that became a subcategory is rejected', async ({ page, context }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Groceries');
    await page.goto('/categories/new');
    await page.getByLabel('Name').fill('Bakery');
    await chooseParent(page, 'Groceries');

    const otherPage = await context.newPage();
    await otherPage.goto('/categories');
    await otherPage.getByRole('link', { name: 'Edit' }).last().click();
    await expect(otherPage.getByLabel('Name')).toHaveValue('Groceries');
    await chooseParent(otherPage, 'Food');
    await otherPage.getByRole('button', { name: 'Save changes' }).click();
    await expect(otherPage).toHaveURL(/\/categories$/);

    await page.getByRole('button', { name: 'Create category' }).click();

    await expect(page.getByText('This parent category cannot be used.')).toBeVisible();
    await expect(page.getByLabel('Name')).toHaveValue('Bakery');
  });

  test('moves the subcategories when their category is deleted', async ({ page }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Groceries', 'Food');
    await createCategory(page, 'Pets');

    await page.getByRole('button', { name: 'Delete' }).first().click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Delete “Food”?')).toBeVisible();
    await dialog.getByRole('button', { name: 'Delete' }).click();
    await dialog.getByRole('combobox').last().click();
    await expect(page.getByRole('option')).toHaveText(['Top level (no parent)', 'Pets']);
    await page.getByRole('option', { name: 'Pets' }).click();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByRole('heading', { name: 'Food Expense' })).toBeHidden();
    await page.getByRole('button', { name: 'Pets Expense' }).click();
    await expect(page.getByText('Groceries')).toBeVisible();
  });

  test('asks for a subcategory that was added on another page and deletes without a reload', async ({
    page,
    context,
  }) => {
    await createCategory(page, 'Food');
    const otherPage = await context.newPage();
    await createCategory(otherPage, 'Groceries', 'Food');

    await page.getByRole('button', { name: 'Delete' }).click();
    const dialog = page.getByRole('alertdialog');
    const confirmButton = dialog.getByRole('button', { name: 'Delete' });
    await confirmButton.click();
    await expect(dialog.getByText('Move subcategories to', { exact: true })).toBeVisible();
    await dialog.getByRole('combobox').last().click();
    await page.getByRole('option', { name: 'Top level (no parent)' }).click();
    await confirmButton.click();

    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
      /Groceries/,
    ]);
  });

  test('names a subcategory name that is taken and deletes after another choice', async ({
    page,
  }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Groceries', 'Food');
    await createCategory(page, 'Pets');
    await createCategory(page, 'Groceries', 'Pets');

    await page.getByRole('button', { name: 'Delete' }).first().click();
    const dialog = page.getByRole('alertdialog');
    const confirmButton = dialog.getByRole('button', { name: 'Delete' });
    await confirmButton.click();
    await dialog.getByRole('combobox').last().click();
    await page.getByRole('option', { name: 'Pets' }).click();
    await confirmButton.click();
    await expect(dialog.getByRole('alert')).toHaveText(
      'A subcategory has the same name as a category in the chosen place. Choose another place, or rename one of them first.',
    );
    await expect(dialog.getByRole('combobox').last()).toHaveAccessibleName('Pets');

    await dialog.getByRole('combobox').last().click();
    await page.getByRole('option', { name: 'Top level (no parent)' }).click();
    await confirmButton.click();

    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([
      /Groceries/,
      /Pets/,
    ]);
  });

  test('asks where to move the transactions and recurring transactions of a deleted category', async ({
    page,
  }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Pets');
    await addExpense(page, 'Food');

    const dialog = await confirmDeleteWithoutTarget(page, '/categories', 'Food');
    await dialog.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Pets' }).click();
    await dialog.getByRole('button', { name: 'Delete' }).click();

    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([/Pets/]);
  });

  test('keeps the chosen target while the connection is lost, and then deletes', async ({
    page,
  }) => {
    await createCategory(page, 'Food');
    await createCategory(page, 'Pets');
    await addExpense(page, 'Food');
    const dialog = await confirmDeleteWithoutTarget(page, '/categories', 'Food');
    const confirmButton = dialog.getByRole('button', { name: 'Delete' });
    await dialog.getByRole('combobox').click();
    await page.getByRole('option', { name: 'Pets' }).click();
    await expect(dialog.getByRole('combobox')).toBeFocused();

    await loseConnection(page);
    await confirmButton.press('Enter');
    await expect(dialog.getByRole('alert')).toHaveText(CONNECTION_LOST_TEXT);
    await expect(confirmButton).toBeFocused();
    await expect(dialog.getByRole('combobox')).toHaveAccessibleName('Pets');

    await restoreConnection(page);
    await confirmButton.click();
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([/Pets/]);
  });

  test('asks for the target of a deleted category in Ukrainian and keeps the texts inside the dialog on a phone', async ({
    page,
  }) => {
    await createCategory(page, 'Food');
    await addExpense(page, 'Food');
    await page.setViewportSize(PHONE_VIEWPORT);

    const dialog = await confirmDeleteWithoutTarget(page, '/uk/categories', 'Food');
    const { targetLabel, targetRequired } = DELETE_TEXTS_BY_PATH['/uk/categories'];

    expect(await checkIsInside(dialog.getByText(targetLabel, { exact: true }), dialog)).toBe(true);
    expect(await checkIsInside(dialog.getByText(targetRequired, { exact: true }), dialog)).toBe(
      true,
    );
    expect(await checkHasSideOverflow(dialog)).toBe(false);
  });
});
