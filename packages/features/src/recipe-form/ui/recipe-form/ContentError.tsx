import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useFormContext, useWatch } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { FieldError } from '@supertool/ui/src/field/Field';

import type { RecipeFormValues } from '../../model/recipe-form-schema';

import { checkHasContent } from '../../model/check-is-item-empty';

export const ContentError: FC = () => {
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const {
    control,
    formState: { isSubmitted },
  } = useFormContext<RecipeFormValues>();
  const [ingredientList, stepList] = useWatch({ control, name: ['ingredientList', 'stepList'] });

  if (!isSubmitted || checkHasContent({ ingredientList, stepList })) {
    return null;
  }

  return <FieldError>{translateError('contentRequired')}</FieldError>;
};
