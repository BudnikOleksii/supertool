import type { PropsWithChildren } from 'react';

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { AppDocument } from './AppDocument';

const { FONT_CLASS_NAME, fontOptionsList } = vi.hoisted(() => ({
  FONT_CLASS_NAME: 'font-of-the-app',
  fontOptionsList: new Array<unknown>(),
}));

vi.mock('next/font/google', () => ({
  Montserrat: (options: unknown) => {
    fontOptionsList.push(options);

    return { variable: FONT_CLASS_NAME };
  },
}));

vi.mock('../providers/AppProviders', () => ({
  AppProviders: ({ children }: PropsWithChildren) => children,
}));

describe('AppDocument', () => {
  it('loads Montserrat with the Latin and the Cyrillic subset in every weight of the tokens', () => {
    expect(fontOptionsList).toEqual([
      expect.objectContaining({
        subsets: ['latin', 'cyrillic'],
        weight: ['400', '500', '600', '700', '800'],
        variable: '--default-font-family',
      }),
    ]);
  });

  it('gives the font to the whole page', () => {
    const markup = renderToStaticMarkup(<AppDocument locale="uk">text</AppDocument>);

    expect(markup).toContain('<html lang="uk">');
    expect(markup).toContain(`<body class="${FONT_CLASS_NAME}">`);
  });
});
