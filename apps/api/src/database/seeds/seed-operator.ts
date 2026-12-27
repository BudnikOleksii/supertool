import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import { and, eq } from 'drizzle-orm';

import { splitFullName } from '@supertool/core/src/primitives/full-name/full-name';

import type { Env } from '../../app/env.schema';

import { auth } from '../../auth/auth';
import { accounts } from '../schemas/accounts';
import { ADMIN_ROLE } from '../schemas/enums';
import { users } from '../schemas/users';

const SEED_DEFAULT_CURRENCY = 'UAH';
const CREDENTIAL_PROVIDER_ID = 'credential';

interface SeedOperatorOptions {
  db: NodePgDatabase;
  env: Env;
}

interface StoredOperator {
  id: string;
  role: string;
  defaultCurrency: string | null;
  onboardingCompleted: boolean;
}

const findOperatorByEmail = async (
  db: NodePgDatabase,
  email: string,
): Promise<StoredOperator | undefined> => {
  const [operator] = await db
    .select({
      id: users.id,
      role: users.role,
      defaultCurrency: users.defaultCurrency,
      onboardingCompleted: users.onboardingCompleted,
    })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  return operator;
};

const promoteToAdmin = async (db: NodePgDatabase, userId: string): Promise<void> => {
  await db.update(users).set({ role: ADMIN_ROLE }).where(eq(users.id, userId));
};

const ensureDefaultCurrency = async (db: NodePgDatabase, userId: string): Promise<void> => {
  await db
    .update(users)
    .set({ defaultCurrency: SEED_DEFAULT_CURRENCY })
    .where(eq(users.id, userId));
};

const ensureOnboardingCompleted = async (db: NodePgDatabase, userId: string): Promise<void> => {
  await db.update(users).set({ onboardingCompleted: true }).where(eq(users.id, userId));
};

const checkHasCredentialAccount = async (db: NodePgDatabase, userId: string): Promise<boolean> => {
  const [account] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, CREDENTIAL_PROVIDER_ID)))
    .limit(1);

  return account !== undefined;
};

const createCredentialAccount = async (userId: string, password: string): Promise<void> => {
  const context = await auth.$context;

  await context.internalAdapter.linkAccount({
    userId,
    providerId: CREDENTIAL_PROVIDER_ID,
    accountId: userId,
    password: await context.password.hash(password),
  });
};

const createOperator = async ({ db, env }: SeedOperatorOptions): Promise<StoredOperator> => {
  const { firstName, lastName } = splitFullName(env.SEED_OPERATOR_NAME);

  await auth.api.signUpEmail({
    body: {
      email: env.SEED_OPERATOR_EMAIL,
      password: env.SEED_OPERATOR_PASSWORD,
      name: env.SEED_OPERATOR_NAME,
      firstName,
      ...(lastName !== null && { lastName }),
    },
  });

  const created = await findOperatorByEmail(db, env.SEED_OPERATOR_EMAIL);

  if (!created) {
    throw new Error('Operator account creation via better-auth did not persist a user');
  }

  return created;
};

const completeOperator = async (
  { db, env }: SeedOperatorOptions,
  operator: StoredOperator,
): Promise<void> => {
  if (!(await checkHasCredentialAccount(db, operator.id))) {
    await createCredentialAccount(operator.id, env.SEED_OPERATOR_PASSWORD);
  }

  if (operator.role !== ADMIN_ROLE) {
    await promoteToAdmin(db, operator.id);
  }

  if (operator.defaultCurrency === null) {
    await ensureDefaultCurrency(db, operator.id);
  }

  if (!operator.onboardingCompleted) {
    await ensureOnboardingCompleted(db, operator.id);
  }
};

export const seedOperator = async (options: SeedOperatorOptions): Promise<string> => {
  const operator =
    (await findOperatorByEmail(options.db, options.env.SEED_OPERATOR_EMAIL)) ??
    (await createOperator(options));

  await completeOperator(options, operator);

  return operator.id;
};
