import type { AnchorHTMLAttributes } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import { LandingScreen } from './LandingScreen';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props} />,
}));

const prepareAdvantage = (title: string) => ({ title, description: `${title}: description` });

const prepareReview = (name: string) => ({ name, role: `${name}: role`, quote: `${name}: quote` });

const prepareQuestion = (question: string) => ({ question, answer: `${question} Yes.` });

const MESSAGES = {
  landingSurface: {
    content: {
      hero: {
        title: 'See where your money goes',
        subtitle: 'Record income and expenses.',
        getStarted: 'Get started',
        signIn: 'Sign in',
        learnMore: 'Learn more',
      },
      advantages: {
        title: 'Everything you need',
        items: {
          tracking: prepareAdvantage('Tracking'),
          import: prepareAdvantage('Import'),
          insights: prepareAdvantage('Insights'),
          categories: prepareAdvantage('Categories'),
        },
      },
      reviews: {
        title: 'Loved by people',
        items: {
          review1: prepareReview('Olena'),
          review2: prepareReview('Marko'),
          review3: prepareReview('Sofia'),
        },
      },
      faq: {
        title: 'Frequently asked questions',
        items: {
          q1: prepareQuestion('Is it free?'),
          q2: prepareQuestion('Is it private?'),
          q3: prepareQuestion('Can I import?'),
          q4: prepareQuestion('Can I organize?'),
          q5: prepareQuestion('Can I change the language?'),
        },
      },
      cta: {
        title: 'Ready to take control?',
        subtitle: 'Start in minutes.',
        getStarted: 'Create an account',
        signIn: 'I have an account',
      },
      footer: {
        tagline: 'Your private companion.',
        copyright: '© {year} Money Tracker.',
        signIn: 'Sign in below',
        signUp: 'Sign up below',
      },
    },
  },
};

const NOW = new Date('2024-07-01T12:00:00Z');

const renderScreen = (): void => {
  render(
    <NextIntlClientProvider locale="en" messages={MESSAGES} now={NOW} timeZone="UTC">
      <LandingScreen />
    </NextIntlClientProvider>,
  );
};

describe('LandingScreen', () => {
  it('shows its sections from the headline to the footer', () => {
    renderScreen();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('See where your money goes');
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual([
      'Everything you need',
      'Loved by people',
      'Frequently asked questions',
      'Ready to take control?',
    ]);
    expect(document.body.textContent).toMatch(/Start in minutes\..*© 2024 Money Tracker\./u);
  });

  it('leads "Learn more" to the advantages', () => {
    renderScreen();

    const { hash } = new URL(
      screen.getByRole<HTMLAnchorElement>('link', { name: 'Learn more' }).href,
    );

    expect(document.querySelector(hash)?.textContent).toContain('Everything you need');
  });

  it('opens the answer to a question', () => {
    renderScreen();

    fireEvent.click(screen.getByRole('button', { name: 'Is it free?' }));

    expect(screen.getByText('Is it free? Yes.')).toBeTruthy();
  });
});
