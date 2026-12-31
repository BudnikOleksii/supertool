import type { FC } from 'react';

import { Skeleton } from '@supertool/ui/src/skeleton/Skeleton';

import styles from './DiaryWeekSkeleton.module.scss';

const SKELETON_ROW_COUNT = 7;
const skeletonRowList = [...Array(SKELETON_ROW_COUNT).keys()];

export const DiaryWeekSkeleton: FC = () => (
  <div className={styles.container} aria-hidden="true">
    {skeletonRowList.map((rowKey) => (
      <Skeleton key={rowKey} className={styles.row} height="3.5rem" />
    ))}
  </div>
);
