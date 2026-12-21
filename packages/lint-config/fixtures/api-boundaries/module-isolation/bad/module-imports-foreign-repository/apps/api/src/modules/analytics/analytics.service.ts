import { Inject, Injectable } from '@nestjs/common';

import { UsersRepository } from '../users/users.repository';

@Injectable()
export class AnalyticsService {
  constructor(@Inject(UsersRepository) private readonly usersRepository: UsersRepository) {}
}
