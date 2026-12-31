'use client';

import type { FC } from 'react';

import { useRenderErrorReport } from '@supertool/app-shell/src/error-report/use-render-error-report';
import { ErrorScreen } from '@supertool/surfaces/src/error/ui/ErrorScreen';

interface Props {
  error: unknown;
  retry: () => void;
}

const ErrorPage: FC<Props> = ({ error, retry }) => {
  useRenderErrorReport(error);

  return <ErrorScreen onRetry={retry} />;
};

export default ErrorPage;
