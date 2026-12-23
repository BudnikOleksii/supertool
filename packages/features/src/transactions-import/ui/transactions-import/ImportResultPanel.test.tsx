import type { ComponentProps } from 'react';

import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { TransactionImportResponseDto } from '@supertool/core/src/api-contract/types.gen';

import { renderWithMessages } from '../test-support/render-with-messages';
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
    renderWithMessages(<ImportResultPanel report={REPORT} />);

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

  it.each([
    ['View transactions', '/transactions'],
    ['Open dashboard', '/dashboard'],
  ])('links to the screen of "%s"', (name, href) => {
    renderWithMessages(<ImportResultPanel report={REPORT} />);

    expect(screen.getByRole('link', { name }).getAttribute('href')).toBe(href);
  });

  it('names the similar categories of the report', () => {
    renderWithMessages(
      <ImportResultPanel
        report={{
          ...REPORT,
          nearDuplicateClusterList: [
            { normalizedKey: 'cafe', rawNameList: ['Cafe', 'Café'], hasMixedScript: false },
          ],
        }}
      />,
    );

    screen.getByText('Similar category names found');
    screen.getByText('These names look alike, but they are separate categories:');
    screen.getByText('Cafe, Café');
  });
});
