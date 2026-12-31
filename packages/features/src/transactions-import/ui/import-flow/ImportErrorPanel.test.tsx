import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TestMessages } from '../test-support/TestMessages';
import { ImportErrorPanel } from './ImportErrorPanel';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const LISTED_ERROR_COUNT = 50;
const TOTAL_ERROR_COUNT = 60;
const FEW_ERROR_COUNT = 2;

const prepareRowErrorList = (length: number): string[] =>
  Array.from({ length }, (_item, index) => `Row ${index}: amount is invalid`);

const renderRowErrors = (rowErrorList: string[], rowErrorCount?: number): void => {
  render(
    <ImportErrorPanel
      error={{ status: 'error', code: 'VALIDATION_ERROR', rowErrorList, rowErrorCount }}
    />,
    { wrapper: TestMessages },
  );
};

describe('ImportErrorPanel', () => {
  it.each([
    ['VALIDATION_ERROR', 'The file could not be imported.'],
    ['fileTooLarge', 'The file is larger than 5.2\u00A0MB. Choose a smaller file.'],
    [
      'NO_TRANSACTIONS',
      'The file has no transactions. Choose a file with at least one transaction.',
    ],
    ['CONFLICT', 'Something went wrong. Please try again.'],
  ] as const)('shows the message of %s', (code, text) => {
    render(<ImportErrorPanel error={{ status: 'error', code }} />, { wrapper: TestMessages });

    expect(screen.getByRole('alert').textContent).toBe(text);
    expect(screen.queryByText('Row errors')).toBeNull();
  });

  it('lists the errors of the rows word for word under a heading', () => {
    render(
      <ImportErrorPanel
        error={{
          status: 'error',
          code: 'VALIDATION_ERROR',
          rowErrorList: ['Row 1: amount is invalid', 'Row 7: unknown category'],
        }}
      />,
      { wrapper: TestMessages },
    );

    screen.getByText('Row errors');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Row 1: amount is invalid',
      'Row 7: unknown category',
    ]);
  });

  it('says how many errors there are when the list does not hold all of them', () => {
    renderRowErrors(prepareRowErrorList(LISTED_ERROR_COUNT), TOTAL_ERROR_COUNT);

    expect(screen.getAllByRole('listitem')).toHaveLength(LISTED_ERROR_COUNT);
    screen.getByText('Showing the first 50 of 60 errors.');
  });

  it.each([
    ['equals the length of the list', FEW_ERROR_COUNT],
    ['is missing', undefined],
  ])('shows no total when the count %s', (_name, rowErrorCount) => {
    renderRowErrors(prepareRowErrorList(FEW_ERROR_COUNT), rowErrorCount);

    expect(screen.getAllByRole('listitem')).toHaveLength(FEW_ERROR_COUNT);
    expect(screen.queryByText(/^Showing the first/u)).toBeNull();
  });

  it('puts the list into a named region that takes the focus', () => {
    renderRowErrors(prepareRowErrorList(LISTED_ERROR_COUNT), TOTAL_ERROR_COUNT);

    const region = screen.getByRole('region', { name: 'Row errors' });
    region.focus();

    expect(document.activeElement).toBe(region);
    expect(region.contains(screen.getByRole('list'))).toBe(true);
  });
});
