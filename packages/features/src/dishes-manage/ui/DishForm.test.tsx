import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DishFormValues } from '@supertool/entities/src/dish/model/dish-form-schema';

import { DishForm } from './DishForm';
import { TestMessages } from './test-support/TestMessages';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({ Link: 'a' }));

const TOO_LONG_LENGTH = 101;
const TOO_LONG_NAME = 'x'.repeat(TOO_LONG_LENGTH);
const NAME = 'Name';
const CALORIES = 'Calories, kcal';
const RANGE_MESSAGE = 'Enter a whole number from 0 to 10,000.';

const handleSave = vi.fn<(values: DishFormValues) => void>();

const submit = (name: string, calories: string): void => {
  render(
    <DishForm
      dish={null}
      isPending={false}
      errorCode={null}
      onSave={handleSave}
      onCancel={vi.fn()}
    />,
    { wrapper: TestMessages },
  );
  fireEvent.change(screen.getByLabelText(NAME), { target: { value: name } });
  fireEvent.change(screen.getByLabelText(CALORIES), { target: { value: calories } });
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
};

const getDescription = (label: string): string | null | undefined => {
  const errorId = screen.getByLabelText(label).getAttribute('aria-describedby');

  return errorId === null ? null : document.querySelector(`#${errorId}`)?.textContent;
};

afterEach(() => {
  vi.resetAllMocks();
});

describe('the checks of the form of a dish', () => {
  it.each([
    { label: NAME, name: ' ', calories: '250', message: 'Enter a name.' },
    { label: NAME, name: TOO_LONG_NAME, calories: '250', message: 'Use at most 100 characters.' },
    { label: CALORIES, name: 'Borscht', calories: '', message: 'Enter the calories.' },
    { label: CALORIES, name: 'Borscht', calories: '2.5', message: RANGE_MESSAGE },
    { label: CALORIES, name: 'Borscht', calories: '10001', message: RANGE_MESSAGE },
  ])(
    'describe the field and focus it: $label, $message',
    async ({ label, name, calories, message }) => {
      submit(name, calories);

      await waitFor(() => {
        expect(getDescription(label)).toBe(message);
      });
      expect(document.activeElement).toBe(screen.getByLabelText(label));
      expect(screen.getByLabelText(label).getAttribute('aria-invalid')).toBe('true');
      expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([message]);
      expect(handleSave).not.toHaveBeenCalled();
    },
  );

  it('focus the first of two wrong fields', async () => {
    submit('', '');

    await screen.findByText('Enter the calories.');
    screen.getByText('Enter a name.');
    expect(document.activeElement).toBe(screen.getByLabelText(NAME));
  });
});
