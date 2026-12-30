const DECIMAL_COMMA = ',';
const DECIMAL_POINT = '.';

export const replaceDecimalComma = (value: string): string =>
  value.replace(DECIMAL_COMMA, DECIMAL_POINT);
