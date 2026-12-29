import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

const NO_LEVEL = 0;
const ONE_LEVEL = 1;
const FIRST_LEVEL = 1;

const getHeadingLevelList = async (page: Page): Promise<number[]> =>
  page
    .getByRole('heading')
    .evaluateAll((headingList) =>
      headingList.map((heading) =>
        Number(heading.getAttribute('aria-level') ?? heading.tagName.replace('H', '')),
      ),
    );

export const expectHeadingLevels = async (page: Page, levels: string): Promise<void> => {
  const levelList = await getHeadingLevelList(page);

  expect(levelList.join(' ')).toBe(levels);
};

export const expectNoSkippedHeadingLevel = async (page: Page): Promise<void> => {
  const levelList = await getHeadingLevelList(page);
  const skippingLevelList = levelList.filter(
    (level, index) => level > (levelList[index - ONE_LEVEL] ?? NO_LEVEL) + ONE_LEVEL,
  );
  const message = `The heading levels of the page are ${levelList.join(', ')}`;

  expect(levelList.at(NO_LEVEL), message).toBe(FIRST_LEVEL);
  expect(skippingLevelList, message).toEqual([]);
};
