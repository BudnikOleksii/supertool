import type { ReactElement, ReactNode } from 'react';

import { isValidElement } from 'react';

interface AsChildProps {
  render: ReactElement | undefined;
  children: ReactNode;
}

export const prepareAsChildProps = (asChild: boolean, children: ReactNode): AsChildProps =>
  asChild && isValidElement(children)
    ? { render: children, children: undefined }
    : { render: undefined, children };
