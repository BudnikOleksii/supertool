import type { I18Namespace } from '@supertool/config/src/i18n/i18n-namespace';
import type { TransactionsExportData } from '@supertool/core/src/api-contract/types.gen';

export type ExportFilterQuery = Omit<NonNullable<TransactionsExportData['query']>, 'format'>;

export interface ExportMenuProps {
  filters: ExportFilterQuery;
  namespace: I18Namespace;
}
