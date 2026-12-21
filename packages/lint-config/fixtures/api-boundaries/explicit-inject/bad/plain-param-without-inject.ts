import { Inject, Injectable, Logger } from '@nestjs/common';

import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(
    @Inject(UsersRepository) private readonly usersRepository: UsersRepository,
    logger: Logger,
  ) {
    logger.log(this.usersRepository);
  }
}
