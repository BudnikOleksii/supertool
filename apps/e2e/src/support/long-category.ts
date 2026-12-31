import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { createCategory } from './categories';
import {
  checkHasSideOverflow,
  checkIsInside,
  checkIsOverlapping,
  checkIsTextInsideContentBox,
  getBox,
  getSpaceBetween,
} from './element-box';
import { pressTabUntilFocused } from './press-tab-until-focused';

const NAME_MAX_LENGTH = 100;
const ONE_LINE_FIELD_HEIGHT = 40;
const NO_SPACE = 0;
const FORM_LIST_NAME = 'Category';

export interface LongCategory {
  main: string;
  sub: string;
}

export const LONG_CATEGORY_BY_KIND = {
  'of several words': {
    main: 'Household and everyday shopping for the whole family in the city and in the summer house',
    sub: 'Cleaning products, light bulbs, batteries and all the other small things that run out',
  },
  'without a space': {
    main: 'M'.repeat(NAME_MAX_LENGTH),
    sub: 's'.repeat(NAME_MAX_LENGTH),
  },
} satisfies Record<string, LongCategory>;

const getWholeName = ({ main, sub }: LongCategory): string => `${main} / ${sub}`;

export const createLongCategory = async (
  page: Page,
  { main, sub }: LongCategory,
): Promise<void> => {
  await createCategory(page, main);
  await createCategory(page, sub, main);
};

export const chooseLongCategory = async (
  page: Page,
  { trigger, listName, category }: { trigger: Locator; listName: string; category: LongCategory },
): Promise<void> => {
  await trigger.click();
  await page
    .getByRole('listbox', { name: listName, exact: true })
    .getByRole('option', { name: category.main, exact: true })
    .click();
  await page
    .getByRole('listbox', { name: category.main, exact: true })
    .getByRole('option', { name: category.sub, exact: true })
    .click();
};

export const expectWholeNameInField = async (
  page: Page,
  trigger: Locator,
  category: LongCategory,
): Promise<void> => {
  const text = trigger.locator('span');
  const arrow = trigger.locator('svg');

  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(text).toHaveText(getWholeName(category));
  await expect(text).toHaveCSS('text-align', 'left');
  await page.evaluate(async () => document.fonts.ready);

  expect(await checkHasSideOverflow(text)).toBe(false);
  expect(await checkIsInside(text, trigger)).toBe(true);
  expect(await checkIsTextInsideContentBox(text, trigger)).toBe(true);
  expect(await checkIsInside(arrow, trigger)).toBe(true);
  expect(await checkIsOverlapping(arrow, text)).toBe(false);
  expect(await checkHasSideOverflow(page.locator('html'))).toBe(false);

  const { height } = await getBox(trigger);
  expect(height).toBeGreaterThan(ONE_LINE_FIELD_HEIGHT);
};

export const expectWholeNameInForm = async (page: Page, category: LongCategory): Promise<void> => {
  const trigger = page.getByRole('combobox', { name: FORM_LIST_NAME });
  await chooseLongCategory(page, { trigger, listName: FORM_LIST_NAME, category });

  await trigger.hover();
  await expectWholeNameInField(page, trigger, category);

  await page.getByLabel('Amount').focus();
  await pressTabUntilFocused(page, trigger);
  await expectWholeNameInField(page, trigger, category);
  await expect(trigger).toHaveAccessibleName(`${FORM_LIST_NAME}, ${getWholeName(category)}`);
};

export const expectListUnderField = async (page: Page): Promise<void> => {
  const trigger = page.getByRole('combobox', { name: FORM_LIST_NAME });
  await trigger.press('ArrowDown');
  const list = page.getByRole('listbox', { name: FORM_LIST_NAME, exact: true });
  await expect(list).toBeVisible();

  expect(await getSpaceBetween(trigger, list)).toBeGreaterThanOrEqual(NO_SPACE);
};
