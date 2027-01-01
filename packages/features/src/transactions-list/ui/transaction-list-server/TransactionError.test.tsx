import { render, screen } from '@testing-library/react';
import { describe, it, vi } from 'vitest';

import { TransactionError } from './TransactionError';

vi.mock('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

describe('TransactionError', () => {
  it.each([
    { isAllMonths: false, description: 'error.description' },
    { isAllMonths: true, description: 'error.allMonthsDescription' },
  ])('shows $description with all months: $isAllMonths', async ({ isAllMonths, description }) => {
    const renderError = TransactionError;
    render(await renderError({ isAllMonths }));

    screen.getByRole('heading', { level: 2, name: 'error.title' });
    screen.getByText(description);
  });
});
