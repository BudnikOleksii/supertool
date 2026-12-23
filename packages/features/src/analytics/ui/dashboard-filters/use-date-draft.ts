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
  const [draftedFrom, setDraftedFrom] = useState(value);

  if (draftedFrom !== value) {
    setDraftedFrom(value);
    setDraft(undefined);
  }

  const getOutcome = (input: HTMLInputElement) =>
    resolveDateDraft({ value: input.value, isPartial: input.validity.badInput, min, max });

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const outcome = getOutcome(event.target);

    setDraft(outcome === 'reset' ? undefined : event.target.value);

    if (outcome !== 'wait') {
      onValueChange(outcome === 'reset' ? undefined : event.target.value);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>): void => {
    if (draft === undefined) {
      return;
    }

    const outcome = getOutcome(event.target);

    if (outcome === 'reset') {
      onValueChange(undefined);
    }

    if (outcome !== 'apply') {
      setDraft(undefined);
    }
  };

  return { shownValue: draft ?? value, handleChange, handleBlur };
};
