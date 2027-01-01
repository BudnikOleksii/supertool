import type { ComponentProps } from 'react';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { prepareDeferred } from '@supertool/port-fakes/src/prepare-deferred';

import type { ChangeDiaryResult } from '../model/change-diary-result';

import { RecordFoodForm } from './RecordFoodForm';
import { RICE_DISH, SOUP_DISH } from './test-support/build-dish';
import { TestMessages } from './test-support/TestMessages';

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace: vi.fn() }),
}));

type Props = ComponentProps<typeof RecordFoodForm>;

const SHOWN_DAY = { date: '2026-12-30', isInAddress: true };
const DONE = { status: 'success', isDayOver: false } as const;
const FAILURE = { status: 'error', code: 'UNKNOWN' } as const;
const SECOND_SOUP = { ...SOUP_DISH, id: 'soup-2', calories: 300 };
const DISH_LIST = [SOUP_DISH, RICE_DISH, SECOND_SOUP];
const NEW_DISH = { ...SOUP_DISH, id: 'stew', name: 'Stew', calories: 5 };

const GENERIC_TEXT = 'Something went wrong. Please try again.';
const ONLY_DISH_STORED_TEXT = /^The dish is saved, but not recorded in the diary yet/u;

const recordFoodAction = vi.fn<Props['recordFoodAction']>();
const recordDishAction = vi.fn<Props['recordDishAction']>();
const recordNewDishAction = vi.fn<Props['recordNewDishAction']>();

const buildForm = (list: Props['dishList']) => (
  <RecordFoodForm
    dishList={list}
    shownDay={SHOWN_DAY}
    recordFoodAction={recordFoodAction}
    recordDishAction={recordDishAction}
    recordNewDishAction={recordNewDishAction}
  />
);

const renderForm = (dishList = DISH_LIST) => {
  const { rerender } = render(buildForm(dishList), { wrapper: TestMessages });

  return {
    renderDishes: (list: Props['dishList']) => {
      rerender(buildForm(list));
    },
  };
};

const getField = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const getDish = () => screen.getByRole('combobox');
const getWayList = () =>
  screen
    .getByRole('radiogroup', { name: 'What to record' })
    .querySelectorAll<HTMLElement>('[role="radio"]');

const type = (label: string, value: string): void => {
  fireEvent.change(getField(label), { target: { value } });
};

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const getNameList = () => screen.getAllByRole('option').map(({ textContent }) => textContent);

const waitUntilPending = async (isPending: boolean): Promise<void> => {
  await waitFor(() => {
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Record' }).disabled).toBe(
      isPending,
    );
  });
};

const chooseWay = (name: string): void => {
  fireEvent.click(screen.getByRole('radio', { name }));
};

const chooseDish = (name: string): void => {
  fireEvent.click(getDish());
  fireEvent.click(screen.getByRole('option', { name }));
};

const fillNewDish = (): void => {
  chooseWay('New dish');
  type('Name of the dish', ' Stew ');
  type('Calories per portion, kcal', '5');
  type('Portions', '0,1');
};

const storeOnlyDish = async (): Promise<void> => {
  fillNewDish();
  press('Record');
  await screen.findByText(ONLY_DISH_STORED_TEXT);
  await waitUntilPending(false);
};

const recordAndExpectText = async (dishName: string, text: RegExp | string): Promise<void> => {
  chooseDish(dishName);
  press('Record');
  await screen.findByText(text);
  await waitUntilPending(false);
};

beforeAll(() => {
  globalThis.HTMLElement.prototype.scrollIntoView = () => {};
});

beforeEach(() => {
  recordDishAction.mockResolvedValue(DONE);
  recordNewDishAction.mockResolvedValue(DONE);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe('the ways to record', () => {
  it('start with the dish for a person with dishes', () => {
    renderForm();

    expect([...getWayList()].map(({ textContent }) => textContent)).toEqual([
      'Dish',
      'New dish',
      'Calories',
    ]);
    expect(getDish().getAttribute('aria-label')).toBe('Dish, Choose a dish');
  });

  it('start with the calories for a person without dishes, next to a new dish', () => {
    renderForm([]);

    expect([...getWayList()].map(({ textContent }) => textContent)).toEqual([
      'New dish',
      'Calories',
    ]);
    getField('Calories, kcal');
  });
});

describe('a change of the way', () => {
  it('waits for a request that still runs, so that a failure is shown', async () => {
    const { promise, resolve } = prepareDeferred<ChangeDiaryResult>();
    recordNewDishAction.mockReturnValue(promise);
    renderForm();
    fillNewDish();
    press('Record');
    await waitUntilPending(true);
    chooseWay('Calories');
    await act(async () => {
      resolve(FAILURE);
      await promise;
    });

    screen.getByText('Something went wrong. Please try again.');
    getField('Name of the dish');
  });

  it('takes the message of the other way away', async () => {
    recordNewDishAction.mockResolvedValue({ ...FAILURE, storedDish: NEW_DISH });
    recordFoodAction.mockResolvedValue(FAILURE);
    renderForm();
    await storeOnlyDish();
    chooseWay('Calories');
    expect(screen.queryByRole('alert')).toBeNull();
    type('Calories, kcal', '80');
    press('Record');
    await screen.findByText('Something went wrong. Please try again.');
  });
});

describe('a dish of the list', () => {
  it('shows its name and calories, in the order of the list, and is found by name', () => {
    renderForm();
    fireEvent.click(getDish());

    expect(getNameList()).toEqual([
      'Soup 125 kcal per portion',
      'Rice 85 kcal per 100 g',
      'Soup 300 kcal per portion',
    ]);
    fireEvent.change(screen.getByLabelText('Search dishes by name', { selector: 'input' }), {
      target: { value: 'ri' },
    });
    expect(getNameList()).toEqual(['Rice 85 kcal per 100 g']);
  });

  it('decides about the quantity, and shows the calories of a valid one', () => {
    renderForm();

    chooseDish('Soup 125 kcal per portion');
    expect(getField('Portions').value).toBe('1');
    screen.getByText('This is 125 kcal');
    type('Portions', '0,5');
    screen.getByText('This is 63 kcal');
    type('Portions', '0');
    expect(screen.queryByText(/^This is/u)).toBeNull();
  });

  it('has no quantity in advance when it is measured in grams', () => {
    renderForm();
    chooseDish('Soup 125 kcal per portion');
    chooseDish('Rice 85 kcal per 100 g');
    expect(getField('Grams').value).toBe('');
    type('Grams', '150');
    screen.getByText('This is 128 kcal');
  });

  it('is recorded, and the form is ready for the next one', async () => {
    renderForm();
    chooseDish('Soup 300 kcal per portion');
    type('Portions', '1,5');
    press('Record');

    await waitFor(() => {
      expect(getDish().getAttribute('aria-label')).toBe('Dish, Choose a dish');
    });
    expect(recordDishAction).toHaveBeenCalledExactlyOnceWith({
      dishId: SECOND_SOUP.id,
      measure: 'portion',
      values: { quantity: '1.5' },
      shownDay: SHOWN_DAY,
    });
    expect(document.activeElement).toBe(getDish());
    expect(screen.queryByLabelText('Portions')).toBeNull();
  });

  it('is asked for, and its quantity is checked', async () => {
    renderForm();
    press('Record');
    await screen.findByText('Choose a dish.');

    chooseDish('Rice 85 kcal per 100 g');
    press('Record');
    await screen.findByText('Enter the grams.');
    type('Grams', '1.5');
    await screen.findByText('Enter a whole number from 1 to 10,000.');
    expect(recordDishAction).not.toHaveBeenCalled();
  });

  it('keeps its quantity after a failure', async () => {
    recordDishAction.mockResolvedValue(FAILURE);
    renderForm();
    chooseDish('Soup 125 kcal per portion');
    type('Portions', '2');
    press('Record');

    await screen.findByText('Something went wrong. Please try again.');
    expect(getField('Portions').value).toBe('2');
  });

  it('leaves the form when it no longer exists', async () => {
    recordDishAction.mockResolvedValue({ status: 'error', code: 'NOT_FOUND' });
    renderForm();
    chooseDish('Soup 125 kcal per portion');
    press('Record');

    await screen.findByText('This dish no longer exists.');
    expect(getDish().getAttribute('aria-label')).toBe('Dish, Choose a dish');
  });
});

describe('a new dish', () => {
  it('is recorded with one save, and the next one is chosen from the list', async () => {
    const { renderDishes } = renderForm([]);
    fillNewDish();
    screen.getByText('This is 1 kcal');
    press('Record');

    await waitFor(() => {
      expect(document.activeElement).toBe(getDish());
    });
    renderDishes([NEW_DISH]);
    expect(recordNewDishAction).toHaveBeenCalledExactlyOnceWith({
      values: { name: 'Stew', measure: 'portion', calories: '5', quantity: '0.1' },
      shownDay: SHOWN_DAY,
    });
    expect(getDish().getAttribute('aria-label')).toBe('Dish, Choose a dish');
  });

  it('is chosen with its quantity when only the dish was stored', async () => {
    recordNewDishAction.mockResolvedValue({ ...FAILURE, storedDish: NEW_DISH });
    renderForm([]);
    await storeOnlyDish();
    expect(getDish().getAttribute('aria-label')).toBe('Dish, Stew · 5 kcal per portion');
    expect(document.activeElement).toBe(getField('Portions'));

    press('Record');
    await waitFor(() => {
      expect(recordDishAction).toHaveBeenCalledExactlyOnceWith({
        dishId: NEW_DISH.id,
        measure: 'portion',
        values: { quantity: '0.1' },
        shownDay: SHOWN_DAY,
      });
    });
    expect(recordNewDishAction).toHaveBeenCalledOnce();
  });

  it('has its message only for the stored dish, not for another one', async () => {
    recordNewDishAction.mockResolvedValue({ ...FAILURE, storedDish: NEW_DISH });
    recordDishAction.mockResolvedValue(FAILURE);
    renderForm();
    await storeOnlyDish();
    await recordAndExpectText('Soup 125 kcal per portion', GENERIC_TEXT);
    await recordAndExpectText('Stew 5 kcal per portion', ONLY_DISH_STORED_TEXT);
  });

  it.each([
    ['is recorded after all', DONE],
    ['was deleted in the meantime', { status: 'error', code: 'NOT_FOUND' } as const],
  ])('comes only from the list of the API once it %s', async (_name, result) => {
    recordNewDishAction.mockResolvedValue({ ...FAILURE, storedDish: NEW_DISH });
    recordDishAction.mockResolvedValue(result);
    renderForm();
    await storeOnlyDish();
    press('Record');
    await waitFor(() => {
      expect(getDish().getAttribute('aria-label')).toBe('Dish, Choose a dish');
    });
    fireEvent.click(getDish());

    expect(getNameList()).not.toContain('Stew 5 kcal per portion');
  });

  it('keeps the typed values when nothing was stored', async () => {
    recordNewDishAction.mockResolvedValue(FAILURE);
    renderForm();
    fillNewDish();
    press('Record');

    await screen.findByText('Something went wrong. Please try again.');
    expect(getField('Name of the dish').value).toBe(' Stew ');
    expect(getField('Portions').value).toBe('0,1');
  });

  it('has the bounds of the page of the dishes', async () => {
    renderForm();
    chooseWay('New dish');
    chooseWay('Per 100 g');
    type('Calories per 100 g, kcal', '10001');
    press('Record');

    await screen.findByText('Enter a name.');
    screen.getByText('Enter a whole number from 0 to 10,000.');
    screen.getByText('Enter the grams.');
    expect(recordNewDishAction).not.toHaveBeenCalled();
  });
});
