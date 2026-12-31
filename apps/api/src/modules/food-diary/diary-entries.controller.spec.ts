import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { auth } from '../../auth/auth';

import { DiaryEntriesController } from './diary-entries.controller';
import { FoodDiaryService } from './food-diary.service';

const SESSION = { user: { id: 'user-id' } } as unknown as UserSession<typeof auth>;
const ENTRY = { id: 'entry-id' };
const service = { create: vi.fn(), update: vi.fn(), delete: vi.fn() };

const createController = async (): Promise<DiaryEntriesController> => {
  const moduleRef = await Test.createTestingModule({
    controllers: [DiaryEntriesController],
    providers: [{ provide: FoodDiaryService, useValue: service }],
  }).compile();

  return moduleRef.get(DiaryEntriesController);
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('DiaryEntriesController', () => {
  it('forwards the session user id and the body on create', async () => {
    const controller = await createController();
    service.create.mockResolvedValue(ENTRY);
    const body = { date: '2027-01-15', calories: 80 };

    await expect(controller.create(SESSION, body)).resolves.toBe(ENTRY);
    expect(service.create).toHaveBeenCalledWith('user-id', body);
  });

  it('forwards the session user id, the entry id and the body on update', async () => {
    const controller = await createController();
    service.update.mockResolvedValue(ENTRY);

    await expect(controller.update(SESSION, 'entry-id', { quantity: 2 })).resolves.toBe(ENTRY);
    expect(service.update).toHaveBeenCalledWith('user-id', 'entry-id', { quantity: 2 });
  });

  it('forwards the session user id and the entry id on delete', async () => {
    const controller = await createController();

    await expect(controller.remove(SESSION, 'entry-id')).resolves.toBeUndefined();
    expect(service.delete).toHaveBeenCalledWith('user-id', 'entry-id');
  });
});
