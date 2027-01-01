import type { FC } from 'react';

import { useFieldArray, useFormContext } from 'react-hook-form';

import { RECIPE_MAX_INGREDIENTS } from '@supertool/config/src/api-limits/recipe';
import type { DishResponseDto } from '@supertool/core/src/api-contract/types.gen';

import type { AddProductAction } from '../../api/create-add-product-action';
import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { EMPTY_INGREDIENT } from '../../model/empty-item';
import { IngredientRow } from './IngredientRow';
import { ItemList } from './ItemList';
import { useDishChoice } from './use-dish-choice';

interface Props {
  loadedDishList: DishResponseDto[];
  addProductAction: AddProductAction;
}

export const IngredientFields: FC<Props> = ({ loadedDishList, addProductAction }) => {
  const { control } = useFormContext<RecipeFormValues>();
  const { fields, append, move, remove } = useFieldArray({ control, name: 'ingredientList' });
  const { dishList, addDish } = useDishChoice(loadedDishList);

  return (
    <ItemList
      listKey="ingredients"
      idList={fields.map(({ id }) => id)}
      maxCount={RECIPE_MAX_INGREDIENTS}
      renderFields={(index) => (
        <IngredientRow
          index={index}
          dishList={dishList}
          addProductAction={addProductAction}
          onProductAdded={addDish}
        />
      )}
      onAdd={() => {
        append(EMPTY_INGREDIENT, { focusName: `ingredientList.${fields.length}.name` });
      }}
      onMove={move}
      onRemove={remove}
    />
  );
};
