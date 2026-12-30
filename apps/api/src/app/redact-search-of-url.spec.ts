import { describe, expect, it } from 'vitest';

import { redactSearchOfUrl } from './redact-search-of-url';

describe('redactSearchOfUrl', () => {
  it.each([
    ['/list?search=coffee', '/list?search=[Redacted]'],
    [
      '/list?page=1&search=a&type=b&search=c',
      '/list?page=1&search=[Redacted]&type=b&search=[Redacted]',
    ],
    ['/list?search[]=a&search[0]=b', '/list?search[]=[Redacted]&search[0]=[Redacted]'],
    ['/list?search%5B%5D=a', '/list?search%5B%5D=[Redacted]'],
    ['/list?%73earch=a', '/list?%73earch=[Redacted]'],
    ['/list?search=', '/list?search=[Redacted]'],
    ['/list?search=a+b%20c=d?e', '/list?search=[Redacted]'],
    ['/list?search=%E0%A4%A&page=1', '/list?search=[Redacted]&page=1'],
    [
      'https://app.example/list?search=a&page=2',
      'https://app.example/list?search=[Redacted]&page=2',
    ],
  ])('replaces the value in %s', (url, expectedUrl) => {
    expect(redactSearchOfUrl(url)).toBe(expectedUrl);
  });

  it.each([
    '/search',
    '/list?search',
    '/list?research=a&searching=b&q=search',
    '/list?note=a+b%20c&empty=&&flag&%E0%A4%A=x&date=2026-12-01',
  ])('keeps %s byte for byte', (url) => {
    expect(redactSearchOfUrl(url)).toBe(url);
  });
});
