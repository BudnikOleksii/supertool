import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { LocaleSwitcher } from './LocaleSwitcher';

const TEST_MESSAGES = {
  appFrame: {
    localeSwitcher: { label: 'Language', en: 'English', uk: 'Українська' },
  },
};

const renderLocaleSwitcher = (onLocaleChange = vi.fn()) => {
  render(
    <NextIntlClientProvider locale="en" messages={TEST_MESSAGES}>
      <LocaleSwitcher onLocaleChange={onLocaleChange} />
    </NextIntlClientProvider>,
  );
};

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = vi.fn();
  globalThis.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
  globalThis.HTMLElement.prototype.releasePointerCapture = vi.fn();
});

describe('LocaleSwitcher', () => {
  it('shows the current locale', () => {
    renderLocaleSwitcher();

    expect(screen.getByRole('combobox', { name: 'Language' }).textContent).toContain('English');
  });

  it('reports the chosen locale', () => {
    const onLocaleChange = vi.fn();
    renderLocaleSwitcher(onLocaleChange);

    fireEvent.click(screen.getByRole('combobox', { name: 'Language' }));
    const option = screen.getByRole('option', { name: 'Українська' });
    fireEvent.pointerDown(option);
    fireEvent.click(option);

    expect(onLocaleChange).toHaveBeenCalledExactlyOnceWith('uk');
  });
});
