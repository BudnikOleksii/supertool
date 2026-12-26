import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ROUTES } from '@supertool/config/src/routes/routes';

import { CtaSection } from './CtaSection';

vi.mock('next-intl', () => ({
  useTranslations: (namespace: string) => (key: string) => `${namespace}.${key}`,
}));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const NAMESPACE = 'landingSurface.content.cta';

describe('CtaSection', () => {
  it('renders the closing CTA band with sign-up and sign-in actions', () => {
    render(<CtaSection />);

    const getStarted = screen.getByRole('link', { name: `${NAMESPACE}.getStarted` });
    const signIn = screen.getByRole('link', { name: `${NAMESPACE}.signIn` });

    expect(getStarted.getAttribute('href')).toBe(ROUTES.signUp);
    expect(signIn.getAttribute('href')).toBe(ROUTES.signIn);
  });
});
