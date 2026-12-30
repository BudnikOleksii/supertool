import { useState } from 'react';

import type {
  TransactionImportPreviewResponseDto,
  TransactionImportResponseDto,
} from '@supertool/core/src/api-contract/types.gen';
import { UNKNOWN_ERROR_CODE } from '@supertool/core/src/app-error/app-error';
import { ErrorCode } from '@supertool/core/src/app-error/error-codes';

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
  isPreviewOutdated: boolean;
}

const NO_RESULTS: ImportStepResults = {
  preview: null,
  previewError: null,
  executeError: null,
  isPreviewOutdated: false,
};

const preparePreviewFormData = (file: File): FormData => {
  const formData = new FormData();

  formData.append('file', file);

  return formData;
};

const prepareExecuteFormData = (file: File, previewToken: string): FormData => {
  const formData = preparePreviewFormData(file);

  formData.append('previewToken', previewToken);

  return formData;
};

const prepareUnknownImportError = (): ImportActionError => ({
  status: 'error',
  code: UNKNOWN_ERROR_CODE,
});

const fetchPreviewResults = async (
  previewAction: PreviewTransactionImportAction,
  file: File,
): Promise<ImportStepResults> => {
  const state = await previewAction(preparePreviewFormData(file)).catch(prepareUnknownImportError);

  return state.status === 'success'
    ? { ...NO_RESULTS, preview: state.preview }
    : { ...NO_RESULTS, previewError: state };
};

const useStepResults = (disabled: boolean) => {
  const [results, setResults] = useState<ImportStepResults>(NO_RESULTS);
  const [wasDisabled, setWasDisabled] = useState(disabled);

  const hideMessages = (): void => {
    setResults((current) => ({ ...NO_RESULTS, preview: current.preview }));
  };

  if (wasDisabled !== disabled) {
    setWasDisabled(disabled);

    if (disabled) {
      hideMessages();
    }
  }

  return { results, setResults, hideMessages };
};

interface UseImportFlowParams {
  previewAction: PreviewTransactionImportAction;
  executeAction: ExecuteTransactionImportAction;
  disabled: boolean;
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
  disabled,
  onPendingChange,
  onImported,
}: UseImportFlowParams): UseImportFlowResult => {
  const [file, setFile] = useState<File | null>(null);
  const [checkErrorKey, setCheckErrorKey] = useState<ImportFileCheckErrorKey | null>(null);
  const { results, setResults, hideMessages } = useStepResults(disabled);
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
    hideMessages();
    runStep(async (previewedFile) => {
      setResults(await fetchPreviewResults(previewAction, previewedFile));
    });
  };

  const handleExecute = (): void => {
    if (!results.preview) {
      return;
    }

    const { previewToken } = results.preview;

    hideMessages();
    runStep(async (importedFile) => {
      const state = await executeAction(prepareExecuteFormData(importedFile, previewToken)).catch(
        prepareUnknownImportError,
      );

      if (state.status === 'success') {
        onImported(state.report);

        return;
      }

      if (state.code === ErrorCode.Conflict) {
        setResults({
          ...(await fetchPreviewResults(previewAction, importedFile)),
          isPreviewOutdated: true,
        });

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
