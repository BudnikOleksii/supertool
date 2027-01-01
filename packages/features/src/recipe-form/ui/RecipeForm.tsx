'use client';

import type { FC, SubmitEventHandler } from 'react';

import { useTranslations } from 'next-intl';
import { FormProvider } from 'react-hook-form';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { getRecipePath, ROUTES } from '@supertool/config/src/routes/routes';
import type {
  DishResponseDto,
  RecipeResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { useFocusAfterPending } from '@supertool/lib/src/focus-after-pending/use-focus-after-pending';
import { Link } from '@supertool/lib/src/i18n-navigation/navigation';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Input } from '@supertool/ui/src/input/Input';

import type { AddProductAction } from '../api/create-add-product-action';
import type { SaveRecipeAction } from '../api/create-save-recipe-action';

import { CaloriesPreview } from './recipe-form/CaloriesPreview';
import { ContentError } from './recipe-form/ContentError';
import { IngredientFields } from './recipe-form/IngredientFields';
import { LabelledField } from './recipe-form/LabelledField';
import { StepFields } from './recipe-form/StepFields';
import { useRecipeForm } from './recipe-form/use-recipe-form';
import { useSaveRecipe } from './recipe-form/use-save-recipe';
import { YieldFields } from './recipe-form/YieldFields';
import styles from './RecipeForm.module.scss';

interface Props {
  recipe: RecipeResponseDto | null;
  dishList: DishResponseDto[] | null;
  saveAction: SaveRecipeAction;
  addProductAction: AddProductAction;
}

export const RecipeForm: FC<Props> = ({ recipe, dishList, saveAction, addProductAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.recipeForm);
  const translateError = useTranslations(`${I18N_NAMESPACE.recipeForm}.errors`);
  const form = useRecipeForm(recipe);
  const id = recipe?.id ?? null;
  const { errorCode, isPending, dismissError, save } = useSaveRecipe({
    id,
    saveAction,
    onIngredientsRefused: (problemList) => {
      problemList.forEach(({ index, problem }) => {
        form.setError(`ingredientList.${index}.link`, { message: problem });
      });
    },
  });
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

        {dishList === null && (
          <Alert>
            <AlertDescription>{translate('ingredients.listFailed')}</AlertDescription>
          </Alert>
        )}
        <IngredientFields loadedDishList={dishList ?? []} addProductAction={addProductAction} />
        <YieldFields />
        <CaloriesPreview />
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
          <Button
            component={Link}
            href={id === null ? ROUTES.recipes : getRecipePath(id)}
            variant="outline"
          >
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
