import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { RecipeNewScreen } from './RecipeNewScreen';
import { TestMessages } from './test-support/TestMessages';

vi.mock('server-only', () => ({}));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a', redirect: vi.fn() }));

type Props = ComponentProps<typeof RecipeNewScreen>;

it('saves a recipe with the action of its host', async () => {
  const saveAction = vi.fn<Props['saveRecipeAction']>().mockResolvedValue({ status: 'idle' });
  render(<RecipeNewScreen saveRecipeAction={saveAction} />, { wrapper: TestMessages });

  screen.getByRole('heading', { level: 1, name: 'New recipe' });
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Borscht' } });
  fireEvent.change(screen.getByLabelText('Step 1'), { target: { value: 'Boil' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  });

  expect(saveAction).toHaveBeenCalledExactlyOnceWith({
    id: null,
    values: {
      name: 'Borscht',
      ingredientList: [{ name: '', quantity: '', unit: 'grams' }],
      stepList: [{ text: 'Boil' }],
    },
    locale: 'en',
  });
});
