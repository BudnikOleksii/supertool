import type { GetRequestConfigParams, RequestConfig } from 'next-intl/server';

import { IntlError, IntlErrorCode } from 'next-intl';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createRequestConfig } from './create-request-config';
import { getTranslationMessageFallback } from './get-translation-message-fallback';

const { notFound, notFoundSignal, report } = vi.hoisted(() => {
  const signal = new Error('NEXT_HTTP_ERROR_FALLBACK;404');

  return {
    notFoundSignal: signal,
    notFound: vi.fn(() => {
      throw signal;
    }),
    report: vi.fn(),
  };
});

vi.mock('next/navigation', () => ({ notFound }));

vi.mock('next-intl/server', () => ({
  getRequestConfig: (prepareConfig: unknown) => prepareConfig,
}));

vi.mock('../composition/create-error-reporter', () => ({
  createErrorReporter: () => ({ report }),
}));

const MESSAGES = { appFrame: { label: 'Tools' } };

const fetchMessages = vi.fn(async () => MESSAGES);

const prepareConfig = async (locale: string | undefined): Promise<RequestConfig> => {
  const params: GetRequestConfigParams = { requestLocale: Promise.resolve(locale) };

  return createRequestConfig(fetchMessages)(params);
};

describe('createRequestConfig', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('gives next-intl the messages of the locale and the fallback of the platform', async () => {
    const config = await prepareConfig('uk');

    expect(config).toMatchObject({
      locale: 'uk',
      messages: MESSAGES,
      getMessageFallback: getTranslationMessageFallback,
    });
    expect(fetchMessages).toHaveBeenCalledExactlyOnceWith('uk');
  });

  it('loads the messages of a locale once for all requests', async () => {
    const prepareRequestConfig = createRequestConfig(fetchMessages);
    const requestConfigList = await Promise.all(
      ['uk', 'uk', 'en'].map(async (locale) =>
        prepareRequestConfig({ requestLocale: Promise.resolve(locale) }),
      ),
    );

    expect(requestConfigList.map(({ messages }) => messages)).toEqual([
      MESSAGES,
      MESSAGES,
      MESSAGES,
    ]);
    expect(fetchMessages.mock.calls).toEqual([['uk'], ['en']]);
  });

  it('reports the translation errors of a render', async () => {
    const { onError } = await prepareConfig('en');
    const error = new IntlError(IntlErrorCode.MISSING_MESSAGE, 'appFrame.label (en)');

    onError?.(error);

    expect(report).toHaveBeenCalledExactlyOnceWith(error, { scope: 'translation' });
  });

  it.each(['xx', '', undefined])('answers "not found" for the locale %s', async (locale) => {
    await expect(prepareConfig(locale)).rejects.toBe(notFoundSignal);
    expect(fetchMessages).not.toHaveBeenCalled();
  });
});
