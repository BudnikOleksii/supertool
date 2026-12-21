import { Controller, Inject } from '@nestjs/common';

import type { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(@Inject(UsersService) private readonly usersService: UsersService) {}
}
