import { useEffect } from 'react';

const FILE_DRAG_TYPE = 'Files';

const rejectFileDrag = (event: DragEvent): void => {
  if (event.defaultPrevented || !event.dataTransfer?.types.includes(FILE_DRAG_TYPE)) {
    return;
  }

  event.preventDefault();
  event.dataTransfer.dropEffect = 'none';
};

export const useFileDropGuard = (): void => {
  useEffect(() => {
    globalThis.addEventListener('dragover', rejectFileDrag);
    globalThis.addEventListener('drop', rejectFileDrag);

    return () => {
      globalThis.removeEventListener('dragover', rejectFileDrag);
      globalThis.removeEventListener('drop', rejectFileDrag);
    };
  }, []);
};
