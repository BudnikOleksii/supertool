import { ApiProperty } from '@nestjs/swagger';

// A plain comment is not documentation of the contract.
export class UserResponseDto {
  /* neither is this one */
  @ApiProperty({ description: 'The address the user signs in with.' })
  email!: string;
}
