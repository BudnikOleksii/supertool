import type { Locator } from '@playwright/test';

export const getBox = async (locator: Locator) => {
  const box = await locator.boundingBox();

  if (box === null) {
    throw new Error('The element has no size');
  }

  return box;
};

export const checkIsInside = async (inner: Locator, outer: Locator): Promise<boolean> => {
  const [innerBox, outerBox] = await Promise.all([getBox(inner), getBox(outer)]);

  return (
    innerBox.x >= outerBox.x &&
    innerBox.y >= outerBox.y &&
    innerBox.x + innerBox.width <= outerBox.x + outerBox.width &&
    innerBox.y + innerBox.height <= outerBox.y + outerBox.height
  );
};

export const checkHasSideOverflow = (locator: Locator): Promise<boolean> =>
  locator.evaluate((element) => element.scrollWidth > element.clientWidth);
