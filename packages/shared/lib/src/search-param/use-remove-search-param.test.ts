import { renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { useRemoveSearchParam } from './use-remove-search-param';

afterEach(() => {
  globalThis.history.replaceState(null, '', '/');
});

it('takes one parameter out of the address and keeps the rest', () => {
  globalThis.history.replaceState(null, '', '/recipes?saved=true&page=2');

  renderHook(() => {
    useRemoveSearchParam('saved');
  });

  expect(globalThis.location.pathname + globalThis.location.search).toBe('/recipes?page=2');
});
