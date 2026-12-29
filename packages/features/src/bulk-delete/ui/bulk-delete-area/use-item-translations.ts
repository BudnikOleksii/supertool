import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

const NAMESPACE_BY_ITEM_KIND = {
  transaction: I18N_NAMESPACE.bulkDelete,
  recurringTransaction: `${I18N_NAMESPACE.bulkDelete}.recurring`,
} as const;

export type BulkDeleteItemKind = keyof typeof NAMESPACE_BY_ITEM_KIND;

export const useItemTranslations = (
  itemKind: BulkDeleteItemKind,
): ReturnType<typeof useTranslations> => useTranslations(NAMESPACE_BY_ITEM_KIND[itemKind]);
