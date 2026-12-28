import type { AnchorHTMLAttributes } from 'react';

import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { ROUTES } from '@supertool/config/src/routes/routes';

import { LandingFooter } from './LandingFooter';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
}));

const MESSAGES = {
  landingSurface: {
    content: {
      footer: {
        tagline: 'Your private companion.',
        copyright: '© {year} Money Tracker.',
        signIn: 'Sign in',
        signUp: 'Sign up',
      },
    },
  },
};

const NOW = new Date('2024-07-01T12:00:00Z');

const renderFooter = () => {
  render(
    <NextIntlClientProvider locale="en" messages={MESSAGES} now={NOW} timeZone="UTC">
      <LandingFooter />
    </NextIntlClientProvider>,
  );

  return within(screen.getByRole('contentinfo'));
};

describe('LandingFooter', () => {
  it('shows the tagline and the copyright of the current year', () => {
    const footer = renderFooter();

    expect(footer.getByText('Your private companion.')).toBeTruthy();
    expect(footer.getByText('© 2024 Money Tracker.')).toBeTruthy();
  });

  it('leads to the sign-in and to the sign-up', () => {
    const footer = renderFooter();

    expect(footer.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe(ROUTES.signIn);
    expect(footer.getByRole('link', { name: 'Sign up' }).getAttribute('href')).toBe(ROUTES.signUp);
  });
});
