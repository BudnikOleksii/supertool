import type { FC, PropsWithChildren } from 'react';

import styles from './RecipesLayout.module.scss';

export const RecipesLayout: FC<PropsWithChildren> = ({ children }) => (
  <section className={styles.container}>{children}</section>
);
