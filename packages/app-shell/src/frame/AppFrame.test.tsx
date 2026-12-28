import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Profile } from '@supertool/entities/src/session/model/profile';
import type { NavItem } from '@supertool/widgets/src/app-frame/ui/nav-item';

import type { AppShellSection } from './AppShellSection';

import { AppFrame } from './AppFrame';

vi.mock('./AppShellSection', () => ({
  AppShellSection: ({
    isSignedIn,
    userName,
    navItemList,
    landingFooter,
    children,
  }: ComponentProps<typeof AppShellSection>) => (
    <>
      <main data-signed-in={isSignedIn} data-user={userName ?? 'nobody'}>
        {navItemList.map(({ href }) => href)}
        {children}
      </main>
      {landingFooter}
    </>
  ),
}));

const NAV_ITEM_FIXTURE_LIST: NavItem[] = [{ href: '/dashboard', labelKey: 'dashboard' }];

const LANDING_FOOTER = <footer>Footer of the landing page</footer>;

const PROFILE: Profile = {
  id: 'user-id',
  email: 'ann@example.com',
  name: 'Ann',
  role: 'user',
  locale: 'en',
  defaultCurrency: 'UAH',
  onboardingCompleted: true,
};

const renderFrame = (profile: Profile | null) => {
  render(
    <AppFrame profile={profile} navItemList={NAV_ITEM_FIXTURE_LIST} landingFooter={LANDING_FOOTER}>
      content
    </AppFrame>,
  );

  const { dataset, textContent } = screen.getByRole('main');

  return { ...dataset, textContent, hasFooter: screen.queryByRole('contentinfo') !== null };
};

describe('AppFrame', () => {
  it.each([
    {
      name: 'a visitor, with the footer of the landing page',
      profile: null,
      expected: { signedIn: 'false', user: 'nobody', hasFooter: true },
    },
    {
      name: 'a user in the middle of the onboarding, without a name and a footer',
      profile: { ...PROFILE, onboardingCompleted: false },
      expected: { signedIn: 'true', user: 'nobody', hasFooter: false },
    },
    {
      name: 'a user who finished the onboarding, with the name and without a footer',
      profile: PROFILE,
      expected: { signedIn: 'true', user: 'Ann', hasFooter: false },
    },
  ])('prepares the frame for $name', ({ profile, expected }) => {
    expect(renderFrame(profile)).toEqual({ ...expected, textContent: '/dashboardcontent' });
  });
});
