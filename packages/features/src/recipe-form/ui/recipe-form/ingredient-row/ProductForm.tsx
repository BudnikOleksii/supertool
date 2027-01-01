import type { FC, SubmitEventHandler } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';

import {
  DISH_MAX_CALORIES,
  DISH_MEASURE,
  DISH_MIN_CALORIES,
} from '@supertool/config/src/api-limits/dish';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';
import { dishFormSchema } from '@supertool/entities/src/dish/model/dish-form-schema';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Input } from '@supertool/ui/src/input/Input';

import { LabelledField } from '../LabelledField';
import { MeasureField } from './MeasureField';
import styles from './ProductForm.module.scss';

interface Props {
  initialName: string;
  isPending: boolean;
  errorCode: string | null;
  onSubmit: (values: DishFormValues) => void;
  onCancel: () => void;
}

export const ProductForm: FC<Props> = ({
  initialName,
  isPending,
  errorCode,
  onSubmit,
  onCancel,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.recipeForm}.product`);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const submitRef = useFocusAfterPending(isPending);
  const { register, control, handleSubmit, formState } = useForm<DishFormValues>({
    resolver: zodResolver(dishFormSchema),
    defaultValues: { name: initialName, measure: DISH_MEASURE.hundredGrams, calories: '' },
  });
  const nameError = formState.errors.name?.message;
  const caloriesError = formState.errors.calories?.message;

  const handleProductSubmit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.stopPropagation();

    await handleSubmit(onSubmit)(event);
  };

  return (
    <form onSubmit={handleProductSubmit} className={styles.form} noValidate>
      <LabelledField
        label={translate('nameLabel')}
        errorMessage={nameError && translateError(nameError, { maxLength: NAME_MAX_LENGTH })}
        renderControl={(fieldProps) => (
          <Input {...fieldProps} autoComplete="off" {...register('name')} />
        )}
      />
      <MeasureField control={control} />
      <LabelledField
        label={translate('caloriesLabel')}
        errorMessage={
          caloriesError &&
          translateError(caloriesError, { min: DISH_MIN_CALORIES, max: DISH_MAX_CALORIES })
        }
        renderControl={(fieldProps) => (
          <Input {...fieldProps} inputMode="numeric" autoComplete="off" {...register('calories')} />
        )}
      />

      {errorCode !== null && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={errorCode} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}

      <div className={styles.actions}>
        <Button variant="outline" disabled={isPending} onClick={onCancel}>
          {translate('cancel')}
        </Button>
        <Button ref={submitRef} type="submit" disabled={isPending}>
          {translate('submit')}
        </Button>
      </div>
    </form>
  );
};
