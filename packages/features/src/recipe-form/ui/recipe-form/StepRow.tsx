import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';

import { RECIPE_STEP_MAX_LENGTH } from '@supertool/config/src/api-limits/recipe';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Textarea } from '@supertool/ui/src/textarea/Textarea';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { LabelledField } from './LabelledField';

const FIRST_NUMBER = 1;
const ROW_COUNT = 3;

interface Props {
  index: number;
}

export const StepRow: FC<Props> = ({ index }) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.steps`);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const {
    register,
    formState: { errors },
  } = useFormContext<RecipeFormValues>();
  const errorKey = errors.stepList?.[index]?.text?.message;

  return (
    <LabelledField
      label={translate('label', { number: index + FIRST_NUMBER })}
      errorMessage={errorKey && translateError(errorKey, { maxLength: RECIPE_STEP_MAX_LENGTH })}
      renderControl={(fieldProps) => (
        <Textarea {...fieldProps} rows={ROW_COUNT} {...register(`stepList.${index}.text`)} />
      )}
    />
  );
};
