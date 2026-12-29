import { expect, test } from '@playwright/test';

import { getSpaceBetween } from '../support/element-box';
import { expectSmallSpaces } from '../support/small-space';

const OPAQUE = '1';
const SEPARATOR_COUNT = 2;

test.describe('user menu', () => {
  test('keeps 4 px above and below each separator', async ({ page }) => {
    await page.goto('/dashboard');
    await page.getByRole('banner').getByRole('button', { name: 'Operator' }).click();
    const menu = page.getByRole('menu');
    await expect(menu).toHaveCSS('opacity', OPAQUE);

    const separatorList = await menu.getByRole('separator').all();

    expect(separatorList).toHaveLength(SEPARATOR_COUNT);

    const spaceList = await Promise.all(
      separatorList.flatMap((separator) => [
        getSpaceBetween(separator.locator('xpath=preceding-sibling::*[1]'), separator),
        getSpaceBetween(separator, separator.locator('xpath=following-sibling::*[1]')),
      ]),
    );

    expectSmallSpaces(spaceList);
  });
});
