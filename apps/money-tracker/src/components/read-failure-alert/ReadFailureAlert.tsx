import type { FC } from 'react';

import { Alert, AlertDescription } from '@supertool/ui/src/alert/Alert';

interface Props {
  message: string;
}

export const ReadFailureAlert: FC<Props> = ({ message }) => (
  <Alert variant="destructive">
    <AlertDescription>{message}</AlertDescription>
  </Alert>
);
