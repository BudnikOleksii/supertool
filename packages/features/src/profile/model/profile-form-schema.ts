import { z } from 'zod';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';

export const profileFormSchema = z.object({
  firstName: z.string('firstNameRequired').trim().min(NAME_MIN_LENGTH, 'firstNameRequired'),
  lastName: z.string().trim().optional(),
  locale: z.enum(LOCALE_CODE_LIST, 'localeInvalid'),
  defaultCurrency: z.enum(CURRENCY_CODE_LIST, 'currencyInvalid').optional(),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
