import { describe, expect, it } from 'vitest';

import { prepareAsChildProps } from './prepare-as-child-props';

describe('prepareAsChildProps', () => {
  it('keeps the children when asChild is off', () => {
    const child = <span>content</span>;

    expect(prepareAsChildProps(false, child)).toEqual({ render: undefined, children: child });
  });

  it('moves a single element child to render when asChild is on', () => {
    const child = <span>content</span>;

    expect(prepareAsChildProps(true, child)).toEqual({ render: child, children: undefined });
  });

  it('keeps children that are not an element even when asChild is on', () => {
    expect(prepareAsChildProps(true, 'content')).toEqual({
      render: undefined,
      children: 'content',
    });
  });
});
