import { afterEach, describe, expect, it, vi } from 'vitest';

import { preparePageMetadata, prepareToolMetadata } from './prepare-page-metadata';

const { getTranslations } = vi.hoisted(() => ({
  getTranslations: vi.fn(
    async ({ locale }: { locale: string }) =>
      (key: string) =>
        `${key} (${locale})`,
  ),
}));

vi.mock('next-intl/server', () => ({ getTranslations }));

const PROPS = { params: Promise.resolve({ locale: 'uk' }) };

describe('the metadata of a page', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('takes the title of a page in the language of its address', async () => {
    expect(await preparePageMetadata('settingsSurface.title')(PROPS)).toEqual({
      title: 'settingsSurface.title (uk)',
    });
    expect(getTranslations).toHaveBeenCalledExactlyOnceWith({ locale: 'uk' });
  });

  it('puts the name of the tool after the title of a page, or alone without one', async () => {
    expect(await prepareToolMetadata('appFrame.tools.moneyTracker')(PROPS)).toEqual({
      title: {
        default: 'appFrame.tools.moneyTracker (uk)',
        template: '%s — appFrame.tools.moneyTracker (uk)',
      },
    });
  });
});
