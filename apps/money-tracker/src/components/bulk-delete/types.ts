import type { BulkDeleteFailureDto } from '@supertool/core/src/api-contract/types.gen';

export type BulkDeleteView = { kind: 'byDate' } | { kind: 'byCategory'; categoryId: string };

export type BulkDeleteFailureItem = BulkDeleteFailureDto;
