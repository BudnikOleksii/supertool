'use client';

import type { FC, FormEventHandler } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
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

import type { SignInFormValues } from '../model/auth-form-schema';

import { signInFormSchema } from '../model/auth-form-schema';
import { getAuthErrorMessageKey } from '../model/get-auth-error-message-key';
import styles from './SignInForm.module.scss';

export interface SignInFormProps {
  onSuccess: () => Promise<void> | void;
  submitLabel: string;
}

export const SignInForm: FC<SignInFormProps> = ({ onSuccess, submitLabel }) => {
  const translate = useTranslations(I18N_NAMESPACE.auth);
  const translateError = useTranslations(`${I18N_NAMESPACE.auth}.errors`);
  const { auth } = usePorts();
  const [formErrorKey, setFormErrorKey] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormValues>({
    resolver: zodResolver(signInFormSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onBlur',
  });

  const submit = handleSubmit(async (values) => {
    const result = await auth.signIn({
      email: values.email,
      password: values.password,
    });

    if (!result.ok) {
      setFormErrorKey(getAuthErrorMessageKey(result.code));
      return;
    }

    await onSuccess();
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
                autoComplete="current-password"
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
      <Button type="submit" className={styles.submit} disabled={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  );
};
