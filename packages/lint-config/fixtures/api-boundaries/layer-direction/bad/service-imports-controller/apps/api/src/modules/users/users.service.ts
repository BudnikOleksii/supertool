import { Injectable } from '@nestjs/common';

import { UsersController } from './users.controller';

@Injectable()
export class UsersService {
  readonly controllerName = UsersController.name;
}
