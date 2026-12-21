import { useTranslations } from 'next-intl';

export const useLabel = () => useTranslations('common')('label');
