import { useCallback, useState } from 'react';

import type { ActionState } from './action-state';

import { INITIAL_ACTION_STATE } from './action-state';

export const useDismissibleState = (state: ActionState) => {
  const [dismissedState, setDismissedState] = useState<ActionState>(INITIAL_ACTION_STATE);
  const visibleState = state === dismissedState ? INITIAL_ACTION_STATE : state;

  const dismissMessage = useCallback(() => {
    setDismissedState(state);
  }, [state]);

  return { visibleState, dismissMessage };
};
