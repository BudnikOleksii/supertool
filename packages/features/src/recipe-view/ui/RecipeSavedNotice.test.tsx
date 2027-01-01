import { render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { RecipeSavedNotice } from './RecipeSavedNotice';
import { TestMessages } from './test-support/TestMessages';

afterEach(() => {
  globalThis.history.replaceState(null, '', '/');
});

it('says that the recipe was saved and takes the mark out of the address', () => {
  globalThis.history.replaceState(null, '', '/recipes/recipe-1?saved=true&other=1');

  render(<RecipeSavedNotice />, { wrapper: TestMessages });

  screen.getByText('The recipe was saved.');
  expect(globalThis.location.pathname + globalThis.location.search).toBe(
    '/recipes/recipe-1?other=1',
  );
});
