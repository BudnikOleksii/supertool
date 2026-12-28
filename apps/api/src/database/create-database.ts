import type { Pool } from 'pg';

import { drizzle } from 'drizzle-orm/node-postgres';

import type { Database } from './database.types';

export const createDatabase = (pool: Pool): Database => drizzle(pool);
