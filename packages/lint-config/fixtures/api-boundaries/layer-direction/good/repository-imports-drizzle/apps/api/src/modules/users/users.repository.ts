import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import type { Database } from '../../database/database.types';

import { DRIZZLE } from '../../database/database.constants';
import { users } from '../../database/schemas/users';

@Injectable()
export class UsersRepository {
  constructor(@Inject(DRIZZLE) private readonly database: Database) {}

  findById = async (id: string) => this.database.select().from(users).where(eq(users.id, id));
}
