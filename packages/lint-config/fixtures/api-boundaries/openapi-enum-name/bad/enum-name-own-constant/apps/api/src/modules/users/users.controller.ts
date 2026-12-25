import { ApiQuery } from '@nestjs/swagger';

const ROLE_ENUM_NAME = 'Role';

export class UsersController {
  @ApiQuery({ name: 'role', enum: ['user', 'admin'], enumName: ROLE_ENUM_NAME })
  list() {
    return [];
  }
}
