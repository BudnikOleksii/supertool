import { useTranslations } from 'next-intl';

export const Title = () => {
  const translate = useTranslations(`navigation.labels`);

  return <h1>{translate('title')}</h1>;
};
