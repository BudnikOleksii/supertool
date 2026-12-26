import type { RenderHookResult } from '@testing-library/react';

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ActionState } from './action-state';

import { INITIAL_ACTION_STATE } from './action-state';
import { useDismissibleState } from './use-dismissible-state';

const ERROR: ActionState = { status: 'error', code: 'CONFLICT', message: 'Name is taken' };
const OTHER_ERROR: ActionState = { status: 'error', code: 'UNKNOWN' };
const SUCCESS: ActionState = { status: 'success' };

type DismissibleState = ReturnType<typeof useDismissibleState>;

const renderState = (state: ActionState): RenderHookResult<DismissibleState, ActionState> =>
  renderHook(useDismissibleState, { initialProps: state });

const dismiss = ({ result }: RenderHookResult<DismissibleState, ActionState>): void => {
  act(() => {
    result.current.dismissMessage();
  });
};

describe('useDismissibleState', () => {
  it.each([INITIAL_ACTION_STATE, ERROR, SUCCESS])(
    'shows the state $status that was not dismissed',
    (state) => {
      expect(renderState(state).result.current.visibleState).toBe(state);
    },
  );

  it.each([ERROR, SUCCESS])(
    'hides a dismissed $status, also after a render with the same state',
    (state) => {
      const hook = renderState(state);

      dismiss(hook);
      expect(hook.result.current.visibleState).toBe(INITIAL_ACTION_STATE);

      hook.rerender(state);
      expect(hook.result.current.visibleState).toBe(INITIAL_ACTION_STATE);
    },
  );

  it.each([
    { name: 'another error', nextState: OTHER_ERROR },
    { name: 'an error with the same code and message', nextState: { ...ERROR } },
    { name: 'a success', nextState: SUCCESS },
  ])('shows the next answer, $name, and can dismiss it too', ({ nextState }) => {
    const hook = renderState(ERROR);
    dismiss(hook);

    hook.rerender(nextState);
    expect(hook.result.current.visibleState).toBe(nextState);

    dismiss(hook);
    expect(hook.result.current.visibleState).toBe(INITIAL_ACTION_STATE);
  });
});
