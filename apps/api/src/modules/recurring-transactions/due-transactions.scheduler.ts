import type { BeforeApplicationShutdown, OnApplicationBootstrap } from '@nestjs/common';

import { Inject, Injectable } from '@nestjs/common';
import { Logger } from 'nestjs-pino';

import { DueTransactionsService } from './due-transactions.service';
import { getLoggableError } from './get-loggable-error';

const CHECK_INTERVAL_MS = 60_000;

@Injectable()
export class DueTransactionsScheduler implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly abortController = new AbortController();
  private timer: NodeJS.Timeout | undefined = undefined;
  private runningCheck: Promise<void> = Promise.resolve();

  constructor(
    @Inject(DueTransactionsService) private readonly service: DueTransactionsService,
    @Inject(Logger) private readonly logger: Logger,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.startCheck();
  }

  async beforeApplicationShutdown(): Promise<void> {
    this.abortController.abort();
    clearTimeout(this.timer);
    await this.runningCheck;
  }

  private async startCheck(): Promise<void> {
    if (this.abortController.signal.aborted) {
      return;
    }

    this.runningCheck = this.runCheck();
    await this.runningCheck;
  }

  private async runCheck(): Promise<void> {
    const { signal } = this.abortController;

    try {
      await this.service.createDueTransactions({ now: new Date(), signal });
    } catch (error) {
      this.logger.error({ err: getLoggableError(error) }, 'Check of due transactions failed');
    }

    if (!signal.aborted) {
      this.timer = setTimeout(() => void this.startCheck(), CHECK_INTERVAL_MS);
    }
  }
}
