import { z } from 'zod';

import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';
import { TRANSACTION_TYPE_LIST } from '@supertool/entities/src/transaction/model/transaction-type';

export const categoryFormSchema = z.object({
  name: z
    .string('nameRequired')
    .trim()
    .min(NAME_MIN_LENGTH, 'nameRequired')
    .max(NAME_MAX_LENGTH, 'nameTooLong'),
  type: z.enum(TRANSACTION_TYPE_LIST, 'typeRequired'),
  parentId: z.string().nullable().optional(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;
