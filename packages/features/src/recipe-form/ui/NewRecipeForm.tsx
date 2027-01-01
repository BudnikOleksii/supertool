'use client';

import type { ComponentProps, FC } from 'react';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { RecipeDish } from '../model/find-recipe-dish';

import styles from './NewRecipeForm.module.scss';
import { RecipeForm } from './RecipeForm';

interface Props extends Pick<
  ComponentProps<typeof RecipeForm>,
  'dishList' | 'saveAction' | 'addProductAction'
> {
  recipeDish: RecipeDish;
}

export const NewRecipeForm: FC<Props> = ({ recipeDish, ...formProps }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.dish`);
  const [openedDish, setOpenedDish] = useState(recipeDish);

  if (openedDish.status !== 'ready' && openedDish !== recipeDish) {
    setOpenedDish(recipeDish);
  }

  if (openedDish.status === 'unavailable' || openedDish.status === 'error') {
    return (
      <div className={styles.container}>
        <Typography variant="body-m">{translate(openedDish.status)}</Typography>
        <Button component={Link} href={ROUTES.dishes} variant="outline">
          {translate('back')}
        </Button>
      </div>
    );
  }

  const dish = openedDish.status === 'ready' ? openedDish.dish : null;

  return (
    <div className={styles.container}>
      {dish !== null && (
        <Typography variant="body-m" className={styles.name}>
          {translate('ready', { name: dish.name })}
        </Typography>
      )}
      <RecipeForm recipe={null} newRecipeDish={dish} {...formProps} />
    </div>
  );
};
