import { fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeSwitcher } from './ThemeSwitcher';
import styles from './ThemeSwitcher.module.scss';

const { setThemeMock, themeState } = vi.hoisted(() => ({
  setThemeMock: vi.fn(),
  themeState: { current: 'light' as string | undefined },
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: themeState.current, setTheme: setThemeMock }),
}));

const TEST_MESSAGES = {
  navigation: {
    themeSwitcher: { label: 'Theme', light: 'Light', dark: 'Dark', system: 'System' },
  },
};

const buildThemeSwitcherTree = () => (
  <NextIntlClientProvider locale="en" messages={TEST_MESSAGES}>
    <ThemeSwitcher />
  </NextIntlClientProvider>
);

const renderThemeSwitcher = () => {
  render(buildThemeSwitcherTree());
};

const hydrateThemeSwitcher = (storedTheme: string) => {
  const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  const onRecoverableError = vi.fn();
  const container = document.createElement('div');
  themeState.current = undefined;
  container.innerHTML = renderToString(buildThemeSwitcherTree());
  const serverPlaceholder = container.querySelector(`.${styles.placeholder}`);

  themeState.current = storedTheme;
  render(buildThemeSwitcherTree(), { container, hydrate: true, onRecoverableError });

  return { consoleErrorSpy, container, onRecoverableError, serverPlaceholder };
};

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = vi.fn();
  globalThis.HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
  globalThis.HTMLElement.prototype.releasePointerCapture = vi.fn();
});

beforeEach(() => {
  setThemeMock.mockClear();
  themeState.current = 'light';
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ThemeSwitcher', () => {
  it('shows the current theme after mount', () => {
    renderThemeSwitcher();

    expect(screen.getByRole('combobox', { name: 'Theme' }).textContent).toContain('Light');
  });

  it('switches the theme through next-themes', () => {
    renderThemeSwitcher();

    fireEvent.click(screen.getByRole('combobox', { name: 'Theme' }));
    const option = screen.getByRole('option', { name: 'Dark' });
    fireEvent.pointerDown(option);
    fireEvent.click(option);

    expect(setThemeMock).toHaveBeenCalledWith('dark');
  });

  it('falls back to the system option when the stored theme is not a known option', () => {
    themeState.current = 'neon';

    renderThemeSwitcher();

    expect(screen.getByRole('combobox', { name: 'Theme' }).textContent).toContain('System');
  });

  it('offers the system preference option', () => {
    renderThemeSwitcher();

    fireEvent.click(screen.getByRole('combobox', { name: 'Theme' }));
    const option = screen.getByRole('option', { name: 'System' });
    fireEvent.pointerDown(option);
    fireEvent.click(option);

    expect(setThemeMock).toHaveBeenCalledWith('system');
  });

  it('hydrates the hidden placeholder and then shows the stored theme', () => {
    const { consoleErrorSpy, container, onRecoverableError, serverPlaceholder } =
      hydrateThemeSwitcher('dark');

    expect(serverPlaceholder).not.toBeNull();
    expect(container.querySelector(`.${styles.placeholder}`)).toBeNull();
    expect(within(container).getByRole('combobox', { name: 'Theme' }).textContent).toContain(
      'Dark',
    );
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
