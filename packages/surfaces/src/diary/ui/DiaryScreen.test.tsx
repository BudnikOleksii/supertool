import { render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it } from 'vitest';

import { DiaryScreen } from './DiaryScreen';

const MESSAGES = { diarySurface: { title: 'Diary', description: 'Nothing here yet.' } };

describe('DiaryScreen', () => {
  it('shows its heading and one sentence', () => {
    render(
      <NextIntlClientProvider locale="en" messages={MESSAGES}>
        <DiaryScreen />
      </NextIntlClientProvider>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Diary');
    expect(screen.getByText('Nothing here yet.')).toBeDefined();
  });
});
