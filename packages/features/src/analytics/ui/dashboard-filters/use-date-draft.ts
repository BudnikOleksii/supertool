import type { ChangeEvent, FocusEvent } from 'react';

import { useState } from 'react';

import { resolveDateDraft } from '../../model/resolve-date-draft';

interface UseDateDraftParams {
  value: string;
  min: string;
  max: string;
  onValueChange: (value: string | undefined) => void;
}

interface UseDateDraftResult {
  shownValue: string;
  handleChange: (event: ChangeEvent<HTMLInputElement>) => void;
  handleBlur: (event: FocusEvent<HTMLInputElement>) => void;
}

export const useDateDraft = ({
  value,
  min,
  max,
  onValueChange,
}: UseDateDraftParams): UseDateDraftResult => {
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const [previousValue, setPreviousValue] = useState(value);

  if (previousValue !== value) {
    setPreviousValue(value);
    setDraft(undefined);
  }

  const getOutcome = (input: HTMLInputElement) =>
    resolveDateDraft({ value: input.value, isPartial: input.validity.badInput, min, max });

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const { value: nextValue } = event.target;
    const outcome = getOutcome(event.target);

    if (outcome === 'wait') {
      setDraft(nextValue);

      return;
    }

    setDraft(undefined);
    onValueChange(outcome === 'reset' ? undefined : nextValue);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>): void => {
    if (draft === undefined) {
      return;
    }

    setDraft(undefined);

    if (getOutcome(event.target) === 'reset') {
      onValueChange(undefined);
    }
  };

  return { shownValue: draft ?? value, handleChange, handleBlur };
};
