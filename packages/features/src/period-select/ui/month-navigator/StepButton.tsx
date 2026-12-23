import type { FC, PropsWithChildren } from 'react';

import { Button } from '@supertool/ui/src/button/Button';

interface Props {
  label: string;
  isDisabled: boolean;
  onStep: () => void;
  className?: string | undefined;
}

export const StepButton: FC<PropsWithChildren<Props>> = ({
  label,
  isDisabled,
  onStep,
  className,
  children,
}) => (
  <Button
    variant="outline"
    size="icon"
    className={className}
    aria-label={label}
    aria-disabled={isDisabled}
    onClick={() => {
      if (!isDisabled) {
        onStep();
      }
    }}
  >
    {children}
  </Button>
);
