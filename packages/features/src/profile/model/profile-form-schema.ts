import { z } from 'zod';

import { CURRENCY_CODE_LIST } from '@supertool/config/src/api-limits/currency';
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from '@supertool/config/src/api-limits/validation';
import { LOCALE_CODE_LIST } from '@supertool/config/src/i18n/locales';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';

type StoredName = UserResponseDto['firstName'];

export interface StoredNames {
  firstName: StoredName;
  lastName: StoredName;
}

const FIRST_NAME_REQUIRED = 'firstNameRequired';

const nameSchema = z.string().trim().max(NAME_MAX_LENGTH, 'nameTooLong');

const profileFormSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema.optional(),
  locale: z.enum(LOCALE_CODE_LIST, 'localeInvalid'),
  defaultCurrency: z.enum(CURRENCY_CODE_LIST, 'currencyInvalid').optional(),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

export const updateProfileSchema = profileFormSchema.extend({
  firstName: nameSchema.min(NAME_MIN_LENGTH, FIRST_NAME_REQUIRED).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

const checkIsSameName = (name: string | undefined, storedName: StoredName): boolean =>
  (name ?? '') === (storedName ?? '').trim();

/**
 * A first name is required, except while a user who never had one leaves both names alone: that user
 * can still save the language and the currency.
 */
export const createProfileFormSchema = (storedNames: StoredNames) =>
  profileFormSchema.refine(
    ({ firstName, lastName }) =>
      firstName !== '' ||
      (checkIsSameName(firstName, storedNames.firstName) &&
        checkIsSameName(lastName, storedNames.lastName)),
    { path: ['firstName'], message: FIRST_NAME_REQUIRED },
  );

/** Names that are left out keep their stored values, and with them the display name. */
export const toUpdateProfileInput = ({
  firstName,
  lastName,
  ...settings
}: ProfileFormValues): UpdateProfileInput =>
  firstName === '' ? settings : { ...settings, firstName, lastName };
