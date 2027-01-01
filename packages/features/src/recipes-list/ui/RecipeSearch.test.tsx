import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RecipeSearch } from './RecipeSearch';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  useRouter: () => ({ replace }),
}));

const DEBOUNCE_MS = 300;

const getField = (): HTMLInputElement => screen.getByLabelText('Search recipes by name');

const typeSearch = (value: string): void => {
  fireEvent.change(getField(), { target: { value } });
  act(() => {
    vi.advanceTimersByTime(DEBOUNCE_MS);
  });
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe('RecipeSearch', () => {
  it.each([
    [undefined, ' борщ ', { search: 'борщ' }],
    ['борщ', '', {}],
  ])('replaces the search %s with "%s" and starts at the first page', (search, value, query) => {
    render(<RecipeSearch search={search} />, { wrapper: TestMessages });

    typeSearch(value);

    expect(replace).toHaveBeenCalledExactlyOnceWith(
      { pathname: '/recipes', query },
      { scroll: false },
    );
  });

  it('follows the address', () => {
    const { rerender } = render(<RecipeSearch search="борщ" />, { wrapper: TestMessages });
    expect(getField().value).toBe('борщ');

    rerender(<RecipeSearch search={undefined} />);

    expect(getField().value).toBe('');
  });
});
