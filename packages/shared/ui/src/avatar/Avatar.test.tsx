import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Avatar, AvatarFallback, AvatarImage } from './Avatar';

describe('Avatar', () => {
  it('renders the fallback when the image cannot load', () => {
    const handleLoadingStatusChange = vi.fn<(status: string) => void>();
    const { container } = render(
      <Avatar>
        <AvatarImage src="" alt="Oleksii" onLoadingStatusChange={handleLoadingStatusChange} />
        <AvatarFallback>OB</AvatarFallback>
      </Avatar>,
    );

    const fallback = screen.getByText('OB');

    expect(fallback.tagName).toBe('SPAN');
    expect(fallback.getAttribute('data-slot')).toBe('avatar-fallback');
    expect(container.querySelector('img')).toBeNull();
    expect(handleLoadingStatusChange.mock.calls).toEqual([['error']]);
  });

  it('exposes the avatar data slot on a span', () => {
    const { container } = render(
      <Avatar>
        <AvatarFallback>OB</AvatarFallback>
      </Avatar>,
    );

    expect(container.querySelector('[data-slot="avatar"]')?.tagName).toBe('SPAN');
  });

  it('holds the fallback back while delayMs has not passed', () => {
    const FALLBACK_DELAY_MS = 600;

    render(
      <Avatar>
        <AvatarFallback delayMs={FALLBACK_DELAY_MS}>OB</AvatarFallback>
      </Avatar>,
    );

    expect(screen.queryByText('OB')).toBeNull();
  });

  it('renders the consumer elements when asChild is set', () => {
    const { container } = render(
      <Avatar asChild>
        <div>
          <AvatarFallback asChild>
            <strong>OB</strong>
          </AvatarFallback>
        </div>
      </Avatar>,
    );

    expect(container.querySelector('[data-slot="avatar"]')?.tagName).toBe('DIV');
    expect(screen.getByText('OB').tagName).toBe('STRONG');
    expect(screen.getByText('OB').getAttribute('data-slot')).toBe('avatar-fallback');
  });
});
