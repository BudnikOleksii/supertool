import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';
import type { ClientPorts } from '@supertool/core/src/ports/registry';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';

import { AppShellSection } from './AppShellSection';

const { router } = vi.hoisted(() => ({
  router: { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() },
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ useRouter: () => router }));

vi.mock('@supertool/shell/src/components/app-shell/AppShell', () => ({
  AppShell: ({ onSignOut }: { onSignOut: () => void }) => (
    <button type="button" onClick={onSignOut}>
      sign out
    </button>
  ),
}));

vi.mock('../../actions/update-locale', () => ({ updateLocale: vi.fn() }));

const signOut = vi.fn<AuthGateway['signOut']>();

const PORTS: ClientPorts = {
  auth: { signIn: vi.fn(), signUp: vi.fn(), changePassword: vi.fn(), signOut },
};

const PortsWrapper: FC<PropsWithChildren> = ({ children }) => (
  <PortsContext value={PORTS}>{children}</PortsContext>
);

describe('AppShellSection', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('signs out through the auth port, then goes to sign-in and refreshes', async () => {
    signOut.mockResolvedValue(undefined);
    render(<AppShellSection userName="Ada" />, { wrapper: PortsWrapper });

    fireEvent.click(screen.getByRole('button', { name: 'sign out' }));

    expect(signOut).toHaveBeenCalledOnce();
    expect(router.replace).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledExactlyOnceWith('/sign-in');
    });
    expect(router.refresh).toHaveBeenCalledOnce();
  });
});
