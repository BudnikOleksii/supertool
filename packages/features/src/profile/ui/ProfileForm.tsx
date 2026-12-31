'use client';

import type { FC, FormEventHandler } from 'react';

import { useTranslations } from 'next-intl';
import { Controller } from 'react-hook-form';

import { CURRENCY_OPTION_LIST } from '@supertool/config/src/api-limits/currency-option-list';
import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Combobox } from '@supertool/ui/src/combobox/Combobox';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldTitle,
} from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';
import { Select } from '@supertool/ui/src/select/Select';

import type { UpdateProfileAction } from '../api/create-update-profile-action';

import { useProfileForm } from './profile-form/use-profile-form';
import styles from './ProfileForm.module.scss';

interface Props {
  profile: UserResponseDto;
  hasCurrency: boolean;
  updateAction: UpdateProfileAction;
}

export const ProfileForm: FC<Props> = ({ profile, hasCurrency, updateAction }) => {
  const translate = useTranslations(I18N_NAMESPACE.profile);
  const translateError = useTranslations(`${I18N_NAMESPACE.profile}.errors`);
  const {
    register,
    handleSubmit,
    control,
    errors,
    isPending,
    visibleState,
    dismissMessage,
    handleFormSubmit,
  } = useProfileForm({ profile, hasCurrency, updateAction });

  const localeOptionList = LOCALE_CODE_LIST.map((code) => ({
    value: code,
    label: translate(`localeOption.${code}`),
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
            <FieldLabel htmlFor="profile-first-name">
              <FieldTitle>{translate('firstNameLabel')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="profile-first-name"
                autoComplete="given-name"
                placeholder={translate('firstNamePlaceholder')}
                error={Boolean(errors.firstName)}
                aria-invalid={Boolean(errors.firstName)}
                {...register('firstName')}
              />
            </FieldContent>
            {errors.firstName?.message && (
              <FieldError
                errors={[
                  {
                    message: translateError(errors.firstName.message, {
                      maxLength: NAME_MAX_LENGTH,
                    }),
                  },
                ]}
              />
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="profile-last-name">
              <FieldTitle>{translate('lastNameLabel')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="profile-last-name"
                autoComplete="family-name"
                placeholder={translate('lastNamePlaceholder')}
                error={Boolean(errors.lastName)}
                aria-invalid={Boolean(errors.lastName)}
                {...register('lastName')}
              />
            </FieldContent>
            {errors.lastName?.message && (
              <FieldError
                errors={[
                  {
                    message: translateError(errors.lastName.message, {
                      maxLength: NAME_MAX_LENGTH,
                    }),
                  },
                ]}
              />
            )}
          </Field>

          <Field>
            <FieldLabel>
              <FieldTitle>{translate('localeLabel')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Controller
                name="locale"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                    }}
                    optionList={localeOptionList}
                    ariaLabel={translate('localeLabel')}
                    error={Boolean(errors.locale)}
                  />
                )}
              />
            </FieldContent>
            <FieldDescription>{translate('localeDescription')}</FieldDescription>
            {errors.locale?.message && (
              <FieldError errors={[{ message: translateError(errors.locale.message) }]} />
            )}
          </Field>

          {hasCurrency && (
            <Field>
              <FieldLabel>
                <FieldTitle>{translate('defaultCurrencyLabel')}</FieldTitle>
              </FieldLabel>
              <FieldContent>
                <Controller
                  name="defaultCurrency"
                  control={control}
                  render={({ field }) => (
                    <Combobox
                      optionList={CURRENCY_OPTION_LIST}
                      value={field.value ?? ''}
                      onValueChange={(value) => {
                        if (value === '') {
                          return;
                        }

                        field.onChange(value);
                      }}
                      placeholder={translate('defaultCurrencyPlaceholder')}
                      searchLabel={translate('defaultCurrencySearchLabel')}
                      emptyMessage={translate('defaultCurrencyEmptyMessage')}
                      error={Boolean(errors.defaultCurrency)}
                    />
                  )}
                />
              </FieldContent>
              <FieldDescription>{translate('defaultCurrencyDescription')}</FieldDescription>
              {errors.defaultCurrency?.message && (
                <FieldError
                  errors={[{ message: translateError(errors.defaultCurrency.message) }]}
                />
              )}
            </Field>
          )}
        </FieldGroup>
      </FieldSet>

      {visibleState.status === 'success' && (
        <Alert>
          <AlertDescription>{translate('updateSuccess')}</AlertDescription>
        </Alert>
      )}
      {visibleState.status === 'error' && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={visibleState.code} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}

      <Button type="submit" className={styles.submit} disabled={isPending}>
        {translate('submit')}
      </Button>
    </form>
  );
};
