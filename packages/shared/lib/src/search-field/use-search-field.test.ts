import type { RenderHookResult } from '@testing-library/react';

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSearchField } from './use-search-field';

const DEBOUNCE_MS = 300;

type SearchField = ReturnType<typeof useSearchField>;

const handleSearchChange = vi.fn<(search: string) => void>();

const renderField = (initialSearch: string): RenderHookResult<SearchField, string> =>
  renderHook((urlSearch) => useSearchField({ urlSearch, onSearchChange: handleSearchChange }), {
    initialProps: initialSearch,
  });

const type = ({ result }: RenderHookResult<SearchField, string>, value: string): void => {
  act(() => {
    result.current.handleTermChange(value);
  });
};

const waitForDebounce = (): void => {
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

describe('useSearchField', () => {
  it('sends the last text without the spaces around it, after a pause', () => {
    const field = renderField('');

    type(field, 'bo');
    type(field, ' bor ');
    expect(handleSearchChange).not.toHaveBeenCalled();
    waitForDebounce();

    expect(handleSearchChange).toHaveBeenCalledExactlyOnceWith('bor');
  });

  it('keeps newer text when the address of an older search arrives', () => {
    const field = renderField('');
    type(field, 'bo');
    waitForDebounce();
    type(field, 'borsch');

    field.rerender('bo');

    expect(field.result.current.searchTerm).toBe('borsch');
  });

  it('follows an address that it did not send', () => {
    const field = renderField('bor');

    field.rerender('');

    expect(field.result.current.searchTerm).toBe('');
  });

  it('clears the text without a listener for it', () => {
    const field = renderField('bor');

    act(() => {
      field.result.current.handleClear();
    });

    expect(field.result.current.searchTerm).toBe('');
  });
});
