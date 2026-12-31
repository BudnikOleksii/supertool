import { DrizzleQueryError } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { describe, expect, it } from 'vitest';

import { checkIsCategoryLinkRefused } from './check-is-category-link-refused';

const MESSAGE_LENGTH = 100;
const PARENT_CONSTRAINT = 'transaction_categories_parent_id_transaction_categories_id_fk';
const CATEGORY_CONSTRAINT = 'transactions_user_id_category_id_transaction_categories_user_id';
const RECURRING_CONSTRAINT = 'recurring_transactions_user_id_category_id_transaction_categori';

const buildDatabaseError = (code: string, constraint: string): DatabaseError =>
  Object.assign(new DatabaseError('refused', MESSAGE_LENGTH, 'error'), { code, constraint });

const buildRefusal = (code: string, constraint: string): DrizzleQueryError =>
  new DrizzleQueryError('insert', [], buildDatabaseError(code, constraint));

describe('checkIsCategoryLinkRefused', () => {
  it.each([PARENT_CONSTRAINT, CATEGORY_CONSTRAINT, RECURRING_CONSTRAINT])(
    'accepts a refusal of %s',
    (constraint) => {
      expect(checkIsCategoryLinkRefused(buildRefusal('23503', constraint))).toBe(true);
    },
  );

  it.each([
    ['of a deleted user', buildRefusal('23503', 'transactions_user_id_users_id_fk')],
    ['with another code', buildRefusal('23514', CATEGORY_CONSTRAINT)],
    ['without a database error', new DrizzleQueryError('insert', [], new Error('lost'))],
    ['without a cause', new DrizzleQueryError('insert', [])],
    ['that is no failed query', buildDatabaseError('23503', CATEGORY_CONSTRAINT)],
  ])('refuses an error %s', (_name, error) => {
    expect(checkIsCategoryLinkRefused(error)).toBe(false);
  });
});
