import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DeleteRecipeAction } from '../api/create-delete-recipe-action';

import { DeleteRecipeButton } from './DeleteRecipeButton';
import { TestMessages } from './test-support/TestMessages';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a' }));

const ERROR_TEXT = 'Something went wrong. Please try again.';
const TWICE = 2;

const deleteAction = vi.fn<DeleteRecipeAction>();

const press = async (name: string): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

beforeEach(async () => {
  deleteAction.mockResolvedValue({ status: 'idle' });
  render(
    <DeleteRecipeButton
      recipe={{ id: 'recipe-1', name: 'Borscht', dishId: null }}
      deleteAction={deleteAction}
    />,
    { wrapper: TestMessages },
  );
  await press('Delete');
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('DeleteRecipeButton', () => {
  it('asks first and names the recipe', async () => {
    screen.getByText(/“Borscht” will be removed/u);
    expect(deleteAction).not.toHaveBeenCalled();

    await press('Delete');

    expect(deleteAction).toHaveBeenCalledExactlyOnceWith({ id: 'recipe-1', locale: 'en' });
  });

  it('deletes nothing when the person cancels', async () => {
    await press('Cancel');

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(deleteAction).not.toHaveBeenCalled();
  });

  it('stays open with a message after a failure, so the person can try again', async () => {
    deleteAction.mockRejectedValueOnce(new Error('offline'));

    await press('Delete');
    screen.getByRole('alertdialog');
    screen.getByText(ERROR_TEXT);

    await press('Delete');
    expect(screen.queryByText(ERROR_TEXT)).toBeNull();
    expect(deleteAction).toHaveBeenCalledTimes(TWICE);
  });
});

it('says that the dish of the recipe stays', async () => {
  cleanup();
  render(
    <DeleteRecipeButton
      recipe={{ id: 'recipe-1', name: 'Borscht', dishId: 'dish-1' }}
      deleteAction={deleteAction}
    />,
    { wrapper: TestMessages },
  );
  await press('Delete');

  screen.getByText(/Its dish stays in your list of dishes/u);
});
