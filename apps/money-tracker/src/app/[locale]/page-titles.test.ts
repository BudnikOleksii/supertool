import type { Metadata } from 'next';

import { createTranslator } from 'next-intl';
import { globSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';

import { getMessagesByLocale } from '../../i18n/utils/get-messages-by-locale';

interface PageModule {
  generateMetadata?: (props: { params: Promise<{ locale: string }> }) => Promise<Metadata>;
}

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', () => ({
  getTranslations: async ({ locale, namespace }: { locale: 'en' | 'uk'; namespace?: string }) =>
    createTranslator({
      locale,
      messages: await getMessagesByLocale(locale),
      ...(namespace === undefined ? {} : { namespace }),
      onError: (error) => {
        throw error;
      },
    }),
  setRequestLocale: vi.fn(),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({}));

const PAGE_PATH_LIST = globSync('**/page.tsx', { cwd: import.meta.dirname });

const fetchTitle = async (pagePath: string, locale: string): Promise<Metadata['title']> => {
  const pageModule: PageModule = await import(join(import.meta.dirname, pagePath));
  const metadata = await pageModule.generateMetadata?.({ params: Promise.resolve({ locale }) });

  return metadata?.title;
};

describe('document titles', () => {
  it.each(LOCALE_CODE_LIST)('gives every page a title of its own in %s', async (locale) => {
    const titleList = await Promise.all(
      PAGE_PATH_LIST.map(async (pagePath) => fetchTitle(pagePath, locale)),
    );

    expect(PAGE_PATH_LIST).toContain('settings/page.tsx');
    expect(titleList).toEqual(PAGE_PATH_LIST.map(() => expect.stringMatching(/\S/u)));
    expect(new Set(titleList).size).toBe(PAGE_PATH_LIST.length);
  });

  it.each(PAGE_PATH_LIST)('translates the title of %s', async (pagePath) => {
    const [englishTitle, ukrainianTitle] = await Promise.all([
      fetchTitle(pagePath, 'en'),
      fetchTitle(pagePath, 'uk'),
    ]);

    expect(ukrainianTitle).not.toBe(englishTitle);
  });
});
