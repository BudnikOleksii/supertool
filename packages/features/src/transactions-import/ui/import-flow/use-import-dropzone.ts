import type { ChangeEvent, DragEvent } from 'react';

import { useRef, useState } from 'react';

import { useFileDropGuard } from './use-file-drop-guard';

const FIRST_FILE_INDEX = 0;

interface UseImportDropzoneParams {
  disabled: boolean;
  onFileSelect: (file: File) => void;
}

export const useImportDropzone = ({ disabled, onFileSelect }: UseImportDropzoneParams) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  useFileDropGuard();

  const handleBrowseClick = () => {
    inputRef.current?.click();
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[FIRST_FILE_INDEX];

    event.target.value = '';

    if (selectedFile) {
      onFileSelect(selectedFile);
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (disabled) {
      return;
    }

    event.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const { currentTarget, relatedTarget } = event;

    if (relatedTarget instanceof Node && currentTarget.contains(relatedTarget)) {
      return;
    }

    setIsDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    setIsDragOver(false);

    if (disabled) {
      return;
    }

    event.preventDefault();

    const droppedFile = event.dataTransfer.files[FIRST_FILE_INDEX];

    if (droppedFile) {
      onFileSelect(droppedFile);
    }
  };

  return {
    inputRef,
    isDragOver,
    handleBrowseClick,
    handleInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
};
