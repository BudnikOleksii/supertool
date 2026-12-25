import { ApiProperty } from '@nestjs/swagger';

/**
 * The profile of the signed-in user.
 */
export class UserResponseDto {
  @ApiProperty()
  email!: string;
}
