import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ImportRowError } from '../../model/import-result';

import { TestMessages } from '../test-support/TestMessages';
import { ImportErrorPanel } from './ImportErrorPanel';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const LISTED_ERROR_COUNT = 50;
const TOTAL_ERROR_COUNT = 60;
const FEW_ERROR_COUNT = 2;
const ROW_NUMBER_OFFSET = 1;

const prepareRowErrorList = (length: number): ImportRowError[] =>
  Array.from({ length }, (_item, index) => ({
    rowNumber: index + ROW_NUMBER_OFFSET,
    reason: 'INVALID_AMOUNT',
    message: `The text of the API for row ${index + ROW_NUMBER_OFFSET}`,
  }));

const renderRowErrors = (rowErrorList: ImportRowError[], rowErrorCount?: number): void => {
  render(
    <ImportErrorPanel
      error={{ status: 'error', code: 'VALIDATION_ERROR', rowErrorList, rowErrorCount }}
    />,
    { wrapper: TestMessages },
  );
};

describe('ImportErrorPanel', () => {
  it.each([
    ['VALIDATION_ERROR', 'The file could not be imported. Check the file and try again.'],
    ['INVALID_JSON', 'The file is not valid JSON. Check its content or export it again.'],
    [
      'NOT_A_LIST',
      'The JSON file does not hold a list of transactions. Choose a file whose content is a list.',
    ],
    [
      'INVALID_CSV',
      'The file is not valid CSV. Check that every row has the same number of columns and that every quote is closed.',
    ],
    [
      'TOO_MANY_ROWS',
      'The file has too many rows. The limit is 3,000. Choose a file with fewer rows.',
    ],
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

  it('names the missing columns', () => {
    render(
      <ImportErrorPanel
        error={{
          status: 'error',
          code: 'MISSING_COLUMNS',
          missingColumnList: ['Type', 'Amount'],
        }}
      />,
      { wrapper: TestMessages },
    );

    expect(screen.getByRole('alert').textContent).toBe(
      'The first line of the file must name every required column. Missing: Type, Amount.',
    );
    expect(screen.queryByText('Row errors')).toBeNull();
  });

  it('does not point to a list when the list of errors is empty', () => {
    renderRowErrors([]);

    expect(screen.getByRole('alert').textContent).toBe(
      'The file could not be imported. Check the file and try again.',
    );
    expect(screen.queryByText('Row errors')).toBeNull();
  });

  it('points to the list when there are errors of rows', () => {
    renderRowErrors(prepareRowErrorList(FEW_ERROR_COUNT));

    expect(screen.getByRole('alert').textContent).toBe(
      'The file could not be imported. Review the issues below, fix the file, and try again.',
    );
  });

  it('keeps the message of another code next to errors of rows', () => {
    render(
      <ImportErrorPanel
        error={{
          status: 'error',
          code: 'UNKNOWN',
          rowErrorList: prepareRowErrorList(FEW_ERROR_COUNT),
        }}
      />,
      { wrapper: TestMessages },
    );

    expect(screen.getByRole('alert').textContent).toBe('Something went wrong. Please try again.');
  });

  it('lists the translated errors of the rows under a heading, and the text of the API for an unknown kind', () => {
    renderRowErrors([
      { rowNumber: 1, reason: 'INVALID_TYPE', message: 'The text of the API for row 1' },
      { message: 'Row 1: "Note" is too long' },
      { rowNumber: 2999, reason: 'NOT_AN_OBJECT', message: 'The text of the API for row 2999' },
    ]);

    screen.getByText('Row errors');
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Row 1: "Type" must be "Expense" or "Income"',
      'Row 1: "Note" is too long',
      'Row 2999: must be an object with Date, Category, Type, Amount and Currency fields',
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
