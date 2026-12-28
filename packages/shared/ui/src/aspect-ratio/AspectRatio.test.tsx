import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AspectRatio } from './AspectRatio';

const SLOT_SELECTOR = '[data-slot="aspect-ratio"]';
const WIDESCREEN_WIDTH = 16;
const WIDESCREEN_HEIGHT = 9;
const DEFAULT_RATIO = String(WIDESCREEN_WIDTH / WIDESCREEN_HEIGHT);
const ZERO_RATIO = 0;
const NEGATIVE_RATIO = -1;

describe('AspectRatio', () => {
  it('renders its children', () => {
    render(
      <AspectRatio ratio={1}>
        <img src="/cover.png" alt="Cover" />
      </AspectRatio>,
    );

    screen.getByRole('img', { name: 'Cover' });
  });

  it('exposes the aspect-ratio data slot', () => {
    const { container } = render(
      <AspectRatio>
        <span>content</span>
      </AspectRatio>,
    );

    expect(container.querySelector(SLOT_SELECTOR)?.tagName).toBe('DIV');
  });

  it('passes the ratio to the stylesheet and keeps the consumer style', () => {
    const { container } = render(
      <AspectRatio ratio={2} style={{ maxWidth: '10px' }}>
        <span>content</span>
      </AspectRatio>,
    );
    const node = container.querySelector<HTMLElement>(SLOT_SELECTOR);

    expect(node?.style.getPropertyValue('--aspect-ratio')).toBe('2');
    expect(node?.style.maxWidth).toBe('10px');
  });

  it('renders the consumer element when asChild is set', () => {
    const { container } = render(
      <AspectRatio asChild ratio={1}>
        <figure>
          <span>content</span>
        </figure>
      </AspectRatio>,
    );
    const node = container.querySelector<HTMLElement>(SLOT_SELECTOR);

    expect(node?.tagName).toBe('FIGURE');
    expect(node?.style.getPropertyValue('--aspect-ratio')).toBe('1');
    screen.getByText('content');
  });

  it.each([
    ZERO_RATIO,
    NEGATIVE_RATIO,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ])('uses the default ratio for the ratio %s', (ratio) => {
    const { container } = render(
      <AspectRatio ratio={ratio}>
        <span>content</span>
      </AspectRatio>,
    );
    const node = container.querySelector<HTMLElement>(SLOT_SELECTOR);

    expect(node?.style.getPropertyValue('--aspect-ratio')).toBe(DEFAULT_RATIO);
  });
});
