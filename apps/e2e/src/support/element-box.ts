import type { Locator } from '@playwright/test';

const HALF_DIVISOR = 2;
const FIRST_NEXT_INDEX = 1;
const SINGLE_LINE_COUNT = 1;

export type Direction = 'column' | 'row';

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

export const checkHasVerticalOverflow = (locator: Locator): Promise<boolean> =>
  locator.evaluate((element) => element.scrollHeight > element.clientHeight);

export const checkIsOverlapping = async (first: Locator, second: Locator): Promise<boolean> => {
  const [firstBox, secondBox] = await Promise.all([getBox(first), getBox(second)]);

  return (
    firstBox.x < secondBox.x + secondBox.width &&
    secondBox.x < firstBox.x + firstBox.width &&
    firstBox.y < secondBox.y + secondBox.height &&
    secondBox.y < firstBox.y + firstBox.height
  );
};

export const checkIsOnOneLine = async (locator: Locator): Promise<boolean> => {
  const lineCount = await locator.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);

    return new Set([...range.getClientRects()].map(({ top }) => top)).size;
  });

  return lineCount === SINGLE_LINE_COUNT;
};

export const checkIsTextInsideContentBox = async (
  text: Locator,
  container: Locator,
): Promise<boolean> => {
  const [textSide, contentSide] = await Promise.all([
    text.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const { left, right } = range.getBoundingClientRect();

      return { left, right };
    }),
    container.evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      const { paddingLeft, paddingRight, borderLeftWidth, borderRightWidth } =
        getComputedStyle(element);

      return {
        left: left + Number.parseFloat(paddingLeft) + Number.parseFloat(borderLeftWidth),
        right: right - Number.parseFloat(paddingRight) - Number.parseFloat(borderRightWidth),
      };
    }),
  ]);

  return textSide.left >= contentSide.left && textSide.right <= contentSide.right;
};

export const getMiddleY = async (locator: Locator): Promise<number> => {
  const box = await getBox(locator);

  return box.y + box.height / HALF_DIVISOR;
};

export const getSpaceBetween = async (upper: Locator, lower: Locator): Promise<number> => {
  const [upperBox, lowerBox] = await Promise.all([getBox(upper), getBox(lower)]);

  return lowerBox.y - (upperBox.y + upperBox.height);
};

export const getInset = async (
  inner: Locator,
  outer: Locator,
): Promise<{ top: number; left: number }> => {
  const [innerBox, outerBox, border] = await Promise.all([
    getBox(inner),
    getBox(outer),
    outer.evaluate(({ clientTop, clientLeft }) => ({ top: clientTop, left: clientLeft })),
  ]);

  return {
    top: innerBox.y - outerBox.y - border.top,
    left: innerBox.x - outerBox.x - border.left,
  };
};

export const getChildSpaceList = async (
  container: Locator,
  direction: Direction,
): Promise<number[]> => {
  const sideList = await container.evaluate(
    (element, isColumn) =>
      [...element.children].map((child) => {
        const { top, bottom, left, right } = child.getBoundingClientRect();

        return isColumn ? { start: top, end: bottom } : { start: left, end: right };
      }),
    direction === 'column',
  );

  return sideList
    .slice(FIRST_NEXT_INDEX)
    .map(({ start }, index) => start - (sideList[index]?.end ?? Number.NaN));
};

export const checkReceivesTapAt = (locator: Locator, left: number, top: number): Promise<boolean> =>
  locator.evaluate(
    (element, point) => element.contains(document.elementFromPoint(point.left, point.top)),
    { left, top },
  );
