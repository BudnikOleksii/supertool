import { useRef, useTransition } from 'react';

const prepareImportFormData = (file: File): FormData => {
  const formData = new FormData();

  formData.append('file', file);

  return formData;
};

interface UseImportStepParams {
  file: File | null;
  onPendingChange: ((isPending: boolean) => void) | undefined;
}

interface UseImportStepResult {
  isPending: boolean;
  runStep: (step: (formData: FormData) => Promise<void>) => void;
}

export const useImportStep = ({
  file,
  onPendingChange,
}: UseImportStepParams): UseImportStepResult => {
  const [isPending, startTransition] = useTransition();
  const isRunningRef = useRef(false);

  const runStep: UseImportStepResult['runStep'] = (step) => {
    if (!file || isRunningRef.current) {
      return;
    }

    isRunningRef.current = true;
    onPendingChange?.(true);
    startTransition(async () => {
      await step(prepareImportFormData(file));
      isRunningRef.current = false;
      onPendingChange?.(false);
    });
  };

  return { isPending, runStep };
};
