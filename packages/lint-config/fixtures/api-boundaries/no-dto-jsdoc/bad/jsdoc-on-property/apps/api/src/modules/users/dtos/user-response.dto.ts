import { ApiProperty } from '@nestjs/swagger';

export class UserResponseDto {
  /** The address the user signs in with. */
  @ApiProperty()
  email!: string;
}
