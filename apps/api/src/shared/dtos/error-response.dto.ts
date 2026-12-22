import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

export class ErrorResponseDto {
  @ApiProperty({ example: 404 })
  statusCode!: number;

  @ApiProperty({ enum: Object.values(ErrorCode), enumName: 'ErrorCode' })
  code!: ErrorCode;

  @ApiProperty({ example: 'Resource not found' })
  message!: string;

  @ApiPropertyOptional({ type: Object, additionalProperties: true })
  details?: Record<string, unknown>;
}
