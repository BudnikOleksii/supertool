import { getTranslations } from 'next-intl/server';

export const getTitle = async (locale: string) => {
  const translate = await getTranslations({ locale, namespace: 'homePage' });

  return translate('title');
};
