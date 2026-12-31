import deepmerge from 'deepmerge';

import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import { DEFAULT_LOCALE } from '@supertool/config/src/i18n/locales';

type LocalizationMessages = Record<string, unknown>;

interface CreateMessagesLoaderParams {
  fileNameByNamespace: Record<string, string>;
  importMessages: (locale: LocaleCode, fileName: string) => Promise<unknown>;
}

export const createMessagesLoader = ({
  fileNameByNamespace,
  importMessages,
}: CreateMessagesLoaderParams): ((locale: LocaleCode) => Promise<LocalizationMessages>) => {
  const importWithFallback = async (locale: LocaleCode, fileName: string): Promise<unknown> => {
    try {
      return await importMessages(locale, fileName);
    } catch {
      return importMessages(DEFAULT_LOCALE, fileName);
    }
  };

  const loadLocale = async (locale: LocaleCode): Promise<LocalizationMessages> =>
    Object.fromEntries(
      await Promise.all(
        Object.entries(fileNameByNamespace).map(async ([namespace, fileName]) => [
          namespace,
          await importWithFallback(locale, fileName),
        ]),
      ),
    );

  return async (locale) => {
    const [defaultMessages, messages] = await Promise.all([
      loadLocale(DEFAULT_LOCALE),
      loadLocale(locale),
    ]);

    return deepmerge(defaultMessages, messages);
  };
};
