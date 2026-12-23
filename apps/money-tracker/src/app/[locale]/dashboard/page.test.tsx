import type { ReactElement, ReactNode } from 'react';

import { Children, isValidElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DashboardSummary } from '@supertool/features/src/analytics/ui/DashboardSummary';
import { DashboardTrend } from '@supertool/features/src/analytics/ui/DashboardTrend';

import DashboardPage from './page';

vi.mock('server-only', () => ({}));

vi.mock('next-intl/server', () => ({
  setRequestLocale: vi.fn(),
  getTranslations: async () => (key: string) => key,
}));

vi.mock('@supertool/app-shell/src/composition/get-server-ports', async () => {
  const { createFakeServerPorts } =
    await import('@supertool/port-fakes/src/create-fake-server-ports');

  return { getServerPorts: async () => createFakeServerPorts() };
});

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({}));

vi.mock('../../../utils/resolve-onboarded-profile', () => ({ resolveOnboardedProfile: vi.fn() }));

const JANUARY_TO_FEBRUARY = { dateFrom: '2025-01-01', dateTo: '2025-02-28' };
const FEBRUARY = { dateFrom: '2025-02-01', dateTo: '2025-02-28' };
const FEBRUARY_TO_MARCH = { dateFrom: '2025-02-01', dateTo: '2025-03-15' };

const renderPage = DashboardPage;

interface ContainerProps {
  children?: ReactNode;
}

const checkIsContainer = (node: ReactNode): node is ReactElement<ContainerProps> =>
  isValidElement<ContainerProps>(node);

const getBoundaryKey = async (
  card: unknown,
  searchParams: Record<string, string>,
): Promise<string | null | undefined> => {
  const page = await renderPage({
    params: Promise.resolve({ locale: 'en' }),
    searchParams: Promise.resolve(searchParams),
  });
  const boundaryList = checkIsContainer(page) ? Children.toArray(page.props.children) : [];

  return boundaryList
    .filter(checkIsContainer)
    .find(({ props }) => checkIsContainer(props.children) && props.children.type === card)?.key;
};

describe('DashboardPage', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('keeps the trend on the screen while its months stay the same', async () => {
    const trendKey = await getBoundaryKey(DashboardTrend, FEBRUARY);

    expect(trendKey).toEqual(expect.any(String));
    expect(await getBoundaryKey(DashboardTrend, JANUARY_TO_FEBRUARY)).toBe(trendKey);
    expect(await getBoundaryKey(DashboardTrend, FEBRUARY_TO_MARCH)).not.toBe(trendKey);
  });

  it('starts the summary again when either date changes', async () => {
    const summaryKey = await getBoundaryKey(DashboardSummary, FEBRUARY);

    expect(summaryKey).toEqual(expect.any(String));
    expect(await getBoundaryKey(DashboardSummary, JANUARY_TO_FEBRUARY)).not.toBe(summaryKey);
  });
});
