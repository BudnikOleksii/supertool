import { useRef, useState } from 'react';

const NO_ENTERED_ELEMENTS = 0;
const ONE_ELEMENT = 1;

interface UseDragHighlightResult {
  isDragOver: boolean;
  showHighlight: () => void;
  resetHighlight: () => void;
  handleDragEnter: () => void;
  handleDragLeave: () => void;
}

export const useDragHighlight = (): UseDragHighlightResult => {
  const enteredElementCountRef = useRef(NO_ENTERED_ELEMENTS);
  const [isDragOver, setIsDragOver] = useState(false);

  const showHighlight = (): void => {
    setIsDragOver(true);
  };

  const resetHighlight = (): void => {
    enteredElementCountRef.current = NO_ENTERED_ELEMENTS;
    setIsDragOver(false);
  };

  const handleDragEnter = (): void => {
    enteredElementCountRef.current += ONE_ELEMENT;
  };

  const handleDragLeave = (): void => {
    enteredElementCountRef.current -= ONE_ELEMENT;

    if (enteredElementCountRef.current <= NO_ENTERED_ELEMENTS) {
      resetHighlight();
    }
  };

  return { isDragOver, showHighlight, resetHighlight, handleDragEnter, handleDragLeave };
};
