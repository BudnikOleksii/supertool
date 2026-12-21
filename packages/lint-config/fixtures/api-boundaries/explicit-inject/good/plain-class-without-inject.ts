import type { UsersRepository } from './users.repository';

export class UsersRepositoryFake {
  constructor(readonly delegate: UsersRepository) {}
}
