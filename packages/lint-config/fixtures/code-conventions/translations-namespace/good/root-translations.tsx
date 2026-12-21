import { useTranslations } from 'next-intl';

export const Title = () => {
  const translate = useTranslations();

  return <h1>{translate('navigation.title')}</h1>;
};
