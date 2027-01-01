import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { Suspense } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { RecurringTransactionsApi } from '@supertool/core/src/ports/backend-api';
import type { BulkDeleteRecurringTransactionsAction } from '@supertool/features/src/bulk-delete/api/create-bulk-delete-recurring-transactions-action';
import { BulkDeleteNotice } from '@supertool/features/src/bulk-delete/ui/BulkDeleteNotice';
import { RecurringBulkDeleteProvider } from '@supertool/features/src/bulk-delete/ui/RecurringBulkDeleteProvider';
import { TransactionSelectCheckbox } from '@supertool/features/src/bulk-delete/ui/TransactionSelectCheckbox';
import type { DeleteRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-manage/api/create-delete-recurring-transaction-action';
import type { PauseRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-manage/api/create-pause-recurring-transaction-action';
import type { ResumeRecurringTransactionAction } from '@supertool/features/src/recurring-transaction-manage/api/create-resume-recurring-transaction-action';
import { RecurringTransactionRowActions } from '@supertool/features/src/recurring-transaction-manage/ui/RecurringTransactionRowActions';
import { buildRecurringListQuery } from '@supertool/features/src/recurring-transactions-list/model/build-recurring-list-query';
import type { RecurringTransactionsSearchParams } from '@supertool/features/src/recurring-transactions-list/model/parse-recurring-transactions-search-params';
import type {
  RenderRowActions,
  RenderSelect,
  RenderSelectionArea,
} from '@supertool/features/src/recurring-transactions-list/ui/recurring-transaction-list-slots';
import { RecurringStatusFilter } from '@supertool/features/src/recurring-transactions-list/ui/RecurringStatusFilter';
import type { RenderPagination } from '@supertool/features/src/recurring-transactions-list/ui/RecurringTransactionListServer';
import { RecurringTransactionListServer } from '@supertool/features/src/recurring-transactions-list/ui/RecurringTransactionListServer';
import { TransactionListSkeleton } from '@supertool/features/src/transactions-list/ui/TransactionListSkeleton';
import { TransactionPagination } from '@supertool/features/src/transactions-list/ui/TransactionPagination';
import { LatestQueryProvider } from '@supertool/lib/src/i18n-navigation/LatestQueryProvider';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './RecurringTransactionsScreen.module.scss';

interface Props {
  recurringTransactionsApi: RecurringTransactionsApi;
  params: RecurringTransactionsSearchParams;
  locale: string;
  pauseRecurringTransactionAction: PauseRecurringTransactionAction;
  resumeRecurringTransactionAction: ResumeRecurringTransactionAction;
  deleteRecurringTransactionAction: DeleteRecurringTransactionAction;
  bulkDeleteRecurringTransactionsAction: BulkDeleteRecurringTransactionsAction;
}

const listFallback = <TransactionListSkeleton />;

const renderPagination: RenderPagination = ({ page, limit, total }) => (
  <TransactionPagination page={page} limit={limit} total={total} />
);

const renderSelect: RenderSelect = ({ id }) => <TransactionSelectCheckbox id={id} />;

const prepareRenderSelectionArea =
  (
    bulkDeleteAction: BulkDeleteRecurringTransactionsAction,
    { status, page }: RecurringTransactionsSearchParams,
  ): RenderSelectionArea =>
  ({ visibleIdList, children }) => (
    <RecurringBulkDeleteProvider
      bulkDeleteAction={bulkDeleteAction}
      visibleIdList={visibleIdList}
      status={status}
      page={page}
    >
      {children}
    </RecurringBulkDeleteProvider>
  );

export const RecurringTransactionsScreen: FC<Props> = ({
  recurringTransactionsApi,
  params,
  locale,
  pauseRecurringTransactionAction,
  resumeRecurringTransactionAction,
  deleteRecurringTransactionAction,
  bulkDeleteRecurringTransactionsAction,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recurringTransactionsSurface}.list`);
  const renderRowActions: RenderRowActions = (rowActionsParams) => (
    <RecurringTransactionRowActions
      {...rowActionsParams}
      pauseAction={pauseRecurringTransactionAction}
      resumeAction={resumeRecurringTransactionAction}
      deleteAction={deleteRecurringTransactionAction}
      listStatus={params.status}
      page={params.page}
    />
  );

  return (
    <LatestQueryProvider>
      <section className={styles.container}>
        <header className={styles.header}>
          <Typography variant="title-l" tag="h1">
            {translate('title')}
          </Typography>
          <Button
            component={Link}
            href={{
              pathname: ROUTES.transactionsRecurringNew,
              query: buildRecurringListQuery(params),
            }}
          >
            {translate('addRecurringTransaction')}
          </Button>
        </header>
        <RecurringStatusFilter status={params.status} />
        <BulkDeleteNotice key={params.status ?? ''} itemKind="recurringTransaction">
          <Suspense key={`${params.status ?? ''}-${params.page}`} fallback={listFallback}>
            <RecurringTransactionListServer
              recurringTransactionsApi={recurringTransactionsApi}
              params={params}
              locale={locale}
              renderPagination={renderPagination}
              renderSelectionArea={prepareRenderSelectionArea(
                bulkDeleteRecurringTransactionsAction,
                params,
              )}
              renderSelect={renderSelect}
              renderRowActions={renderRowActions}
            />
          </Suspense>
        </BulkDeleteNotice>
      </section>
    </LatestQueryProvider>
  );
};
