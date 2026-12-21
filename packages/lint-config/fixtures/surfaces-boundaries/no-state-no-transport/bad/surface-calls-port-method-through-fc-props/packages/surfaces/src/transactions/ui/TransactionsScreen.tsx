import type { FC } from 'react';

import type { BackendApi } from '@supertool/core/src/ports/backend-api';

interface Props {
  backendApi: BackendApi;
  title: string;
}

export const TransactionsScreen: FC<Props> = (props) => {
  void props.backendApi.listTransactions();

  return <span>{props.title}</span>;
};
