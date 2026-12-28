'use client';

import { useEffect } from 'react';

import { usePorts } from '@supertool/lib/src/ports-context/ports-context';

const SCOPE = 'render';

const getDigest = (error: unknown): string | undefined =>
  error instanceof Error && 'digest' in error && typeof error.digest === 'string'
    ? error.digest
    : undefined;

export const useRenderErrorReport = (error: unknown): void => {
  const { errorReporter } = usePorts();

  useEffect(() => {
    const digest = getDigest(error);

    errorReporter.report(error, { scope: SCOPE, ...(digest === undefined ? {} : { digest }) });
  }, [error, errorReporter]);
};
