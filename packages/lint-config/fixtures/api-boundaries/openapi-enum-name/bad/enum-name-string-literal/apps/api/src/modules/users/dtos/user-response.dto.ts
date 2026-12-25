import { ApiProperty } from '@nestjs/swagger';

export class UserResponseDto {
  @ApiProperty({ enum: ['user', 'admin'], enumName: 'Role' })
  role!: string;
}
