import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

interface GetRecordErrorKeyInput {
  errorCode: string | null;
  isDishStored: boolean;
}

export const getRecordErrorKey = ({
  errorCode,
  isDishStored,
}: GetRecordErrorKeyInput): string | null => {
  if (errorCode === ErrorCode.NotFound) {
    return 'dishNotFound';
  }

  const isMessageOfDish =
    isDishStored && errorCode !== null && errorCode !== ErrorCode.Unauthorized;

  return isMessageOfDish ? 'dishStored' : errorCode;
};
