import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';

import { DashboardDailySpendingContent } from './DashboardDailySpendingContent';

const CHART_WIDTH = 600;
const CHART_HEIGHT = 300;
const POINT_IN_FIRST_DAY = { clientX: 200, clientY: 150 };
const DAY_LIST = [
  { label: 'Feb 1', value: 42.1, amount: '42.10' },
  { label: 'Feb 2', value: 10.5, amount: '10.50' },
];

class ResizeObserverStub implements ResizeObserver {
  observe = vi.fn();

  unobserve = vi.fn();

  disconnect = vi.fn();
}

const renderChart = (dayList = DAY_LIST): HTMLElement =>
  render(
    <DashboardDailySpendingContent
      chartData={dayList}
      expenseName="Expense"
      currency="USD"
      locale="en"
    />,
  ).container;

const pointAtFirstDay = (container: HTMLElement): void => {
  const chart = container.querySelector('.recharts-wrapper');

  if (chart === null) {
    throw new Error('The chart is not rendered');
  }

  fireEvent.mouseMove(chart, POINT_IN_FIRST_DAY);
};

describe('DashboardDailySpendingContent', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(CHART_WIDTH);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(CHART_HEIGHT);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('draws one bar per day, coloured by the theme token', () => {
    const container = renderChart();
    const barList = [...container.querySelectorAll('.recharts-bar-rectangle path')];

    expect(barList.map((bar) => bar.getAttribute('fill'))).toEqual([
      'var(--error)',
      'var(--error)',
    ]);
    screen.getByText('Feb 1');
  });

  it('shows the amount of the API in the tooltip', async () => {
    pointAtFirstDay(renderChart());

    await screen.findByText(formatAmount('42.10', 'USD', 'en'));
  });

  it('shows every digit of an amount that a number cannot hold', async () => {
    const amount = '99999999999999.99';

    pointAtFirstDay(
      renderChart([
        { label: 'Feb 1', value: Number(amount), amount },
        { label: 'Feb 2', value: 0, amount: '0.00' },
      ]),
    );

    await screen.findByText('$99,999,999,999,999.99');
  });
});
