import type { Locator } from '@playwright/test';

const HALF_DIVISOR = 2;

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

export const getMiddleY = async (locator: Locator): Promise<number> => {
  const box = await getBox(locator);

  return box.y + box.height / HALF_DIVISOR;
};

export const getSpaceBetween = async (upper: Locator, lower: Locator): Promise<number> => {
  const [upperBox, lowerBox] = await Promise.all([getBox(upper), getBox(lower)]);

  return lowerBox.y - (upperBox.y + upperBox.height);
};

export const checkReceivesTapAt = (locator: Locator, left: number, top: number): Promise<boolean> =>
  locator.evaluate(
    (element, point) => element.contains(document.elementFromPoint(point.left, point.top)),
    { left, top },
  );
