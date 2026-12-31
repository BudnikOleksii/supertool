import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { Profile } from '@supertool/entities/src/session/model/profile';

import type { AppShellSection } from './AppShellSection';
import type { ToolConfig } from './tool-config';

import { AppFrame } from './AppFrame';

vi.mock('./AppShellSection', () => ({
  AppShellSection: ({
    tools,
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
      <ul>
        {tools.map(({ id, url, isCurrent }) => (
          <li key={id}>{`${id} ${url} ${isCurrent}`}</li>
        ))}
      </ul>
      {landingFooter}
    </>
  ),
}));

const TOOL: ToolConfig = {
  id: 'money-tracker',
  nameKey: 'appFrame.tools.moneyTracker',
  navItemList: [{ href: '/dashboard', labelKey: 'dashboard' }],
  hasOnboarding: true,
  hasSettings: true,
};

const TOOL_URL_MAP = {
  'money-tracker': 'http://money.test',
  'health-and-food': 'http://food.test',
};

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

const renderFrame = (profile: Profile | null, tool = TOOL) => {
  render(
    <AppFrame
      tool={tool}
      toolUrlMap={TOOL_URL_MAP}
      profile={profile}
      landingFooter={LANDING_FOOTER}
    >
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

  it('gives the name of a user in the middle of the onboarding to a tool without one', () => {
    const frame = renderFrame(
      { ...PROFILE, onboardingCompleted: false },
      { ...TOOL, hasOnboarding: false },
    );

    expect(frame).toMatchObject({ signedIn: 'true', user: 'Ann' });
  });

  it('lists every tool with its address and marks the open one', () => {
    renderFrame(PROFILE, { ...TOOL, id: 'health-and-food' });

    expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'money-tracker http://money.test false',
      'health-and-food http://food.test true',
    ]);
  });
});
