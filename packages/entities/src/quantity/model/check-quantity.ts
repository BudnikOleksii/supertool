import {
  DIARY_MAX_GRAMS,
  DIARY_MAX_PORTIONS,
  DIARY_MIN_GRAMS,
  DIARY_MIN_PORTIONS,
  DIARY_PORTIONS_MAX_DECIMALS,
} from '@supertool/config/src/api-limits/food-diary';

const PORTIONS_PATTERN = new RegExp(
  String.raw`^\d+(?:\.\d{1,${DIARY_PORTIONS_MAX_DECIMALS}})?$`,
  'u',
);
const GRAMS_PATTERN = /^\d+$/u;

export const checkArePortionsValid = (value: string): boolean =>
  PORTIONS_PATTERN.test(value) &&
  Number(value) >= DIARY_MIN_PORTIONS &&
  Number(value) <= DIARY_MAX_PORTIONS;

export const checkAreGramsValid = (value: string): boolean =>
  GRAMS_PATTERN.test(value) && Number(value) >= DIARY_MIN_GRAMS && Number(value) <= DIARY_MAX_GRAMS;
