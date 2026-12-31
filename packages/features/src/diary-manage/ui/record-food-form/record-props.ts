import type { ChangeDiaryFailure, ChangeDiaryResult } from '../../model/change-diary-result';

interface RecordRequest {
  dishId?: string;
  request: () => Promise<ChangeDiaryResult>;
  onRecorded: () => void;
  onFailed?: (failure: ChangeDiaryFailure) => void;
}

export interface RecordProps {
  isPending: boolean;
  errorKey: string | null;
  onRecord: (record: RecordRequest) => void;
}
