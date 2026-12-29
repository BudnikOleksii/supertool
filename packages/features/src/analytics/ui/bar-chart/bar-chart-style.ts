export const CHART_COLOR = {
  income: 'var(--on-success-container)',
  expense: 'var(--error)',
  axis: 'var(--on-surface-variant)',
  outline: 'var(--outline-variant)',
  surface: 'var(--surface-container)',
  onSurface: 'var(--on-surface)',
} as const;

export const CHART_HEIGHT = 300;

export const CHART_MARGIN = { top: 5, right: 5, bottom: 5, left: 5 };

export const Y_AXIS_WIDTH = 60;

const PLOT_START = CHART_MARGIN.left + Y_AXIS_WIDTH;

const SHIFT_INTO_CHART = `min(0px, 100cqi - ${PLOT_START}px - 100%)`;

export const GRID_OPACITY = 0.4;

export const AXIS_TICK = { fill: CHART_COLOR.axis };

export const TOOLTIP_STYLE = {
  contentStyle: {
    backgroundColor: CHART_COLOR.surface,
    border: `1px solid ${CHART_COLOR.outline}`,
    borderRadius: 'var(--radius-md)',
    position: 'relative',
    left: SHIFT_INTO_CHART,
    whiteSpace: 'normal',
  },
  labelStyle: { color: CHART_COLOR.onSurface },
  itemStyle: { color: CHART_COLOR.onSurface },
  cursor: { fill: CHART_COLOR.axis, fillOpacity: 0.15 },
} as const;
