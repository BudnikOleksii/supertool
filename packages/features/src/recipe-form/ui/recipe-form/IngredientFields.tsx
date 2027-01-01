import type { FC } from 'react';

import { useFieldArray, useFormContext } from 'react-hook-form';

import { RECIPE_MAX_INGREDIENTS } from '@supertool/config/src/api-limits/recipe';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { EMPTY_INGREDIENT } from '../../model/empty-item';
import { IngredientRow } from './IngredientRow';
import { ItemList } from './ItemList';

export const IngredientFields: FC = () => {
  const { control } = useFormContext<RecipeFormValues>();
  const { fields, append, move, remove } = useFieldArray({ control, name: 'ingredientList' });

  return (
    <ItemList
      listKey="ingredients"
      idList={fields.map(({ id }) => id)}
      maxCount={RECIPE_MAX_INGREDIENTS}
      renderFields={(index) => <IngredientRow index={index} />}
      onAdd={() => {
        append(EMPTY_INGREDIENT, { focusName: `ingredientList.${fields.length}.name` });
      }}
      onMove={move}
      onRemove={remove}
    />
  );
};
