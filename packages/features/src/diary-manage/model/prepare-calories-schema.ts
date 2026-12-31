import { z } from 'zod';

const WHOLE_NUMBER_PATTERN = /^\d+$/u;
const EMPTY_LENGTH = 0;

interface CaloriesRule {
  min: number;
  max: number;
  requiredKey: string;
}

export const prepareCaloriesSchema = ({ min, max, requiredKey }: CaloriesRule) =>
  z
    .string(requiredKey)
    .trim()
    .refine((value) => value.length > EMPTY_LENGTH, { error: requiredKey, abort: true })
    .refine(
      (value) => WHOLE_NUMBER_PATTERN.test(value) && Number(value) >= min && Number(value) <= max,
      'caloriesInvalid',
    );
