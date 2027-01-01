'use client';

import type { FC, FormEventHandler, MouseEventHandler } from 'react';

import { useTranslations } from 'next-intl';
import { useCallback } from 'react';
import { Controller } from 'react-hook-form';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import type { CategoryResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { TRANSACTION_TYPE_LIST } from '@supertool/entities/src/transaction/model/transaction-type';
import { Link, useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Combobox } from '@supertool/ui/src/combobox/Combobox';
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';
import { Select } from '@supertool/ui/src/select/Select';

import type { CategoryFormTarget } from './category-form/use-category-form';

import { MonthlyLimitField } from './category-form/MonthlyLimitField';
import { useCategoryForm } from './category-form/use-category-form';
import styles from './CategoryForm.module.scss';

const handleSaveMouseDown: MouseEventHandler = (event) => {
  event.preventDefault();
};

type Props = CategoryFormTarget & {
  categoryList: CategoryResponseDto[];
  defaultCurrency: string | null;
};

export const CategoryForm: FC<Props> = ({ categoryList, defaultCurrency, ...target }) => {
  const router = useRouter();
  const translate = useTranslations(I18N_NAMESPACE.categoriesManage);
  const translateError = useTranslations(`${I18N_NAMESPACE.categoriesManage}.form.errors`);
  const handleSuccess = useCallback(() => {
    router.push(ROUTES.categories);
    router.refresh();
  }, [router]);
  const {
    register,
    handleSubmit,
    control,
    errors,
    isEditing,
    isParentLocked,
    isPending,
    visibleState,
    limitSource,
    parentOptionList,
    dismissMessage,
    removeParentOfOtherType,
    handleFormSubmit,
  } = useCategoryForm({ categoryList, defaultCurrency, target, onSuccess: handleSuccess });

  const typeOptionList = TRANSACTION_TYPE_LIST.map((type) => ({
    value: type,
    label: translate(type === 'income' ? 'incomeType' : 'expenseType'),
  }));

  const submit = handleSubmit(handleFormSubmit);

  const handleFormEvent: FormEventHandler<HTMLFormElement> = async (event) => {
    dismissMessage();

    await submit(event);
  };

  return (
    <form onSubmit={handleFormEvent} className={styles.form} noValidate>
      <FieldSet>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="category-name">
              <FieldTitle>{translate('form.nameLabel')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="category-name"
                placeholder={translate('form.namePlaceholder')}
                error={Boolean(errors.name)}
                aria-invalid={Boolean(errors.name)}
                {...register('name')}
              />
            </FieldContent>
            {errors.name?.message && (
              <FieldError
                errors={[
                  { message: translateError(errors.name.message, { maxLength: NAME_MAX_LENGTH }) },
                ]}
              />
            )}
          </Field>

          <Field>
            <FieldLabel>
              <FieldTitle>{translate('form.typeLabel')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Controller
                name="type"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      removeParentOfOtherType(value);
                      field.onChange(value);
                    }}
                    optionList={typeOptionList}
                    ariaLabel={translate('form.typeLabel')}
                    disabled={isEditing}
                    error={Boolean(errors.type)}
                  />
                )}
              />
            </FieldContent>
            {errors.type?.message && (
              <FieldError errors={[{ message: translateError(errors.type.message) }]} />
            )}
          </Field>

          <Field>
            <FieldLabel>
              <FieldTitle>{translate('form.parentLabel')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Controller
                name="parentId"
                control={control}
                render={({ field }) => (
                  <Combobox
                    optionList={parentOptionList}
                    value={field.value ?? ''}
                    onValueChange={(value) => {
                      field.onChange(value);
                    }}
                    placeholder={translate('form.parentPlaceholder')}
                    searchLabel={translate('form.parentSearchLabel')}
                    unknownValueLabel={translate('form.unknownCategoryLabel')}
                    emptyMessage={translate(
                      isParentLocked ? 'form.parentLockedMessage' : 'form.parentEmptyMessage',
                    )}
                  />
                )}
              />
            </FieldContent>
          </Field>

          <MonthlyLimitField
            register={register}
            control={control}
            errorKey={errors.monthlyLimit?.message}
            {...limitSource}
          />
        </FieldGroup>
      </FieldSet>

      {visibleState.status === 'error' && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={visibleState.code} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}

      <div className={styles.actions}>
        <Button component={Link} href={ROUTES.categories} variant="outline">
          {translate('form.cancel')}
        </Button>
        <Button type="submit" disabled={isPending} onMouseDown={handleSaveMouseDown}>
          {isEditing ? translate('form.submitSave') : translate('form.submitCreate')}
        </Button>
      </div>
    </form>
  );
};
