import { getTranslations } from 'next-intl/server';

import { I18N_NAMESPACE } from './i18n-namespace';

export const getTitle = async (locale: string) => {
  const translate = await getTranslations({ locale, namespace: I18N_NAMESPACE.landingSurface });

  return translate('title');
};
