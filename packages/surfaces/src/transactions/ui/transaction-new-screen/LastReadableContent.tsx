'use client';

import type { FC, PropsWithChildren, ReactNode } from 'react';

import { useState } from 'react';

interface Props {
  hasReadFailure: boolean;
}

export const LastReadableContent: FC<PropsWithChildren<Props>> = ({ hasReadFailure, children }) => {
  const [readableContent, setReadableContent] = useState<ReactNode>(null);

  if (!hasReadFailure && children !== readableContent) {
    setReadableContent(children);
  }

  return hasReadFailure ? (readableContent ?? children) : children;
};
