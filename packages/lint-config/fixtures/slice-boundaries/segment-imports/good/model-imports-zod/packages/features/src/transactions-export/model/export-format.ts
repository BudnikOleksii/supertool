import { z } from 'zod';

import type { BackendApi } from '@supertool/core/src/ports/backend-api';
import { getMonthDateRange } from '@supertool/entities/src/period/model/get-month-date-range';

export const exportFormatSchema = z.enum(['csv', 'json']);
export const range = getMonthDateRange;
export type Api = BackendApi;
