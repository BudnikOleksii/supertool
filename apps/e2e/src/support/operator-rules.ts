const NOTE_WORD = 'Continuousnote';
const NOTE_WORD_COUNT = 6;

export const ACTIVE_RULE_COUNT = 51;

export const FIRST_RULE_DATE = '2099-01-01';

export const RULE_CATEGORY = { parentName: 'Базові потреби', name: 'Продукти' } as const;

export const FULL_RULE = {
  amount: '1234.56',
  note: NOTE_WORD.repeat(NOTE_WORD_COUNT),
  interval: 'week',
  step: 2,
  endDate: '2099-12-31',
  lastDate: '2099-12-31',
} as const;

export const RHYTHM_LIST = [
  { interval: 'day', step: 1, text: { en: 'daily', uk: 'щодня' } },
  { interval: 'day', step: 2, text: { en: 'every 2 days', uk: 'кожні 2 дні' } },
  { interval: 'day', step: 5, text: { en: 'every 5 days', uk: 'кожні 5 днів' } },
  { interval: 'day', step: 11, text: { en: 'every 11 days', uk: 'кожні 11 днів' } },
  { interval: 'day', step: 21, text: { en: 'every 21 days', uk: 'кожен 21 день' } },
  { interval: 'day', step: 22, text: { en: 'every 22 days', uk: 'кожні 22 дні' } },
  { interval: 'day', step: 99, text: { en: 'every 99 days', uk: 'кожні 99 днів' } },
  { interval: 'week', step: 1, text: { en: 'weekly', uk: 'щотижня' } },
  { interval: 'week', step: 2, text: { en: 'every 2 weeks', uk: 'кожні 2 тижні' } },
  { interval: 'week', step: 5, text: { en: 'every 5 weeks', uk: 'кожні 5 тижнів' } },
  { interval: 'week', step: 11, text: { en: 'every 11 weeks', uk: 'кожні 11 тижнів' } },
  { interval: 'week', step: 21, text: { en: 'every 21 weeks', uk: 'кожен 21 тиждень' } },
  { interval: 'week', step: 22, text: { en: 'every 22 weeks', uk: 'кожні 22 тижні' } },
  { interval: 'week', step: 99, text: { en: 'every 99 weeks', uk: 'кожні 99 тижнів' } },
  { interval: 'month', step: 1, text: { en: 'monthly', uk: 'щомісяця' } },
  { interval: 'month', step: 2, text: { en: 'every 2 months', uk: 'кожні 2 місяці' } },
  { interval: 'month', step: 5, text: { en: 'every 5 months', uk: 'кожні 5 місяців' } },
  { interval: 'month', step: 11, text: { en: 'every 11 months', uk: 'кожні 11 місяців' } },
  { interval: 'month', step: 21, text: { en: 'every 21 months', uk: 'кожен 21 місяць' } },
  { interval: 'month', step: 22, text: { en: 'every 22 months', uk: 'кожні 22 місяці' } },
  { interval: 'month', step: 99, text: { en: 'every 99 months', uk: 'кожні 99 місяців' } },
  { interval: 'year', step: 1, text: { en: 'yearly', uk: 'щороку' } },
  { interval: 'year', step: 2, text: { en: 'every 2 years', uk: 'кожні 2 роки' } },
  { interval: 'year', step: 5, text: { en: 'every 5 years', uk: 'кожні 5 років' } },
  { interval: 'year', step: 11, text: { en: 'every 11 years', uk: 'кожні 11 років' } },
  { interval: 'year', step: 21, text: { en: 'every 21 years', uk: 'кожен 21 рік' } },
  { interval: 'year', step: 22, text: { en: 'every 22 years', uk: 'кожні 22 роки' } },
  { interval: 'year', step: 99, text: { en: 'every 99 years', uk: 'кожні 99 років' } },
] as const;

export const LAST_ACTIVE_RULE_AMOUNT = '51.00';

export const PAUSED_RULE_AMOUNT = '701.00';

export const FINISHED_RULE_AMOUNT = '702.00';
