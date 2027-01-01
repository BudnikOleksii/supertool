import type { Download, Page, TestInfo } from '@playwright/test';

import { readFile } from 'node:fs/promises';

export const exportAs = async (page: Page, optionName: string): Promise<Download> => {
  const downloadPromise = page.waitForEvent('download');

  await page.getByRole('button', { name: 'Export' }).click();
  await page.getByRole('menuitem', { name: optionName }).click();

  return downloadPromise;
};

export const readDownload = async (download: Download, testInfo: TestInfo): Promise<string> => {
  const path = testInfo.outputPath(download.suggestedFilename());

  await download.saveAs(path);

  return readFile(path, 'utf8');
};
