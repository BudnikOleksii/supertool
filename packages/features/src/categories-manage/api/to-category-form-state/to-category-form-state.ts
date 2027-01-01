import 'server-only';
import { CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON } from '@supertool/config/src/api-limits/category';
import { parseRefusalReason } from '@supertool/core/src/app-error/parse-refusal-reason';
import { toActionState } from '@supertool/lib/src/action-state/to-action-state';

import type { CategoryFormState } from '../../model/category-form-state';

const REFUSAL_REASON_LIST = Object.values(CATEGORY_MONTHLY_LIMIT_REFUSAL_REASON);

export const toCategoryFormState = (
  error: unknown,
): Extract<CategoryFormState, { status: 'error' }> => {
  const reason = parseRefusalReason(error, REFUSAL_REASON_LIST);

  return reason === undefined ? toActionState(error) : { status: 'error', code: reason };
};
