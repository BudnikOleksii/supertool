const formatterCache = new Map<string, Intl.NumberFormat>();

const getCurrencyFormatter = (locale: string, currency: string): Intl.NumberFormat => {
  const cacheKey = `${locale}:${currency}`;
  const cachedFormatter = formatterCache.get(cacheKey);

  if (cachedFormatter !== undefined) {
    return cachedFormatter;
  }

  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency });
  formatterCache.set(cacheKey, formatter);

  return formatter;
};

const checkIsNumericString = (amount: string): amount is `${number}` =>
  Number.isFinite(Number(amount));

export const formatAmount = (amount: string, currency: string, locale: string): string => {
  if (!checkIsNumericString(amount)) {
    return amount;
  }

  return getCurrencyFormatter(locale, currency).format(amount);
};
