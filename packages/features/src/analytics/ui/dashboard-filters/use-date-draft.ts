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

interface DraftOfValue {
  draft: string | undefined;
  setDraft: (draft: string | undefined) => void;
  setAppliedValue: (value: string) => void;
}

const useDraftOfValue = (value: string): DraftOfValue => {
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const [previousValue, setPreviousValue] = useState(value);
  const [appliedValue, setAppliedValue] = useState(value);

  if (previousValue !== value) {
    setPreviousValue(value);

    if (appliedValue !== value) {
      setDraft(undefined);
    }
  }

  return { draft, setDraft, setAppliedValue };
};

export const useDateDraft = ({
  value,
  min,
  max,
  onValueChange,
}: UseDateDraftParams): UseDateDraftResult => {
  const { draft, setDraft, setAppliedValue } = useDraftOfValue(value);

  const getOutcome = (input: HTMLInputElement) =>
    resolveDateDraft({ value: input.value, isPartial: input.validity.badInput, min, max });

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const { value: nextValue } = event.target;
    const outcome = getOutcome(event.target);

    if (outcome === 'reset') {
      setDraft(undefined);
      onValueChange(undefined);

      return;
    }

    setDraft(nextValue);

    if (outcome === 'apply') {
      setAppliedValue(nextValue);
      onValueChange(nextValue);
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
