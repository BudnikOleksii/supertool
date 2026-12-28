import type { UserSession } from '@thallesp/nestjs-better-auth';

import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RECURRING_TRANSACTION_STATUS } from '@supertool/config/src/api-limits/recurring-transaction';

import type { auth } from '../../auth/auth';
import type { CreateRecurringTransactionDto } from './dtos/create-recurring-transaction.dto';

import { RecurringTransactionsController } from './recurring-transactions.controller';
import { RecurringTransactionsService } from './recurring-transactions.service';

const SESSION = { user: { id: 'user-id' } } as unknown as UserSession<typeof auth>;

const INPUT_DTO: CreateRecurringTransactionDto = {
  type: 'expense',
  amount: '15000.00',
  currency: 'UAH',
  categoryId: 'category-id',
  startDate: '2027-01-05',
  interval: 'month',
  step: 1,
};

const service = {
  findAll: vi.fn(),
  findOne: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  bulkDelete: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
};

const createController = async (): Promise<RecurringTransactionsController> => {
  const moduleRef = await Test.createTestingModule({
    controllers: [RecurringTransactionsController],
    providers: [{ provide: RecurringTransactionsService, useValue: service }],
  }).compile();

  return moduleRef.get(RecurringTransactionsController);
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('RecurringTransactionsController', () => {
  it('forwards the session user id, the page and the status to the service', async () => {
    const controller = await createController();
    const expectedResult = { data: [], meta: { page: 1, limit: 50, total: 0 } };
    service.findAll.mockResolvedValue(expectedResult);
    const query = { page: 1, status: RECURRING_TRANSACTION_STATUS.paused };

    await expect(controller.findAll(SESSION, query)).resolves.toBe(expectedResult);
    expect(service.findAll).toHaveBeenCalledWith('user-id', query);
  });

  it('forwards the session user id and the rule id to the service', async () => {
    const controller = await createController();
    const expectedResult = { id: 'rule-id' };
    service.findOne.mockResolvedValue(expectedResult);

    await expect(controller.findOne(SESSION, 'rule-id')).resolves.toBe(expectedResult);
    expect(service.findOne).toHaveBeenCalledWith('user-id', 'rule-id');
  });

  it('forwards the session user id and the body to the service on create', async () => {
    const controller = await createController();
    const expectedResult = { id: 'rule-id' };
    service.create.mockResolvedValue(expectedResult);

    await expect(controller.create(SESSION, INPUT_DTO)).resolves.toBe(expectedResult);
    expect(service.create).toHaveBeenCalledWith('user-id', INPUT_DTO);
  });

  it('forwards the session user id, the rule id and the body to the service on update', async () => {
    const controller = await createController();
    const expectedResult = { id: 'rule-id' };
    service.update.mockResolvedValue(expectedResult);

    await expect(controller.update(SESSION, 'rule-id', INPUT_DTO)).resolves.toBe(expectedResult);
    expect(service.update).toHaveBeenCalledWith('user-id', 'rule-id', INPUT_DTO);
  });

  it('forwards the session user id and the rule id to the service on delete', async () => {
    const controller = await createController();

    await expect(controller.remove(SESSION, 'rule-id')).resolves.toBeUndefined();
    expect(service.delete).toHaveBeenCalledWith('user-id', 'rule-id');
  });

  it('forwards the session user id and the id list to the service on bulk delete', async () => {
    const controller = await createController();
    const expectedResult = { deletedCount: 1, failedList: [] };
    service.bulkDelete.mockResolvedValue(expectedResult);

    await expect(controller.bulkDelete(SESSION, { idList: ['rule-id'] })).resolves.toBe(
      expectedResult,
    );
    expect(service.bulkDelete).toHaveBeenCalledWith('user-id', ['rule-id']);
  });

  it.each(['pause', 'resume'] as const)(
    'forwards the session user id and the rule id to the service on %s',
    async (action) => {
      const controller = await createController();
      const expectedResult = { id: 'rule-id' };
      service[action].mockResolvedValue(expectedResult);

      await expect(controller[action](SESSION, 'rule-id')).resolves.toBe(expectedResult);
      expect(service[action]).toHaveBeenCalledWith('user-id', 'rule-id');
    },
  );
});
