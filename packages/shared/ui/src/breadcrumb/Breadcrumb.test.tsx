import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from './Breadcrumb';

const HIDDEN_SELECTOR = '[aria-hidden], [role="presentation"]';

describe('Breadcrumb', () => {
  it('renders a labelled navigation trail with links and a current page', () => {
    render(
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/">Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="/transactions">Transactions</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Details</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>,
    );

    screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(screen.getByRole('link', { name: 'Home' }).tagName).toBe('A');
    screen.getByRole('link', { name: 'Transactions' });

    const current = screen.getByText('Details');

    expect(current.getAttribute('aria-current')).toBe('page');
  });

  it('renders the consumer element when asChild is set', () => {
    render(
      <BreadcrumbLink asChild className="extra">
        <button type="button" className="own">
          Go back
        </button>
      </BreadcrumbLink>,
    );

    const link = screen.getByRole('button', { name: 'Go back' });

    expect(link.tagName).toBe('BUTTON');
    expect(link.getAttribute('data-slot')).toBe('breadcrumb-link');
    expect(link.classList.contains('extra')).toBe(true);
    expect(link.classList.contains('own')).toBe(true);
  });

  it.each([
    { name: 'the default text', props: {}, text: 'More' },
    { name: 'the text of the caller', props: { label: 'Skipped levels' }, text: 'Skipped levels' },
  ])('reads the ellipsis as $name and hides only its icon', ({ props, text }) => {
    const { container } = render(<BreadcrumbEllipsis {...props} />);
    const label = screen.getByText(text);

    expect(container.textContent).toBe(text);
    expect(label.closest(HIDDEN_SELECTOR)).toBeNull();
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
