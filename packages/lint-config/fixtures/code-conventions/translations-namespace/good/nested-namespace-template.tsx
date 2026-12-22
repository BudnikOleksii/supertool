import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from './i18n-namespace';

export const Title = () => {
  const translate = useTranslations(`${I18N_NAMESPACE.navigation}.labels`);

  return <h1>{translate('title')}</h1>;
};
