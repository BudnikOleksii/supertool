export const CHART_COLOR = {
  income: 'var(--on-success-container)',
  expense: 'var(--error)',
  axis: 'var(--on-surface-variant)',
  outline: 'var(--outline-variant)',
  surface: 'var(--surface-container)',
  onSurface: 'var(--on-surface)',
} as const;

export const CHART_HEIGHT = 300;

export const GRID_OPACITY = 0.4;

export const AXIS_TICK = { fill: CHART_COLOR.axis };

export const TOOLTIP_STYLE = {
  contentStyle: {
    backgroundColor: CHART_COLOR.surface,
    border: `1px solid ${CHART_COLOR.outline}`,
    borderRadius: 'var(--radius-md)',
  },
  labelStyle: { color: CHART_COLOR.onSurface },
  itemStyle: { color: CHART_COLOR.onSurface },
  cursor: { fill: CHART_COLOR.axis, fillOpacity: 0.15 },
};
