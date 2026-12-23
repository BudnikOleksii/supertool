import type { TransactionsExportData } from '@supertool/core/src/api-contract/types.gen';

export type ExportFilterQuery = Omit<NonNullable<TransactionsExportData['query']>, 'format'>;
