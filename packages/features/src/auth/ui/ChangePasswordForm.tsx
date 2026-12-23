'use client';

import type { FC, FormEventHandler } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';
import { SessionExpiredMessage } from '@supertool/entities/src/session/ui/SessionExpiredMessage';
import { usePorts } from '@supertool/lib/src/ports-context/ports-context';
import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';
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

import type { ChangePasswordFormValues } from '../model/auth-form-schema';

import { changePasswordFormSchema } from '../model/auth-form-schema';
import { getAuthErrorMessageKey } from '../model/get-auth-error-message-key';
import styles from './ChangePasswordForm.module.scss';

export const ChangePasswordForm: FC = () => {
  const translate = useTranslations(I18N_NAMESPACE.auth);
  const translateError = useTranslations(`${I18N_NAMESPACE.auth}.errors`);
  const { auth } = usePorts();
  const [formErrorCode, setFormErrorCode] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    mode: 'onBlur',
  });

  const submit = handleSubmit(async (values) => {
    const result = await auth.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
    });

    if (!result.ok) {
      setFormErrorCode(result.code);
      return;
    }

    setIsSuccess(true);
    reset();
  });

  const handleFormSubmit: FormEventHandler<HTMLFormElement> = async (event) => {
    setFormErrorCode(null);
    setIsSuccess(false);

    await submit(event);
  };

  return (
    <form method="post" onSubmit={handleFormSubmit} className={styles.form} noValidate>
      <FieldSet>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="current-password">
              <FieldTitle>{translate('currentPassword')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                placeholder={translate('currentPasswordPlaceholder')}
                error={Boolean(errors.currentPassword)}
                aria-invalid={Boolean(errors.currentPassword)}
                {...register('currentPassword')}
              />
            </FieldContent>
            {errors.currentPassword?.message && (
              <FieldError errors={[{ message: translateError(errors.currentPassword.message) }]} />
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="new-password">
              <FieldTitle>{translate('newPassword')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                placeholder={translate('newPasswordPlaceholder')}
                error={Boolean(errors.newPassword)}
                aria-invalid={Boolean(errors.newPassword)}
                {...register('newPassword')}
              />
            </FieldContent>
            {errors.newPassword?.message && (
              <FieldError errors={[{ message: translateError(errors.newPassword.message) }]} />
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="confirm-password">
              <FieldTitle>{translate('confirmPassword')}</FieldTitle>
            </FieldLabel>
            <FieldContent>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                placeholder={translate('confirmPasswordPlaceholder')}
                error={Boolean(errors.confirmPassword)}
                aria-invalid={Boolean(errors.confirmPassword)}
                {...register('confirmPassword')}
              />
            </FieldContent>
            {errors.confirmPassword?.message && (
              <FieldError errors={[{ message: translateError(errors.confirmPassword.message) }]} />
            )}
          </Field>
        </FieldGroup>
      </FieldSet>
      {isSuccess && (
        <Alert>
          <AlertDescription>{translate('passwordChangeSuccess')}</AlertDescription>
        </Alert>
      )}
      {formErrorCode !== null && (
        <FieldError>
          {formErrorCode === ErrorCode.Unauthorized ? (
            <SessionExpiredMessage />
          ) : (
            translateError(getAuthErrorMessageKey(formErrorCode))
          )}
        </FieldError>
      )}
      <Button type="submit" className={styles.submit} disabled={isSubmitting}>
        {translate('changePasswordSubmit')}
      </Button>
    </form>
  );
};
