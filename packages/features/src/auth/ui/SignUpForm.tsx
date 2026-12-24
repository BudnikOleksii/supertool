'use client';

import type { FC, FormEventHandler } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { NAME_MAX_LENGTH } from '@supertool/config/src/api-limits/validation';
import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { composeFullName } from '@supertool/core/src/primitives/full-name/full-name';
import { usePorts } from '@supertool/lib/src/ports-context/ports-context';
import { Button } from '@supertool/ui/src/button/Button';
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

import type { SignUpFormValues } from '../model/auth-form-schema';

import { signUpFormSchema } from '../model/auth-form-schema';
import { getAuthErrorMessageKey } from '../model/get-auth-error-message-key';
import styles from './SignUpForm.module.scss';

const NAME_ERROR_VALUES = { maxLength: NAME_MAX_LENGTH };

export interface SignUpFormProps {
  onSuccess: () => void;
  submitLabel: string;
}

export const SignUpForm: FC<SignUpFormProps> = ({ onSuccess, submitLabel }) => {
  const translate = useTranslations(I18N_NAMESPACE.auth);
  const translateError = useTranslations(`${I18N_NAMESPACE.auth}.errors`);
  const locale = useLocale();
  const { auth } = usePorts();
  const [formErrorKey, setFormErrorKey] = useState<string | null>(null);
  const [isSignedUp, setIsSignedUp] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpFormSchema),
    defaultValues: { firstName: '', lastName: '', email: '', password: '' },
    mode: 'onBlur',
  });

  const submit = handleSubmit(async (values) => {
    const result = await auth.signUp({
      firstName: values.firstName,
      ...(values.lastName && { lastName: values.lastName }),
      name: composeFullName(values.firstName, values.lastName),
      email: values.email,
      password: values.password,
      locale,
    });

    if (!result.ok) {
      setFormErrorKey(getAuthErrorMessageKey(result.code));
      return;
    }

    setIsSignedUp(true);
    onSuccess();
  });

  const handleFormSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    setFormErrorKey(null);

    await submit(event);
  };

  return (
    <form method="post" onSubmit={handleFormSubmit} className={styles.form} noValidate>
      <FieldSet>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="firstName">
              <FieldTitle>{translate('firstName')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="firstName"
                type="text"
                autoComplete="given-name"
                placeholder={translate('firstNamePlaceholder')}
                error={Boolean(errors.firstName)}
                aria-invalid={Boolean(errors.firstName)}
                {...register('firstName')}
              />
            </FieldContent>
            {errors.firstName?.message && (
              <FieldError
                errors={[{ message: translateError(errors.firstName.message, NAME_ERROR_VALUES) }]}
              />
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="lastName">
              <FieldTitle>{translate('lastName')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="lastName"
                type="text"
                autoComplete="family-name"
                placeholder={translate('lastNamePlaceholder')}
                error={Boolean(errors.lastName)}
                aria-invalid={Boolean(errors.lastName)}
                {...register('lastName')}
              />
            </FieldContent>
            {errors.lastName?.message && (
              <FieldError
                errors={[{ message: translateError(errors.lastName.message, NAME_ERROR_VALUES) }]}
              />
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="email">
              <FieldTitle>{translate('email')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder={translate('emailPlaceholder')}
                error={Boolean(errors.email)}
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
            </FieldContent>
            {errors.email?.message && (
              <FieldError errors={[{ message: translateError(errors.email.message) }]} />
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="password">
              <FieldTitle>{translate('password')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                placeholder={translate('passwordPlaceholder')}
                error={Boolean(errors.password)}
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
            </FieldContent>
            {errors.password?.message && (
              <FieldError errors={[{ message: translateError(errors.password.message) }]} />
            )}
          </Field>
        </FieldGroup>
      </FieldSet>
      {formErrorKey && <FieldError errors={[{ message: translateError(formErrorKey) }]} />}
      <Button type="submit" className={styles.submit} disabled={isSubmitting || isSignedUp}>
        {submitLabel}
      </Button>
    </form>
  );
};
