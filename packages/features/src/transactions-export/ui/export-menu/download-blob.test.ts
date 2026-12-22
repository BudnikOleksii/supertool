import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { downloadBlob, OBJECT_URL_LIFETIME_MS } from './download-blob';

const OBJECT_URL = 'blob:mock-url';
const ONE_MS = 1;

const prepareAnchor = (): { anchor: HTMLAnchorElement; clickSpy: ReturnType<typeof vi.fn> } => {
  const clickSpy = vi.fn();
  const anchor = document.createElement('a');
  anchor.click = clickSpy;
  vi.spyOn(document, 'createElement').mockReturnValue(anchor);

  return { anchor, clickSpy };
};

describe('downloadBlob', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('URL', {
      createObjectURL: vi.fn(() => OBJECT_URL),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('clicks an anchor with the file name', () => {
    const { anchor, clickSpy } = prepareAnchor();

    downloadBlob({ content: 'a,b,c', fileName: 'transactions.csv', mimeType: 'text/csv' });

    expect(anchor.download).toBe('transactions.csv');
    expect(anchor.href).toContain(OBJECT_URL);
    expect(clickSpy).toHaveBeenCalledOnce();
  });

  it('keeps the URL while the browser may still read the file, then revokes it', () => {
    prepareAnchor();

    downloadBlob({ content: 'a,b,c', fileName: 'transactions.csv', mimeType: 'text/csv' });

    vi.advanceTimersByTime(OBJECT_URL_LIFETIME_MS - ONE_MS);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();

    vi.advanceTimersByTime(ONE_MS);
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith(OBJECT_URL);
  });
});
