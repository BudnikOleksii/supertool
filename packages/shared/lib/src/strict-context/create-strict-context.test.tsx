import type { FC, PropsWithChildren } from 'react';

import { render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createStrictContext } from './create-strict-context';

const [CountContext, useCount] = createStrictContext<number>('CountContext');

const CountProvider: FC<PropsWithChildren> = ({ children }) => (
  <CountContext value={3}>{children}</CountContext>
);

const CountReader: FC = () => <span>{useCount()}</span>;

const [FlagContext, useFlag] = createStrictContext<boolean>('FlagContext');

const FlagProvider: FC<PropsWithChildren> = ({ children }) => (
  <FlagContext value={false}>{children}</FlagContext>
);

describe('createStrictContext', () => {
  it('returns the provided value through its hook', () => {
    render(
      <CountProvider>
        <CountReader />
      </CountProvider>,
    );

    expect(screen.getByText('3')).toBeDefined();
  });

  it('throws a named error when no provider is mounted', () => {
    expect(() => renderHook(() => useCount())).toThrow(
      'CountContext is read outside its provider.',
    );
  });

  it('names the context for React DevTools', () => {
    expect(CountContext.displayName).toBe('CountContext');
  });

  it('keeps falsy values that are not null', () => {
    expect(renderHook(() => useFlag(), { wrapper: FlagProvider }).result.current).toBe(false);
  });
});
