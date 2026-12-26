'use client';

import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { TransactionImportPreviewResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Badge } from '@supertool/ui/src/badge/Badge';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { NearDuplicateAlert } from '../near-duplicate-alert/NearDuplicateAlert';
import styles from './ImportPreviewPanel.module.scss';

const EMPTY_LIST_LENGTH = 0;
const NO_NEW_ROWS = 0;
const NO_OCCURRENCES = 0;
const OCCURRENCE_STEP = 1;

interface Props {
  preview: TransactionImportPreviewResponseDto;
  isPending: boolean;
  disabled: boolean;
  onExecute: () => void;
}

interface CategoryListBlockProps {
  title: string;
  nameList: string[];
}

const prepareKeyedNameList = (nameList: string[]): { key: string; name: string }[] => {
  const countByName = new Map<string, number>();

  return nameList.map((name) => {
    const occurrence = (countByName.get(name) ?? NO_OCCURRENCES) + OCCURRENCE_STEP;
    countByName.set(name, occurrence);

    return { key: `${occurrence}:${name}`, name };
  });
};

const CategoryListBlock: FC<CategoryListBlockProps> = ({ title, nameList }) => {
  if (nameList.length === EMPTY_LIST_LENGTH) {
    return null;
  }

  return (
    <div className={styles.categoryBlock}>
      <Typography variant="body-m" fontWeight="medium">
        {title}
      </Typography>
      <ul className={styles.categoryList}>
        {prepareKeyedNameList(nameList).map(({ key, name }) => (
          <li key={key} className={styles.categoryItem}>
            <Badge variant="secondary">{name}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const ImportPreviewPanel: FC<Props> = ({ preview, isPending, disabled, onExecute }) => {
  const translate = useTranslations(I18N_NAMESPACE.transactionsImport);

  return (
    <section className={styles.panel} aria-label={translate('previewTitle')}>
      <Typography variant="title-s" tag="h2">
        {translate('previewTitle')}
      </Typography>
      <div className={styles.counts}>
        <Typography variant="body-m">
          {translate('totalRows', { count: preview.totalRows })}
        </Typography>
        <Typography variant="body-m">{translate('newRows', { count: preview.newRows })}</Typography>
        <Typography variant="body-m">
          {translate('duplicateRows', { count: preview.duplicateRows })}
        </Typography>
      </div>
      <CategoryListBlock
        title={translate('topLevelCategoriesToCreate')}
        nameList={preview.topLevelCategoriesToCreateList}
      />
      <CategoryListBlock
        title={translate('childCategoriesToCreate')}
        nameList={preview.childCategoriesToCreateList}
      />
      <NearDuplicateAlert
        description={translate('nearDuplicateWarningDescription')}
        clusterList={preview.nearDuplicateClusterList}
      />
      <Typography variant="body-s" className={styles.hint}>
        {translate('previewHint')}
      </Typography>
      <div className={styles.actions}>
        <Button onClick={onExecute} disabled={disabled || preview.newRows === NO_NEW_ROWS}>
          {isPending
            ? translate('importing')
            : translate('executeButton', { count: preview.newRows })}
        </Button>
      </div>
    </section>
  );
};
