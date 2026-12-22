import { Inject, Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';

import type { HealthResponseDto } from './dtos/health-response.dto';

import { HealthRepository } from './health.repository';

@Injectable()
export class HealthService {
  constructor(
    @Inject(HealthRepository) private readonly healthRepository: HealthRepository,
    @Inject(Logger) private readonly logger: Logger,
  ) {}

  async check(): Promise<HealthResponseDto> {
    try {
      await this.healthRepository.ping();
      return { status: 'ok', database: 'up' };
    } catch (error) {
      this.logger.error({ err: error }, 'Database ping failed');
      return { status: 'degraded', database: 'down' };
    }
  }
}
