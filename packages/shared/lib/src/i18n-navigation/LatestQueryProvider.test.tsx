import type { FC } from 'react';

import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { startTransition, use, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useLatestQuery } from './latest-query-context';
import { LatestQueryProvider } from './LatestQueryProvider';

const { replace, searchParams } = vi.hoisted(() => ({
  replace: vi.fn(),
  searchParams: { value: new URLSearchParams() },
}));

vi.mock('./navigation', () => ({
  useRouter: () => ({ replace }),
  usePathname: () => '/transactions',
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => searchParams.value,
}));

const Control: FC<{ name: string }> = ({ name }) => {
  const { latestQuery, replaceQuery } = useLatestQuery();

  return (
    <button
      type="button"
      onClick={() => {
        const next = new URLSearchParams(latestQuery);
        next.set(name, 'new');
        replaceQuery(next.toString());
      }}
    >
      {name}
    </button>
  );
};

const LatestQueryText: FC = () => <output>{useLatestQuery().latestQuery}</output>;

const loading: { finish?: () => void } = {};

const LoadingContent: FC = () => {
  const [load, setLoad] = useState<Promise<void> | null>(null);

  replace.mockImplementation(() => {
    startTransition(() => {
      setLoad(
        new Promise<void>((resolve) => {
          loading.finish = resolve;
        }),
      );
    });
  });

  if (load !== null) {
    use(load);
  }

  return null;
};

const renderControls = (): void => {
  render(
    <LatestQueryProvider>
      <Control name="first" />
      <Control name="second" />
      <LatestQueryText />
      <LoadingContent />
    </LatestQueryProvider>,
  );
};

const click = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

const getLatestQuery = (): string | null => screen.getByRole('status').textContent;

afterEach(() => {
  replace.mockReset();
  searchParams.value = new URLSearchParams();
});

describe('LatestQueryProvider', () => {
  it('starts with the loaded address', () => {
    searchParams.value = new URLSearchParams('period=2025-03');
    renderControls();

    expect(getLatestQuery()).toBe('period=2025-03');
  });

  it('gives a second control the change of the first one while it still loads', async () => {
    searchParams.value = new URLSearchParams('period=2025-03');
    renderControls();

    await click('first');
    expect(getLatestQuery()).toBe('period=2025-03&first=new');
    await click('second');

    expect(replace.mock.calls).toEqual([
      [
        { pathname: '/transactions', query: { period: '2025-03', first: 'new' } },
        { scroll: false },
      ],
      [
        { pathname: '/transactions', query: { period: '2025-03', first: 'new', second: 'new' } },
        { scroll: false },
      ],
    ]);
  });

  it('follows the loaded address once the change has loaded', async () => {
    renderControls();
    await click('first');

    searchParams.value = new URLSearchParams('loaded=yes');
    await act(async () => {
      loading.finish?.();
    });

    expect(getLatestQuery()).toBe('loaded=yes');
  });

  it('keeps the first value of a repeated name, the one that the pages read', async () => {
    searchParams.value = new URLSearchParams('type=income&type=expense');
    renderControls();

    await click('first');

    expect(replace).toHaveBeenCalledExactlyOnceWith(
      { pathname: '/transactions', query: { type: 'income', first: 'new' } },
      { scroll: false },
    );
  });

  it('is missed by name when a screen does not mount it', () => {
    expect(() => renderHook(() => useLatestQuery())).toThrow(
      'LatestQueryContext is read outside its provider.',
    );
  });
});
