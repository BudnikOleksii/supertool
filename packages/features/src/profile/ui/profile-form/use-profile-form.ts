import { zodResolver } from '@hookform/resolvers/zod';
import { useActionState, useCallback, useTransition } from 'react';
import { useForm } from 'react-hook-form';

import { checkIsCurrencyCode } from '@supertool/config/src/api-limits/currency';
import { checkIsLocaleCode, DEFAULT_LOCALE } from '@supertool/config/src/i18n/locales';
import type { UserResponseDto } from '@supertool/core/src/api-contract/types.gen';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';
import { INITIAL_ACTION_STATE } from '@supertool/lib/src/action-state/action-state';

import type { UpdateProfileAction } from '../../api/create-update-profile-action';
import type { ProfileFormValues } from '../../model/profile-form-schema';

import { profileFormSchema } from '../../model/profile-form-schema';

interface UseProfileFormParams {
  profile: UserResponseDto;
  updateAction: UpdateProfileAction;
}

const getDefaultValues = (profile: UserResponseDto): ProfileFormValues => ({
  firstName: profile.firstName ?? '',
  lastName: profile.lastName ?? '',
  locale: checkIsLocaleCode(profile.locale) ? profile.locale : DEFAULT_LOCALE,
  defaultCurrency:
    profile.defaultCurrency && checkIsCurrencyCode(profile.defaultCurrency)
      ? profile.defaultCurrency
      : undefined,
});

export const useProfileForm = ({ profile, updateAction }: UseProfileFormParams) => {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: getDefaultValues(profile),
    mode: 'onBlur',
  });

  const [isPending, startTransition] = useTransition();
  const [state, submitAction] = useActionState(
    async (_previousState: ActionState, values: ProfileFormValues): Promise<ActionState> =>
      updateAction(values),
    INITIAL_ACTION_STATE,
  );

  const handleFormSubmit = useCallback(
    (values: ProfileFormValues) => {
      startTransition(() => {
        submitAction(values);
      });
    },
    [submitAction, startTransition],
  );

  return {
    register,
    handleSubmit,
    control,
    errors,
    isPending,
    state,
    handleFormSubmit,
  };
};
