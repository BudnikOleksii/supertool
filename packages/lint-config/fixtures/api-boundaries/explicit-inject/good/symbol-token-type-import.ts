import { Inject, Injectable } from '@nestjs/common';

import type { Database } from './database.types';

import { DRIZZLE } from './database.constants';

@Injectable()
export class UsersRepository {
  constructor(@Inject(DRIZZLE) private readonly database: Database) {}
}
