import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getMessagesByLocale } from '../../i18n/utils/get-messages-by-locale';
import ErrorPage from './error';

const { translate, useRenderErrorReport } = vi.hoisted(() => ({
  translate: vi.fn<(namespace: string, key: string) => string>(),
  useRenderErrorReport: vi.fn(),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string) => translate(namespace, key),
}));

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
      translate.mockImplementation((namespace, key) => {
        const section = new Map(Object.entries(Object(messages[namespace])));

        return String(section.get(key));
      });
      render(<ErrorPage error={error} retry={retry} />);

      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title);
      expect(useRenderErrorReport).toHaveBeenCalledExactlyOnceWith(error);
      expect(retry).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: retryLabel }));

      expect(retry).toHaveBeenCalledOnce();
    },
  );
});
