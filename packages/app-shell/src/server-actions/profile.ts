'use server';

import { createUpdateLocaleAction } from '@supertool/features/src/profile/api/create-update-locale-action';
import { createUpdateProfileAction } from '@supertool/features/src/profile/api/create-update-profile-action';
import type { UpdateProfileInput } from '@supertool/features/src/profile/model/profile-form-schema';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const updateProfile = async (input: UpdateProfileInput): Promise<ActionState> =>
  createUpdateProfileAction(await createServerPorts())(input);

export const updateLocale = async (locale: string): Promise<ActionState> =>
  createUpdateLocaleAction(await createServerPorts())(locale);
