import type { RefObject } from 'react';

import type { EntryChange } from '../../model/build-entry-body';

export interface EntryFormProps {
  inputRef: RefObject<HTMLInputElement | null>;
  errorCode: string | null;
  isPending: boolean;
  onSave: (change: EntryChange) => void;
  onCancel: () => void;
}
