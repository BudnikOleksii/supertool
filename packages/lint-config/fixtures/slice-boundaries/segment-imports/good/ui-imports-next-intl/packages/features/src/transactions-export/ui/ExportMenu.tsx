import { useTranslations } from 'next-intl';

export const ExportMenu = () => {
  const t = useTranslations('transactionsExport');

  return <span>{t('title')}</span>;
};
