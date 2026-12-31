import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import type { auth } from '../../auth/auth';

import { DailyLimitController } from './daily-limit.controller';
import { FoodDiaryService } from './food-diary.service';

const SESSION = { user: { id: 'user-id' } } as unknown as UserSession<typeof auth>;
const BODY = { calories: 2000 };
const LIMIT = { ...BODY, startDate: '2027-01-15' };
const service = { setDailyLimit: vi.fn() };

describe('DailyLimitController', () => {
  it('forwards the session user id and the body', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DailyLimitController],
      providers: [{ provide: FoodDiaryService, useValue: service }],
    }).compile();
    service.setDailyLimit.mockResolvedValue(LIMIT);

    await expect(moduleRef.get(DailyLimitController).set(SESSION, BODY)).resolves.toBe(LIMIT);
    expect(service.setDailyLimit).toHaveBeenCalledExactlyOnceWith('user-id', BODY);
  });
});
