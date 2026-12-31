import { DrizzleQueryError } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import { describe, expect, it } from 'vitest';

import { checkIsCategoryNameTaken } from './check-is-category-name-taken';

const MESSAGE_LENGTH = 100;
const NAME_CONSTRAINT = 'transaction_categories_user_id_name_type_parent_id_unique';

const buildDatabaseError = (code: string, constraint: string): DatabaseError =>
  Object.assign(new DatabaseError('refused', MESSAGE_LENGTH, 'error'), { code, constraint });

const buildRefusal = (code: string, constraint: string): DrizzleQueryError =>
  new DrizzleQueryError('update', [], buildDatabaseError(code, constraint));

describe('checkIsCategoryNameTaken', () => {
  it('accepts a refusal of the unique constraint of the names', () => {
    expect(checkIsCategoryNameTaken(buildRefusal('23505', NAME_CONSTRAINT))).toBe(true);
  });

  it.each([
    [
      'of the other unique constraint of the table',
      buildRefusal('23505', 'transaction_categories_user_id_id_unique'),
    ],
    ['of another table', buildRefusal('23505', 'users_email_unique')],
    ['with another code', buildRefusal('23503', NAME_CONSTRAINT)],
    ['without a database error', new DrizzleQueryError('update', [], new Error('lost'))],
    ['without a cause', new DrizzleQueryError('update', [])],
    [
      'that is no failed query of Drizzle',
      new Error('other', { cause: buildDatabaseError('23505', NAME_CONSTRAINT) }),
    ],
  ])('refuses an error %s', (_name, error) => {
    expect(checkIsCategoryNameTaken(error)).toBe(false);
  });
});
