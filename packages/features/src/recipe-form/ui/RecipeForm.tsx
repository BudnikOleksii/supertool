'use client';

import type { FC, SubmitEventHandler } from 'react';

import { useTranslations } from 'next-intl';
import { FormProvider } from 'react-hook-form';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Input } from '@supertool/ui/src/input/Input';

import type { CreateRecipeAction } from '../api/create-create-recipe-action';

import { ContentError } from './recipe-form/ContentError';
import { IngredientFields } from './recipe-form/IngredientFields';
import { LabelledField } from './recipe-form/LabelledField';
import { StepFields } from './recipe-form/StepFields';
import { useRecipeForm } from './recipe-form/use-recipe-form';
import { useSaveRecipe } from './recipe-form/use-save-recipe';
import styles from './RecipeForm.module.scss';

interface Props {
  createAction: CreateRecipeAction;
}

export const RecipeForm: FC<Props> = ({ createAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.recipeForm);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const form = useRecipeForm();
  const { errorCode, isPending, dismissError, save } = useSaveRecipe(createAction);
  const submitRef = useFocusAfterPending(isPending);
  const nameError = form.formState.errors.name?.message;

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    dismissError();

    await form.handleSubmit(save)(event);
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <LabelledField
          label={translate('nameLabel')}
          errorMessage={nameError && translateError(nameError, { maxLength: NAME_MAX_LENGTH })}
          renderControl={(fieldProps) => (
            <Input
              {...fieldProps}
              autoComplete="off"
              placeholder={translate('namePlaceholder')}
              {...form.register('name')}
            />
          )}
        />

        <IngredientFields />
        <StepFields />
        <ContentError />

        {errorCode !== null && (
          <Alert variant="destructive">
            <AlertDescription>
              <ActionErrorMessage code={errorCode} translateError={translateError} />
            </AlertDescription>
          </Alert>
        )}

        <div className={styles.actions}>
          <Button component={Link} href={ROUTES.recipes} variant="outline">
            {translate('cancel')}
          </Button>
          <Button ref={submitRef} type="submit" disabled={isPending}>
            {translate('submit')}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
};
