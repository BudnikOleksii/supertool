import type { FC, PropsWithChildren } from 'react';

import { useTranslations } from 'next-intl';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import {
  Field,
  FieldContent,
  FieldError,
  FieldLabel,
  FieldTitle,
} from '@supertool/ui/src/field/Field';

interface Props {
  label: string;
  htmlFor?: string;
  errorKey?: string | undefined;
  errorId?: string;
}

export const FormRow: FC<PropsWithChildren<Props>> = ({
  label,
  htmlFor,
  errorKey,
  errorId,
  children,
}) => {
  const translateError = useTranslations(`${I18N_NAMESPACE.recurringTransactionForm}.errors`);

  return (
    <Field>
      <FieldLabel htmlFor={htmlFor}>
        <FieldTitle>{label}</FieldTitle>
      </FieldLabel>
      <FieldContent>{children}</FieldContent>
      {errorKey !== undefined && (
        <FieldError id={errorId} errors={[{ message: translateError(errorKey) }]} />
      )}
    </Field>
  );
};
