import { globSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';

import { getMessagesByLocale } from '../../i18n/utils/get-messages-by-locale';

interface PageModule {
  generateMetadata?: (props: {
    params: Promise<{ locale: string }>;
  }) => Promise<{ title?: unknown }>;
}

interface TranslationOptions {
  locale: LocaleCode;
  namespace?: string;
}

const findMessage = (messages: unknown, path: string): string => {
  const message = path
    .split('.')
    .reduce<unknown>(
      (section, key) =>
        typeof section === 'object' && section !== null ? Reflect.get(section, key) : undefined,
      messages,
    );

  if (typeof message !== 'string') {
    throw new TypeError(`No message for ${path}`);
  }

  return message;
};

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', () => ({
  getTranslations: async ({ locale, namespace }: TranslationOptions) => {
    const messages: unknown = await getMessagesByLocale(locale);

    return (key: string) => findMessage(messages, [namespace, key].filter(Boolean).join('.'));
  },
  setRequestLocale: vi.fn(),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({}));

const PAGE_PATH_LIST = globSync('**/page.tsx', { cwd: import.meta.dirname });

const PAGE_MODULE_BY_PATH = new Map<string, PageModule>(
  await Promise.all(
    PAGE_PATH_LIST.map(
      async (pagePath) =>
        [pagePath, await import(join(import.meta.dirname, pagePath))] satisfies [
          string,
          PageModule,
        ],
    ),
  ),
);

const fetchTitle = async (pagePath: string, locale: string): Promise<unknown> => {
  const metadata = await PAGE_MODULE_BY_PATH.get(pagePath)?.generateMetadata?.({
    params: Promise.resolve({ locale }),
  });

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
