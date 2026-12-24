import type { ComponentProps } from 'react';

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TestMessages } from '../test-support/TestMessages';
import { ImportErrorPanel } from './ImportErrorPanel';

vi.mock('@supertool/lib/src/i18n-navigation/navigation', () => ({
  Link: ({ children, ...props }: ComponentProps<'a'>) => <a {...props}>{children}</a>,
}));

describe('ImportErrorPanel', () => {
  it.each([
    ['VALIDATION_ERROR', 'The file could not be imported.'],
    ['fileTooLarge', 'The file is larger than 5.2\u00A0MB. Choose a smaller file.'],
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
});
