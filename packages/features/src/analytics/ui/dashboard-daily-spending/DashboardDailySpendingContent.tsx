'use client';

import type { FC } from 'react';

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';

import {
  AXIS_TICK,
  CHART_COLOR,
  CHART_HEIGHT,
  GRID_OPACITY,
  TOOLTIP_STYLE,
} from '../bar-chart/bar-chart-style';

interface DailyChartDatum {
  label: string;
  value: number;
  amount: string;
}

interface Props {
  chartData: DailyChartDatum[];
  expenseName: string;
  currency: string;
  locale: string;
}

const getDailyAmount = ({ amount }: DailyChartDatum): string => amount;

export const DashboardDailySpendingContent: FC<Props> = ({
  chartData,
  expenseName,
  currency,
  locale,
}) => (
  <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
    <BarChart data={chartData}>
      <CartesianGrid vertical={false} stroke={CHART_COLOR.outline} strokeOpacity={GRID_OPACITY} />
      <XAxis dataKey="label" tick={AXIS_TICK} stroke={CHART_COLOR.axis} />
      <YAxis tick={AXIS_TICK} stroke={CHART_COLOR.axis} />
      <Tooltip
        {...TOOLTIP_STYLE}
        formatter={(_value, _name, { payload }) =>
          formatAmount(getDailyAmount(payload), currency, locale)
        }
      />
      <Bar
        dataKey="value"
        name={expenseName}
        fill={CHART_COLOR.expense}
        isAnimationActive={false}
      />
    </BarChart>
  </ResponsiveContainer>
);
