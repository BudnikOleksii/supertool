import { expect, it, vi } from 'vitest';

import NewRecipePage from './page';

const { getServerPorts, requireProfile } = vi.hoisted(() => ({
  getServerPorts: vi.fn(),
  requireProfile: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', () => ({ setRequestLocale: vi.fn(), getTranslations: vi.fn() }));

vi.mock('next-intl/navigation', () => ({ createNavigation: () => ({}) }));

vi.mock('@supertool/app-shell/src/composition/get-server-ports', () => ({ getServerPorts }));

vi.mock('@supertool/app-shell/src/guards/require-profile', () => ({ requireProfile }));

const REDIRECT_SIGNAL = new Error('redirect');
const renderNewRecipePage = NewRecipePage;

it('opens the form only for a person with a session', async () => {
  const backendApi = {};
  getServerPorts.mockResolvedValue({ backendApi });
  requireProfile.mockRejectedValue(REDIRECT_SIGNAL);

  const props = {
    params: Promise.resolve({ locale: 'en' }),
    searchParams: Promise.resolve({}),
  };

  await expect(renderNewRecipePage(props)).rejects.toBe(REDIRECT_SIGNAL);
  expect(requireProfile).toHaveBeenCalledExactlyOnceWith({
    backendApi,
    locale: 'en',
  });
});
