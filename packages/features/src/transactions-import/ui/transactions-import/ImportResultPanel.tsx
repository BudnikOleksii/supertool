'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { TransactionImportResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { NearDuplicateAlert } from '../near-duplicate-alert/NearDuplicateAlert';
import styles from './ImportResultPanel.module.scss';

interface Props {
  report: TransactionImportResponseDto;
}

export const ImportResultPanel: FC<Props> = ({ report }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImport);

  return (
    <section className={styles.panel} aria-label={translate('resultTitle')}>
      <Typography variant="title-s" tag="h2">
        {translate('resultTitle')}
      </Typography>
      <div className={styles.counts}>
        <Typography variant="body-m">
          {translate('resultInserted', { count: report.inserted })}
        </Typography>
        <Typography variant="body-m">
          {translate('resultSkippedDuplicates', { count: report.skippedDuplicates })}
        </Typography>
        <Typography variant="body-m">
          {translate('resultTopLevelCategoriesCreated', {
            count: report.topLevelCategoriesCreated,
          })}
        </Typography>
        <Typography variant="body-m">
          {translate('resultChildCategoriesCreated', { count: report.childCategoriesCreated })}
        </Typography>
      </div>
      <NearDuplicateAlert
        description={translate('nearDuplicateResultDescription')}
        clusterList={report.nearDuplicateClusterList}
      />
      <div className={styles.links}>
        <Button component={Link} href={ROUTES.transactions}>
          {translate('goToTransactions')}
        </Button>
        <Button component={Link} href={ROUTES.dashboard} variant="outline">
          {translate('goToDashboard')}
        </Button>
      </div>
    </section>
  );
};
