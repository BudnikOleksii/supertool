import { getTranslations } from 'next-intl/server';

export const getTitle = async () => {
  const translate = await getTranslations('homePage');

  return translate('title');
};
