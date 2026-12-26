import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getMessagesByLocale } from '../../i18n/utils/get-messages-by-locale';
import ErrorPage from './error';

const { useRenderErrorReport } = vi.hoisted(() => ({ useRenderErrorReport: vi.fn() }));

vi.mock('@supertool/app-shell/src/error-report/use-render-error-report', () => ({
  useRenderErrorReport,
}));

describe('ErrorPage', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    { locale: 'en', title: 'This page could not be shown', retryLabel: 'Try again' },
    { locale: 'uk', title: 'Не вдалося показати сторінку', retryLabel: 'Спробувати ще раз' },
  ] as const)(
    'reports the error and offers to try again in $locale',
    async ({ locale, title, retryLabel }) => {
      const error = new Error('malformed date');
      const retry = vi.fn();
      const messages = await getMessagesByLocale(locale);
      render(
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ErrorPage error={error} retry={retry} />
        </NextIntlClientProvider>,
      );

      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title);
      expect(useRenderErrorReport).toHaveBeenCalledExactlyOnceWith(error);
      expect(retry).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: retryLabel }));

      expect(retry).toHaveBeenCalledOnce();
    },
  );
});
