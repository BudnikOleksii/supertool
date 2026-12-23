import { useState } from 'react';

import type {
  TransactionImportPreviewResponseDto,
  TransactionImportResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';

import type { ExecuteTransactionImportAction } from '../../api/create-execute-transaction-import-action';
import type { PreviewTransactionImportAction } from '../../api/create-preview-transaction-import-action';
import type { ImportFileCheckErrorKey } from '../../model/check-import-file';
import type { ImportActionError } from '../../model/import-result';

import { checkImportFile } from '../../model/check-import-file';
import { useImportStep } from './use-import-step';

interface ImportStepResults {
  preview: TransactionImportPreviewResponseDto | null;
  previewError: ImportActionError | null;
  executeError: ImportActionError | null;
}

const NO_RESULTS: ImportStepResults = { preview: null, previewError: null, executeError: null };

const prepareUnknownImportError = (): ImportActionError => ({
  status: 'error',
  code: UNKNOWN_ERROR_CODE,
});

interface UseImportFlowParams {
  previewAction: PreviewTransactionImportAction;
  executeAction: ExecuteTransactionImportAction;
  onPendingChange: ((isPending: boolean) => void) | undefined;
  onImported: (report: TransactionImportResponseDto) => void;
}

interface UseImportFlowResult extends ImportStepResults {
  file: File | null;
  checkErrorKey: ImportFileCheckErrorKey | null;
  isPending: boolean;
  handleFileSelect: (selectedFile: File) => void;
  handleClear: () => void;
  handlePreview: () => void;
  handleExecute: () => void;
}

export const useImportFlow = ({
  previewAction,
  executeAction,
  onPendingChange,
  onImported,
}: UseImportFlowParams): UseImportFlowResult => {
  const [file, setFile] = useState<File | null>(null);
  const [checkErrorKey, setCheckErrorKey] = useState<ImportFileCheckErrorKey | null>(null);
  const [results, setResults] = useState<ImportStepResults>(NO_RESULTS);
  const { isPending, runStep } = useImportStep({ file, onPendingChange });

  const handleFileSelect = (selectedFile: File): void => {
    const checkResult = checkImportFile(selectedFile);

    setResults(NO_RESULTS);
    setFile(checkResult.ok ? selectedFile : null);
    setCheckErrorKey(checkResult.ok ? null : checkResult.errorKey);
  };

  const handleClear = (): void => {
    setResults(NO_RESULTS);
    setFile(null);
    setCheckErrorKey(null);
  };

  const handlePreview = (): void => {
    runStep(async (formData) => {
      const state = await previewAction(formData).catch(prepareUnknownImportError);

      setResults(
        state.status === 'success'
          ? { ...NO_RESULTS, preview: state.preview }
          : { ...NO_RESULTS, previewError: state },
      );
    });
  };

  const handleExecute = (): void => {
    runStep(async (formData) => {
      const state = await executeAction(formData).catch(prepareUnknownImportError);

      if (state.status === 'success') {
        onImported(state.report);

        return;
      }

      setResults((current) => ({ ...current, executeError: state }));
    });
  };

  return {
    file,
    checkErrorKey,
    ...results,
    isPending,
    handleFileSelect,
    handleClear,
    handlePreview,
    handleExecute,
  };
};
