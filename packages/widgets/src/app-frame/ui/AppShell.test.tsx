import type { AnchorHTMLAttributes } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { AppShellProps } from './AppShell';
import type { NavItem } from './nav-item';
import type { ToolLink } from './tool-link';

import { AppShell } from './AppShell';

const { router } = vi.hoisted(() => ({ router: { replace: vi.fn() } }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
  redirect: vi.fn(),
  usePathname: () => '/categories',
  useRouter: () => router,
}));

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'system', setTheme: vi.fn() }),
}));

const TEST_MESSAGES = {
  appFrame: {
    label: 'Tools',
    primaryNav: 'Primary navigation',
    labels: { dashboard: 'Dashboard', transactions: 'Transactions' },
    actions: { openMenu: 'Open menu', expand: 'Expand sidebar', collapse: 'Collapse sidebar' },
    tools: { moneyTracker: 'Money Tracker', healthAndFood: 'Health and Food' },
    userMenu: { settings: 'Settings', signOut: 'Sign out' },
    localeSwitcher: { label: 'Language', en: 'English', uk: 'Українська' },
    themeSwitcher: { label: 'Theme', light: 'Light', dark: 'Dark', system: 'System' },
  },
};

const TOOL_FIXTURE_LIST: ToolLink[] = [
  {
    id: 'money-tracker',
    nameKey: 'appFrame.tools.moneyTracker',
    url: 'http://money.test',
    isCurrent: true,
  },
  {
    id: 'health-and-food',
    nameKey: 'appFrame.tools.healthAndFood',
    url: 'http://food.test',
    isCurrent: false,
  },
];

const NAV_ITEM_FIXTURE_LIST: NavItem[] = [
  { href: '/dashboard', labelKey: 'dashboard', icon: 'list' },
  { href: '/transactions', labelKey: 'transactions', icon: 'list' },
];

const SHELL_CHILDREN = <p>Tool content</p>;
const SHELL_FOOTER = <footer>Footer content</footer>;

const queryBackdrop = () => document.querySelector('div[aria-hidden="true"]');

const openDrawer = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
};

interface RenderOptions {
  navItemList?: NavItem[];
  onLocaleChange?: AppShellProps['onLocaleChange'];
  footer?: AppShellProps['footer'];
}

const renderAppShell = (
  userName?: string,
  { navItemList = NAV_ITEM_FIXTURE_LIST, onLocaleChange = vi.fn(), footer }: RenderOptions = {},
) => {
  render(
    <NextIntlClientProvider locale="en" messages={TEST_MESSAGES}>
      <AppShell
        tools={TOOL_FIXTURE_LIST}
        navItemList={navItemList}
        userName={userName}
        footer={footer}
        onLocaleChange={onLocaleChange}
        onOpenSettings={vi.fn()}
        onSignOut={vi.fn()}
      >
        {SHELL_CHILDREN}
      </AppShell>
    </NextIntlClientProvider>,
  );
};

describe('AppShell', () => {
  it('renders the sidebar shell for a signed-in user', () => {
    renderAppShell('Oleksii');

    expect(screen.getByRole('link', { name: 'Money Tracker' })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Open menu' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Oleksii' })).toBeDefined();
  });

  it('renders the chrome-light header (with switchers) when signed out', () => {
    renderAppShell();

    expect(screen.getByRole('link', { name: 'Money Tracker' })).toBeDefined();
    expect(screen.getByRole('combobox', { name: 'Theme' })).toBeDefined();
    expect(screen.getByRole('combobox', { name: 'Language' })).toBeDefined();
  });

  it('omits the sidebar, hamburger and user menu when signed out', () => {
    renderAppShell();

    expect(screen.queryByRole('button', { name: 'Open menu' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Oleksii' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).toBeNull();
  });

  it('renders children inside the main landmark', () => {
    renderAppShell('Oleksii');

    expect(screen.getByRole('main').textContent).toBe('Tool content');
  });

  it('opens the mobile drawer with a backdrop from the hamburger', () => {
    renderAppShell('Oleksii');

    expect(queryBackdrop()).toBeNull();
    openDrawer();

    expect(queryBackdrop()).not.toBeNull();
  });

  it('closes the mobile drawer when the backdrop is clicked', () => {
    renderAppShell('Oleksii');

    openDrawer();
    const backdrop = queryBackdrop();

    if (backdrop === null) {
      throw new Error('Drawer backdrop not found');
    }

    fireEvent.click(backdrop);

    expect(queryBackdrop()).toBeNull();
  });

  it('closes the mobile drawer on Escape', () => {
    renderAppShell('Oleksii');

    openDrawer();
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(queryBackdrop()).toBeNull();
  });

  it('closes the mobile drawer when a destination is selected', () => {
    renderAppShell('Oleksii');

    openDrawer();
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));

    expect(queryBackdrop()).toBeNull();
  });

  it('exposes the open mobile drawer as a modal dialog and locks body scroll', () => {
    renderAppShell('Oleksii');

    openDrawer();

    const dialog = screen.getByRole('dialog', { name: 'Primary navigation' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('restores body scroll when the mobile drawer closes', () => {
    renderAppShell('Oleksii');

    openDrawer();
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(document.body.style.overflow).toBe('');
  });
});

describe('AppShell: the footer', () => {
  it('renders the footer of the plain frame after the main landmark, not in it', () => {
    renderAppShell(undefined, { footer: SHELL_FOOTER });

    const main = screen.getByRole('main');
    const footer = screen.getByRole('contentinfo');

    expect(main.textContent).toBe('Tool content');
    expect(main.contains(footer)).toBe(false);
    expect(main.compareDocumentPosition(footer)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('ends the plain frame with the main landmark when there is no footer', () => {
    renderAppShell();

    expect(screen.getByRole('main').nextElementSibling).toBeNull();
  });

  it('renders no footer for a signed-in user', () => {
    renderAppShell('Oleksii', { footer: SHELL_FOOTER });

    expect(screen.queryByRole('contentinfo')).toBeNull();
  });
});

const prepareSaving = () => {
  const finishList: (() => void)[] = [];
  const promise = new Promise<void>((resolve) => {
    finishList.push(resolve);
  });

  return {
    promise,
    finish: () => {
      finishList.forEach((finish) => {
        finish();
      });
    },
  };
};

const stubDesktopQuery = () => {
  const desktopQuery = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => desktopQuery);

  return {
    widenToDesktop: () => {
      act(() => {
        desktopQuery.matches = true;
        desktopQuery.dispatchEvent(new Event('change'));
      });
    },
  };
};

describe('AppShell: the keyboard in the mobile drawer', () => {
  it('moves the focus into the drawer and back to the menu button', () => {
    renderAppShell('Oleksii');
    const menuButton = screen.getByRole('button', { name: 'Open menu' });
    menuButton.focus();

    openDrawer();
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Money Tracker' }));

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).toBe(menuButton);
  });

  it('keeps Tab and Shift+Tab inside the drawer', () => {
    renderAppShell('Oleksii');
    openDrawer();
    const firstElement = screen.getByRole('link', { name: 'Money Tracker' });
    const lastElement = screen.getByRole('button', { name: 'Collapse sidebar' });

    fireEvent.keyDown(firstElement, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastElement);

    fireEvent.keyDown(lastElement, { key: 'Tab' });
    expect(document.activeElement).toBe(firstElement);
  });
});

describe('AppShell: a window that grows to the desktop width', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('closes the mobile drawer', () => {
    const { widenToDesktop } = stubDesktopQuery();
    renderAppShell('Oleksii');
    openDrawer();

    widenToDesktop();

    expect(queryBackdrop()).toBeNull();
  });
});

const selectLocaleInHeader = () => {
  fireEvent.click(screen.getByRole('combobox', { name: 'Language' }));
  const option = screen.getByRole('option', { name: 'Українська' });
  fireEvent.pointerDown(option);
  fireEvent.click(option);
};

const selectLocaleInUserMenu = () => {
  fireEvent.keyDown(screen.getByRole('button', { name: 'Oleksii' }), { key: 'ArrowDown' });
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Українська' }));
};

describe('AppShell: the locale switch', () => {
  beforeAll(() => {
    globalThis.HTMLElement.prototype.scrollIntoView = () => {};
    globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
    globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
  });

  afterEach(() => {
    router.replace.mockReset();
    globalThis.history.replaceState(null, '', '/');
  });

  it.each([
    { place: 'the header', userName: undefined, selectLocale: selectLocaleInHeader },
    { place: 'the user menu', userName: 'Oleksii', selectLocale: selectLocaleInUserMenu },
  ])(
    'saves the locale from $place, then opens the same page in it',
    async ({ userName, selectLocale }) => {
      const saving = prepareSaving();
      const onLocaleChange = vi.fn(() => saving.promise);
      renderAppShell(userName, { onLocaleChange });

      selectLocale();

      expect(onLocaleChange).toHaveBeenCalledExactlyOnceWith('uk');
      expect(router.replace).not.toHaveBeenCalled();

      saving.finish();

      await waitFor(() => {
        expect(router.replace).toHaveBeenCalledExactlyOnceWith('/categories', { locale: 'uk' });
      });
    },
  );

  it.each([
    { place: 'the header', userName: undefined, selectLocale: selectLocaleInHeader },
    { place: 'the user menu', userName: 'Oleksii', selectLocale: selectLocaleInUserMenu },
  ])('keeps the query of the address for the locale from $place', async (testCase) => {
    globalThis.history.replaceState(null, '', '/categories?period=2024-03&type=expense');
    renderAppShell(testCase.userName);

    testCase.selectLocale();

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledExactlyOnceWith(
        '/categories?period=2024-03&type=expense',
        { locale: 'uk' },
      );
    });
  });

  it.each([
    { place: 'the header', userName: undefined, selectLocale: selectLocaleInHeader },
    { place: 'the user menu', userName: 'Oleksii', selectLocale: selectLocaleInUserMenu },
  ])(
    'opens the page in the locale from $place when it could not be saved',
    async ({ userName, selectLocale }) => {
      const onLocaleChange = vi.fn().mockRejectedValue(new Error('Failed to fetch'));
      renderAppShell(userName, { onLocaleChange });

      selectLocale();

      await waitFor(() => {
        expect(router.replace).toHaveBeenCalledExactlyOnceWith('/categories', { locale: 'uk' });
      });
    },
  );
});
