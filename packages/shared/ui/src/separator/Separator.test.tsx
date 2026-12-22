import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Separator } from './Separator';

describe('Separator', () => {
  it('renders a horizontal decorative separator by default', () => {
    const { container } = render(<Separator />);
    const node = container.querySelector('[data-slot="separator"]');

    expect(node?.tagName).toBe('DIV');
    expect(node?.getAttribute('data-orientation')).toBe('horizontal');
    expect(node?.getAttribute('role')).toBe('none');
    expect(node?.hasAttribute('aria-orientation')).toBe(false);
  });

  it('exposes the separator role when not decorative', () => {
    render(<Separator decorative={false} orientation="vertical" />);

    const node = screen.getByRole('separator');

    expect(node.getAttribute('data-orientation')).toBe('vertical');
    expect(node.getAttribute('aria-orientation')).toBe('vertical');
  });

  it('leaves the implicit horizontal orientation out of the accessibility tree attributes', () => {
    render(<Separator decorative={false} />);

    expect(screen.getByRole('separator').hasAttribute('aria-orientation')).toBe(false);
  });

  it('renders the consumer element when asChild is set', () => {
    const { container } = render(
      <Separator asChild className="extra">
        <hr className="own" />
      </Separator>,
    );
    const node = container.querySelector('[data-slot="separator"]');

    expect(node?.tagName).toBe('HR');
    expect(node?.getAttribute('data-orientation')).toBe('horizontal');
    expect(node?.classList.contains('extra')).toBe(true);
    expect(node?.classList.contains('own')).toBe(true);
  });
});
