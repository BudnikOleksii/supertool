import { render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { RecipeDeletedNotice } from './RecipeDeletedNotice';
import { TestMessages } from './test-support/TestMessages';

afterEach(() => {
  globalThis.history.replaceState(null, '', '/');
});

it('says that the recipe was deleted and takes the mark out of the address', () => {
  globalThis.history.replaceState(null, '', '/recipes?deleted=true&other=1');

  render(<RecipeDeletedNotice />, { wrapper: TestMessages });

  screen.getByText('The recipe was deleted.');
  expect(globalThis.location.pathname + globalThis.location.search).toBe('/recipes?other=1');
});
