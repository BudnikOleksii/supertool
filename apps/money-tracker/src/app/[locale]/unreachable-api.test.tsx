import type { PropsWithChildren, ReactElement } from 'react';

import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import localeLayout from './layout';
import homePage from './page';

const { redirect, report } = vi.hoisted(() => ({ redirect: vi.fn(), report: vi.fn() }));

vi.mock('server-only', () => ({}));

vi.mock('next/headers', () => ({
  cookies: async () => ({ toString: () => 'better-auth.session_token=abc' }),
}));

vi.mock('next/font/google', () => ({ Montserrat: () => ({ variable: 'montserrat' }) }));

vi.mock('next-intl', () => ({
  NextIntlClientProvider: ({ children }: PropsWithChildren) => children,
}));

vi.mock('next-intl/server', () => ({ setRequestLocale: vi.fn(), getTranslations: vi.fn() }));

vi.mock('next-intl/navigation', () => ({ createNavigation: () => ({ redirect }) }));

vi.mock('@supertool/app-shell/src/composition/create-error-reporter', () => ({
  createErrorReporter: () => ({ report }),
}));

vi.mock('@supertool/app-shell/src/frame/AppShellSection', () => ({
  AppShellSection: ({ children, userName }: PropsWithChildren<{ userName?: string }>) => (
    <main data-user={userName ?? 'nobody'}>{children}</main>
  ),
}));

vi.mock('@supertool/surfaces/src/landing/ui/LandingScreen', () => ({
  LandingScreen: () => <h1>landing</h1>,
}));

const CLOSED_PORT_URL = 'http://127.0.0.1:1';
const params = Promise.resolve({ locale: 'en' });

describe('public pages with the API unreachable', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', CLOSED_PORT_URL);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('renders the landing inside the layout for a visitor whose profile cannot be read', async () => {
    const page = (await homePage({ params })) as ReactElement;
    const layout = (await localeLayout({ params, children: page })) as ReactElement;

    expect(renderToStaticMarkup(layout)).toContain(
      '<main data-user="nobody"><h1>landing</h1></main>',
    );
    expect(redirect).not.toHaveBeenCalled();
  });

  it('reports the failure without the cookies of the visitor', async () => {
    await homePage({ params });

    const { calls } = report.mock;

    expect(calls).toEqual([
      [
        expect.objectContaining({ code: 'UNKNOWN' }),
        { scope: 'backend-api', method: 'GET', path: '/api/v1/users/me' },
      ],
    ]);
    expect(JSON.stringify(calls)).not.toContain('session_token');
  });
});
