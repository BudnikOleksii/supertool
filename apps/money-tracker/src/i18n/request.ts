import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';

import { createErrorReporter } from '@supertool/app-shell/src/composition/create-error-reporter';
import { createTranslateErrorHandler } from '@supertool/app-shell/src/i18n/create-translate-error-handler';
import { getTranslationMessageFallback } from '@supertool/app-shell/src/i18n/get-translation-message-fallback';
import { checkIsLocaleCode } from '@supertool/config/src/i18n/locales';

import { getMessagesByLocale } from './utils/get-messages-by-locale';

export default getRequestConfig(async ({ requestLocale }) => {
  const locale = await requestLocale;

  if (!locale || !checkIsLocaleCode(locale)) {
    return notFound();
  }

  return {
    getMessageFallback: getTranslationMessageFallback,
    locale,
    messages: await getMessagesByLocale(locale),
    onError: createTranslateErrorHandler(createErrorReporter()),
  };
});
