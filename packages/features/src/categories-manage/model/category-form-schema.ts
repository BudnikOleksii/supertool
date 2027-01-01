import { z } from 'zod';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { POSITIVE_AMOUNT_PATTERN } from '@supertool/config/src/api-limits/transaction-validation';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';
import { normalizeAmount } from '@supertool/core/src/primitives/money/normalize-amount';
import { replaceDecimalComma } from '@supertool/core/src/primitives/money/replace-decimal-comma';
import {
  TRANSACTION_TYPE,
  TRANSACTION_TYPE_LIST,
} from '@supertool/entities/src/transaction/model/transaction-type';

const categorySchema = z.object({
  name: z
    .string('nameRequired')
    .trim()
    .min(NAME_MIN_LENGTH, 'nameRequired')
    .max(NAME_MAX_LENGTH, 'nameTooLong'),
  type: z.enum(TRANSACTION_TYPE_LIST, 'typeRequired'),
  parentId: z.string().nullable().optional(),
});

export const limitAmountSchema = z
  .string()
  .trim()
  .overwrite(replaceDecimalComma)
  .regex(POSITIVE_AMOUNT_PATTERN)
  .transform(normalizeAmount);

export const checkCanHaveLimit = ({
  type,
  parentId,
}: Pick<z.infer<typeof categorySchema>, 'type' | 'parentId'>): boolean =>
  type === TRANSACTION_TYPE.expense && !parentId;

export const categoryFormSchema = categorySchema
  .extend({ monthlyLimit: z.string().trim() })
  .refine(
    (values) =>
      !checkCanHaveLimit(values) ||
      values.monthlyLimit === '' ||
      limitAmountSchema.safeParse(values.monthlyLimit).success,
    { path: ['monthlyLimit'], error: 'monthlyLimitInvalid', when: () => true },
  );

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const categoryInputSchema = categorySchema.extend({
  monthlyLimit: z
    .object({ amount: limitAmountSchema, currency: z.enum(CURRENCY_CODE_LIST) })
    .nullable()
    .optional(),
});

export type CategoryInput = z.infer<typeof categoryInputSchema>;
