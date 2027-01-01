import { pgEnum } from 'drizzle-orm/pg-core';

import { DISH_MEASURE } from '@supertool/config/src/api-limits/dish';
import { RECIPE_QUANTITY_UNIT } from '@supertool/config/src/api-limits/recipe';

export const roleEnum = pgEnum('role', ['user', 'admin']);

export type Role = (typeof roleEnum.enumValues)[number];

export const DEFAULT_ROLE: Role = 'user';

export const ADMIN_ROLE: Role = 'admin';

export const transactionTypeEnum = pgEnum('transaction_type', ['income', 'expense']);

export type TransactionType = (typeof transactionTypeEnum.enumValues)[number];

export const TRANSACTION_TYPE_LIST = [...transactionTypeEnum.enumValues];

export const recurrenceIntervalEnum = pgEnum('recurrence_interval', [
  'day',
  'week',
  'month',
  'year',
]);

export type RecurrenceInterval = (typeof recurrenceIntervalEnum.enumValues)[number];

export const RECURRENCE_INTERVAL_LIST = [...recurrenceIntervalEnum.enumValues];

export const dishMeasureEnum = pgEnum('dish_measure', DISH_MEASURE);

export const recipeQuantityUnitEnum = pgEnum('recipe_quantity_unit', RECIPE_QUANTITY_UNIT);
