const BYTES_PER_KILOBYTE = 1000;
const BYTES_PER_MEGABYTE = 1_000_000;
const WHOLE_UNIT_FRACTION_DIGITS = 0;
const MEGABYTE_FRACTION_DIGITS = 1;
const WHITESPACE_PATTERN = /\s/gu;
const NO_BREAK_SPACE = '\u00A0';

const formatInUnit = (value: number, locale: string, options: Intl.NumberFormatOptions): string =>
  new Intl.NumberFormat(locale, { style: 'unit', ...options })
    .format(value)
    .replaceAll(WHITESPACE_PATTERN, NO_BREAK_SPACE);

export const formatFileSize = (sizeBytes: number, locale: string): string => {
  if (sizeBytes < BYTES_PER_KILOBYTE) {
    return formatInUnit(sizeBytes, locale, {
      unit: 'byte',
      unitDisplay: 'long',
      maximumFractionDigits: WHOLE_UNIT_FRACTION_DIGITS,
    });
  }

  if (sizeBytes < BYTES_PER_MEGABYTE) {
    return formatInUnit(sizeBytes / BYTES_PER_KILOBYTE, locale, {
      unit: 'kilobyte',
      maximumFractionDigits: WHOLE_UNIT_FRACTION_DIGITS,
    });
  }

  return formatInUnit(sizeBytes / BYTES_PER_MEGABYTE, locale, {
    unit: 'megabyte',
    maximumFractionDigits: MEGABYTE_FRACTION_DIGITS,
  });
};
