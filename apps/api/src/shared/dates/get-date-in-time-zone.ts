interface GetDateInTimeZoneInput {
  now: Date;
  timeZone: string;
}

const DATE_FORMAT_LOCALE = 'en-u-ca-gregory-nu-latn';

export const getDateInTimeZone = ({ now, timeZone }: GetDateInTimeZoneInput): string => {
  const partList = new Intl.DateTimeFormat(DATE_FORMAT_LOCALE, {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const getPart = (type: Intl.DateTimeFormatPartTypes): string =>
    partList.find((part) => part.type === type)?.value ?? '';

  return `${getPart('year')}-${getPart('month')}-${getPart('day')}`;
};
