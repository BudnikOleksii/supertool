import { ApiProperty } from '@nestjs/swagger';

import { OPENAPI_ENUM_NAME } from '../../../shared/constants/openapi-enum-name';

export class UserResponseDto {
  @ApiProperty({ enum: ['user', 'admin'], enumName: OPENAPI_ENUM_NAME.role })
  role!: string;
}
