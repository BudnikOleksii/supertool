import type { FC, PropsWithChildren } from 'react';

import { Badge } from '@supertool/ui/src/badge/Badge';

import styles from './CategorySummary.module.scss';

type Props = PropsWithChildren<{
  categoryName: string;
  isIncome: boolean;
  typeLabel: string;
}>;

export const CategorySummary: FC<Props> = ({ categoryName, isIncome, typeLabel, children }) => (
  <span className={styles.summary}>
    <span className={styles.heading}>
      <span className={styles.name}>{categoryName}</span>
      <Badge variant={isIncome ? 'success' : 'secondary'}>{typeLabel}</Badge>
    </span>
    {children}
  </span>
);
