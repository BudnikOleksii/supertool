import type { FC, PropsWithChildren } from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthGateway } from '@supertool/core/src/ports/auth-gateway';
import { PortsContext } from '@supertool/lib/src/ports-context/ports-context';
import { createFakeClientPorts } from '@supertool/port-fakes/src/create-fake-client-ports';
import type { AppShellProps } from '@supertool/widgets/src/app-frame/ui/AppShell';
import type { NavItem } from '@supertool/widgets/src/app-frame/ui/nav-item';

import { AppShellSection } from './AppShellSection';

const { router, updateLocale, usePathname } = vi.hoisted(() => ({
  router: { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() },
  updateLocale: vi.fn(),
  usePathname: vi.fn(() => '/'),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  usePathname,
  useRouter: () => router,
}));

vi.mock('@supertool/widgets/src/app-frame/ui/AppShell', () => ({
  AppShell: ({ footer, onLocaleChange, onOpenSettings, onSignOut }: AppShellProps) => (
    <>
      <button type="button" onClick={onSignOut}>
        sign out
      </button>
      {onOpenSettings !== undefined && (
        <button type="button" onClick={onOpenSettings}>
          open the settings
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          void onLocaleChange('uk');
        }}
      >
        switch to Ukrainian
      </button>
      {footer}
    </>
  ),
}));

vi.mock('../server-actions/profile', () => ({ updateLocale }));

const signOut = vi.fn<AuthGateway['signOut']>();

const LANDING_FOOTER = <footer>Footer of the landing page</footer>;

const NAV_ITEM_FIXTURE_LIST: NavItem[] = [{ href: '/dashboard', labelKey: 'dashboard' }];

const PORTS = createFakeClientPorts({ auth: { signOut } });

const PortsWrapper: FC<PropsWithChildren> = ({ children }) => (
  <PortsContext value={PORTS}>{children}</PortsContext>
);

describe('AppShellSection', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('signs out through the auth port, then goes to sign-in and refreshes', async () => {
    signOut.mockResolvedValue(undefined);
    render(
      <AppShellSection
        tools={[]}
        hasSettings
        navItemList={NAV_ITEM_FIXTURE_LIST}
        isSignedIn
        userName="Ada"
      />,
      {
        wrapper: PortsWrapper,
      },
    );

    fireEvent.click(screen.getByRole('button', { name: 'sign out' }));

    expect(signOut).toHaveBeenCalledOnce();
    expect(router.replace).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledExactlyOnceWith('/sign-in');
    });
    expect(router.refresh).toHaveBeenCalledOnce();
  });

  it('opens the settings page', () => {
    render(
      <AppShellSection
        tools={[]}
        hasSettings
        navItemList={NAV_ITEM_FIXTURE_LIST}
        isSignedIn
        userName="Ada"
      />,
      {
        wrapper: PortsWrapper,
      },
    );

    fireEvent.click(screen.getByRole('button', { name: 'open the settings' }));

    expect(router.push).toHaveBeenCalledExactlyOnceWith('/settings');
  });

  it('offers no settings in a tool without a settings page', () => {
    render(
      <AppShellSection
        tools={[]}
        hasSettings={false}
        navItemList={NAV_ITEM_FIXTURE_LIST}
        isSignedIn
        userName="Ada"
      />,
      { wrapper: PortsWrapper },
    );

    expect(screen.queryByRole('button', { name: 'open the settings' })).toBeNull();
  });

  it('saves the chosen locale of a signed-in user who has not finished the onboarding', () => {
    render(
      <AppShellSection tools={[]} hasSettings navItemList={NAV_ITEM_FIXTURE_LIST} isSignedIn />,
      {
        wrapper: PortsWrapper,
      },
    );

    fireEvent.click(screen.getByRole('button', { name: 'switch to Ukrainian' }));

    expect(updateLocale).toHaveBeenCalledExactlyOnceWith('uk');
  });

  it('sends no request for the chosen locale of a visitor', () => {
    render(
      <AppShellSection
        tools={[]}
        hasSettings
        navItemList={NAV_ITEM_FIXTURE_LIST}
        isSignedIn={false}
      />,
      {
        wrapper: PortsWrapper,
      },
    );

    fireEvent.click(screen.getByRole('button', { name: 'switch to Ukrainian' }));

    expect(updateLocale).not.toHaveBeenCalled();
  });

  it('shows the footer of the landing page on the landing page', () => {
    usePathname.mockReturnValue('/');
    render(
      <AppShellSection
        tools={[]}
        hasSettings
        navItemList={NAV_ITEM_FIXTURE_LIST}
        isSignedIn={false}
        landingFooter={LANDING_FOOTER}
      />,
      {
        wrapper: PortsWrapper,
      },
    );

    expect(screen.getByRole('contentinfo')).toBeDefined();
  });

  it('drops the footer of the landing page when the visitor goes to the sign-in', () => {
    usePathname.mockReturnValue('/sign-in');
    render(
      <AppShellSection
        tools={[]}
        hasSettings
        navItemList={NAV_ITEM_FIXTURE_LIST}
        isSignedIn={false}
        landingFooter={LANDING_FOOTER}
      />,
      {
        wrapper: PortsWrapper,
      },
    );

    expect(screen.queryByRole('contentinfo')).toBeNull();
  });
});
