type LimitComparison =
  | { status: 'none' }
  | { status: 'within'; difference: number }
  | { status: 'over'; difference: number };

export const compareWithLimit = (calories: number, dailyLimit: number | null): LimitComparison => {
  if (dailyLimit === null) {
    return { status: 'none' };
  }

  return calories > dailyLimit
    ? { status: 'over', difference: calories - dailyLimit }
    : { status: 'within', difference: dailyLimit - calories };
};
