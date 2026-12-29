'use client';

import type { FC } from 'react';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatAmount } from '@supertool/core/src/primitives/money/format-amount';

import type { TrendChartDatum } from '../../model/trend-chart';

import { getTrendAmount, TREND_SERIES } from '../../model/trend-chart';
import {
  AXIS_TICK,
  CHART_COLOR,
  CHART_HEIGHT,
  CHART_MARGIN,
  GRID_OPACITY,
  TOOLTIP_STYLE,
  Y_AXIS_WIDTH,
} from '../bar-chart/bar-chart-style';

interface Props {
  chartData: TrendChartDatum[];
  incomeName: string;
  expenseName: string;
  currency: string;
  locale: string;
}

export const DashboardTrendContent: FC<Props> = ({
  chartData,
  incomeName,
  expenseName,
  currency,
  locale,
}) => (
  <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
    <BarChart data={chartData} margin={CHART_MARGIN}>
      <CartesianGrid vertical={false} stroke={CHART_COLOR.outline} strokeOpacity={GRID_OPACITY} />
      <XAxis dataKey="label" tick={AXIS_TICK} stroke={CHART_COLOR.axis} />
      <YAxis width={Y_AXIS_WIDTH} tick={AXIS_TICK} stroke={CHART_COLOR.axis} />
      <Tooltip
        {...TOOLTIP_STYLE}
        formatter={(_value, _name, { dataKey, payload }) =>
          formatAmount(getTrendAmount(payload, dataKey), currency, locale)
        }
      />
      <Legend wrapperStyle={{ color: CHART_COLOR.axis }} />
      <Bar
        dataKey={TREND_SERIES.income}
        name={incomeName}
        fill={CHART_COLOR.income}
        isAnimationActive={false}
      />
      <Bar
        dataKey={TREND_SERIES.expense}
        name={expenseName}
        fill={CHART_COLOR.expense}
        isAnimationActive={false}
      />
    </BarChart>
  </ResponsiveContainer>
);
