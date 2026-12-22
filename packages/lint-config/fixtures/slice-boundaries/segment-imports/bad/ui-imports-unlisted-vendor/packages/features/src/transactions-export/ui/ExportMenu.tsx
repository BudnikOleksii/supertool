import type { FC } from 'react';

import { useDraggable } from '@dnd-kit/core';

export const ExportMenu: FC = () => {
  const { setNodeRef } = useDraggable({ id: 'export' });

  return <div ref={setNodeRef} />;
};
