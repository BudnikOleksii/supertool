import { Controller, Inject, Optional } from '@nestjs/common';

import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(@Optional() @Inject(UsersService) private readonly usersService: UsersService) {}
}
