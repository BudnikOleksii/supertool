import { Controller, Inject } from '@nestjs/common';

import type { Database } from '../../database/database.types';

import { DRIZZLE } from '../../database/database.constants';

@Controller('users')
export class UsersController {
  constructor(@Inject(DRIZZLE) private readonly database: Database) {}
}
