import { AppError } from './app-error';

export const parseRefusalReason = <TReason extends string>(
  error: unknown,
  reasonList: readonly TReason[],
): TReason | undefined => {
  if (!(error instanceof AppError)) {
    return undefined;
  }

  const { details } = error;

  if (typeof details !== 'object' || details === null || !('reason' in details)) {
    return undefined;
  }

  return reasonList.find((reason) => reason === details.reason);
};
