import type { FC } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import { RecipesLayout } from '../recipes-layout/RecipesLayout';
import styles from './RecipeMessage.module.scss';

interface Props {
  copyKey: 'notFound' | 'error';
}

export const RecipeMessage: FC<Props> = ({ copyKey }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipesSurface}.${copyKey}`);

  return (
    <RecipesLayout>
      <div className={styles.container}>
        <Typography variant="title-l" tag="h1">
          {translate('title')}
        </Typography>
        <Typography variant="body-m" className={styles.description}>
          {translate('description')}
        </Typography>
        <Button component={Link} href={ROUTES.recipes} variant="outline">
          {translate('back')}
        </Button>
      </div>
    </RecipesLayout>
  );
};
