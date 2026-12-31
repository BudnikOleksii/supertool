import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DayNavigation } from './DayNavigation';
import { TestMessages } from './test-support/TestMessages';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace }),
}));

const TODAY = '2027-01-01';

const renderDay = (date: string): void => {
  render(<DayNavigation date={date} todayDate={TODAY} />, { wrapper: TestMessages });
};

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const checkIsDisabled = (name: string): boolean =>
  screen.getByRole('button', { name }).ariaDisabled === 'true';

const buildDay = (date: string) => ({ pathname: '/diary', query: { date } });

afterEach(() => {
  vi.resetAllMocks();
});

describe('DayNavigation', () => {
  it('leads from today only back', () => {
    renderDay(TODAY);
    press('Next day');
    press('Today');
    expect(replace).not.toHaveBeenCalled();
    expect([checkIsDisabled('Next day'), checkIsDisabled('Today')]).toEqual([true, true]);
    expect(screen.getByLabelText<HTMLInputElement>('Date').max).toBe(TODAY);

    press('Previous day');
    expect(replace).toHaveBeenCalledExactlyOnceWith(buildDay('2026-12-31'), { scroll: false });
  });

  it.each([
    ['Next day', '2026-12-30', buildDay('2026-12-31')],
    ['Next day', '2026-12-31', '/diary'],
    ['Today', '2026-12-30', '/diary'],
  ])('leads with "%s" from %s to %o', (name, date, href) => {
    renderDay(date);
    press(name);

    expect(replace).toHaveBeenCalledExactlyOnceWith(href, { scroll: false });
  });

  it('opens the day of the date field, but none after today', () => {
    renderDay('2026-12-30');
    const field = screen.getByLabelText('Date');

    fireEvent.change(field, { target: { value: '2027-01-02' } });
    expect(replace).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '2026-11-05' } });
    expect(replace).toHaveBeenCalledExactlyOnceWith(buildDay('2026-11-05'), { scroll: false });
  });

  it('leads to today when the date field is cleared', () => {
    renderDay('2026-12-30');
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '' } });

    expect(replace).toHaveBeenCalledExactlyOnceWith('/diary', { scroll: false });
  });

  it('ends at the first day', () => {
    renderDay('2000-01-01');
    press('Previous day');

    expect(checkIsDisabled('Previous day')).toBe(true);
    expect(replace).not.toHaveBeenCalled();
  });
});
