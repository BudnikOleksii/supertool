import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import { getServerPorts } from '@supertool/app-shell/src/composition/get-server-ports';
import { requireOnboardedProfile } from '@supertool/app-shell/src/guards/require-onboarded-profile';
import {
  executeTransactionImport,
  previewTransactionImport,
} from '@supertool/app-shell/src/server-actions/transactions-import';
import { TransactionsImportScreen } from '@supertool/surfaces/src/transactions/ui/TransactionsImportScreen';

interface Props {
  params: Promise<{ locale: string }>;
}

const ImportTransactionsPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  const { backendApi } = await getServerPorts();
  await requireOnboardedProfile({ backendApi, locale });

  return (
    <TransactionsImportScreen
      previewTransactionImportAction={previewTransactionImport}
      executeTransactionImportAction={executeTransactionImport}
    />
  );
};

export default ImportTransactionsPage;
