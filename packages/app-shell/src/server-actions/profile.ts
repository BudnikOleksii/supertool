'use server';

import { createUpdateLocaleAction } from '@supertool/features/src/profile/api/create-update-locale-action';
import { createUpdateProfileAction } from '@supertool/features/src/profile/api/create-update-profile-action';
import type { ProfileFormValues } from '@supertool/features/src/profile/model/profile-form-schema';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const updateProfile = async (values: ProfileFormValues): Promise<ActionState> =>
  createUpdateProfileAction(await createServerPorts())(values);

export const updateLocale = async (locale: string): Promise<ActionState> =>
  createUpdateLocaleAction(await createServerPorts())(locale);
