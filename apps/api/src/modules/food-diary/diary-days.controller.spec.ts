import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import type { auth } from '../../auth/auth';

import { DiaryDaysController } from './diary-days.controller';
import { FoodDiaryService } from './food-diary.service';

const SESSION = { user: { id: 'user-id' } } as unknown as UserSession<typeof auth>;
const TODAY = { date: '2027-01-15' };
const EARLIER_DAY = { date: '2027-01-14' };
const service = { findToday: vi.fn(), findDay: vi.fn() };

describe('DiaryDaysController', () => {
  it('forwards the session user id, and the date of the path', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DiaryDaysController],
      providers: [{ provide: FoodDiaryService, useValue: service }],
    }).compile();
    const controller = moduleRef.get(DiaryDaysController);
    service.findToday.mockResolvedValue(TODAY);
    service.findDay.mockResolvedValue(EARLIER_DAY);

    await expect(controller.findToday(SESSION)).resolves.toBe(TODAY);
    await expect(controller.findOne(SESSION, EARLIER_DAY.date)).resolves.toBe(EARLIER_DAY);
    expect(service.findToday).toHaveBeenCalledWith('user-id');
    expect(service.findDay).toHaveBeenCalledWith('user-id', EARLIER_DAY.date);
  });
});
