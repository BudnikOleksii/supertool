import type { FC } from 'react';

import { render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useThemeRadio } from './use-theme-radio';

const { themeState } = vi.hoisted(() => ({
  themeState: { current: undefined as string | undefined },
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: themeState.current, setTheme: vi.fn() }),
}));

const SelectedTheme: FC = () => {
  const { selectedTheme } = useThemeRadio();

  return <output>{selectedTheme}</output>;
};

afterEach(() => {
  vi.restoreAllMocks();
  themeState.current = undefined;
});

describe('useThemeRadio', () => {
  it('hydrates with the system theme and then selects the stored theme', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const onRecoverableError = vi.fn();
    const container = document.createElement('div');
    container.innerHTML = renderToString(<SelectedTheme />);

    expect(container.textContent).toBe('system');

    themeState.current = 'dark';
    render(<SelectedTheme />, { container, hydrate: true, onRecoverableError });

    expect(container.textContent).toBe('dark');
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });
});
