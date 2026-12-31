import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TestMessages } from './test-support/TestMessages';
import { WeekNavigation } from './WeekNavigation';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({ unstable_rethrow: vi.fn() }));

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: 'a',
  redirect: vi.fn(),
  useRouter: () => ({ replace }),
}));

const TODAY = '2027-01-01';
const CURRENT_WEEK = { dateFrom: '2026-12-28', dateTo: '2027-01-03' };
const PREVIOUS_WEEK = { dateFrom: '2026-12-21', dateTo: '2026-12-27' };
const EARLIER_WEEK = { dateFrom: '2026-12-14', dateTo: '2026-12-20' };
const FIRST_WEEK = { dateFrom: '1999-12-27', dateTo: '2000-01-02' };

const renderWeek = (week: typeof CURRENT_WEEK, todayDate = TODAY): void => {
  render(<WeekNavigation {...week} todayDate={todayDate} />, { wrapper: TestMessages });
};

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

const checkIsDisabled = (name: string): boolean =>
  screen.getByRole('button', { name }).ariaDisabled === 'true';

const buildWeek = (date: string) => ({ pathname: '/week', query: { date } });

afterEach(() => {
  vi.resetAllMocks();
});

describe('WeekNavigation', () => {
  it.each(['2026-12-28', '2027-01-01', '2027-01-03'])(
    'leads from the current week only back when today is %s',
    (todayDate) => {
      renderWeek(CURRENT_WEEK, todayDate);
      press('Next week');
      press('This week');
      expect(replace).not.toHaveBeenCalled();
      expect([checkIsDisabled('Next week'), checkIsDisabled('This week')]).toEqual([true, true]);

      press('Previous week');
      expect(replace).toHaveBeenCalledExactlyOnceWith(buildWeek('2026-12-21'), { scroll: false });
    },
  );

  it.each([
    ['Next week', EARLIER_WEEK, buildWeek('2026-12-21')],
    ['Next week', PREVIOUS_WEEK, '/week'],
    ['This week', EARLIER_WEEK, '/week'],
    ['Previous week', PREVIOUS_WEEK, buildWeek('2026-12-14')],
    ['Previous week', { dateFrom: '2000-01-03', dateTo: '2000-01-09' }, buildWeek('1999-12-27')],
  ])('leads with "%s" from %o to %o', (name, week, href) => {
    renderWeek(week);
    press(name);

    expect(replace).toHaveBeenCalledExactlyOnceWith(href, { scroll: false });
  });

  it('ends at the week that holds the first day', () => {
    renderWeek(FIRST_WEEK);
    press('Previous week');

    expect(checkIsDisabled('Previous week')).toBe(true);
    expect(replace).not.toHaveBeenCalled();
  });
});
