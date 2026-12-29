import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';

import { prepareTrendChartData } from '../../model/trend-chart';
import { DashboardTrendContent } from './DashboardTrendContent';

const CHART_WIDTH = 600;
const CHART_HEIGHT = 300;
const POINT_IN_FIRST_MONTH = { clientX: 200, clientY: 150 };
const MONTH_LIST = [
  { month: '2025-01', income: '300.10', expense: '120.50' },
  { month: '2025-02', income: '0.00', expense: '80.00' },
];

class ResizeObserverStub implements ResizeObserver {
  observe = vi.fn();

  unobserve = vi.fn();

  disconnect = vi.fn();
}

const renderChart = (
  seriesName: { income: string; expense: string },
  monthList = MONTH_LIST,
): HTMLElement =>
  render(
    <DashboardTrendContent
      chartData={prepareTrendChartData(monthList, 'en')}
      incomeName={seriesName.income}
      expenseName={seriesName.expense}
      currency="USD"
      locale="en"
    />,
  ).container;

const getBarFillList = (container: HTMLElement): (string | null)[] =>
  [...container.querySelectorAll('.recharts-bar-rectangle path')].map((bar) =>
    bar.getAttribute('fill'),
  );

const readTooltip = async (container: HTMLElement): Promise<string[]> => {
  const chart = container.querySelector('.recharts-wrapper');

  if (chart === null) {
    throw new Error('The chart is not rendered');
  }

  fireEvent.mouseMove(chart, POINT_IN_FIRST_MONTH);
  await waitFor(() => {
    expect(container.querySelector('.recharts-tooltip-item')).not.toBeNull();
  });

  return [...container.querySelectorAll('.recharts-tooltip-item')].map(
    (item) => item.textContent ?? '',
  );
};

describe('DashboardTrendContent', () => {
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(CHART_WIDTH);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(CHART_HEIGHT);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('draws the bars, the months and the legend, coloured by the theme tokens', () => {
    const container = renderChart({ income: 'Income', expense: 'Expense' });

    expect(getBarFillList(container)).toEqual([
      'var(--on-success-container)',
      'var(--error)',
      'var(--error)',
    ]);
    screen.getByText('Jan 25');
    screen.getByText('Income');
  });

  it('shows the amounts of the API in the tooltip', async () => {
    const container = renderChart({ income: 'Income', expense: 'Expense' });

    expect(await readTooltip(container)).toEqual([
      `Expense : ${formatAmount('120.50', 'USD', 'en')}`,
      `Income : ${formatAmount('300.10', 'USD', 'en')}`,
    ]);
  });

  it('shows every digit of an amount that a number cannot hold', async () => {
    const container = renderChart({ income: 'Income', expense: 'Expense' }, [
      { month: '2025-01', income: '99999999999999.99', expense: '99999999999999.97' },
      { month: '2025-02', income: '0.00', expense: '0.00' },
    ]);

    expect(await readTooltip(container)).toEqual([
      'Expense : $99,999,999,999,999.97',
      'Income : $99,999,999,999,999.99',
    ]);
  });

  it('keeps the amounts apart when both series have the same name', async () => {
    const container = renderChart({ income: 'Total', expense: 'Total' });

    expect(await readTooltip(container)).toEqual([
      `Total : ${formatAmount('300.10', 'USD', 'en')}`,
      `Total : ${formatAmount('120.50', 'USD', 'en')}`,
    ]);
  });
});
