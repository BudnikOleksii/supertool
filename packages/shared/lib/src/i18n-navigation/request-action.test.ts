import { redirect } from 'next/navigation';
import { describe, expect, it, vi } from 'vitest';

import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';

import type { ActionState } from '../action-state/action-state';

import { requestAction } from './request-action';

const failRequest = async (): Promise<ActionState> => {
  throw new TypeError('Failed to fetch');
};

describe('requestAction', () => {
  it('returns the answer of the action', async () => {
    const answer: ActionState = { status: 'error', code: 'CONFLICT' };
    const action = vi.fn(async () => answer);

    expect(await requestAction(action)).toBe(answer);
    expect(action).toHaveBeenCalledOnce();
  });

  it('answers with the general error when the request gets no answer', async () => {
    expect(await requestAction(failRequest)).toEqual({
      status: 'error',
      code: UNKNOWN_ERROR_CODE,
    });
  });

  it('gives a new object for every failure, so a repeated message is shown again', async () => {
    expect(await requestAction(failRequest)).not.toBe(await requestAction(failRequest));
  });

  it('lets the redirect of a saved form through', async () => {
    const error = await Promise.resolve()
      .then(() => redirect('/transactions'))
      .catch((redirectError: unknown) => redirectError);
    expect(error).toHaveProperty('digest', expect.stringMatching(/^NEXT_REDIRECT;/));

    await expect(
      requestAction(async () => {
        throw error;
      }),
    ).rejects.toBe(error);
  });
});
