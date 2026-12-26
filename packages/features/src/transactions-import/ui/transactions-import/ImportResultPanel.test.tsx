import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TransactionImportResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { TestMessages } from '../test-support/TestMessages';
import { ImportResultPanel } from './ImportResultPanel';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

const REPORT: TransactionImportResponseDto = {
  inserted: 12,
  skippedDuplicates: 3,
  topLevelCategoriesCreated: 2,
  childCategoriesCreated: 4,
  nearDuplicateClusterList: [],
};

describe('ImportResultPanel', () => {
  it('shows what the import did', () => {
    render(<ImportResultPanel report={REPORT} />, { wrapper: TestMessages });

    [
      'Import complete',
      'Transactions imported: 12',
      'Duplicates skipped: 3',
      'Categories created: 2',
      'Subcategories created: 4',
    ].forEach((text) => {
      screen.getByText(text);
    });
    expect(screen.queryByText('Similar category names found')).toBeNull();
  });

  it('puts its headings right below the title of the page', () => {
    const report = {
      ...REPORT,
      nearDuplicateClusterList: [
        { normalizedKey: 'food', rawNameList: ['Food', 'food'], hasMixedScript: false },
      ],
    };
    render(<ImportResultPanel report={report} />, { wrapper: TestMessages });

    screen.getByRole('heading', { level: 2, name: 'Import complete' });
    screen.getByRole('heading', { level: 3, name: 'Similar category names found' });
  });

  it.each([
    ['View transactions', '/transactions'],
    ['Open dashboard', '/dashboard'],
  ])('links to the screen of "%s"', (name, href) => {
    render(<ImportResultPanel report={REPORT} />, { wrapper: TestMessages });

    expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(href);
  });

  it('names the similar categories of the report', () => {
    render(
      <ImportResultPanel
        report={{
          ...REPORT,
          nearDuplicateClusterList: [
            { normalizedKey: 'cafe', rawNameList: ['Cafe', 'Café'], hasMixedScript: false },
          ],
        }}
      />,
      { wrapper: TestMessages },
    );

    screen.getByText('Similar category names found');
    screen.getByText('These names look alike, but they are separate categories:');
    screen.getByText('Cafe, Café');
  });
});
