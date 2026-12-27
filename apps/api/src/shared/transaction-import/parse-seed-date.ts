import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';

const DATE_PAD_LENGTH = 2;

const convertToIsoDate = (datePart: string): string => {
  const [month = '', day = '', year = ''] = datePart.split('/');

  return [year, month.padStart(DATE_PAD_LENGTH, '0'), day.padStart(DATE_PAD_LENGTH, '0')].join('-');
};

export const parseSeedDate = (sourceDate: string): string => {
  const [datePart = ''] = sourceDate.trim().split(' ');
  const isoDate = datePart.includes('/') ? convertToIsoDate(datePart) : datePart;

  if (!checkIsCalendarDate(isoDate)) {
    throw new Error(`Unparseable seed date: ${sourceDate}`);
  }

  return isoDate;
};
