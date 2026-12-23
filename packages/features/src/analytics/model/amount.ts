const ZERO_AMOUNT_PATTERN = /^-?0+(?:\.0+)?$/u;
const MINUS_SIGN = '-';

export const checkIsZeroAmount = (amount: string): boolean => ZERO_AMOUNT_PATTERN.test(amount);

export const checkIsNegativeAmount = (amount: string): boolean =>
  amount.startsWith(MINUS_SIGN) && !checkIsZeroAmount(amount);
