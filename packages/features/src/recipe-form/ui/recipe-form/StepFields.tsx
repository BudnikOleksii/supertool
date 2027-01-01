import type { FC } from 'react';

import { useFieldArray, useFormContext } from 'react-hook-form';

import { RECIPE_MAX_STEPS } from '@supertool/config/src/api-limits/recipe';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { EMPTY_STEP } from '../../model/empty-item';
import { ItemList } from './ItemList';
import { StepRow } from './StepRow';

export const StepFields: FC = () => {
  const { control } = useFormContext<RecipeFormValues>();
  const { fields, append, move, remove } = useFieldArray({ control, name: 'stepList' });

  return (
    <ItemList
      listKey="steps"
      idList={fields.map(({ id }) => id)}
      maxCount={RECIPE_MAX_STEPS}
      renderFields={(index) => <StepRow index={index} />}
      onAdd={() => {
        append(EMPTY_STEP, { focusName: `stepList.${fields.length}.text` });
      }}
      onMove={move}
      onRemove={remove}
    />
  );
};
