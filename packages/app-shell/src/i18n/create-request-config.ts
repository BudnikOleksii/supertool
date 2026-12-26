import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';

import type { LocaleCode } from '@supertool/config/src/i18n/locales';
import { checkIsLocaleCode } from '@supertool/config/src/i18n/locales';
import { withCache } from '@supertool/core/src/primitives/with-cache/with-cache';

import { createErrorReporter } from '../composition/create-error-reporter';
import { createTranslateErrorHandler } from './create-translate-error-handler';
import { getTranslationMessageFallback } from './get-translation-message-fallback';

type FetchMessages = (locale: LocaleCode) => Promise<Record<string, unknown>>;

export const createRequestConfig = (
  fetchMessages: FetchMessages,
): ReturnType<typeof getRequestConfig> => {
  const fetchCachedMessages = withCache(fetchMessages);

  return getRequestConfig(async ({ requestLocale }) => {
    const locale = await requestLocale;

    if (!locale || !checkIsLocaleCode(locale)) {
      return notFound();
    }

    return {
      getMessageFallback: getTranslationMessageFallback,
      locale,
      messages: await fetchCachedMessages(locale),
      onError: createTranslateErrorHandler(createErrorReporter()),
    };
  });
};
