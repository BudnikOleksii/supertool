import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ServerPorts } from '@supertool/core/src/ports/registry';
import { createFakeServerPorts } from '@supertool/port-fakes/src/create-fake-server-ports';

import { assignDefaultCategories, completeOnboarding, updateDefaultCurrency } from './onboarding';

const { createServerPorts } = vi.hoisted(() => ({
  createServerPorts: vi.fn<() => Promise<Pick<ServerPorts, 'backendApi'>>>(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('../composition/create-server-ports', () => ({ createServerPorts }));

const RESULT = { topLevelCreated: 18, childrenCreated: 39 };

const updateMe = vi.fn();
const createDefaults = vi.fn();

describe('the actions of the onboarding', () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it('save the currency and the end of the onboarding with the ports of the request', async () => {
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { users: { updateMe } } }),
    );

    expect(await updateDefaultCurrency('UAH')).toEqual({ status: 'success' });
    expect(await completeOnboarding()).toEqual({ status: 'success' });
    expect(updateMe.mock.calls).toEqual([
      [{ defaultCurrency: 'UAH' }],
      [{ onboardingCompleted: true }],
    ]);
  });

  it('add the default categories with the ports of the request', async () => {
    createDefaults.mockResolvedValue(RESULT);
    createServerPorts.mockResolvedValue(
      createFakeServerPorts({ backendApi: { categories: { createDefaults } } }),
    );

    expect(await assignDefaultCategories()).toEqual({ status: 'success', result: RESULT });
    expect(createDefaults).toHaveBeenCalledOnce();
  });
});
