import type { FC } from 'react';

import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useFocusAfterPending } from './use-focus-after-pending';

interface Props {
  isPending: boolean;
}

const Form: FC<Props> = ({ isPending }) => {
  const buttonRef = useFocusAfterPending(isPending);

  return (
    <>
      <button ref={buttonRef} type="button" disabled={isPending}>
        Send
      </button>
      <button type="button">Other</button>
    </>
  );
};

const getButton = (name: string): HTMLElement => screen.getByRole('button', { name });

const loseFocus = (): void => {
  act(() => {
    getButton('Send').blur();
  });
};

describe('useFocusAfterPending', () => {
  it('gives the focus back to the button that lost it during the request', () => {
    const { rerender } = render(<Form isPending={false} />);
    getButton('Send').focus();
    rerender(<Form isPending />);
    loseFocus();
    expect(document.activeElement).toBe(document.body);

    rerender(<Form isPending={false} />);

    expect(document.activeElement).toBe(getButton('Send'));
  });

  it('leaves the focus where the user moved it during the request', () => {
    const { rerender } = render(<Form isPending={false} />);
    getButton('Send').focus();
    rerender(<Form isPending />);
    getButton('Other').focus();

    rerender(<Form isPending={false} />);

    expect(document.activeElement).toBe(getButton('Other'));
  });

  it('takes no focus on the first render and none when a request starts', () => {
    const { rerender } = render(<Form isPending={false} />);
    expect(document.activeElement).toBe(document.body);

    rerender(<Form isPending />);

    expect(document.activeElement).toBe(document.body);
  });
});
