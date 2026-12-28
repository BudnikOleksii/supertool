'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { NearDuplicateClusterDto } from '@supertool/core/src/api-contract/types.gen';
import { Alert, AlertDescription, AlertTitle } from '@supertool/ui/src/alert/Alert';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './NearDuplicateAlert.module.scss';

const EMPTY_LIST_LENGTH = 0;

interface Props {
  description: string;
  clusterList: NearDuplicateClusterDto[];
}

export const NearDuplicateAlert: FC<Props> = ({ description, clusterList }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImport);

  if (clusterList.length === EMPTY_LIST_LENGTH) {
    return null;
  }

  return (
    <Alert>
      <AlertTitle tag="h3">{translate('nearDuplicateWarningTitle')}</AlertTitle>
      <AlertDescription>{description}</AlertDescription>
      <ul className={styles.clusterList}>
        {clusterList.map((cluster) => (
          <li key={cluster.normalizedKey}>
            <Typography variant="body-s">{cluster.rawNameList.join(', ')}</Typography>
          </li>
        ))}
      </ul>
    </Alert>
  );
};
