'use server';

import { createAssignDefaultCategoriesAction } from '@supertool/features/src/onboarding/api/create-assign-default-categories-action';
import { createCompleteOnboardingAction } from '@supertool/features/src/onboarding/api/create-complete-onboarding-action';
import { createUpdateDefaultCurrencyAction } from '@supertool/features/src/onboarding/api/create-update-default-currency-action';
import type { DefaultCategoriesResult } from '@supertool/features/src/onboarding/model/default-categories-result';
import type { ActionState } from '@supertool/lib/src/action-state/action-state';

import { createServerPorts } from '../composition/create-server-ports';

export const updateDefaultCurrency = async (defaultCurrency: string): Promise<ActionState> =>
  createUpdateDefaultCurrencyAction(await createServerPorts())(defaultCurrency);

export const assignDefaultCategories = async (): Promise<DefaultCategoriesResult> =>
  createAssignDefaultCategoriesAction(await createServerPorts())();

export const completeOnboarding = async (): Promise<ActionState> =>
  createCompleteOnboardingAction(await createServerPorts())();
