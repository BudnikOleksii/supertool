import type { ComponentProps } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';

import { SignUpScreen } from './SignUpScreen';
import { TestMessages } from './test-support/TestMessages';

const { signUp, replace, refresh } = vi.hoisted(() => ({
  signUp: vi.fn<AuthGateway['signUp']>(),
  replace: vi.fn<(href: string) => void>(),
  refresh: vi.fn<() => void>(),
}));

vi.mock('@supertool/lib/src/ports-context/ports-context', async () => {
  const { createFakeClientPorts } =
    await import('@supertool/port-fakes/src/create-fake-client-ports');
  const ports = createFakeClientPorts({ auth: { signUp } });

  return { usePorts: () => ports };
});

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
  useRouter: () => ({ replace, refresh }),
}));

const renderScreen = (): void => {
  render(<SignUpScreen successPath="/start" />, { wrapper: TestMessages });
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('SignUpScreen', () => {
  it('shows the sign-up form with a link to the sign-in', () => {
    renderScreen();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Create account');
    screen.getByText('Create a new account to get started');
    screen.getByLabelText('First name');
    screen.getByRole('button', { name: 'Create my account' });
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/sign-in');
  });

  it('opens the page of its host after the account was created', async () => {
    signUp.mockResolvedValue({ ok: true });
    renderScreen();

    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ann' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ann@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'supersecret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create my account' }));

    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
    expect(replace.mock.calls).toEqual([['/start']]);
  });
});
