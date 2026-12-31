import type { FC } from 'react';

import { Skeleton } from '@supertool/ui/src/skeleton/Skeleton';

import styles from './DiaryDaySkeleton.module.scss';

const SKELETON_ROW_COUNT = 5;
const skeletonRowList = [...Array(SKELETON_ROW_COUNT).keys()];

export const DiaryDaySkeleton: FC = () => (
  <div className={styles.container} aria-hidden="true">
    {skeletonRowList.map((rowKey) => (
      <Skeleton key={rowKey} className={styles.row} height="3.5rem" />
    ))}
  </div>
);
