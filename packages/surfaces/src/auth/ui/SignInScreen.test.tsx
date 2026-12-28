import type { ComponentProps } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';

import type { FetchLocaleAction } from './sign-in-screen/SignInFormSection';

import { SignInScreen } from './SignInScreen';
import { TestMessages } from './test-support/TestMessages';

const { signIn } = vi.hoisted(() => ({ signIn: vi.fn<AuthGateway['signIn']>() }));

vi.mock('@supertool/lib/src/ports-context/ports-context', async () => {
  const { createFakeClientPorts } =
    await import('@supertool/port-fakes/src/create-fake-client-ports');
  const ports = createFakeClientPorts({ auth: { signIn } });

  return { usePorts: () => ports };
});

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: ComponentProps<'a'>) => <a {...props} />,
}));

const fetchLocale = vi.fn<FetchLocaleAction>();
const assign = vi.fn<(url: string) => void>();

const renderScreen = (): void => {
  render(<SignInScreen fetchLocaleAction={fetchLocale} />, { wrapper: TestMessages });
};

const submitCredentials = (): void => {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'supersecret123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Open my account' }));
};

beforeEach(() => {
  vi.stubGlobal('location', { assign });
  signIn.mockResolvedValue({ ok: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe('SignInScreen', () => {
  it('shows the sign-in form with a link to the sign-up', () => {
    renderScreen();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sign in');
    screen.getByText('Sign in to your account');
    screen.getByLabelText('Email');
    screen.getByRole('button', { name: 'Open my account' });
    expect(screen.getByRole('link', { name: 'Sign up' }).getAttribute('href')).toBe('/sign-up');
  });

  it.each([
    ['the default language', 'en', '/'],
    ['another language', 'uk', '/uk'],
    ['no language', null, '/'],
    ['an unknown language', 'xx', '/'],
  ])('opens the home page of an account with %s', async (_name, locale, target) => {
    fetchLocale.mockResolvedValue(locale);
    renderScreen();
    submitCredentials();

    await waitFor(() => {
      expect(assign.mock.calls).toEqual([[target]]);
    });
  });

  it('opens the home page when the language cannot be read', async () => {
    fetchLocale.mockRejectedValue(new Error('unreachable'));
    renderScreen();
    submitCredentials();

    await waitFor(() => {
      expect(assign.mock.calls).toEqual([['/']]);
    });
  });
});
