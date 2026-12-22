import type { OnApplicationShutdown, OnModuleInit } from '@nestjs/common';

import { Inject, Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';

import { logPoolErrors } from '../database/log-pool-errors';
import { authDatabasePool } from './auth';

@Injectable()
export class AuthDatabaseLifecycle implements OnApplicationShutdown, OnModuleInit {
  private poolEndPromise: Promise<void> | null = null;

  constructor(@Inject(Logger) private readonly logger: Logger) {}

  onModuleInit(): void {
    logPoolErrors(authDatabasePool, 'auth', this.logger);
  }

  async onApplicationShutdown(): Promise<void> {
    if (!this.poolEndPromise) {
      this.poolEndPromise = authDatabasePool.end().catch((error: unknown) => {
        this.poolEndPromise = null;
        throw error;
      });
    }
    await this.poolEndPromise;
  }
}
