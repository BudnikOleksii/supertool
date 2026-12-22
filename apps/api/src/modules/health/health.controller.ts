import { Controller, Get, Inject, Res } from '@nestjs/common';
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';

import { HTTP_STATUS_CODE } from '@supertool/core/src/app-error/http-status-code';

import { HealthResponseDto } from './dtos/health-response.dto';
import { HealthService } from './health.service';

interface HealthHttpResponse {
  status: (statusCode: number) => void;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(@Inject(HealthService) private readonly healthService: HealthService) {}

  @Get()
  @ApiOkResponse({ type: HealthResponseDto })
  @ApiServiceUnavailableResponse({ type: HealthResponseDto })
  async check(@Res({ passthrough: true }) res: HealthHttpResponse): Promise<HealthResponseDto> {
    const report = await this.healthService.check();

    if (report.database === 'down') {
      res.status(HTTP_STATUS_CODE.ServiceUnavailable);
    }

    return report;
  }
}
