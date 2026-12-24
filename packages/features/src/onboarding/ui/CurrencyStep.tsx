'use client';

import type { FC, FormEventHandler } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import { CURRENCY_OPTION_LIST } from '@supertool/config/src/api-limits/currency-option-list';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ROUTES } from '@supertool/config/src/routes/routes';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ActionErrorMessage } from '@supertool/entities/src/session/ui/ActionErrorMessage';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { useRouter } from '@supertool/lib/src/i18n-navigation/navigation';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import { Button } from '@supertool/ui/src/button/Button';
import { Combobox } from '@supertool/ui/src/combobox/Combobox';
import { Field, FieldError, FieldLabel } from '@supertool/ui/src/field/Field';

import type { UpdateDefaultCurrencyAction } from '../api/create-update-default-currency-action';
import type { CurrencyStepValues } from '../model/currency-step-schema';

import { currencyStepSchema } from '../model/currency-step-schema';
import { ONBOARDING_STEP, ONBOARDING_STEP_SEARCH_PARAM } from '../model/onboarding-step';
import styles from './CurrencyStep.module.scss';

interface Props {
  updateCurrencyAction: UpdateDefaultCurrencyAction;
  defaultCurrency?: string | undefined;
}

const CATEGORIES_STEP_HREF = `${ROUTES.onboarding}?${ONBOARDING_STEP_SEARCH_PARAM}=${ONBOARDING_STEP.categories}`;

const buildUnknownState = (): ActionState => ({ status: 'error', code: UNKNOWN_ERROR_CODE });

export const CurrencyStep: FC<Props> = ({ updateCurrencyAction, defaultCurrency }) => {
  const translate = useTranslations(I18N_NAMESPACE.onboarding);
  const translateError = useTranslations(`${I18N_NAMESPACE.onboarding}.errors`);
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState>({ status: 'idle' });

  const {
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CurrencyStepValues>({
    resolver: zodResolver(currencyStepSchema),
    defaultValues: {
      ...(defaultCurrency !== undefined &&
        checkIsCurrencyCode(defaultCurrency) && { defaultCurrency }),
    },
  });

  const submit = handleSubmit((values) => {
    startTransition(async () => {
      const result = await updateCurrencyAction(values.defaultCurrency).catch(buildUnknownState);

      if (result.status === 'error') {
        setState(result);

        return;
      }

      router.replace(CATEGORIES_STEP_HREF);
    });
  });

  const handleFormSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    setState({ status: 'idle' });

    await submit(event);
  };

  return (
    <form onSubmit={handleFormSubmit} className={styles.form} noValidate>
      <Field>
        <FieldLabel>{translate('currencyLabel')}</FieldLabel>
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
              placeholder={translate('currencyPlaceholder')}
              searchLabel={translate('currencySearchLabel')}
              emptyMessage={translate('currencyEmptyMessage')}
              error={Boolean(errors.defaultCurrency)}
            />
          )}
        />
        {errors.defaultCurrency?.message && (
          <FieldError errors={[{ message: translateError(errors.defaultCurrency.message) }]} />
        )}
      </Field>

      {state.status === 'error' && (
        <Alert variant="destructive">
          <AlertDescription>
            <ActionErrorMessage code={state.code} translateError={translateError} />
          </AlertDescription>
        </Alert>
      )}

      <Button type="submit" disabled={isPending}>
        {translate('continueButton')}
      </Button>
    </form>
  );
};
