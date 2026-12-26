import type { FC, PropsWithChildren } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Typography } from '@supertool/ui/src/typography/Typography';

import styles from './CategoryFormLayout.module.scss';

interface Props {
  title: string;
}

export const CategoryFormLayout: FC<PropsWithChildren<Props>> = ({ title, children }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.categoriesSurface}.form`);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <Link href={ROUTES.categories} className={styles.back}>
          {translate('backToCategories')}
        </Link>
        <Typography variant="title-l" tag="h1">
          {title}
        </Typography>
      </div>
      {children}
    </div>
  );
};
