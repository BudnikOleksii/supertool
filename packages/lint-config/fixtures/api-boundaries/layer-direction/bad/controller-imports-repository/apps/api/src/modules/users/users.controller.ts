import { Controller, Inject } from '@nestjs/common';

import { UsersRepository } from './users.repository';

@Controller('users')
export class UsersController {
  constructor(@Inject(UsersRepository) private readonly usersRepository: UsersRepository) {}
}
