import type { ComponentProps, FC } from 'react';

import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { I18N_NAMESPACE } from '@supertool/config/src/i18n/i18n-namespace';

import enAuthShared from '../../../messages/en/auth-shared.json';
import ukAuthShared from '../../../messages/uk/auth-shared.json';
import { ActionErrorMessage } from './ActionErrorMessage';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const ERROR_MESSAGES = {
  CONFLICT: 'Taken already.',
  fileTooLarge: 'More than {limit} MB.',
  UNKNOWN: 'Unknown.',
  deleteFailed: 'Not deleted.',
};

type Props = Omit<ComponentProps<typeof ActionErrorMessage>, 'translateError'>;

const Surface: FC<Props> = (props) => {
  const translateError = useTranslations(`${I18N_NAMESPACE.settingsPage}.errors`);

  return (
    <p data-testid="message">
      <ActionErrorMessage {...props} translateError={translateError} />
    </p>
  );
};

const renderMessage = (props: Props, locale = 'en', authShared = enAuthShared): string | null => {
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={{ authShared, settingsPage: { errors: ERROR_MESSAGES } }}
    >
      <Surface {...props} />
    </NextIntlClientProvider>,
  );

  return screen.getByTestId('message').textContent;
};

describe('ActionErrorMessage', () => {
  it.each([
    ['the message of a known code', { code: 'CONFLICT' }, 'Taken already.'],
    ['the values of a message', { code: 'fileTooLarge', values: { limit: 5 } }, 'More than 5 MB.'],
    ['UNKNOWN for a code without a message', { code: 'FORBIDDEN' }, 'Unknown.'],
    [
      'the fallback of the surface',
      { code: 'FORBIDDEN', fallbackKey: 'deleteFailed' },
      'Not deleted.',
    ],
  ])('shows %s', (_name, props, text) => {
    expect(renderMessage(props)).toBe(text);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it.each([
    {
      locale: 'en',
      authShared: enAuthShared,
      text: 'Your session has expired. Sign in again to continue.',
      linkName: 'Sign in',
    },
    {
      locale: 'uk',
      authShared: ukAuthShared,
      text: 'Ваша сесія завершилася. Увійдіть знову, щоб продовжити.',
      linkName: 'Увійдіть',
    },
  ])('links an expired session to sign-in in $locale', ({ locale, authShared, text, linkName }) => {
    expect(renderMessage({ code: 'UNAUTHORIZED' }, locale, authShared)).toBe(text);
    expect(screen.getByRole('link', { name: linkName }).getAttribute('href')).toBe('/sign-in');
  });
});
