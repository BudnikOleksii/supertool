import { Inject, Injectable } from '@nestjs/common';

import type { Env } from '../../app/env.schema';

import { ENV } from '../../app/env.schema';
import { getDateInTimeZone } from '../../shared/dates/get-date-in-time-zone';
import { getMonthDateRange } from '../../shared/dates/get-month-date-range';
import { UsersService } from '../users/users.service';

interface DateRange {
  dateFrom: string;
  dateTo: string;
}

@Injectable()
export class AnalyticsScopeService {
  constructor(
    @Inject(UsersService) private readonly usersService: UsersService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async findDefaultCurrency(userId: string): Promise<string | null> {
    return this.usersService.findDefaultCurrency(userId);
  }

  checkIsCurrentMonth({ dateFrom, dateTo }: DateRange): boolean {
    const today = getDateInTimeZone({ now: new Date(), timeZone: this.env.APP_TIME_ZONE });
    const currentMonth = getMonthDateRange(today);

    return dateFrom === currentMonth.dateFrom && dateTo === currentMonth.dateTo;
  }
}
