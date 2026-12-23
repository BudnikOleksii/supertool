'use client';

import type { ComponentProps, FC } from 'react';

import { CategoriesStep } from '@supertool/features/src/onboarding/ui/CategoriesStep';
import { ImportFlow } from '@supertool/features/src/transactions-import/ui/ImportFlow';

interface Props extends Omit<ComponentProps<typeof CategoriesStep>, 'renderImport'> {
  previewImportAction: ComponentProps<typeof ImportFlow>['previewAction'];
  executeImportAction: ComponentProps<typeof ImportFlow>['executeAction'];
}

export const CategoriesStepWithImport: FC<Props> = ({
  previewImportAction,
  executeImportAction,
  ...stepProps
}) => (
  <CategoriesStep
    {...stepProps}
    renderImport={(slotProps) => (
      <ImportFlow
        {...slotProps}
        previewAction={previewImportAction}
        executeAction={executeImportAction}
        variant="embedded"
      />
    )}
  />
);
