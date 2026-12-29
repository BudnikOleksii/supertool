import type { Locator } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Direction } from './element-box';

import { getChildSpaceList } from './element-box';

const SMALL_SPACE = 4;
const TOLERANCE = 0.5;
const EMPTY_LIST_LENGTH = 0;

export const expectSmallSpaces = (spaceList: number[]): void => {
  const wrongSpaceList = spaceList.filter((space) => !(Math.abs(space - SMALL_SPACE) < TOLERANCE));

  expect(spaceList.length).toBeGreaterThan(EMPTY_LIST_LENGTH);
  expect.soft(wrongSpaceList, `Every space is ${SMALL_SPACE} px`).toEqual([]);
};

export const expectSmallSpaceBetweenChildren = async (
  container: Locator,
  direction: Direction,
): Promise<void> => {
  await expect(container).toBeVisible();

  expectSmallSpaces(await getChildSpaceList(container, direction));
};
