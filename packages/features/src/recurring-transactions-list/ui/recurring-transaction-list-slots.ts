import type { ReactNode } from 'react';

import type { RecurringTransactionStatus } from '@supertool/core/src/api-contract/types.gen';

export interface RowActionsParams {
  id: string;
  status: RecurringTransactionStatus;
  formattedAmount: string;
  formattedInterval: string;
}

export type RenderRowActions = (params: RowActionsParams) => ReactNode;
