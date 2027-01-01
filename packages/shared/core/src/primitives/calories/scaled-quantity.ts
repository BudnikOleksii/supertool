const ROUNDING_FACTOR = 2;

export const QUANTITY_SCALE = 100;

export const scaleQuantity = (quantity: number): number => Math.round(quantity * QUANTITY_SCALE);

export const divideHalfUp = (dividend: number, divisor: number): number =>
  Math.floor((ROUNDING_FACTOR * dividend + divisor) / (ROUNDING_FACTOR * divisor));
