import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import type { auth } from '../../auth/auth';

import { DiaryWeeksController } from './diary-weeks.controller';
import { FoodDiaryService } from './food-diary.service';

const SESSION = { user: { id: 'user-id' } } as unknown as UserSession<typeof auth>;
const CURRENT_WEEK = { todayDate: '2027-01-15', dayList: [] };
const DATE = '2027-01-05';
const EARLIER_WEEK = { todayDate: '2027-01-15', dayList: [] };
const service = { findCurrentWeek: vi.fn(), findWeek: vi.fn() };

describe('DiaryWeeksController', () => {
  it('forwards the session user id, and the date of the path', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DiaryWeeksController],
      providers: [{ provide: FoodDiaryService, useValue: service }],
    }).compile();
    const controller = moduleRef.get(DiaryWeeksController);
    service.findCurrentWeek.mockResolvedValue(CURRENT_WEEK);
    service.findWeek.mockResolvedValue(EARLIER_WEEK);

    await expect(controller.findCurrent(SESSION)).resolves.toBe(CURRENT_WEEK);
    await expect(controller.findOne(SESSION, DATE)).resolves.toBe(EARLIER_WEEK);
    expect(service.findCurrentWeek).toHaveBeenCalledWith('user-id');
    expect(service.findWeek).toHaveBeenCalledWith('user-id', DATE);
  });
});
