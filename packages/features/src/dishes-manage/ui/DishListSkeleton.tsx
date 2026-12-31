import type { FC } from 'react';

import { Skeleton } from '@supertool/ui/src/skeleton/Skeleton';

import styles from './DishListSkeleton.module.scss';

const SKELETON_ROW_COUNT = 8;
const skeletonRowList = [...Array(SKELETON_ROW_COUNT).keys()];

export const DishListSkeleton: FC = () => (
  <div className={styles.container} aria-hidden="true">
    {skeletonRowList.map((rowKey) => (
      <Skeleton key={rowKey} className={styles.row} height="2.5rem" />
    ))}
  </div>
);
