import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ROUTES } from '@supertool/config/src/routes/routes';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import { redirect } from '@supertool/lib/src/i18n-navigation/navigation';

import { fetchProfile } from '../../actions/fetch-profile';
import HomePage from './page';

vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: async () => (key: string) => key,
}));

vi.mock('../../actions/fetch-profile', () => ({
  fetchProfile: vi.fn(),
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  redirect: vi.fn(),
}));

vi.mock('./components/landing/landing-page/LandingPage', () => ({
  LandingPage: () => <div data-testid="landing-page" />,
}));

const fetchProfileMock = vi.mocked(fetchProfile);
const redirectMock = vi.mocked(redirect);

const LOCALE = 'en';
const PROPS = { params: Promise.resolve({ locale: LOCALE }) };

const MOCK_PROFILE = { id: 'user-1', onboardingCompleted: true } as unknown as UserResponseDto;

const renderHomePage = HomePage;

describe('HomePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects authenticated visitors to the dashboard', async () => {
    fetchProfileMock.mockResolvedValue(MOCK_PROFILE);

    await renderHomePage(PROPS);

    expect(redirectMock).toHaveBeenCalledWith({ href: ROUTES.dashboard, locale: LOCALE });
  });

  it('renders the landing page for unauthenticated visitors', async () => {
    fetchProfileMock.mockResolvedValue(null);

    render(await renderHomePage(PROPS));

    expect(screen.getByTestId('landing-page')).toBeTruthy();
    expect(redirectMock).not.toHaveBeenCalled();
  });
});
