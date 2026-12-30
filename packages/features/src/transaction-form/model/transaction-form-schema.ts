import { z } from 'zod';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';
import { checkIsCalendarDate } from '@supertool/core/src/primitives/date/calendar-date';
import { normalizeAmount } from '@supertool/core/src/primitives/money/normalize-amount';
import { replaceDecimalComma } from '@supertool/core/src/primitives/money/replace-decimal-comma';
import { checkIsSelectableDate } from '@supertool/entities/src/period/model/period';
import { TRANSACTION_TYPE_LIST } from '@supertool/entities/src/transaction/model/transaction-type';

const CATEGORY_ID_MIN_LENGTH = 1;

export const transactionFormSchema = z.object({
  type: z.enum(TRANSACTION_TYPE_LIST, 'typeInvalid'),
  amount: z
    .string('amountInvalid')
    .trim()
    .overwrite(replaceDecimalComma)
    .regex(POSITIVE_AMOUNT_PATTERN, 'amountInvalid')
    .transform(normalizeAmount),
  currency: z.enum(CURRENCY_CODE_LIST, 'currencyInvalid'),
  categoryId: z.string().min(CATEGORY_ID_MIN_LENGTH, 'categoryRequired'),
  date: z
    .string()
    .refine(checkIsCalendarDate, { error: 'dateInvalid', abort: true })
    .refine(checkIsSelectableDate, 'dateOutOfRange'),
  note: z.string().trim().optional(),
});

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;
