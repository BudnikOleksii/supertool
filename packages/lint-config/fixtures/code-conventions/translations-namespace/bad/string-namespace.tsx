import { useTranslations } from 'next-intl';

export const Title = () => {
  const translate = useTranslations('navigation');

  return <h1>{translate('title')}</h1>;
};
