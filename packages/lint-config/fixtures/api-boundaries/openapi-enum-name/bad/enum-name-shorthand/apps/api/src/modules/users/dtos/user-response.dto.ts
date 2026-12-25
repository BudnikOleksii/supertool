import { ApiProperty } from '@nestjs/swagger';

const enumName = 'Role';

export class UserResponseDto {
  @ApiProperty({ enum: ['user', 'admin'], enumName })
  role!: string;
}
