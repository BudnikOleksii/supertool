import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ROUTES } from '@supertool/config/src/routes/routes';

import HomePage from './page';

const { fetchAnswer, redirect } = vi.hoisted(() => ({
  fetchAnswer: vi.fn<() => Promise<Response>>(),
  redirect: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({ cookies: async () => ({ toString: () => '' }) }));

vi.mock('next-intl/server', () => ({ setRequestLocale: vi.fn(), getTranslations: vi.fn() }));

vi.mock('next-intl/navigation', () => ({ createNavigation: () => ({ redirect }) }));

vi.mock('@supertool/surfaces/src/landing/ui/LandingScreen', () => ({
  LandingScreen: () => <div data-testid="landing-page" />,
}));

const LOCALE = 'en';
const PROPS = { params: Promise.resolve({ locale: LOCALE }) };

const PROFILE_BODY = { id: 'user-1', onboardingCompleted: true };

const HTTP_UNAUTHORIZED = 401;
const SIGNED_OUT_BODY = {
  statusCode: HTTP_UNAUTHORIZED,
  code: 'UNAUTHORIZED',
  message: 'No session',
};

const REDIRECT_ERROR = new Error('NEXT_REDIRECT');

const renderHomePage = HomePage;

describe('HomePage', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', 'http://api.test');
    vi.stubGlobal('fetch', fetchAnswer);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('redirects authenticated visitors to the dashboard and renders nothing', async () => {
    fetchAnswer.mockResolvedValue(Response.json(PROFILE_BODY));
    redirect.mockImplementation(() => {
      throw REDIRECT_ERROR;
    });

    await expect(renderHomePage(PROPS)).rejects.toBe(REDIRECT_ERROR);

    expect(redirect).toHaveBeenCalledExactlyOnceWith({
      href: ROUTES.dashboard,
      locale: LOCALE,
    });
  });

  it('renders the landing page for unauthenticated visitors', async () => {
    fetchAnswer.mockResolvedValue(Response.json(SIGNED_OUT_BODY, { status: HTTP_UNAUTHORIZED }));

    render(await renderHomePage(PROPS));

    expect(screen.getByTestId('landing-page')).toBeTruthy();
    expect(redirect).not.toHaveBeenCalled();
  });
});
