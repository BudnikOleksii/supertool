import { z } from 'zod';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import {
  RECURRING_TRANSACTION_MAX_STEP,
  RECURRING_TRANSACTION_MIN_STEP,
} from '@supertool/config/src/api-limits/recurring-transaction';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';
import {
  checkIsCalendarDate,
  checkIsOrderedDateRange,
} from '@supertool/core/src/primitives/date/calendar-date';
import { normalizeAmount } from '@supertool/core/src/primitives/money/normalize-amount';
import { replaceDecimalComma } from '@supertool/core/src/primitives/money/replace-decimal-comma';
import { checkIsSelectableDate } from '@supertool/entities/src/period/model/period';
import { TRANSACTION_TYPE_LIST } from '@supertool/entities/src/transaction/model/transaction-type';

import { RECURRENCE_INTERVAL_LIST } from './recurrence-interval';

const CATEGORY_ID_MIN_LENGTH = 1;
const WHOLE_NUMBER_PATTERN = /^\d+$/u;

const checkIsStep = (value: string): boolean =>
  WHOLE_NUMBER_PATTERN.test(value) &&
  Number(value) >= RECURRING_TRANSACTION_MIN_STEP &&
  Number(value) <= RECURRING_TRANSACTION_MAX_STEP;

const fieldSchema = z.object({
  type: z.enum(TRANSACTION_TYPE_LIST, 'typeInvalid'),
  amount: z
    .string('amountInvalid')
    .trim()
    .overwrite(replaceDecimalComma)
    .regex(POSITIVE_AMOUNT_PATTERN, 'amountInvalid')
    .transform(normalizeAmount),
  currency: z.enum(CURRENCY_CODE_LIST, 'currencyInvalid'),
  categoryId: z.string().min(CATEGORY_ID_MIN_LENGTH, 'categoryRequired'),
  note: z.string().trim(),
  startDate: z
    .string()
    .refine(checkIsCalendarDate, { error: 'dateInvalid', abort: true })
    .refine(checkIsSelectableDate, 'startDateOutOfRange'),
  interval: z.enum(RECURRENCE_INTERVAL_LIST),
  step: z.string().trim().refine(checkIsStep, 'stepInvalid'),
  endDate: z.string().refine((value) => value === '' || checkIsCalendarDate(value), 'dateInvalid'),
});

const dateRangeSchema = fieldSchema.pick({ startDate: true, endDate: true });

export const recurringTransactionFormSchema = fieldSchema.refine(
  ({ startDate, endDate }) => endDate === '' || checkIsOrderedDateRange(startDate, endDate),
  {
    error: 'endDateBeforeStart',
    path: ['endDate'],
    when: ({ value }) => dateRangeSchema.safeParse(value).success,
  },
);

export type RecurringTransactionFormValues = z.infer<typeof recurringTransactionFormSchema>;
