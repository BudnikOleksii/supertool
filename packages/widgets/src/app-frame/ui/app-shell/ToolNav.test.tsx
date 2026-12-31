import type { AnchorHTMLAttributes } from 'react';

import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';

import type { ToolLink } from '../tool-link';

import { ToolNav } from './ToolNav';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: (props: AnchorHTMLAttributes<HTMLAnchorElement>) => <a data-client-link {...props} />,
}));

const MESSAGES = {
  appFrame: {
    label: 'Tools',
    tools: { moneyTracker: 'Money Tracker', healthAndFood: 'Health and Food' },
  },
};

const TOOL_LINK_LIST: ToolLink[] = [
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

const renderToolNav = (locale: string): void => {
  render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES}>
      <ToolNav tools={TOOL_LINK_LIST} />
    </NextIntlClientProvider>,
  );
};

describe('ToolNav', () => {
  it.each([
    { locale: 'en', href: 'http://food.test/en' },
    { locale: 'uk', href: 'http://food.test/uk' },
  ])('opens the other tool in the same tab and in $locale', ({ locale, href }) => {
    renderToolNav(locale);

    const link = screen.getByRole('link', { name: 'Health and Food' });

    expect(link.getAttribute('href')).toBe(href);
    expect(link.getAttribute('target')).toBeNull();
    expect(link.dataset.clientLink).toBeUndefined();
  });

  it('marks the open tool only and leads to its start inside the app', () => {
    renderToolNav('en');

    const link = screen.getByRole('link', { current: true });

    expect(link.textContent).toBe('Money Tracker');
    expect(link.getAttribute('href')).toBe('/');
    expect(link.dataset.clientLink).toBeDefined();
  });
});
