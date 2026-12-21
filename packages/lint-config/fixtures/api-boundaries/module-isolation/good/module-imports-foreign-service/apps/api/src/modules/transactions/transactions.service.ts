import { Inject, Injectable } from '@nestjs/common';

import { AnalyticsCacheService } from '../analytics/analytics-cache.service';

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(AnalyticsCacheService) private readonly analyticsCacheService: AnalyticsCacheService,
  ) {}
}
