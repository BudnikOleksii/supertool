import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { ErrorScreen } from './ErrorScreen';

const MESSAGES = {
  errorSurface: {
    title: 'This page could not be shown',
    description: 'Something went wrong on our side.',
    retry: 'Try again',
  },
};

describe('ErrorScreen', () => {
  it('announces the failure and tries again only when the user asks for it', () => {
    const onRetry = vi.fn();
    render(
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <ErrorScreen onRetry={onRetry} />
      </NextIntlClientProvider>,
    );

    const alert = screen.getByRole('alert');

    expect(alert.contains(screen.getByRole('heading', { level: 1 }))).toBe(true);
    expect(alert.textContent).toContain(MESSAGES.errorSurface.description);
    expect(onRetry).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
