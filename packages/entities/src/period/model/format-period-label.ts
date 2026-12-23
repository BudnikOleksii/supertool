import type { PeriodParts } from './period';

const MONTH_OFFSET = 1;
const FIRST_DAY = 1;

const periodLabelFormatterCache = new Map<string, Intl.DateTimeFormat>();

const getPeriodLabelFormatter = (locale: string): Intl.DateTimeFormat => {
  const cachedFormatter = periodLabelFormatterCache.get(locale);

  if (cachedFormatter !== undefined) {
    return cachedFormatter;
  }

  const formatter = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' });
  periodLabelFormatterCache.set(locale, formatter);

  return formatter;
};

const formatFirstLetterUpperCase = (value: string, locale: string): string => {
  const [firstLetter = '', ...rest] = value;

  return `${firstLetter.toLocaleUpperCase(locale)}${rest.join('')}`;
};

export const formatPeriodLabel = ({ year, month }: PeriodParts, locale: string): string =>
  getPeriodLabelFormatter(locale)
    .formatToParts(new Date(year, month - MONTH_OFFSET, FIRST_DAY))
    .map(({ type, value }) =>
      type === 'month' ? formatFirstLetterUpperCase(value, locale) : value,
    )
    .join('');
