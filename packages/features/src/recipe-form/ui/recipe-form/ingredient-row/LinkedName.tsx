import type { FC } from 'react';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useFormContext } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { CaloriesPerMeasure } from '@supertool/entities/src/recipe/ui/CaloriesPerMeasure';
import { Button } from '@supertool/ui/src/button/Button';
import { FieldError } from '@supertool/ui/src/field/Field';
import { Typography } from '@supertool/ui/src/typography/Typography';

import type { IngredientValues, RecipeFormValues } from '../../../model/recipe-form-schema';

import styles from './LinkedName.module.scss';

const FIRST_NUMBER = 1;

interface Props {
  index: number;
  name: string;
  link: NonNullable<IngredientValues['link']>;
  onUnlink: () => void;
}

export const LinkedName: FC<Props> = ({
  index,
  name,
  link: { dishId, measure, caloriesPerMeasure },
  onUnlink,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.ingredients`);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const { formState } = useFormContext<RecipeFormValues>();
  const id = useId();
  const number = index + FIRST_NUMBER;
  const errorKey = formState.errors.ingredientList?.[index]?.link?.message;

  return (
    <div role="group" aria-labelledby={`${id}-label ${id}-name`} className={styles.container}>
      <Typography id={`${id}-label`} variant="body-m" fontWeight="medium" tag="span">
        {translate('label', { number })}
      </Typography>
      <Typography id={`${id}-name`} variant="body-m" fontWeight="semibold" className={styles.name}>
        {name}
      </Typography>
      <Typography variant="body-s" className={styles.note}>
        <CaloriesPerMeasure calories={caloriesPerMeasure} measure={measure} />
      </Typography>
      {dishId === null && (
        <Typography variant="body-s" className={styles.note}>
          {translate('notFollowed')}
        </Typography>
      )}
      {errorKey && (
        <FieldError id={`${id}-error`} errors={[{ message: translateError(errorKey) }]} />
      )}
      <Button
        variant="ghost"
        size="sm"
        className={styles.unlink}
        aria-label={translate('unlinkOf', { number })}
        aria-describedby={errorKey ? `${id}-error` : undefined}
        onClick={onUnlink}
      >
        {translate('unlink')}
      </Button>
    </div>
  );
};
