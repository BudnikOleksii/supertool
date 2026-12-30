import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { getBox, getSpaceBetween } from './element-box';

const FORM_FIELD_HEIGHT = 40;
const SPACE_ABOVE_MESSAGE = 12;
const WHOLE_PIXEL_DIGITS = 0;

export const ERROR_COLOR_BY_THEME = { light: 'rgb(179, 38, 30)', dark: 'rgb(242, 184, 181)' };

export interface FormField {
  field: Locator;
  control: Locator;
  message: string;
}

export const getFormField = (page: Page, title: string): Locator =>
  page.locator('[data-slot="field"]').filter({
    has: page.locator('[data-slot="field-title"]').and(page.getByText(title, { exact: true })),
  });

export const expectFieldSize = async ({ field, control }: FormField): Promise<void> => {
  const [fieldBox, controlBox] = await Promise.all([getBox(field), getBox(control)]);

  expect(controlBox.height).toBeCloseTo(FORM_FIELD_HEIGHT, WHOLE_PIXEL_DIGITS);
  expect(controlBox.width).toBeCloseTo(fieldBox.width, WHOLE_PIXEL_DIGITS);
  expect(controlBox.x).toBeCloseTo(fieldBox.x, WHOLE_PIXEL_DIGITS);
};

export const expectMessageUnderField = async ({
  field,
  message,
}: Pick<FormField, 'field' | 'message'>): Promise<void> => {
  const content = field.locator('[data-slot="field-content"]');
  const messageElement = field.locator('[data-slot="field-error"]');
  await expect(messageElement).toHaveText(message);

  const [contentBox, messageBox] = await Promise.all([getBox(content), getBox(messageElement)]);
  expect(await getSpaceBetween(content, messageElement)).toBeCloseTo(
    SPACE_ABOVE_MESSAGE,
    WHOLE_PIXEL_DIGITS,
  );
  expect(messageBox.x).toBeCloseTo(contentBox.x, WHOLE_PIXEL_DIGITS);
};
