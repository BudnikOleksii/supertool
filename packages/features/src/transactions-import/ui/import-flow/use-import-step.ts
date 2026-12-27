import { useRef, useTransition } from 'react';

interface UseImportStepParams {
  file: File | null;
  onPendingChange: ((isPending: boolean) => void) | undefined;
}

interface UseImportStepResult {
  isPending: boolean;
  runStep: (step: (stepFile: File) => Promise<void>) => void;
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
      await step(file);
      isRunningRef.current = false;
      onPendingChange?.(false);
    });
  };

  return { isPending, runStep };
};
