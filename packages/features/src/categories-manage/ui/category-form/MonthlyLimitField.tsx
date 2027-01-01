import type { FC } from 'react';
import type { Control, UseFormRegister } from 'react-hook-form';

import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useWatch } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from '@supertool/ui/src/field/Field';
import { Input } from '@supertool/ui/src/input/Input';

import type { CategoryFormValues } from '../../model/category-form-schema';
import type { LimitSource } from '../../model/monthly-limit';

import { checkCanHaveLimit } from '../../model/category-form-schema';
import { getLimitCurrency } from '../../model/monthly-limit';

interface Props extends LimitSource {
  register: UseFormRegister<CategoryFormValues>;
  control: Control<CategoryFormValues>;
  errorKey: string | undefined;
}

export const MonthlyLimitField: FC<Props> = ({
  register,
  control,
  errorKey,
  storedLimit,
  defaultCurrency,
}) => {
  const translate = useTranslations(`${I18N_NAMESPACE.categoriesManage}.form`);
  const [type, parentId, text] = useWatch({
    control,
    name: ['type', 'parentId', 'monthlyLimit'],
  });
  const id = useId();

  if (!checkCanHaveLimit({ type, parentId })) {
    return (
      storedLimit !== null && (
        <Alert>
          <AlertDescription>{translate('monthlyLimitRemoved')}</AlertDescription>
        </Alert>
      )
    );
  }

  const currency = getLimitCurrency({ text, storedLimit, defaultCurrency });
  const hasOtherCurrency =
    storedLimit !== null && defaultCurrency !== null && storedLimit.currency !== defaultCurrency;
  const descriptionIdList = [
    ...(currency === null ? [] : [`${id}-help`]),
    ...(defaultCurrency === null || hasOtherCurrency ? [`${id}-note`] : []),
    ...(errorKey === undefined ? [] : [`${id}-error`]),
  ];

  return (
    <Field>
      <FieldLabel htmlFor={id}>
        <FieldTitle>{translate('monthlyLimitLabel')}</FieldTitle>
      </FieldLabel>
      <FieldContent>
        <Input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          startAdornment={currency}
          disabled={defaultCurrency === null}
          error={errorKey !== undefined}
          aria-describedby={descriptionIdList.join(' ')}
          {...register('monthlyLimit')}
        />
      </FieldContent>
      {currency !== null && (
        <FieldDescription id={`${id}-help`}>
          {translate('monthlyLimitHelp', { currency })}
        </FieldDescription>
      )}
      {defaultCurrency === null && (
        <FieldDescription id={`${id}-note`}>{translate('monthlyLimitNoCurrency')}</FieldDescription>
      )}
      {hasOtherCurrency && (
        <FieldDescription id={`${id}-note`}>
          {translate('monthlyLimitOtherCurrency', {
            storedCurrency: storedLimit.currency,
            defaultCurrency,
          })}
        </FieldDescription>
      )}
      {errorKey !== undefined && (
        <FieldError id={`${id}-error`} errors={[{ message: translate(`errors.${errorKey}`) }]} />
      )}
    </Field>
  );
};
