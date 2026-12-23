import { describe, expect, it } from 'vitest';

import { AXIS_TICK, CHART_COLOR, TOOLTIP_STYLE } from './bar-chart-style';

describe('the style of the bar charts', () => {
  it('maps every chart color to its design token', () => {
    expect(CHART_COLOR).toEqual({
      income: 'var(--on-success-container)',
      expense: 'var(--error)',
      axis: 'var(--on-surface-variant)',
      outline: 'var(--outline-variant)',
      surface: 'var(--surface-container)',
      onSurface: 'var(--on-surface)',
    });
  });

  it('draws the axis and the tooltip with these colors', () => {
    expect(AXIS_TICK.fill).toBe(CHART_COLOR.axis);
    expect(TOOLTIP_STYLE).toMatchObject({
      contentStyle: {
        backgroundColor: CHART_COLOR.surface,
        border: `1px solid ${CHART_COLOR.outline}`,
      },
      labelStyle: { color: CHART_COLOR.onSurface },
      itemStyle: { color: CHART_COLOR.onSurface },
    });
  });
});
