'use client';

import type { FC } from 'react';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { Button } from '@supertool/ui/src/button/Button';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { DeleteDishAction } from '../api/create-delete-dish-action';
import type { DishListPlace } from '../model/parse-dishes-search-params';

import { AddRecipe } from './dish-rows/AddRecipe';
import { DeleteDishButton } from './dish-rows/DeleteDishButton';
import { RecipeOrigin } from './dish-rows/RecipeOrigin';
import styles from './DishRows.module.scss';
import { useDishFormContext } from './form-context/dish-form-context';

const ICON_SIZE = 16;

interface Props {
  dishList: DishResponseDto[];
  place: DishListPlace;
  deleteAction: DeleteDishAction;
}

export const DishRows: FC<Props> = ({ dishList, place, deleteAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.dishesManage);
  const { openForm } = useDishFormContext();

  return (
    <ul className={styles.list}>
      {dishList.map((dish) => (
        <li key={dish.id} className={styles.row}>
          <div className={styles.content}>
            <Typography variant="body-m" fontWeight="semibold" className={styles.name}>
              {dish.name}
            </Typography>
            <Typography variant="body-s" className={styles.calories}>
              {translate(`calories.${dish.measure}`, { calories: dish.calories })}
            </Typography>
            {dish.recipeId === null ? (
              <AddRecipe dish={dish} />
            ) : (
              <RecipeOrigin name={dish.name} recipeId={dish.recipeId} />
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={translate('actions.edit', { name: dish.name })}
            onClick={() => {
              openForm(dish);
            }}
          >
            <Pencil size={ICON_SIZE} />
          </Button>
          {dish.recipeId === null ? (
            <DeleteDishButton dish={dish} place={place} deleteAction={deleteAction} />
          ) : (
            <span className={styles.noDelete} />
          )}
        </li>
      ))}
    </ul>
  );
};
