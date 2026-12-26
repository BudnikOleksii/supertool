import type { FC } from 'react';

import { setRequestLocale } from 'next-intl/server';

import {
  executeTransactionImport,
  previewTransactionImport,
} from '@supertool/app-shell/src/server-actions/transactions-import';
import { TransactionsImportScreen } from '@supertool/surfaces/src/transactions/ui/TransactionsImportScreen';

import { resolveOnboardedProfile } from '../../../../utils/resolve-onboarded-profile';

interface Props {
  params: Promise<{ locale: string }>;
}

const ImportTransactionsPage: FC<Props> = async (props) => {
  const { locale } = await props.params;

  setRequestLocale(locale);

  await resolveOnboardedProfile(locale);

  return (
    <TransactionsImportScreen
      previewTransactionImportAction={previewTransactionImport}
      executeTransactionImportAction={executeTransactionImport}
    />
  );
};

export default ImportTransactionsPage;
