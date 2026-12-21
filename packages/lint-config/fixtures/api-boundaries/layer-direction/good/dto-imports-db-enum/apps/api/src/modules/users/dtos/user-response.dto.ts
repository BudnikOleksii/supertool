import type { Role } from '../../../database/schemas/enums';

import { roleEnum } from '../../../database/schemas/enums';

export class UserResponseDto {
  role!: Role;

  static readonly ROLE_LIST = roleEnum.enumValues;
}
