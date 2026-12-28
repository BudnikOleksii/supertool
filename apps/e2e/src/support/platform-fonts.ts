import type { Locator } from '@playwright/test';

import { randomUUID } from 'node:crypto';

export interface PlatformFont {
  familyName: string;
  isCustomFont: boolean;
}

const MARK_ATTRIBUTE = 'data-e2e-drawn-text';

const markElementsWithText = (
  root: Locator,
  mark: { attribute: string; value: string },
): Promise<void> =>
  root.evaluate((rootElement, { attribute, value }) => {
    for (const element of [rootElement, ...rootElement.querySelectorAll('*')]) {
      const isDrawn = element.checkVisibility() && element.closest('[aria-hidden="true"]') === null;
      const hasOwnText =
        element instanceof HTMLInputElement
          ? element.value !== ''
          : [...element.childNodes].some(
              (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== '',
            );

      if (isDrawn && hasOwnText) {
        element.setAttribute(attribute, value);
      }
    }
  }, mark);

export const fetchPlatformFontList = async (root: Locator): Promise<PlatformFont[]> => {
  const page = root.page();
  const markValue = randomUUID();
  const session = await page.context().newCDPSession(page);

  try {
    await markElementsWithText(root, { attribute: MARK_ATTRIBUTE, value: markValue });
    await session.send('DOM.enable');
    await session.send('CSS.enable');

    const { root: documentNode } = await session.send('DOM.getDocument', { depth: 0 });
    const { nodeIds: nodeIdList } = await session.send('DOM.querySelectorAll', {
      nodeId: documentNode.nodeId,
      selector: `[${MARK_ATTRIBUTE}="${markValue}"]`,
    });
    const fontsOfNodeList = await Promise.all(
      nodeIdList.map((nodeId) => session.send('CSS.getPlatformFontsForNode', { nodeId })),
    );
    const fontMap = new Map(
      fontsOfNodeList
        .flatMap(({ fonts }) => fonts)
        .map(({ familyName, isCustomFont }) => [
          `${familyName} ${isCustomFont}`,
          { familyName, isCustomFont },
        ]),
    );

    return [...fontMap.values()];
  } finally {
    await session.detach();
  }
};
