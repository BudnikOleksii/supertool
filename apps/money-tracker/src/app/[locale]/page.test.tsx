import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROUTES } from '@supertool/config/src/routes/routes';
import { fetchProfile } from '@supertool/entities/src/session/api/fetch-profile';
import type { Profile } from '@supertool/entities/src/session/model/profile';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import HomePage from './page';

vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: async () => (key: string) => key,
}));

vi.mock('@supertool/app-shell/src/composition/get-server-ports', async () => {
  const { createFakeServerPorts } =
    await import('@supertool/port-fakes/src/create-fake-server-ports');

  return { getServerPorts: async () => createFakeServerPorts() };
});

vi.mock('@supertool/entities/src/session/api/fetch-profile', () => ({
  fetchProfile: vi.fn(),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  redirect: vi.fn(),
}));

vi.mock('@supertool/surfaces/src/landing/ui/LandingScreen', () => ({
  LandingScreen: () => <div data-testid="landing-page" />,
}));

const fetchProfileMock = vi.mocked(fetchProfile);
const redirectMock = vi.mocked(redirect);

const LOCALE = 'en';
const PROPS = { params: Promise.resolve({ locale: LOCALE }) };

const MOCK_PROFILE = { id: 'user-1', onboardingCompleted: true } as unknown as Profile;

const REDIRECT_ERROR = new Error('NEXT_REDIRECT');

const renderHomePage = HomePage;

describe('HomePage', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('redirects authenticated visitors to the dashboard and renders nothing', async () => {
    fetchProfileMock.mockResolvedValue(MOCK_PROFILE);
    redirectMock.mockImplementation(() => {
      throw REDIRECT_ERROR;
    });

    await expect(renderHomePage(PROPS)).rejects.toBe(REDIRECT_ERROR);

    expect(redirectMock).toHaveBeenCalledExactlyOnceWith({
      href: ROUTES.dashboard,
      locale: LOCALE,
    });
  });

  it('renders the landing page for unauthenticated visitors', async () => {
    fetchProfileMock.mockResolvedValue(null);

    render(await renderHomePage(PROPS));

    expect(screen.getByTestId('landing-page')).toBeTruthy();
    expect(redirectMock).not.toHaveBeenCalled();
  });
});
